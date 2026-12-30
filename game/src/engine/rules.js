import { rollDie, randomSeed } from './rng.js';
import { BASE, LAST, HOME0, FINISH, SAFE, abs, onTrack } from './board.js';

export const MODES = {
  classic: { name: 'Classic', out: 0, need: 4 },
  two: { name: 'Two to Win', out: 2, need: 2 },
  quick: { name: 'Quick', out: 1, need: 1 },
};
export const DEFAULT_RULES = { stars: true, blocks: false, mustCapture: false, threeSixes: true, autoMove: true };
export const SAVE_VERSION = 1;

/** players: 4 entries, each null or { name, kind: 'human'|'easy'|'medium'|'hard', skin } */
export function newMatch({ mode = 'classic', rules = {}, players, seed = randomSeed(), first }) {
  const m = MODES[mode], active = [0, 1, 2, 3].filter(i => players[i]);
  if (active.length < 2) throw new Error('A match needs at least two players');
  return {
    v: SAVE_VERSION, mode, rules: { ...DEFAULT_RULES, ...rules }, need: m.need,
    players: players.map(p => (p ? { ...p } : null)),
    pos: players.map(p => (p ? [0, 1, 2, 3].map(i => (i < m.out ? 0 : BASE)) : null)),
    turn: first ?? active[0], phase: 'roll', die: 0, sixes: 0, rng: seed.slice(), rank: [],
    captured: [0, 0, 0, 0],
    stats: players.map(() => ({ rolls: 0, faces: [0, 0, 0, 0, 0, 0], caps: 0, lost: 0, wait: 0, maxWait: 0, steps: 0 })),
    over: false, playOn: false,
  };
}
export const activeSeats = s => [0, 1, 2, 3].filter(i => s.players[i]);
export const isSafe = (s, sq) => (s.rules.stars ? SAFE.has(sq) : sq % 13 === 0);
const mayEnterHome = (s, seat) => !s.rules.mustCapture || s.captured[seat] > 0;

function blockedAt(s, seat, sq) {
  if (!s.rules.blocks || isSafe(s, sq)) return false;
  return activeSeats(s).some(o => o !== seat && s.pos[o].filter(p => onTrack(p) && abs(o, p) === sq).length > 1);
}
/** Squares a token passes over, last one is where it lands. null when the move is not allowed. */
export function pathFor(s, seat, tok, die) {
  let p = s.pos[seat][tok];
  if (p === FINISH) return null;
  if (p === BASE) return die === 6 && !blockedAt(s, seat, abs(seat, 0)) ? [0] : null;
  const path = [];
  for (let i = 0; i < die; i++) {
    if (p >= HOME0) p++;
    else if (p === LAST && mayEnterHome(s, seat)) p = HOME0;
    else p = (p + 1) % 52;
    if (p > FINISH) return null;
    if (onTrack(p) && blockedAt(s, seat, abs(seat, p))) return null;
    path.push(p);
  }
  return path;
}
export function legalMoves(s) {
  if (s.phase !== 'move') return [];
  const out = [];
  for (let t = 0; t < 4; t++) {
    const path = pathFor(s, s.turn, t, s.die);
    if (path) out.push({ tok: t, path, to: path[path.length - 1] });
  }
  return out;
}
export function victimsAt(s, seat, pos) {
  if (!onTrack(pos)) return [];
  const sq = abs(seat, pos);
  if (isSafe(s, sq)) return [];
  const v = [];
  for (const o of activeSeats(s)) if (o !== seat)
    s.pos[o].forEach((p, t) => { if (onTrack(p) && abs(o, p) === sq) v.push({ seat: o, tok: t }); });
  return v;
}
function passTurn(s, ev) {
  const act = activeSeats(s);
  let i = act.indexOf(s.turn);
  do i = (i + 1) % act.length; while (s.rank.includes(act[i]));
  s.turn = act[i]; s.sixes = 0; s.phase = 'roll';
  ev.push({ type: 'turn', seat: s.turn });
}
/** Rolls for the current player. Every player, human or computer, goes through this one function. */
export function roll(s, forced) {
  if (s.over || s.phase !== 'roll') return [];
  const seat = s.turn, die = forced ?? rollDie(s.rng), st = s.stats[seat], ev = [];
  s.die = die; st.rolls++; st.faces[die - 1]++;
  if (die === 6) { st.maxWait = Math.max(st.maxWait, st.wait); st.wait = 0; s.sixes++; } else { st.wait++; st.maxWait = Math.max(st.maxWait, st.wait); }
  ev.push({ type: 'roll', seat, die });
  if (die === 6 && s.sixes === 3 && s.rules.threeSixes) { ev.push({ type: 'forfeit', seat }); passTurn(s, ev); return ev; }
  s.phase = 'move';
  if (!legalMoves(s).length) {
    ev.push({ type: 'stuck', seat });
    if (die === 6) { s.phase = 'roll'; ev.push({ type: 'again', seat, why: 'six' }); } else passTurn(s, ev);
  }
  return ev;
}
export function move(s, tok) {
  const mv = legalMoves(s).find(m => m.tok === tok);
  if (!mv) return [];
  const seat = s.turn, from = s.pos[seat][tok], ev = [];
  s.pos[seat][tok] = mv.to; s.stats[seat].steps += mv.path.length;
  ev.push({ type: 'move', seat, tok, from, path: mv.path });
  let why = s.die === 6 ? 'six' : null;
  for (const v of victimsAt(s, seat, mv.to)) {
    const at = s.pos[v.seat][v.tok];
    s.pos[v.seat][v.tok] = BASE; s.stats[v.seat].lost++; s.stats[seat].caps++; s.captured[seat]++;
    ev.push({ type: 'capture', seat, tok, victim: v.seat, vtok: v.tok, at }); why = 'capture';
  }
  if (mv.to === FINISH) { ev.push({ type: 'finish', seat, tok }); why = 'finish'; }
  if (s.pos[seat].filter(p => p === FINISH).length >= s.need) {
    s.rank.push(seat);
    const left = activeSeats(s).filter(i => !s.rank.includes(i));
    ev.push({ type: 'win', seat, place: s.rank.length });
    if (!s.playOn || left.length < 2) {
      s.over = true; s.phase = 'over';
      if (left.length === 1) s.rank.push(left[0]);
      ev.push({ type: 'over' }); return ev;
    }
    passTurn(s, ev); return ev;
  }
  if (why) { s.phase = 'roll'; ev.push({ type: 'again', seat, why }); } else passTurn(s, ev);
  return ev;
}
/** After a win, let the others race on for 2nd and 3rd place. */
export function playOn(s) {
  if (!s.over || activeSeats(s).filter(i => !s.rank.includes(i)).length < 2) return [];
  s.over = false; s.playOn = true;
  const ev = []; passTurn(s, ev); return ev;
}
export function restore(json) {
  try {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    if (!s || s.v !== SAVE_VERSION || !Array.isArray(s.pos) || s.rng?.length !== 4 || !MODES[s.mode]) return null;
    for (const seat of activeSeats(s)) if (s.pos[seat]?.length !== 4 || s.pos[seat].some(p => !Number.isInteger(p) || p < -1 || p > FINISH || (p > 51 && p < HOME0))) return null;
    if (activeSeats(s).length < 2 || !s.players[s.turn]) return null;
    return s;
  } catch { return null; }
}
