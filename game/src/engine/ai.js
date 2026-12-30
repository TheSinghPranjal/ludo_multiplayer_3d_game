import { legalMoves, victimsAt, isSafe, activeSeats, pathFor } from './rules.js';
import { BASE, HOME0, FINISH, abs, onTrack } from './board.js';

const prog = p => (p === BASE ? 0 : p >= HOME0 ? p - HOME0 + 51 : p);
/** Opponent tokens one to six squares behind a square. */
function threats(s, seat, pos) {
  if (!onTrack(pos) || isSafe(s, abs(seat, pos))) return 0;
  const a = abs(seat, pos); let n = 0;
  for (const o of activeSeats(s)) if (o !== seat && !s.rank.includes(o))
    for (const p of s.pos[o]) {
      if (onTrack(p)) { const d = (a - abs(o, p) + 52) % 52; if (d >= 1 && d <= 6 && p + d <= 50) n++; }
      else if (p === BASE && a === abs(o, 0)) n += 0.3;
    }
  return n;
}
function score(s, seat, m, danger) {
  const from = s.pos[seat][m.tok]; let v = prog(m.to) * 0.05;
  for (const x of victimsAt(s, seat, m.to)) v += 80 + prog(s.pos[x.seat][x.tok]);
  if (m.to === FINISH) v += 60;
  else if (m.to >= HOME0) v += from >= HOME0 ? 4 : 25;
  else if (isSafe(s, abs(seat, m.to))) v += 15;
  if (from === BASE) v += 40;
  if (danger) {
    v -= threats(s, seat, m.to) * (12 + prog(m.to) * 0.5);
    v += threats(s, seat, from) * (8 + prog(from) * 0.4);
  }
  return v;
}
/** Average worth of our own next roll from the position after the move. */
function lookAhead(s, seat, m) {
  const old = s.pos[seat][m.tok]; let sum = 0;
  s.pos[seat][m.tok] = m.to;
  for (let d = 1; d <= 6; d++) {
    let best = 0;
    for (let t = 0; t < 4; t++) { const path = pathFor(s, seat, t, d); if (path) best = Math.max(best, score(s, seat, { tok: t, to: path[path.length - 1] }, false)); }
    sum += best;
  }
  s.pos[seat][m.tok] = old;
  return sum / 6;
}
/** Chooses only from legal moves. It never sees a future roll. */
export function chooseMove(s, level = s.players[s.turn].kind, rnd = Math.random) {
  const ms = legalMoves(s), seat = s.turn;
  if (ms.length < 2) return ms[0]?.tok ?? -1;
  if (level === 'easy') {
    const cap = ms.filter(m => victimsAt(s, seat, m.to).length);
    const from = cap.length && rnd() < 0.35 ? cap : ms;
    return from[Math.floor(rnd() * from.length)].tok;
  }
  let best = ms[0], bv = -1e9;
  for (const m of ms) {
    let v = score(s, seat, m, level === 'hard');
    if (level === 'hard') v += lookAhead(s, seat, m) * 0.25;
    if (v > bv) { bv = v; best = m; }
  }
  return best.tok;
}
