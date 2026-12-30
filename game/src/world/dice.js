import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, propMaterial, woodMaterial, aoUp } from './materials.js';
import throws from './throws.json';

export const TRAY = { x: 0, y: -0.75, z: 12.2, r: 3.2 };
export const DICE = {
  ivory: { name: 'Ivory', c: '#f4ead2', p: '#2b1d12', ro: 0.28 },
  teak: { name: 'Teak', c: '#8a4b22', p: '#ffe2a6', ro: 0.38 },
  jade: { name: 'Jade', c: '#2f9c77', p: '#fff3cf', ro: 0.14 },
  coral: { name: 'Coral', c: '#ef6a4d', p: '#fff6e0', ro: 0.24 },
  brass: { name: 'Brass', c: '#d8a24a', p: '#2b1206', ro: 0.24, m: 1 },
  ember: { name: 'Ember', c: '#241615', p: '#ff9a3a', ro: 0.35, e: 3.2 },
};
// Which value sits on each local axis: +x, -x, +y, -y, +z, -z. Opposite faces add up to 7.
export const FACES = [3, 4, 1, 6, 2, 5];
const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new THREE.Vector3(...a));
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
export function dieGeometry(id = 'ivory') {
  const d = DICE[id] ?? DICE.ivory, k = new Kit(); k.add(new RoundedBoxGeometry(2, 2, 2, 5, 0.26), { c: d.c, ro: d.ro, m: d.m ?? 0 });
  AX.forEach((n, f) => { const u = new THREE.Vector3(n.y, n.z, n.x), v = n.clone().cross(u), v0 = FACES[f], r = v0 === 1 ? 0.27 : 0.185;
    for (const [a, b] of PIPS[v0]) { const g = new THREE.SphereGeometry(r, 16, 8, 0, 6.2832, 0, 0.7); g.translate(0, -r * Math.cos(0.7) + 0.004, 0); g.scale(1.55, 0.35, 1.55);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AX[2], n)); k.add(g, { p: n.clone().addScaledVector(u, a * 0.5).addScaledVector(v, b * 0.5).toArray(), c: d.p, ro: 0.3, e: d.e ?? 0 }); } });
  return k.build();
}
export function buildTray(tex) {
  const w = new Kit(), k = new Kit(), g = new THREE.Group(), L = p => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 56);
  w.add(L([[0, 0], [2.5, 0], [2.95, 0.16], [3.35, 0.75], [3.55, 1.35], [3.7, 1.42], [3.85, 1.35], [3.8, 0.9], [3.4, 0.05], [2.7, -0.4], [0, -0.5]]), { c: '#ffffff', ao: (x, y, z) => { const r = Math.hypot(x, z); return r < 3.5 ? 0.5 + 0.5 * Math.min(1, y / 1.3 + (2.9 - Math.min(2.9, r)) * 0.25) : 0.75; } });
  k.add(new THREE.TorusGeometry(3.72, 0.075, 10, 64), { p: [0, 1.4, 0], r: [Math.PI / 2, 0, 0], c: '#cf9a45', m: 1, ro: 0.25 }); k.add(new THREE.TorusGeometry(2.0, 0.03, 6, 64), { p: [0, 0.01, 0], r: [Math.PI / 2, 0, 0], c: '#cf9a45', m: 1, ro: 0.3 });
  const a = new THREE.Mesh(w.build(), woodMaterial(tex.wood, { scale: 0.2, rough: 0.8, tint: '#ffcf9c' })), b = new THREE.Mesh(k.build(), propMaterial()); a.receiveShadow = true; b.receiveShadow = true; a.castShadow = true; g.add(a, b); g.position.set(TRAY.x, TRAY.y, TRAY.z); return g;
}

/** Plays a recorded physics throw and turns the die inside it so the engine's value always lands on top. */
export class Die {
  constructor(parent) { this.pivot = new THREE.Group(); this.skin = 'ivory'; this.mesh = new THREE.Mesh(dieGeometry('ivory'), propMaterial({ wear: 0.18 })); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.layers.enable(1); this.pivot.add(this.mesh); parent.add(this.pivot); this.last = -1; this.clip = null; this.yaw = 0; this.qa = new THREE.Quaternion(); this.qb = new THREE.Quaternion(); this.qy = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.rest(6); }
  setSkin(id) { if (id === this.skin || !DICE[id]) return; this.skin = id; this.mesh.geometry.dispose(); this.mesh.geometry = dieGeometry(id); }
  /** Rotation that brings the face showing `value` to the local axis that ends on top. */
  align(value, upAxis, spin = 0) { const from = AX[FACES.indexOf(value)], to = AX[upAxis]; const q = new THREE.Quaternion().setFromUnitVectors(from, to); if (from.dot(to) < -0.5) q.setFromAxisAngle(Math.abs(from.x) > 0.5 ? AX[2] : AX[0], Math.PI); return new THREE.Quaternion().setFromAxisAngle(to, spin * Math.PI / 2).multiply(q); }
  rest(value) { this.pivot.position.set(TRAY.x, TRAY.y + 1, TRAY.z); this.pivot.quaternion.set(0, 0.2, 0, 0.98).normalize(); this.mesh.quaternion.copy(this.align(value, 2)); }
  start(value, yaw = 0, pick = Math.random()) { let i = Math.floor(pick * throws.length) % throws.length; if (i === this.last) i = (i + 1) % throws.length; this.last = i; this.clip = throws[i]; this.yaw = yaw; this.qy.setFromAxisAngle(AX[2], yaw); this.mesh.quaternion.copy(this.align(value, this.clip.up, Math.floor(pick * 977) % 4)); return { seconds: this.clip.f.length / 60, hits: this.clip.hits }; }
  sample(t) { const f = this.clip.f, x = Math.min(f.length - 1.001, Math.max(0, t * 60)), i = Math.floor(x), k = x - i, a = f[i], b = f[i + 1];
    this.v.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k).multiplyScalar(0.001).applyQuaternion(this.qy); this.pivot.position.set(TRAY.x + this.v.x, TRAY.y + this.v.y, TRAY.z + this.v.z);
    this.qa.set(a[3], a[4], a[5], a[6]).normalize(); this.qb.set(b[3], b[4], b[5], b[6]).normalize(); this.pivot.quaternion.copy(this.qa.slerp(this.qb, k)).premultiply(this.qy); }
  topValue() { this.pivot.updateMatrixWorld(true); this.mesh.getWorldQuaternion(this.qa); let best = 0, v = -2; AX.forEach((n, i) => { const y = this.v.copy(n).applyQuaternion(this.qa).y; if (y > v) { v = y; best = FACES[i]; } }); return [best, v]; }
}
export const THROW_COUNT = throws.length;
