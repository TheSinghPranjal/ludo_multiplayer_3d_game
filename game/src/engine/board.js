// The Ludo track as [column, row] on a 15 x 15 grid, row 0 at the far side.
const run = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const TRACK = [
  ...run(5, i => [1 + i, 6]), ...run(6, i => [6, 5 - i]), [7, 0], ...run(6, i => [8, i]),
  ...run(6, i => [9 + i, 6]), [14, 7], ...run(6, i => [14 - i, 8]), ...run(6, i => [8, 9 + i]),
  [7, 14], ...run(6, i => [6, 14 - i]), ...run(6, i => [5 - i, 8]), [0, 7], [0, 6],
];
export const HOME = [
  run(5, i => [1 + i, 7]), run(5, i => [7, 1 + i]), run(5, i => [13 - i, 7]), run(5, i => [7, 13 - i]),
];
export const START = [0, 13, 26, 39];
export const STARS = [8, 21, 34, 47];
export const SAFE = new Set([...START, ...STARS]);
export const BASE_CORNER = [[0, 0], [9, 0], [9, 9], [0, 9]];
const SPOTS = [[1.5, 1.5], [3.5, 1.5], [1.5, 3.5], [3.5, 3.5]];
const DONE = [[-1, 0], [0, -1], [1, 0], [0, 1]];

// Token position codes
export const BASE = -1;        // waiting in base
export const LAST = 50;        // last square before the home column
export const HOME0 = 60;       // 60..64 home column
export const FINISH = 65;      // finished
export const abs = (seat, pos) => (START[seat] + pos) % 52;
export const onTrack = pos => pos >= 0 && pos < 52;

/** World x,z of a token position. One cell is 1 unit and the board centre is 0,0. */
export function cellXZ(seat, tok, pos) {
  if (pos === BASE) {
    const [c, r] = BASE_CORNER[seat], [a, b] = SPOTS[tok];
    return [c + a - 7, r + b - 7];
  }
  if (pos === FINISH) {
    const [dx, dz] = DONE[seat], k = (tok - 1.5) * 0.5;
    return [dx * 0.98 + (dx ? 0 : k), dz * 0.98 + (dz ? 0 : k)];
  }
  const [c, r] = pos >= HOME0 ? HOME[seat][pos - HOME0] : TRACK[abs(seat, pos)];
  return [c - 7, r - 7];
}
