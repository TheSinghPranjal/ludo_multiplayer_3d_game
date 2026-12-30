import * as THREE from 'three';
import { mulberry, WATER_Y, Q, smooth, fbm3 } from './shared.js';
import { LEAF } from './textures.js';
import { leafMaterial, barkMaterial, leafDepthMaterial } from './materials.js';
import { shore, ground, ROCKS } from './lagoon.js';
import { waveAt } from './water.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
class Geo { // position, normal, uv, colour, wind (sway, flutter, phase)
  constructor() { this.P = []; this.N = []; this.U = []; this.C = []; this.W = []; this.I = []; }
  v(p, n, u, v, c, w) { this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(u, v); this.C.push(c, c, c); this.W.push(...w); return this.P.length / 3 - 1; }
  build() { const g = new THREE.BufferGeometry(), s = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); s('position', this.P, 3); s('normal', this.N, 3); s('uv', this.U, 2); s('color', this.C, 3); s('aWind', this.W, 3); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
}
function tube(g, pts, rad, sides, wind, shade = 1) {
  const base = g.P.length / 3, T = V(), A = V(), B = V(), n = V(), p = V(); let up = V(0.3, 0.1, 1).normalize(), len = 0;
  pts.forEach((q, i) => { T.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); A.crossVectors(up, T).normalize(); B.crossVectors(T, A); up = B.clone(); if (i) len += q.distanceTo(pts[i - 1]);
    for (let k = 0; k <= sides; k++) { const a = k / sides * 6.28318; n.copy(A).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); p.copy(q).addScaledVector(n, rad(i / (pts.length - 1))); g.v(p, n, k / sides * 1, len * 0.35, shade * (0.75 + 0.25 * smooth(-0.6, 0.8, n.y)), wind(q)); } });
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const a = base + i * (sides + 1) + k, b = a + sides + 1; g.I.push(a, b, a + 1, a + 1, b, b + 1); }
}
/** Recursive fractal tree. Branch thickness follows parent^2 = sum of children^2, as in real trees. */
function fractalTree(seed, lod) {
  const R = mulberry(seed), wood = new Geo(), leaf = new Geo(), tips = [], H = 7.2, sway = p => [0.34 * Math.pow(Math.max(0, p.y) / H, 2), 0, 0.2], depth = lod ? 4 : 5;
  (function grow(p, dir, len, r, d) {
    const pts = [p.clone()], q = p.clone(), v = dir.clone(), n = d === 0 ? 5 : 3; for (let i = 1; i <= n; i++) { v.add(V((R() - 0.5) * 0.24, 0.05 - d * 0.012, (R() - 0.5) * 0.24)).normalize(); q.addScaledVector(v, len / n); pts.push(q.clone()); }
    const r1 = r * (d === 0 ? 0.72 : 0.7); tube(wood, pts, t => (d === 0 ? r * (1 + 0.9 * Math.pow(1 - t, 6)) * (1 - 0.28 * t) : r + (r1 - r) * t), lod ? 4 : Math.max(4, 9 - d * 2), sway, 0.55 + 0.12 * d);
    if (d >= depth - 1) { tips.push([q.clone(), v.clone()]); return; } if (d >= depth - 2) tips.push([pts[2].clone(), v.clone()]);
    const kids = d === 0 ? 4 : R() < 0.42 ? 3 : 2, cr = r1 / Math.sqrt(kids) * 1.08, off = R() * 6.28;
    for (let k = 0; k < kids; k++) { const a = off + k / kids * 6.283 + (R() - 0.5) * 0.5, tilt = d === 0 ? 0.75 : 0.5 + R() * 0.32, side = V(Math.cos(a), 0, Math.sin(a)), nd = v.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt)); nd.y = nd.y * 0.86 + 0.1; grow(q, nd.normalize(), len * (0.70 + R() * 0.12), cr, d + 1); }
  })(V(0, -0.3, 0), V(0.06, 1, 0.03).normalize(), 2.7, 0.3, 0);
  const c = V(0, 0, 0); tips.forEach(t => c.add(t[0])); c.multiplyScalar(1 / tips.length); let maxR = 0; tips.forEach(t => (maxR = Math.max(maxR, t[0].distanceTo(c)))); c.y -= 1.4;
  const [u0, v0, u1, v1] = LEAF.spray, X = V(), Y = V(), Zv = V(), p = V(), n = V();
  tips.forEach(([q, d], i) => { const cards = lod ? 2 : 3, S = (lod ? 1.75 : 1.4) * (0.85 + R() * 0.4);
    for (let k = 0; k < cards; k++) { Y.copy(d).add(V((R() - 0.5) * 1.6, (R() - 0.2) * 0.9, (R() - 0.5) * 1.6)).normalize(); X.set(R() - 0.5, (R() - 0.5) * 0.5, R() - 0.5).cross(Y).normalize(); Zv.crossVectors(X, Y); const id = [];
      for (const [a, b] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]]) { p.copy(q).addScaledVector(X, a * S).addScaledVector(Y, (b - 0.12) * S).addScaledVector(Zv, b * b * 0.22 * S); n.copy(p).sub(c).normalize(); n.y += 0.25; n.normalize(); const ao = 0.42 + 0.68 * smooth(0.25, 1.08, p.distanceTo(c) / maxR) * smooth(-1.2, 1.4, p.y - c.y); id.push(leaf.v(p, n, a < 0 ? u0 : u1, b ? v0 : v1, ao, [0.34 * Math.pow(p.y / H, 2), 0.5 + b * 0.6, (i * 0.137) % 1])); }
      leaf.I.push(id[0], id[1], id[2], id[1], id[3], id[2]); } });
  return { wood: wood.build(), leaf: leaf.build(), h: H };
}
function palm(seed, lod, lean = 1) {
  const R = mulberry(seed), wood = new Geo(), leaf = new Geo(), H = 6.8 + R() * 1.2, pts = [], bend = (1.5 + R() * 1.2) * lean, sw = y => 0.42 * Math.pow(Math.max(0, y) / H, 2); const seg = lod ? 5 : 10;
  for (let i = 0; i <= seg; i++) { const t = i / seg; pts.push(V(bend * Math.pow(t, 1.7), -0.3 + (H + 0.3) * t, 0.25 * Math.sin(t * 3))); }
  tube(wood, pts, t => (0.23 * (1 - 0.42 * t) + 0.16 * Math.pow(1 - t, 9)) * (lod ? 1 : 1 + 0.05 * Math.sin(t * 95)), lod ? 5 : 9, p => [sw(p.y), 0, 0], 0.95);
  const top = pts[pts.length - 1], nF = lod ? 10 : 16, [u0, v0, u1, v1] = LEAF.frond, sg = lod ? 5 : 8;
  if (!lod) for (let i = 0; i < 5; i++) { const g = new THREE.IcosahedronGeometry(0.15, 1), a = i * 1.257, p = g.attributes.position, b = wood.P.length / 3; for (let k = 0; k < p.count; k++) { const q = V(p.getX(k), p.getY(k), p.getZ(k)); wood.v(V(q.x + top.x + Math.cos(a) * 0.23, q.y * 1.15 + top.y - 0.17, q.z + top.z + Math.sin(a) * 0.23), q.normalize(), 0, 0, 0.62, [sw(top.y), 0, 0]); wood.I.push(b + k); } }
  for (let f = 0; f < nF; f++) {
    const a = f / nF * 6.283 * 1.0 + R() * 0.35, up = f % 3 === 0 ? 0.95 : f % 3 === 1 ? 0.5 : 0.12, L = 3.5 * (0.85 + R() * 0.25), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a)), W = 0.86; let p = top.clone(), el = up; const ids = [];
    for (let i = 0; i <= sg; i++) { const t = i / sg, w = W * (0.25 + 0.95 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85))), n = V(-dir.x * Math.sin(el), Math.cos(el), -dir.z * Math.sin(el)), droop = 0.34 + 0.22 * t, sh = 0.6 + 0.45 * smooth(0, 0.35, t), wd = [sw(top.y) + 0.24 * t * t, 0.15 + t * 0.9, (f * 0.173) % 1]; const row = [];
      for (const s of [-1, 0, 1]) { const q = p.clone().addScaledVector(side, s * w * Math.cos(droop)); q.y -= Math.abs(s) * w * Math.sin(droop); const nn = n.clone().addScaledVector(side, s * 0.45).normalize(); row.push(leaf.v(q, nn, u0 + (u1 - u0) * (0.01 + t * 0.97), s ? v0 + 0.004 : v1 - 0.004, sh * (s ? 1 : 0.85), wd)); } ids.push(row);
      p = p.clone().addScaledVector(dir, Math.cos(el) * L / sg); p.y += Math.sin(el) * L / sg; el -= (1.15 + 0.5 * (1 - up)) / sg * 1.25; }
    for (let i = 0; i < sg; i++) for (let k = 0; k < 2; k++) leaf.I.push(ids[i][k], ids[i + 1][k], ids[i][k + 1], ids[i][k + 1], ids[i + 1][k], ids[i + 1][k + 1]);
  }
  return { wood: wood.build(), leaf: leaf.build(), h: H + 2 };
}
/** Leaves that fan out from the ground: ferns and banana-like plants. */
function fan(rect, n, L, W, el0, curl, seed, sg = 5) {
  const g = new Geo(), R = mulberry(seed), [u0, v0, u1, v1] = rect;
  for (let f = 0; f < n; f++) { const a = f * 2.4 + R() * 0.4, dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a)); let el = el0 + (R() - 0.5) * 0.5, p = V(dir.x * 0.08, 0, dir.z * 0.08); const l = L * (0.75 + R() * 0.4), ids = [];
    for (let i = 0; i <= sg; i++) { const t = i / sg, n = V(-dir.x * Math.sin(el), Math.cos(el), -dir.z * Math.sin(el)); const sh = 0.38 + 0.72 * smooth(0, 0.55, t), wd = [0.11 * t * t, 0.1 + t * 0.5, (f * 0.21) % 1]; ids.push([-1, 1].map(s => { const q = p.clone().addScaledVector(side, s * W / 2); return g.v(q, n.clone().addScaledVector(side, s * 0.3).normalize(), u0 + (u1 - u0) * (0.01 + t * 0.98), s < 0 ? v0 + 0.003 : v1 - 0.003, sh, wd); })); p = p.clone().addScaledVector(dir, Math.cos(el) * l / sg); p.y += Math.sin(el) * l / sg; el -= curl / sg; }
    for (let i = 0; i < sg; i++) g.I.push(ids[i][0], ids[i + 1][0], ids[i][1], ids[i][1], ids[i + 1][0], ids[i + 1][1]); }
  return g.build();
}
function cross(rect, w, h, n = 3, wind = 0.1) { const g = new Geo(), [u0, v0, u1, v1] = rect; for (let k = 0; k < n; k++) { const a = k / n * Math.PI, x = Math.cos(a) * w / 2, z = Math.sin(a) * w / 2, N = V(0, 1, 0); const i = [g.v(V(-x, 0, -z), N, u0, v1, 0.4, [0, 0, 0]), g.v(V(x, 0, z), N, u1, v1, 0.4, [0, 0, 0]), g.v(V(-x, h, -z), N, u0, v0, 1.05, [wind, 0.35, 0.3]), g.v(V(x, h, z), N, u1, v0, 1.05, [wind, 0.35, 0.3])]; g.I.push(i[0], i[1], i[2], i[1], i[3], i[2]); } return g.build(); }
function flat(rect, s, y = 0, tilt = 0) { const g = new Geo(), [u0, v0, u1, v1] = rect, N = V(0, 1, 0), i = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => g.v(V(a * s, y + b * tilt, b * s), N, a < 0 ? u0 : u1, b < 0 ? v0 : v1, 1, [0, 0, 0])); g.I.push(i[0], i[2], i[1], i[1], i[2], i[3]); return g.build(); }

