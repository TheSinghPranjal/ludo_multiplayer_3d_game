// One small seeded generator (xoshiro128**) for every player, human or computer.
// Its state is part of the save file, so closing the app can never re-roll a result.
export function randomSeed() {
  const a = new Uint32Array(4);
  globalThis.crypto.getRandomValues(a);
  if (!(a[0] | a[1] | a[2] | a[3])) a[0] = 1;
  return Array.from(a);
}
export function seedFrom(n) {
  const s = [];
  for (let i = 0; i < 4; i++) {
    n = (n + 0x9e3779b9) >>> 0;
    let z = n;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    s.push((z ^ (z >>> 16)) >>> 0);
  }
  return s;
}
const rotl = (x, k) => ((x << k) | (x >>> (32 - k))) >>> 0;
export function nextU32(s) {
  const r = Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9) >>> 0;
  const t = (s[1] << 9) >>> 0;
  s[2] = (s[2] ^ s[0]) >>> 0; s[3] = (s[3] ^ s[1]) >>> 0;
  s[1] = (s[1] ^ s[2]) >>> 0; s[0] = (s[0] ^ s[3]) >>> 0;
  s[2] = (s[2] ^ t) >>> 0; s[3] = rotl(s[3], 11);
  return r;
}
// Unbiased 1..6: values above the last full multiple of 6 are thrown away.
const LIMIT = Math.floor(0x100000000 / 6) * 6;
export function rollDie(s) {
  let v;
  do v = nextU32(s); while (v >= LIMIT);
  return (v % 6) + 1;
}
