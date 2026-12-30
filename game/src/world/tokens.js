import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, propMaterial, aoUp } from './materials.js';
import { PLAYER_COLORS } from './shared.js';

const V = (x, y) => new THREE.Vector2(x, y), BR = '#d09a44', W = '#ffffff', INK = '#1a120c';
const sph = (a = 14, b = 10) => new THREE.SphereGeometry(1, a, b);
const lathe = (p, n = 20) => new THREE.LatheGeometry(p.map(q => V(...q)), n);
const T = { c: W, t: 1, ro: 0.26 }; // enamel in the player's colour
/** Shared round stand: brass rim with an enamel band. It makes the owner clear for every token style. */
function stand(k) {
  k.add(lathe([[0, 0], [0.4, 0], [0.42, 0.03], [0.4, 0.075], [0.36, 0.09]]), { c: BR, m: 1, ro: 0.28, ao: aoUp(-0.03, 0.09, 0.4) });
  k.add(lathe([[0.375, 0.08], [0.385, 0.13], [0.35, 0.19], [0.24, 0.21], [0, 0.21]]), T);
}
const eyes = (k, x, y, z, r) => { for (const s of [-1, 1]) { k.add(sph(12, 8), { p: [s * x, y, z], s: r, c: '#fffaf0', ro: 0.15 }); k.add(sph(10, 7), { p: [s * (x + r * 0.12), y + r * 0.1, z + r * 0.45], s: r * 0.68, c: INK, ro: 0.08 }); k.add(sph(6, 5), { p: [s * x + r * 0.25, y + r * 0.42, z + r * 0.98], s: r * 0.2, c: '#ffffff', ro: 0.2, e: 0.7 }); } };

