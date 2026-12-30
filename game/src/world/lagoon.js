import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm3, ridged3, worley3, noise3, smooth, mix, mulberry, WATER_Y, Q } from './shared.js';
import { terrainMaterial } from './materials.js';

export const FALL = { x: 5.2, z: -18.4, top: 7.2, w: 2.7 };
const SEA = Math.atan2(-0.84, -0.5); // the lagoon opens to the sea toward the sun

/** Distance to the shoreline: negative in water, positive on land. */
export function shore(x, z) {
  const r = Math.hypot(x / 19.5, (z - 2) / 21.5), n = fbm3(x * 0.09, 3.1, z * 0.09, 3) * 6;
  let d = (r - 1) * 19 + n * smooth(0.6, 1.1, r);
  let a = Math.atan2(z - 1, x) - SEA; a = Math.atan2(Math.sin(a), Math.cos(a));
  d = mix(d, -14, smooth(0.36, 0.16, Math.abs(a)) * smooth(13, 22, Math.hypot(x, z)));
  return d;
}
export function ground(x, z) {
  const d = shore(x, z), R = Math.hypot(x, z);
  let h = d < 0 ? WATER_Y - 2.9 * smooth(0, 7, -d) : WATER_Y + 1.15 * smooth(0, 3.2, d) + 0.6 * smooth(2.5, 9, d);
  const land = smooth(1, 9, d); h += land * (fbm3(x * 0.13, 0, z * 0.13, 4) * 1.5 + 0.3);
  h += land * smooth(24, 52, R) * (4 + 11 * ridged3(x * 0.021, 5, z * 0.021, 4)) * smooth(30, -8, z);
  h += smooth(2, 7, d) * 3.2 * smooth(11, 4, Math.hypot(x - 8, z + 24));
  if (z > 10) h = mix(h, Math.min(h, WATER_Y + 1.1), smooth(10, 20, z));
  return h;
}
const occl = []; // spheres that shade each other in the light bake
/**
 * Light bake. Every static vertex gets sky occlusion from nearby shapes, a warm bounce near
 * sand and water, and a pool of lantern light. It costs nothing while playing.
 */
export const pools = [];
export function bake(geo, skip = -1, base = 1) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i); let ao = 0.62 + 0.38 * ny, o = 1;
    ao = Math.max(ao, 0.34);
    for (let k = 0; k < occl.length; k++) if (k !== skip) { const q = occl[k], dx = q[0] - x, dy = q[1] - y, dz = q[2] - z, l2 = dx * dx + dy * dy + dz * dz; if (l2 > q[3] * q[3] * 9) continue; const l = Math.sqrt(l2) || 1, nd = (dx * nx + dy * ny + dz * nz) / l; if (l > q[3] * 0.8) o *= 1 - Math.max(0, nd) * Math.min(1, (q[3] * q[3]) / l2) * q[4]; }
    ao *= Math.max(o, 0.3); const near = smooth(1.6, 0, y - WATER_Y) * Math.max(0, 0.5 - ny * 0.4); let r = ao * (1 + near * 0.35), g = ao * (1 + near * 0.18), b = ao;
    for (const q of pools) { const d2 = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2, f = q[3] / (1 + d2 * 0.9); r += f * 1.0; g += f * 0.55; b += f * 0.18; }
    c[i * 3] = r * base; c[i * 3 + 1] = g * base; c[i * 3 + 2] = b * base;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}