const M = new THREE.Matrix4(), QT = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), sph = new THREE.Sphere(), fr = new THREE.Frustum(), pm = new THREE.Matrix4();
/** One kind of tree. Every frame-set picks, per tree: near mesh, far mesh, impostor card, or nothing. */
class Species {
  constructor(make, items, mats, map) {
    this.items = items; this.lods = [make(0), make(1)]; this.h = this.lods[0].h; this.group = new THREE.Group();
    this.sets = this.lods.map(l => [new THREE.InstancedMesh(l.wood, mats.bark, items.length), new THREE.InstancedMesh(l.leaf, mats.leaf, items.length)]);
    for (const s of this.sets) for (const m of s) { m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.layers.enable(1); this.group.add(m); }
    items.forEach(t => { t.m = new THREE.Matrix4().compose(V(t.x, t.y, t.z), QT.setFromEuler(E.set(0, t.ry, 0)).clone(), S.setScalar(t.s)); t.r = this.h * t.s * 0.62; t.cy = t.y + this.h * t.s * 0.52; });
  }
}
export class Plants {
  constructor(renderer, atlas, tex, a2c) {
    this.group = new THREE.Group(); const mats = this.mats = { leaf: leafMaterial(atlas, { a2c }), bark: barkMaterial(tex.stone) }; const R = mulberry(77), nearRock = (x, z, k = 0.9) => ROCKS.some(r => Math.hypot(x - r[0], z - r[1]) < r[2] * k);
    const palms = [], trees = [], treesB = [], scatter = (n, test, f) => { for (let i = 0, k = 0; i < n * 30 && k < n; i++) { const a = R() * 6.283, d = 10 + R() * 40, x = Math.cos(a) * d, z = 1 + Math.sin(a) * d, s = shore(x, z); if (test(x, z, s, d)) { f(x, z, s, d); k++; } } };
    const T = (x, z, s, ry = R() * 6.28) => ({ x, z, y: ground(x, z), s, ry }), free = (arr, x, z, d) => !arr.some(t => Math.hypot(t.x - x, t.z - z) < d);
    palms.push(T(-10.8, -15.6, 1.1, 0.5), T(12.2, -13.2, 1.12, 3.5), T(-20.5, -3, 1.15, 0.4), T(20.5, -6, 1.2, 3.4), T(21, 6, 1.05, 2.9), T(-20.6, 8, 1.0, 0.2), T(-6.6, -20.6, 1.0, 1.2), T(15.4, -16.2, 0.95, 2.6));
    trees.push(T(-0.5, -24.6, 1.15), T(9.6, -25.4, 1.25)); treesB.push(T(16.4, -21, 1.1), T(-23.4, 1.5, 1.1), T(24, 1, 1.15));
    const all = () => [...palms, ...trees, ...treesB]; const okT = (x, z, s) => s > 1.6 && s < 24 && z < 17 && !(Math.abs(x) < 13 && z > 8) && free(all(), x, z, 3.6);
    const n = Q.low ? 0.6 : 1; scatter(14 * n, okT, (x, z) => palms.push(T(x, z, 0.8 + R() * 0.4))); scatter(16 * n, okT, (x, z) => trees.push(T(x, z, 0.85 + R() * 0.5))); scatter(14 * n, okT, (x, z) => treesB.push(T(x, z, 0.85 + R() * 0.5)));
    // Far forest on the hills: impostors in every shot
    const farT = [[], [], []]; for (let i = 0; i < 900; i++) { const a = R() * 6.283, d = 46 + R() * 90, x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 26 || shore(x, z) < 5) continue; farT[i % 3].push(T(x, z, 1.1 + R() * 0.8)); }
    this.species = [new Species(l => palm(5, l), [...palms, ...farT[0]], mats), new Species(l => fractalTree(11, l), [...trees, ...farT[1]], mats), new Species(l => fractalTree(34, l), [...treesB, ...farT[2]], mats)]; for (const s of this.species) this.group.add(s.group);
    // Two hero palms lean over the board so that their shadows drift across the plinth
    const proxy = new THREE.InstancedMesh(this.species[0].lods[1].leaf, mats.leaf, 2); proxy.customDepthMaterial = leafDepthMaterial(atlas); proxy.castShadow = true; proxy.frustumCulled = false; [[-15.2, 9.4, -12.6, 0.6, 1.2], [-16.8, 9.0, -1.6, 0.2, 1.15]].forEach(([x, y, z, r, s], i) => { M.compose(V(x, y - 7.4 * s, z), QT.setFromEuler(E.set(0, r, 0)), S.setScalar(s)); proxy.setMatrixAt(i, M); }); proxy.layers.set(3); this.shadowPalms = proxy; this.group.add(proxy);
    // Low plants, one instanced draw each
    const field = (geo, n, test, f, o = {}) => { const list = []; for (let i = 0; i < n * 40 && list.length < n; i++) { const a = R() * 6.283, d = 9.5 + Math.pow(R(), 0.8) * (o.far ?? 26), x = Math.cos(a) * d, z = 1 + Math.sin(a) * d; const s = shore(x, z); if (!test(x, z, s)) continue; list.push(f(x, z, s)); } const m = new THREE.InstancedMesh(geo, mats.leaf, Math.max(1, list.length)); list.forEach((q, i) => { M.compose(V(q[0], q[1], q[2]), QT.setFromEuler(E.set(q[5] ?? 0, q[3], q[6] ?? 0)), S.setScalar(q[4])); m.setMatrixAt(i, M); if (o.color) m.setColorAt(i, o.color(R)); }); m.count = list.length; m.receiveShadow = true; m.computeBoundingSphere(); if (o.mirror) m.layers.enable(1); m.userData.list = list; this.group.add(m); return m; };
    const q = Q.low ? 0.45 : 1, land = (lo, hi) => (x, z, s) => s > lo && s < hi && !nearRock(x, z, 0.7), up = (x, z) => ground(x, z), C = new THREE.Color();
    this.big = field(fan(LEAF.big, 9, 2.3, 0.72, 1.15, 1.6, 3), 110 * q, land(0.7, 11), (x, z) => [x, up(x, z), z, R() * 6.28, 0.6 + R() * 0.7], {});
    this.fern = field(fan(LEAF.fern, 11, 1.5, 0.5, 0.85, 1.5, 9), 170 * q, land(0.4, 12), (x, z) => [x, up(x, z) - 0.03, z, R() * 6.28, 0.6 + R() * 0.7]);
    this.grass = field(cross(LEAF.grass, 1.0, 0.85), 620 * q, (x, z, s) => s > 0.35 && s < 14 && fbm3(x * 0.3, 1, z * 0.3, 2) > -0.12, (x, z) => [x, up(x, z) - 0.05, z, R() * 6.28, 0.55 + R() * 0.7]);
    this.flower = field(flat(LEAF.flower, 0.2, 0.62, 0.12), 90 * q, land(0.6, 8), (x, z) => [x, up(x, z) + R() * 0.35, z, R() * 6.28, 0.8 + R() * 0.6, 0.5, 0], { color: r => C.setHSL([0.0, 0.09, 0.93][r() * 3 | 0], 0.3, 0.86) });
    const pads = []; this.lily = field(flat(LEAF.lily, 0.55), 44 * q, (x, z, s) => { const b = Math.max(Math.abs(x), Math.abs(z)); const ok = s < -0.8 && s > -6 && b > 11.4 && !nearRock(x, z, 1.1) && !(Math.abs(x - 5.2) < 4.5 && z < -12) && !(Math.abs(x) < 5.4 && z > 7 && z < 18) && fbm3(x * 0.17, 8, z * 0.17, 2) > 0.0 && free(pads, x, z, 0.95); if (ok) pads.push({ x, z }); return ok; }, (x, z) => [x, WATER_Y + 0.05, z, R() * 6.28, 0.65 + R() * 0.55]);
    this.lilyT = 0; this.impostors(renderer); this.pos = V(1e9, 0, 0); this.qPrev = new THREE.Quaternion();
  }
  /** Photographs each tree from 8 sides into one atlas. Distant trees are then one flat card each. */
  impostors(renderer) {
    const C = 256, N = 8, K = this.species.length; this.impRT = new THREE.WebGLRenderTarget(C * N, C * K, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 }); this.impK = K; const total = this.species.reduce((a, s) => a + s.items.length, 0);
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); this.iA = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4); this.iB = new THREE.InstancedBufferAttribute(new Float32Array(total * 2), 2); g.setAttribute('iA', this.iA); g.setAttribute('iB', this.iB); g.instanceCount = 0;
    this.imp = new THREE.Mesh(g, new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: { value: this.impRT.texture } }, vertexShader: `attribute vec4 iA;attribute vec2 iB;varying vec2 vUv;
        #include <common>
        #include <fog_pars_vertex>
        void main(){vec3 to=cameraPosition-iA.xyz;float a=atan(to.x,to.z);float f=mod(floor(a/6.28318*8.+.5)+8.,8.);vec3 s=normalize(vec3(to.z,0.,-to.x));vec3 p=iA.xyz+s*position.x*iA.w*(iB.y<0.?-1.:1.)+vec3(0.,(position.y+.46)*iA.w,0.);vUv=vec2((f+uv.x)/8.,(iB.x+uv.y)/${K}.);vec4 mvPosition=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`, fragmentShader: `uniform sampler2D t;varying vec2 vUv;
        #include <common>
        #include <fog_pars_fragment>
        void main(){vec4 c=texture2D(t,vUv);if(c.a<.35)discard;gl_FragColor=vec4(c.rgb/max(c.a,.35),1.);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` })); this.imp.frustumCulled = false; this.imp.layers.enable(1); this.imp.name = 'impostors'; this.group.add(this.imp);
  }
  photograph(renderer, lights, env) {
    const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.6; lights.forEach(l => s.add(l.clone())); const cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 100), C = 256, o = renderer.getRenderTarget(); renderer.setRenderTarget(this.impRT); renderer.setClearColor(0, 0); renderer.clear(); const ac = renderer.autoClear; renderer.autoClear = false;
    this.species.forEach((sp, k) => { const w = new THREE.Mesh(sp.lods[1].wood, this.mats.bark), l = new THREE.Mesh(sp.lods[1].leaf, this.mats.leaf); s.add(w, l); const D = sp.h * 1.3; cam.left = -D / 2; cam.right = D / 2; cam.top = D / 2; cam.bottom = -D / 2; cam.updateProjectionMatrix();
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28318, y = 0.46 * D; cam.position.set(Math.sin(a) * 40, y, Math.cos(a) * 40); cam.lookAt(0, y, 0); cam.updateMatrixWorld(); this.impRT.viewport.set(i * C, k * C, C, C); this.impRT.scissor.set(i * C, k * C, C, C); this.impRT.scissorTest = true; renderer.setRenderTarget(this.impRT); renderer.render(s, cam); } s.remove(w, l); });
    this.impRT.scissorTest = false; this.impRT.viewport.set(0, 0, C * 8, C * this.impK); renderer.setRenderTarget(o); renderer.autoClear = ac;
  }
  /** Per-tree frustum culling, level of detail and impostors. Runs only when the camera has moved. */
  update(camera, force) {
    if (!force && camera.position.distanceToSquared(this.pos) < 0.6 && Math.abs(camera.quaternion.dot(this.qPrev)) > 0.99985) return; this.pos.copy(camera.position); this.qPrev.copy(camera.quaternion);
    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm); let ni = 0; const px = 1 / Math.tan(camera.fov * Math.PI / 360); this.stats = [0, 0, 0, 0];
    this.species.forEach((sp, k) => { const n = [0, 0]; for (const t of sp.items) { sph.center.set(t.x, t.cy, t.z); sph.radius = t.r * 1.35; if (!fr.intersectsSphere(sph)) { this.stats[3]++; continue; } const d = Math.hypot(t.x - camera.position.x, t.cy - camera.position.y, t.z - camera.position.z), size = t.r / d * px; const l = size > (Q.low ? 0.4 : Q.tier === 'medium' ? 0.33 : 0.27) ? 0 : size > (Q.low ? 0.15 : 0.11) ? 1 : 2; this.stats[l]++;
        if (l < 2) { for (const m of sp.sets[l]) m.setMatrixAt(n[l], t.m); n[l]++; } else { this.iA.setXYZW(ni, t.x, t.y, t.z, sp.h * 1.3 * t.s); this.iB.setXY(ni, k, t.ry > 3.1 ? -1 : 1); ni++; } }
      sp.sets.forEach((s, i) => s.forEach(m => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; })); });
    this.imp.geometry.instanceCount = ni; this.imp.visible = ni > 0; this.iA.needsUpdate = this.iB.needsUpdate = true;
  }
  float(t) { if ((this.lilyT = (this.lilyT + 1) % 2)) return; const l = this.lily.userData.list; l.forEach((q, i) => { M.compose(S.set(q[0], WATER_Y + 0.045 + waveAt(q[0], q[2], t) * 1.1, q[2]), QT.setFromEuler(E.set(Math.sin(t * 0.8 + i) * 0.03, q[3] + Math.sin(t * 0.3 + i) * 0.1, Math.cos(t * 0.7 + i) * 0.03)), S2.setScalar(q[4])); this.lily.setMatrixAt(i, M); }); this.lily.instanceMatrix.needsUpdate = true; }
}
const S2 = new THREE.Vector3();
