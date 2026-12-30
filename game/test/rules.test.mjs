import test from 'node:test'; import assert from 'node:assert/strict';
import { TRACK, HOME, START, SAFE, FINISH, HOME0, abs } from '../src/engine/board.js';
import { newMatch, roll, move, legalMoves, restore, playOn, activeSeats } from '../src/engine/rules.js';
import { chooseMove } from '../src/engine/ai.js';
import { rollDie, seedFrom } from '../src/engine/rng.js';
const P = (...k) => [0, 1, 2, 3].map(i => (k[i] ? { name: 'P' + i, kind: k[i] } : null));
const M = (k = ['human', 'human', 'human', 'human'], o = {}) => newMatch({ players: P(...k), seed: seedFrom(o.seed ?? 5), ...o, seed: seedFrom(o.seed ?? 5) });
const types = ev => ev.map(e => e.type);

test('board: 52 unique squares, joined up, home columns connect', () => {
  assert.equal(new Set(TRACK.map(String)).size, 52);
  TRACK.forEach((a, i) => { const b = TRACK[(i + 1) % 52]; assert.ok(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) === 1); });
  START.forEach((s, i) => { const l = TRACK[(s + 50) % 52], h = HOME[i][0]; assert.equal(Math.abs(l[0] - h[0]) + Math.abs(l[1] - h[1]), 1); });
  assert.equal(SAFE.size, 8);
});
test('a six is needed to leave base, and a six earns another roll', () => {
  const s = M(); assert.deepEqual(types(roll(s, 3)), ['roll', 'stuck', 'turn']); assert.equal(s.turn, 1);
  roll(s, 6); assert.equal(s.phase, 'move'); const e = move(s, 2);
  assert.deepEqual(types(e), ['move', 'again']); assert.equal(s.turn, 1); assert.equal(s.pos[1][2], 0);
});
test('third six is not played and earlier moves stand', () => {
  const s = M(); roll(s, 6); move(s, 0); roll(s, 6); move(s, 0); assert.equal(s.pos[0][0], 6);
  assert.deepEqual(types(roll(s, 6)), ['roll', 'forfeit', 'turn']); assert.equal(s.pos[0][0], 6); assert.equal(s.turn, 1);
});
test('three sixes can be switched off', () => { const s = M(undefined, { rules: { threeSixes: false } }); for (let i = 0; i < 4; i++) { roll(s, 6); move(s, 0); } assert.equal(s.turn, 0); });
test('capture sends every opponent token home and gives exactly one extra roll', () => {
  const s = M(); s.pos[0][0] = 4; s.pos[1][0] = s.pos[1][1] = 52 - 13 + 10; s.pos[2][0] = 52 - 26 + 10;
  assert.equal(abs(1, s.pos[1][0]), 10); roll(s, 6); const e = move(s, 0);
  assert.equal(e.filter(x => x.type === 'capture').length, 3); assert.equal(e.filter(x => x.type === 'again').length, 1);
  assert.deepEqual(s.pos[1].slice(0, 2), [-1, -1]); roll(s, 1); move(s, 0); assert.equal(s.turn, 1);
});
test('no capture on safe squares, any mix can share', () => { const s = M(); s.pos[0][0] = 7; s.pos[1][0] = 52 - 13 + 8; roll(s, 1); const e = move(s, 0); assert.deepEqual(types(e), ['move', 'turn']); assert.equal(s.pos[1][0], 47); });
test('star squares can be made unsafe', () => { const s = M(undefined, { rules: { stars: false } }); s.pos[0][0] = 7; s.pos[1][0] = 47; roll(s, 1); assert.ok(types(move(s, 0)).includes('capture')); });
test('finish needs an exact roll', () => {
  const s = M(); s.pos[0] = [HOME0 + 3, -1, -1, -1]; roll(s, 3); assert.equal(s.turn, 1);
  s.turn = 0; s.phase = 'roll'; roll(s, 2); const e = move(s, 0); assert.deepEqual(types(e), ['move', 'finish', 'again']); assert.equal(s.pos[0][0], FINISH);
});
test('track runs into the home column', () => { const s = M(); s.pos[0][0] = 48; roll(s, 5); assert.deepEqual(legalMoves(s)[0].path, [49, 50, 60, 61, 62]); });
test('six with no legal move still rolls again', () => { const s = M(); s.pos[0] = [62, 62, 63, 64]; const e = roll(s, 6); assert.deepEqual(types(e), ['roll', 'stuck', 'again']); assert.equal(s.turn, 0); });
test('pairs block when the rule is on', () => {
  for (const blocks of [true, false]) { const s = M(undefined, { rules: { blocks } }); s.pos[0][0] = 1; s.pos[1][0] = s.pos[1][1] = 52 - 13 + 4; roll(s, 5); assert.equal(legalMoves(s).length, blocks ? 0 : (s.phase === 'move' ? 1 : 0)); }
});
test('must capture first: walks another lap, then may enter', () => {
  const s = M(undefined, { rules: { mustCapture: true } }); s.pos[0][0] = 49; roll(s, 4); assert.deepEqual(legalMoves(s)[0].path, [50, 51, 0, 1]);
  s.captured[0] = 1; assert.deepEqual(legalMoves(s)[0].path, [50, 60, 61, 62]);
});
test('two players sit opposite and finished players are skipped in play on', () => {
  const s = M(['easy', 'easy', 'easy', null]); s.pos[0] = [64, 65, 65, 65]; roll(s, 1); assert.ok(types(move(s, 0)).includes('over'));
  playOn(s); assert.equal(s.turn, 1); roll(s, 2); assert.equal(s.turn, 2); roll(s, 2); assert.equal(s.turn, 1);
});
test('wrong inputs are ignored', () => { const s = M(); assert.deepEqual(move(s, 0), []); roll(s, 6); const c = JSON.stringify(s); assert.deepEqual(roll(s), []); assert.deepEqual(move(s, 9), []); assert.equal(JSON.stringify(s), c); });
test('one million rolls are even', () => { const r = seedFrom(42), n = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 1e6; i++) n[rollDie(r) - 1]++; for (const c of n) assert.ok(Math.abs(c / (1e6 / 6) - 1) < 0.01, String(n)); });
test('damaged saves are refused', () => { for (const x of ['', '{', '{}', 'null', '{"v":1}', '{"v":9}']) assert.equal(restore(x), null); assert.ok(restore(JSON.stringify(M()))); });

