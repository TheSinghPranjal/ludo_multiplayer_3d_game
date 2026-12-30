// Dice fairness. Limits are set so a fair die fails by chance about once in a million runs.
import test from 'node:test'; import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { randomSeed, rollDie, seedFrom } from '../src/engine/rng.js';
import { newMatch, roll, move, activeSeats } from '../src/engine/rules.js';
import { chooseMove } from '../src/engine/ai.js';

const chi = n => { const e = n.reduce((a, b) => a + b, 0) / n.length; return n.reduce((a, c) => a + (c - e) ** 2 / e, 0); };
const FACES6 = 35.9, PAIRS36 = 90.5; // chi-square limits for 5 and 35 degrees of freedom
const zeros = n => Array(n).fill(0);
const kinds = ['human', 'easy', 'medium', 'hard'];

test('faces, back-to-back pairs and waits for a six are fair over 6 million rolls', () => {
  const s = randomSeed(), one = zeros(6), pair = [1, 2, 3, 4].map(() => zeros(36)), past = [0, 0, 0, 0], N = 6e6;
  let wait = 0, sixes = 0, long = 0;
  for (let i = 0; i < N; i++) {
    const d = rollDie(s) - 1; one[d]++;
    if (i > 3) for (let l = 0; l < 4; l++) pair[l][past[l] * 6 + d]++;
    past.unshift(d); past.pop();
    if (d === 5) { sixes++; if (wait >= 20) long++; wait = 0; } else wait++;
  }
  assert.ok(chi(one) < FACES6, 'faces ' + one);
  pair.forEach((p, l) => assert.ok(chi(p) < PAIRS36, `pairs ${l + 1} apart: ${chi(p)}`));
  const p = (5 / 6) ** 20; assert.ok(Math.abs(long - sixes * p) < 5 * Math.sqrt(sixes * p * (1 - p)), 'long waits for a six');
});

test('the opening rolls of new matches are fair', () => {
  const n = [1, 2, 3].map(() => zeros(6));
  for (let i = 0; i < 2e5; i++) { const s = randomSeed(); for (const c of n) c[rollDie(s) - 1]++; }
  n.forEach((c, i) => assert.ok(chi(c) < FACES6, `roll ${i + 1}: ${c}`));
});

test('in real matches every seat and every kind of player gets the same dice', () => {
  const seat = [0, 1, 2, 3].map(() => zeros(6)), kind = Object.fromEntries(kinds.map(k => [k, zeros(6)]));
  for (let g = 0; g < 1200; g++) {
    const s = newMatch({ mode: ['classic', 'two', 'quick'][g % 3], first: g % 4, players: [0, 1, 2, 3].map(i => ({ name: 'P' + i, kind: kinds[(i + (g >> 2)) % 4], skin: 'lantern' })) });
    while (!s.over) if (s.phase === 'roll') roll(s); else move(s, chooseMove(s, s.players[s.turn].kind === 'human' ? 'medium' : undefined));
    for (const i of activeSeats(s)) s.stats[i].faces.forEach((c, f) => { seat[i][f] += c; kind[s.players[i].kind][f] += c; });
  }
  seat.forEach((c, i) => assert.ok(chi(c) < FACES6, `seat ${i}: ${c}`));
  for (const k of kinds) assert.ok(chi(kind[k]) < FACES6, `${k}: ${kind[k]}`);
});

test('who is playing, the rules and the position never change the roll', () => {
  for (let i = 0; i < 500; i++) {
    const seed = seedFrom(i), want = rollDie(seed.slice()), got = new Set();
    for (const k of kinds) for (const threeSixes of [true, false]) for (const pos of [-1, 0, 30, 64]) {
      const s = newMatch({ seed, rules: { threeSixes }, players: [0, 1, 2, 3].map(() => ({ name: 'P', kind: k })) });
      s.pos[0] = [pos, -1, -1, -1]; roll(s); got.add(s.die);
    }
    assert.deepEqual([...got], [want]);
  }
});

test('the 3D die always lands showing the number that was rolled', async () => {
  const out = await build({ stdin: { contents: "export { Die, THROW_COUNT } from './src/world/dice.js'; export { Group } from 'three';", resolveDir: new URL('..', import.meta.url).pathname }, bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error' });
  const { Die, THROW_COUNT, Group } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
  const die = new Die(new Group()); let checked = 0;
  for (let t = 0; t < THROW_COUNT; t++) for (let value = 1; value <= 6; value++) for (const yaw of [-0.45, 0, 0.45, 2]) {
    die.last = -1; const { seconds } = die.start(value, yaw, (t + 0.5) / THROW_COUNT); die.sample(seconds);
    const [shown, flat] = die.topValue(); assert.equal(shown, value, `throw ${t}`); assert.ok(flat > 0.98, `throw ${t} is tilted: ${flat}`); checked++;
  }
  assert.ok(checked >= 24);
});