export const TOKENS = {
  lantern: { name: 'Lantern', build(k) {
    stand(k);
    k.add(lathe([[0.27, 0.2], [0.3, 0.25], [0.24, 0.34], [0.155, 0.5], [0.135, 0.62], [0.2, 0.68], [0.24, 0.72]]), { ...T, ao: aoUp(0.1, 0.45, 0.55) });
    k.add(lathe([[0.24, 0.7], [0.285, 0.735], [0.285, 0.775], [0.2, 0.8]]), { c: BR, m: 1, ro: 0.22 });
    k.add(lathe([[0.17, 0.79], [0.225, 0.86], [0.245, 0.96], [0.225, 1.07], [0.16, 1.15]], 20), { c: '#fff1d8', t: 0.72, ro: 0.12, e: 2.1 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const g = new THREE.TorusGeometry(0.2, 0.017, 4, 7, 2.3); g.rotateZ(-1.15); g.translate(0.055, 0.97, 0); k.add(g, { r: [0, a, 0], c: BR, m: 1, ro: 0.25 }); }
    k.add(lathe([[0.25, 1.15], [0.27, 1.17], [0.17, 1.26], [0.08, 1.3]]), T); k.add(lathe([[0.265, 1.12], [0.295, 1.14], [0.28, 1.17], [0.24, 1.17]]), { c: BR, m: 1, ro: 0.22 }); k.add(lathe([[0.09, 1.29], [0.07, 1.32], [0.05, 1.35], [0, 1.36]], 10), { c: BR, m: 1, ro: 0.22 });
    k.add(new THREE.TorusGeometry(0.065, 0.02, 6, 16), { p: [0, 1.4, 0], c: BR, m: 1, ro: 0.22 });
  } },
  turtle: { name: 'Turtle', build(k) {
    stand(k); const skin = '#a9c46a';
    k.add(new THREE.SphereGeometry(0.4, 22, 12, 0, 6.3, 0, 1.6), { p: [0, 0.4, -0.04], s: [1, 0.92, 1.08], ...T });
    for (const [x, y, z, r] of [[0, 0.76, -0.04, 0.13], ...[0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * 1.047) * 0.25, 0.65, Math.sin(i * 1.047) * 0.27 - 0.04, 0.1])]) k.add(new THREE.CylinderGeometry(r, r * 1.15, 0.05, 6), { p: [x, y, z], r: [(z + 0.04) * 1.9, 0, -x * 2], c: BR, m: 1, ro: 0.3 });
    k.add(new THREE.TorusGeometry(0.4, 0.045, 8, 26), { p: [0, 0.4, -0.04], r: [Math.PI / 2, 0, 0], s: [1, 1.08, 1], c: '#f3e3b0', ro: 0.5 });
    k.add(sph(), { p: [0, 0.36, -0.02], s: [0.36, 0.13, 0.38], c: '#e9dba2', ro: 0.6 });
    for (const x of [-1, 1]) for (const z of [-0.26, 0.24]) k.add(sph(12, 8), { p: [x * 0.29, 0.27, z], s: [0.12, 0.13, 0.13], c: skin });
    k.add(sph(), { p: [0, 0.62, 0.42], s: [0.19, 0.18, 0.19], c: skin }); k.add(sph(), { p: [0, 0.46, 0.35], s: [0.11, 0.16, 0.12], c: skin }); eyes(k, 0.1, 0.67, 0.55, 0.062);
  } },
  toucan: { name: 'Toucan', build(k) {
    stand(k);
    k.add(sph(), { p: [0, 0.58, -0.04], s: [0.28, 0.38, 0.28], c: '#1d1a20', ro: 0.35 }); k.add(sph(), { p: [0, 0.6, 0.08], s: [0.21, 0.28, 0.2], c: W, t: 1, ro: 0.4 });
    k.add(sph(), { p: [0, 1.0, 0.02], s: [0.215, 0.205, 0.22], c: '#1d1a20', ro: 0.35 }); k.add(sph(), { p: [0, 0.96, 0.1], s: [0.17, 0.15, 0.16], c: '#fff3d6' });
    const b = lathe([[0, 0], [0.115, 0.02], [0.12, 0.16], [0.09, 0.32], [0.035, 0.43], [0, 0.45]], 14); k.add(b, { p: [0, 1.01, 0.18], r: [1.75, 0, 0], s: [0.75, 1, 1.05], c: '#ff9226', ro: 0.18 }); k.add(sph(10, 8), { p: [0, 0.94, 0.61], s: [0.045, 0.06, 0.06], c: INK, ro: 0.2 });
    eyes(k, 0.13, 1.05, 0.14, 0.058);
    for (const x of [-1, 1]) { k.add(sph(), { p: [x * 0.26, 0.58, -0.08], r: [0.25, 0, x * 0.18], s: [0.075, 0.29, 0.19], ...T }); k.add(sph(8, 6), { p: [x * 0.11, 0.23, 0.12], s: [0.07, 0.045, 0.12], c: '#ff9226' }); }
    k.add(new RoundedBoxGeometry(0.2, 0.06, 0.34, 2, 0.028), { p: [0, 0.34, -0.36], r: [-0.5, 0, 0], c: '#1d1a20', ro: 0.4 });
  } },
  frog: { name: 'Frog', build(k) {
    stand(k);
    k.add(sph(), { p: [0, 0.46, 0], s: [0.33, 0.27, 0.32], ...T }); k.add(sph(), { p: [0, 0.4, 0.12], s: [0.26, 0.19, 0.23], c: '#fff0c0', ro: 0.4 });
    k.add(sph(), { p: [0, 0.76, 0.07], s: [0.33, 0.21, 0.28], ...T }); k.add(sph(), { p: [0, 0.7, 0.12], s: [0.29, 0.125, 0.25], c: '#fff0c0', ro: 0.4 });
    const sm = new THREE.TorusGeometry(0.17, 0.014, 5, 18, 2.2); sm.rotateZ(Math.PI + 0.47); k.add(sm, { p: [0, 0.81, 0.325], r: [-0.15, 0, 0], c: '#5b2a1a' });
    for (const x of [-1, 1]) { k.add(sph(), { p: [x * 0.19, 0.93, 0.08], s: 0.115, ...T }); k.add(sph(), { p: [x * 0.3, 0.32, -0.02], r: [0.3, 0, x * 0.3], s: [0.12, 0.14, 0.23], ...T }); k.add(sph(8, 6), { p: [x * 0.22, 0.25, 0.27], s: [0.1, 0.045, 0.09], c: '#ffb03a' }); }
    eyes(k, 0.19, 0.95, 0.15, 0.082);
  } },
  crab: { name: 'Crab', build(k) {
    stand(k);
    k.add(sph(), { p: [0, 0.48, 0], s: [0.4, 0.25, 0.3], ...T }); k.add(sph(), { p: [0, 0.4, 0.06], s: [0.32, 0.16, 0.26], c: '#ffe6bd', ro: 0.4 });
    for (const x of [-1, 1]) {
      for (let i = 0; i < 3; i++) k.add(new THREE.CapsuleGeometry(0.04, 0.18, 3, 8), { p: [x * 0.37, 0.31, -0.18 + i * 0.16], r: [0, 0, x * 0.75], ...T });
      k.add(new THREE.CapsuleGeometry(0.052, 0.16, 3, 8), { p: [x * 0.38, 0.62, 0.16], r: [0.4, 0, -x * 0.6], ...T });
      k.add(sph(), { p: [x * 0.46, 0.83, 0.22], r: [0, 0, -x * 0.25], s: [0.13, 0.18, 0.1], ...T }); k.add(new THREE.ConeGeometry(0.06, 0.22, 8), { p: [x * 0.38, 0.99, 0.22], r: [0, 0, x * 0.1], c: '#ffe6bd' }); k.add(new THREE.ConeGeometry(0.06, 0.2, 8), { p: [x * 0.54, 0.97, 0.22], r: [0, 0, -x * 0.35], c: '#ffe6bd' });
      k.add(new THREE.CapsuleGeometry(0.028, 0.14, 3, 6), { p: [x * 0.12, 0.76, 0.16], ...T });
    }
    eyes(k, 0.12, 0.89, 0.18, 0.082); const sm = new THREE.TorusGeometry(0.1, 0.014, 5, 14, 2.2); sm.rotateZ(Math.PI + 0.47); k.add(sm, { p: [0, 0.6, 0.31], c: '#5b2a1a' });
  } },
  otter: { name: 'Otter', build(k) {
    stand(k); const f = '#7a4a2a', l = '#e8c79a';
    k.add(sph(), { p: [0, 0.52, -0.02], s: [0.25, 0.36, 0.25], c: f, ro: 0.75 }); k.add(sph(), { p: [0, 0.5, 0.08], s: [0.18, 0.29, 0.19], c: l, ro: 0.75 });
    k.add(sph(), { p: [0, 0.98, 0.02], s: [0.24, 0.21, 0.22], c: f, ro: 0.75 }); k.add(sph(), { p: [0, 0.92, 0.15], s: [0.15, 0.105, 0.12], c: l, ro: 0.7 }); k.add(sph(10, 8), { p: [0, 0.97, 0.265], s: [0.052, 0.038, 0.035], c: INK, ro: 0.2 }); eyes(k, 0.115, 1.04, 0.18, 0.05);
    for (const x of [-1, 1]) { k.add(sph(10, 8), { p: [x * 0.19, 1.13, -0.03], s: [0.065, 0.065, 0.04], c: f, ro: 0.75 }); k.add(new THREE.CapsuleGeometry(0.06, 0.17, 3, 8), { p: [x * 0.2, 0.58, 0.15], r: [-0.9, 0, x * 0.5], c: f, ro: 0.75 }); k.add(sph(8, 6), { p: [x * 0.13, 0.25, 0.14], s: [0.09, 0.06, 0.14], c: f, ro: 0.75 }); }
    k.add(new THREE.CapsuleGeometry(0.08, 0.3, 3, 8), { p: [0, 0.32, -0.33], r: [0.95, 0, 0], c: f, ro: 0.75 });
    k.add(new THREE.TorusGeometry(0.19, 0.055, 8, 22), { p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0], ...T }); k.add(new RoundedBoxGeometry(0.1, 0.26, 0.045, 2, 0.02), { p: [0.11, 0.67, 0.2], r: [-0.12, 0, 0.25], ...T });
  } },
};
const geos = {};
export function tokenGeometry(id) { if (!geos[id]) { const k = new Kit(); (TOKENS[id] ?? TOKENS.lantern).build(k); geos[id] = k.build(); geos[id].userData.shared = true; } return geos[id]; }