function play(s, reload) {
  let n = 0;
  while (!s.over) {
    if (s.phase === 'roll') { roll(s); n++; } else { const t = chooseMove(s); assert.ok(legalMoves(s).some(m => m.tok === t)); move(s, t); }
    if (reload) { s = restore(JSON.stringify(s)); assert.ok(s); }
    for (const seat of activeSeats(s)) for (const p of s.pos[seat]) assert.ok((p >= -1 && p <= 51) || (p >= 60 && p <= 65));
    assert.ok(n < 20000);
  }
  return [s, n];
}
test('2,000 random matches with every rule mix finish legally', () => {
  const K = ['easy', 'medium', 'hard'];
  for (let i = 0; i < 2000; i++) {
    const k = [0, 1, 2, 3].map(j => K[(i + j) % 3]); if (i % 3 === 1) k[3] = null; if (i % 3 === 2) k[1] = k[3] = null;
    play(M(k, { seed: i, mode: ['classic', 'two', 'quick'][i % 3 | 0], rules: { stars: !(i & 1), blocks: !!(i & 2), mustCapture: !!(i & 4), threeSixes: !(i & 8) } }));
  }
});
test('save and reload at every step changes nothing', () => { for (let i = 0; i < 40; i++) { const a = play(M(['hard', 'medium', 'hard', 'medium'], { seed: i }), false), b = play(M(['hard', 'medium', 'hard', 'medium'], { seed: i }), true); assert.deepEqual(a, b); } });
test('balance: seats are fair and Hard is stronger', () => {
  const med = [], w = [0, 0, 0, 0]; for (let i = 0; i < 3000; i++) { const [s, n] = play(M(['hard', 'hard', 'hard', 'hard'], { seed: 1000 + i })); med.push(n); w[s.rank[0]]++; }
  med.sort((a, b) => a - b); const h = [0, 0, 0, 0]; for (let i = 0; i < 2000; i++) h[play(M(['hard', 'easy', 'easy', 'easy'], { seed: 9000 + i, first: i % 4 }))[0].rank[0]]++;
  const hm = [0, 0, 0, 0]; for (let i = 0; i < 2000; i++) hm[play(M(['hard', null, 'medium', null], { seed: 19000 + i, first: i % 2 * 2 }))[0].rank[0]]++;
  console.log('median rolls', med[1500], 'seat wins %', w.map(x => (x / 30).toFixed(1)).join(' '), '| Hard vs 3 Easy', h[0] / 20 + '%', '| Hard vs Medium', hm[0] / 20 + '%');
  for (const x of w) assert.ok(x / 3000 > 0.22 && x / 3000 < 0.28); assert.ok(h[0] / 2000 > 0.65); assert.ok(hm[0] / 2000 > 0.5); assert.ok(med[1500] > 380 && med[1500] < 560);
});
