import { newMatch, roll, move, legalMoves, playOn, activeSeats, restore, MODES } from './engine/rules.js';
import { chooseMove } from './engine/ai.js';
import { FINISH } from './engine/board.js';
import { PLAYER_NAMES } from './world/shared.js';

/** Runs a match: takes input, asks the engine, saves, then plays the engine's events on the stage. */
export class Match {
  constructor(stage, hooks) { this.st = stage; this.h = hooks; this.id = 0; this.s = null; this.run = 0; }
  get human() { const p = this.s?.players[this.s.turn]; return p?.kind === 'human'; }
  /** A single human always sits nearest the screen. */
  seatYaw(s) { const h = activeSeats(s).filter(i => s.players[i].kind === 'human'); const seat = h.length ? h[0] : 3; return (seat + 1) % 4; }
  async begin(state, { intro = 5.5, resume = false } = {}) {
    const id = ++this.id, st = this.st, s = (this.s = state); this.busy = true; st.endParty(); st.anims.length = 0; st.markers.clear(); st.playable = null; st.setMatch(s, s.players.map(p => p?.skin ?? 'lantern'), this.seatYaw(s)); this.h.hud(s); this.h.save(s);
    if (intro > 0) { st.tokens.each(t => { t.vis = false; }); const p = st.playIntro(intro); await st.pauseReal(intro * 0.74); if (id !== this.id) return; this.h.introNear?.(); await Promise.all([p, st.drop(activeSeats(s))]); } else { st.rig.setMode('play', 1.8); if (!resume) await st.drop(activeSeats(s)); }
    if (id !== this.id) return; st.layout(s, true); this.busy = false; st.turn(s.turn); this.next(id);
  }
  stop() { this.id++; this.s = null; this.st.markers.clear(); this.st.playable = null; this.st.anims.length = 0; }
  next(id = this.id) {
    const s = this.s, st = this.st; if (!s || id !== this.id) return; this.h.hud(s); if (s.over) return; this.st.speed = this.h.speed(this.human);
    if (s.phase === 'roll') { st.highlight(null); this.h.prompt(this.human ? 'roll' : 'wait', s); if (!this.human) this.later(id, 260 + Math.random() * 240, () => this.doRoll(0)); }
    else if (s.phase === 'move') { const ms = legalMoves(s); if (this.human) { if (ms.length === 1 && s.rules.autoMove) { st.highlight(ms, s.turn); this.later(id, 170, () => this.doMove(ms[0].tok)); return; } const same = new Set(ms.map(m => s.pos[s.turn][m.tok])); if (same.size === 1 && s.rules.autoMove) { this.later(id, 170, () => this.doMove(ms[0].tok)); return; } st.highlight(ms, s.turn); this.h.prompt('move', s); } else this.later(id, 200 + Math.random() * 200, () => this.doMove(chooseMove(s))); }
  }
  later(id, ms, f) { const w = async () => { await this.st.pause(ms / 1000); while (this.paused) await new Promise(r => setTimeout(r, 80)); if (id === this.id) f(); }; w(); }
  canRoll() { return this.s && !this.busy && !this.paused && this.human && this.s.phase === 'roll' && !this.s.over; }
  canMove() { return this.s && !this.busy && !this.paused && this.human && this.s.phase === 'move'; }
  tapRoll(yaw = 0) { if (this.canRoll()) { this.doRoll(yaw); return true; } return false; }
  tapToken(tok) { if (this.canMove() && legalMoves(this.s).some(m => m.tok === tok)) { this.doMove(tok); return true; } return false; }
  async doRoll(yaw) { const s = this.s, id = this.id; if (this.busy || s.phase !== 'roll') return; this.busy = true; const ev = roll(s); this.h.save(s); await this.show(ev, id, yaw); if (id !== this.id) return; this.busy = false; this.next(id); }
  async doMove(tok) { const s = this.s, id = this.id; if (this.busy || s.phase !== 'move') return; this.busy = true; this.st.highlight(null); const ev = move(s, tok); this.h.save(s); await this.show(ev, id, 0); if (id !== this.id) return; this.busy = false; this.next(id); }
  name(seat) { return this.s.players[seat].name || PLAYER_NAMES[seat]; }
  async show(ev, id, yaw) {
    const st = this.st, s = this.s, live = () => id === this.id; let i = 0;
    while (i < ev.length && live()) {
      const e = ev[i];
      if (e.type === 'roll') { this.h.prompt('rolling', s, e.seat); await st.roll(e.die, yaw); if (!live()) return; this.h.rolled(e.seat, e.die); }
      else if (e.type === 'move') { this.h.prompt('', s); await st.hop(e.seat, e.tok, e.path, 0); if (!live()) return; this.h.moved?.(); if (!ev.some(x => x.type === 'capture')) st.layout(s); }
      else if (e.type === 'capture') { const cs = ev.filter(x => x.type === 'capture'); this.h.toast(cs.length > 1 ? `${this.name(e.seat)} captures ${cs.length}!` : `${this.name(e.seat)} captures ${this.name(e.victim)}!`, e.seat); await Promise.all(cs.map((c, k) => st.pause(k * 0.07).then(() => st.capture(c, k === 0)))); if (!live()) return; await st.layout(s); i += cs.length; this.h.hud(s); continue; }
      else if (e.type === 'finish') { this.h.hud(s); this.h.toast(`${this.name(e.seat)} is home!`, e.seat); await st.finish(e); if (live()) st.turn(e.seat); }
      else if (e.type === 'stuck') { this.h.toast(e.seat === s.turn ? 'No move, roll again' : 'No move', e.seat); await st.pause(0.42); }
      else if (e.type === 'forfeit') { this.h.toast('Three sixes: turn lost', e.seat); st.sound?.('no'); await st.pause(0.8); }
      else if (e.type === 'again') { if (e.why !== 'six') this.h.toast('Extra roll', e.seat, true); }
      else if (e.type === 'turn') { await st.pause(0.12); if (!live()) return; st.turn(e.seat); if (s.players[e.seat].kind === 'human') { st.sound?.('turn'); } }
      else if (e.type === 'win') { if (!s.over) { this.h.toast(`${this.name(e.seat)} takes place ${e.place}!`, e.seat); await st.pause(1); } }
      else if (e.type === 'over') { this.h.save(null); this.h.hud(s); await st.pauseReal(0.3); if (!live()) return; st.celebrate(s.rank[0]); await st.pauseReal(3.1); if (!live()) return; this.h.over(this.result()); }
      i++;
    }
  }
  result() { const s = this.s; const order = [...s.rank, ...activeSeats(s).filter(i => !s.rank.includes(i)).sort((a, b) => s.pos[b].reduce((x, p) => x + (p === FINISH ? 200 : p), 0) - s.pos[a].reduce((x, p) => x + (p === FINISH ? 200 : p), 0))]; return { continued: !!s.playOn, mode: s.mode, modeName: MODES[s.mode].name, order: order.map(i => ({ seat: i, name: this.name(i), kind: s.players[i].kind, skin: s.players[i].skin, home: s.pos[i].filter(p => p === FINISH).length, ...s.stats[i] })), canPlayOn: activeSeats(s).filter(i => !s.rank.includes(i)).length >= 2 }; }
  continueRace() { const id = this.id, ev = playOn(this.s); if (!ev.length) return false; this.st.endParty(); this.st.rig.setMode('play', 1.6); this.h.save(this.s); this.busy = false; this.st.turn(this.s.turn); this.st.layout(this.s, true); this.next(id); return true; }
}
export { newMatch, restore };