/** A rock: a sphere pushed about by ridged and cell noise, cut flat in places, displaced for real in the mesh. */
export function rockGeometry(seed, detail, { sx = 1, sy = 0.8, sz = 1, amp = 1 } = {}) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, v = new THREE.Vector3(), R = mulberry(seed * 97 + 5);
  const cuts = Array.from({ length: 9 }, () => { const u = new THREE.Vector3(R() * 2 - 1, R() * 1.6 - 0.6, R() * 2 - 1).normalize(); return [u, 0.62 + R() * 0.26]; });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let r = 1;
    for (const [u, d] of cuts) { const k = v.dot(u) * r; if (k > d) r *= mix(1, d / k, 0.82); }
    const o = seed * 13.7; r *= 1 + amp * (0.2 * fbm3(v.x * 1.7 + o, v.y * 1.7, v.z * 1.7, 3) + 0.13 * (ridged3(v.x * 3.1 + o, v.y * 3.1, v.z * 3.1, 3) - 0.45));
    if (detail > 5) { const [a, b] = worley3(v.x * 2.6 + o, v.y * 3.4, v.z * 2.6); r *= 1 - 0.07 * amp * smooth(0.12, 0, b - a) * smooth(-0.1, 0.3, noise3(v.x * 2 + o, v.y * 2, v.z * 2)); }
    p.setXYZ(i, v.x * r * sx, v.y * r * sy, v.z * r * sz);
  }
  g.computeVertexNormals(); return g;
}
function plinth(seg) {
  const prof = [[7.6, -0.84], [9.15, -0.84], [9.34, -0.88], [9.4, -0.97], [9.33, -1.05], [9.1, -1.08], [9.06, -1.12], [9.06, -1.42], [9.12, -1.46], [9.42, -1.5], [9.52, -1.58], [9.52, -1.8], [9.9, -2.3], [10.5, -4.4]];
  const path = [], hw = 9.06, rad = 2.3, N = seg;
  for (let i = 0; i < N; i++) { const t = i / N, per = 8 * (hw - rad) + 2 * Math.PI * rad; let s = t * per; const L = 2 * (hw - rad), A = Math.PI * rad / 2; let q = 0; while (s > L + A) { s -= L + A; q++; } const a = q * Math.PI / 2, c = Math.cos(a), n = Math.sin(a); let x, z, nx, nz; if (s < L) { x = hw; z = -(hw - rad) + s; nx = 1; nz = 0; } else { const b = (s - L) / rad; x = hw - rad + Math.cos(b) * rad; z = hw - rad + Math.sin(b) * rad; nx = Math.cos(b); nz = Math.sin(b); } path.push([x * c - z * n, x * n + z * c, nx * c - nz * n, nx * n + nz * c, t * per]); }
  const P = [], I = [], M = prof.length;
  path.forEach(([x, z, nx, nz, s]) => prof.forEach(([o, y], j) => { let k = o - hw, yy = y; const chip = fbm3(x * 0.7, y * 3, z * 0.7, 3); if (j > 0) k += chip * 0.09 - 0.1 * smooth(0.28, 0.5, noise3(x * 0.8 + 9, y, z * 0.8)) * (j < 6 ? 1 : 0.3);
    if (j === 6 || j === 7) k += 0.075 * (((s / 0.72) % 1) < 0.62 ? 1 : 0); if (j === 0) k = -1.4; yy += j > 0 && j < 5 ? chip * 0.03 : 0; P.push(x + nx * k, yy, z + nz * k); }));
  for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = ((i + 1) % N) * M + j; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function land() {
  const nr = Q.tier !== 'high' ? 42 : 60, na = Q.tier !== 'high' ? 96 : 140, P = [], I = [];
  for (let i = 0; i <= nr; i++) { const t = i / nr, r = 11 + 26 * t + 150 * Math.pow(t, 3.6); for (let j = 0; j < na; j++) { const a = j / na * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.04 + 1; P.push(x, ground(x, z), z); } }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** [x, z, radius, height scale, sink] */
export const ROCKS = [
  // Tray stand and stones around the plinth
  [0, 12.2, 4.3, 0.42, 0.98], [-3.9, 14.3, 1.3, 0.8, 0.5], [4.2, 13.8, 1.0, 0.8, 0.5], [3.4, 15.6, 0.7, 0.7, 0.45], [-3.2, 10.6, 0.8, 0.7, 0.6],
  [-8.6, 11.6, 1.5, 0.8, 0.5], [-10.2, 10.2, 0.9, 0.8, 0.5], [9.4, 11.2, 1.2, 0.8, 0.5], [7.9, 12.4, 0.7, 0.8, 0.5],
  [-10.9, -9.8, 1.9, 0.95, 0.45], [-9.0, -11.6, 1.1, 0.8, 0.5], [-12.6, -8.4, 1.1, 0.7, 0.5], [10.9, -10.4, 1.6, 0.9, 0.45], [11.9, -8.2, 1.0, 0.8, 0.5], [9.3, -12, 0.8, 0.8, 0.5],
  [1.2, -14.6, 0.9, 0.7, 0.55], [2.2, -15.9, 1.4, 0.8, 0.45], [8.6, -15.4, 1.5, 0.85, 0.45], [7.1, -14.2, 0.7, 0.7, 0.5], [-3.4, -15.8, 1.2, 0.7, 0.5], [-5.2, -17.3, 1.7, 0.9, 0.4], [-7.4, -16.3, 0.9, 0.8, 0.5],
];
const CLIFF = [ // x, z, y, rx, ry, rz
  [0.6, -21.4, 1.4, 3.6, 6.2, 3.4], [9.9, -21, 1.8, 3.7, 6.6, 3.5], [5.2, -23.2, 2.2, 5.6, 5.6, 3.6], [-2.9, -20.6, -0.4, 2.7, 3.6, 2.6], [13.6, -19.4, 0, 3.4, 4.4, 3.2], [2.4, -19.3, 0.2, 1.8, 3.4, 1.7], [8.2, -19.2, 0.4, 1.7, 3.8, 1.6],
  [16.8, -16.4, -0.6, 2.8, 2.9, 2.6], [-0.8, -25, 3.4, 4.4, 6.6, 3.4], [11.5, -25.6, 3.4, 5.4, 7.2, 4], [5.4, -27, 4, 7, 7.6, 3.6], [19, -19.6, 1.2, 4, 5, 3.6],
];
export function buildLagoon(tex) {
  occl.length = 0; pools.length = 0; const G = new THREE.Group(), R = mulberry(21), near = [], far = [];
  occl.push([0, -3.2, 0, 9.4, 0.8]); for (const [x, z, r, h, s] of ROCKS) occl.push([x, WATER_Y + r * h * (1 - 2 * s) + 0.2, z, r * 0.95, 0.9]); for (const c of CLIFF) occl.push([c[0], c[2], c[1], Math.min(c[3], c[5]), 0.9]);
  for (const [x, z] of [[-8.75, -8.75], [8.75, -8.75], [-8.75, 8.75], [8.75, 8.75]]) pools.push([x, 0.6, z, 0.5]);
  ROCKS.forEach(([x, z, r, h, s], i) => { const big = i === 0, g = rockGeometry(i + 1, Q.low ? 5 : Q.tier === 'medium' ? 6 : r > 1.2 ? 9 : 6, { sy: h, amp: big ? 0.7 : 1 }); g.rotateY(R() * 6); g.scale(r, r, r); g.translate(x, big ? -3.05 : WATER_Y + r * h * (1 - 2 * s) * 0.9, z);
    if (big) { const p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) > -1.22) p.setY(k, -1.22 + (p.getY(k) + 1.22) * 0.08); g.computeVertexNormals(); } near.push(bake(g, 1 + i)); });
  CLIFF.forEach(([x, z, y, rx, ry, rz], i) => { const g = rockGeometry(40 + i, Q.low ? 7 : Q.tier === 'medium' ? 8 : i < 9 ? 12 : 7, { sx: rx, sy: ry, sz: rz, amp: 1.25 }); g.translate(x, y, z); near.push(bake(g, 1 + ROCKS.length + i)); });
  for (let i = 0; i < 46; i++) { const a = R() * 6.283, d = 20 + R() * 16, x = Math.cos(a) * d, z = 2 + Math.sin(a) * d; const s = shore(x, z); if (s < -2.5 || s > 9 || (z > 12 && s > 3)) continue; const r = 0.5 + R() * R() * 2.4, g = rockGeometry(90 + i, Q.low ? 3 : 6, { sy: 0.75 }); g.rotateY(R() * 6); g.scale(r, r, r); g.translate(x, ground(x, z) + r * 0.12, z); far.push(bake(g)); }
  const low = []; ROCKS.forEach(([x, z, r, h, s], i) => { if (!i) return; const g = rockGeometry(i + 1, 3, { sy: h }); g.scale(r, r, r); g.translate(x, WATER_Y + r * h * (1 - 2 * s) * 0.9, z); low.push(bake(g, 1 + i)); }); CLIFF.forEach(([x, z, y, rx, ry, rz], i) => { const g = rockGeometry(40 + i, 5, { sx: rx, sy: ry, sz: rz, amp: 1.25 }); g.translate(x, y, z); low.push(bake(g, 1 + ROCKS.length + i)); });
  const mat = terrainMaterial(tex), a = new THREE.Mesh(mergeGeometries(near), mat), b = new THREE.Mesh(mergeGeometries(far), mat), l = new THREE.Mesh(bake(land()), mat);
  a.name = 'rocks'; b.name = 'far rocks'; l.name = 'land'; for (const m of [a, b, l]) { m.receiveShadow = true; m.layers.enable(1); G.add(m); }
  // The mirror pass draws simpler rocks: nobody can see the difference in moving water
  const m2 = new THREE.Mesh(mergeGeometries(low), mat); m2.layers.set(1); m2.name = 'mirror rocks'; G.add(m2); a.layers.set(0); b.layers.set(0);
  const pl = new THREE.Mesh(bake(plinth(Q.low ? 160 : 400), 0), terrainMaterial(tex, { moss: 0.35, sand: 0, scale: 0.24 })); pl.name = 'plinth'; pl.receiveShadow = true; pl.layers.enable(1); G.add(pl);
  G.userData = { near: a, far: b, land: l }; return G;
}