/** All sixteen tokens. Each style in play is one draw call, whatever the number of tokens. */
export class TokenSet {
  constructor(parent) { this.parent = parent; this.meshes = []; this.list = []; this.mat = propMaterial({ tinted: true, wear: 0.3 }); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.sv = new THREE.Vector3(); }
  /** seats: [null | skinId] x 4 */
  setup(seats) {
    for (const m of this.meshes) { this.parent.remove(m); m.geometry.dispose(); m.dispose(); }
    this.meshes = []; this.list = []; const by = {};
    seats.forEach((skin, s) => { if (skin) (by[TOKENS[skin] ? skin : 'lantern'] ??= []).push(s); });
    for (const [skin, ss] of Object.entries(by)) {
      const g = tokenGeometry(skin).clone(), n = ss.length * 4, tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aTint', tint);
      const mesh = new THREE.InstancedMesh(g, this.mat, n); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.layers.enable(1); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.parent.add(mesh); this.meshes.push(mesh);
      ss.forEach((s, a) => { for (let t = 0; t < 4; t++) this.list[s * 4 + t] = { seat: s, tok: t, mesh, i: a * 4 + t, x: 0, y: 0, z: 0, ry: 0, rx: 0, s: 1, sq: 1, glow: 1, vis: true, color: new THREE.Color(PLAYER_COLORS[s]), tint }; });
    }
  }
  get(seat, tok) { return this.list[seat * 4 + tok]; }
  each(f) { for (const t of this.list) if (t) f(t); }
  sync() {
    this.each(t => {
      this.e.set(t.rx, t.ry, 0); this.q.setFromEuler(this.e); const s = t.vis ? t.s * 1.08 : 1e-4, w = 1 / Math.sqrt(t.sq);
      this.m.compose(this.sv.set(t.x, t.y, t.z), this.q, new_v.set(s * w, s * t.sq, s * w)); t.mesh.setMatrixAt(t.i, this.m); t.tint.setXYZW(t.i, t.color.r, t.color.g, t.color.b, t.glow);
    });
    for (const m of this.meshes) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; }
  }
}
const new_v = new THREE.Vector3();
