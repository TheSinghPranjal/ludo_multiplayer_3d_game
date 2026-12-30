import * as THREE from 'three';
import { smooth, mix } from './shared.js';
import { TRAY } from './dice.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180;
/** Finds the distance and target that fit the board, the far tokens and the tray between the on-screen panels. */
export function solveFraming(aspect, pitch, fovDeg, top, bottom, side = 0.95) {
  const f = fovDeg * RAD, t = Math.tan(f / 2), sp = Math.sin(pitch), cp = Math.cos(pitch), pts = [];
  for (const s of [-1, 1]) pts.push([s * 8.3, 0, -8.3], [s * 8.3, 0, 8.3], [s * 7, 1.5, -7.2], [s * 3.9, TRAY.y + 1.2, TRAY.z + 3.6]);
  const at = (p, D, tz) => { const y = p[1] - D * sp, z = p[2] - tz - D * cp, d = -(y * sp + z * cp); return [p[0] / (d * t * aspect), (y * cp - z * sp) / (d * t)]; };
  const ok = D => { let lo = -25, hi = 35, tz = 0; for (let i = 0; i < 34; i++) { tz = (lo + hi) / 2; let a = -9, b = 9; for (const p of pts) { const y = at(p, D, tz)[1]; a = Math.max(a, y); b = Math.min(b, y); } if (a - top > bottom - b) hi = tz; else lo = tz; } for (const p of pts) { const q = at(p, D, tz); if (Math.abs(q[0]) > side || q[1] > top + 1e-3 || q[1] < bottom - 1e-3) return null; } return tz; };
  let lo = 15, hi = 260; for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; if (ok(m) !== null) hi = m; else lo = m; } return { D: hi, tz: ok(hi) ?? 4 };
}
export class CameraRig {
  constructor(camera) { this.c = camera; this.mode = 'home'; this.yaw = 0; this.pitch = 60; this.zoom = 1; this.ty = 0; this.tp = 60; this.tz = 1; this.safe = [0.66, -0.66]; this.w = 1; this.h = 1; this.fit = { D: 60, tz: 5 }; this.key = ''; this.shake = 0; this.push = 0; this.pushT = 0; this.t = 0; this.pos = V(9, 3, 26); this.tar = V(0, 0, 0); this.fovT = 35; this.blend = 1; this.p0 = V(); this.t0 = V(); this.f0 = 35; this.dur = 1; this.calm = false; this.top = false; this.look = { sun: 0, focus: 24, range: 40, dof: 0 }; }
  size(w, h, safe) { this.w = w; this.h = h; if (safe) this.safe = safe; this.key = ''; }
  setMode(m, dur = 1.6) { if (m === this.mode) return; this.p0.copy(this.pos); this.t0.copy(this.tar); this.f0 = this.c.fov; this.mode = m; this.blend = 0; this.dur = this.calm ? 0.01 : dur; this.t = 0; }
  orbit(dx, dy) { this.ty = Math.max(-0.62, Math.min(0.62, this.ty - dx * 0.005)); this.tp = Math.max(40, Math.min(80, this.tp + dy * 0.16)); this.top = false; }
  pinch(k) { this.tz = Math.max(1, Math.min(1.8, this.tz * k)); }
  reset() { this.ty = 0; this.tp = 60; this.tz = 1; this.top = false; }
  toggleTop() { this.top = !this.top; this.ty = 0; this.tz = 1; this.tp = this.top ? 80 : 60; return this.top; }
  play(P, T) { const p = this.pitch * RAD, k = `${this.w},${this.h},${this.pitch.toFixed(1)},${this.safe}`; if (k !== this.key) { this.key = k; this.fit = solveFraming(this.w / this.h, p, 35, this.safe[0], this.safe[1]); } const D = this.fit.D / this.zoom * (1 - 0.045 * this.push); T.set(0, 0, mix(this.fit.tz, 1.5, smooth(1, 1.8, this.zoom))); P.set(Math.sin(this.yaw) * Math.cos(p) * D, Math.sin(p) * D, T.z + Math.cos(this.yaw) * Math.cos(p) * D); return 35; }
  /** Opening: from the canopy, past a lantern, low over the water, then up and over the board. */
  intro(P, T, s) {
    const wide = this.w > this.h; const K = [[-15.5, 10.5, -9.5, -26, 7.5, -32], [-15.2, 7.4, -6.5, -8, 3.4, -20], [-13.5, 1.6, 3.5, 1, 0.6, -5], [-7.5, 0.6, 17.5, 0.5, 0.2, 0], [0, 7, 27, 0, 0, 1]], n = K.length; const pp = V(), tt = V(); this.play(pp, tt); K.push([pp.x, pp.y, pp.z, tt.x, tt.y, tt.z]);
    const x = Math.min(n - 1e-4, s * n), i = Math.floor(x), u = x - i, g = j => K[Math.max(0, Math.min(n, j))]; const cr = c => { const a = g(i - 1)[c], b = g(i)[c], d = g(i + 1)[c], e = g(i + 2)[c]; return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u); }; P.set(cr(0), cr(1), cr(2)); T.set(cr(3), cr(4), cr(5)); return mix(wide ? 46 : 62, 35, smooth(0.62, 1, s));
  }
  update(dt) {
    const e = 1 - Math.exp(-dt * 7); this.yaw += (this.ty - this.yaw) * e; this.pitch += (this.tp - this.pitch) * e; if (Math.abs(this.tp - this.pitch) < 0.03) this.pitch = this.tp; this.zoom += (this.tz - this.zoom) * e; this.push += (this.pushT - this.push) * (1 - Math.exp(-dt * 5)); this.t += dt; const P = V(), T = V(), wide = this.w > this.h * 0.95; let fov = 35, L = this.look, sun = 0, dof = 0, focus = 40, range = 60;
    if (this.mode === 'play') fov = this.play(P, T);
    else if (this.mode === 'intro') { const s = Math.min(1, this.t / this.introDur), q = s * s * (3 - 2 * s) * 0.55 + s * 0.45; fov = this.intro(P, T, Math.min(1, q)); sun = 1 - smooth(0.5, 0.95, s); dof = 0.7 * (1 - smooth(0.45, 0.7, s)); focus = mix(9, 22, smooth(0.1, 0.5, s)); range = 34; if (s >= 1) { this.mode = 'play'; this.blend = 1; this.onIntro?.(); this.onIntro = null; } }
    else if (this.mode === 'home') { const a = 0.42 + Math.sin(this.t * 0.07) * 0.2, d = wide ? 27 : 35; P.set(Math.sin(a) * d + (wide ? 2 : 0), 5.2 + Math.sin(this.t * 0.11) * 0.7, Math.cos(a) * d); T.set(wide ? -5.5 : -1, wide ? 1.4 : 4.6, -4); fov = wide ? 38 : 50; sun = 1; dof = 0.55; focus = d - 1; range = 52; }
    else if (this.mode === 'shelf') { const a = 0.25 + Math.sin(this.t * 0.2) * 0.12; P.set(Math.sin(a) * 9.5, 1.6, TRAY.z + Math.cos(a) * 9.5); T.set(0, wide ? 0.5 : -0.9, TRAY.z); fov = wide ? 36 : 44; sun = 0.7; dof = 0.9; focus = 9; range = 14; }
    else if (this.mode === 'win') { const a = -0.95 + 0.42 * Math.sin(this.t * 0.22), d = wide ? 21 : 28; P.set(Math.sin(a) * d, 7.4 + 1.6 * Math.sin(this.t * 0.2), Math.cos(a) * d); T.set(0, wide ? 0.4 : 1.6, 0); fov = wide ? 40 : 47; sun = 1; dof = 0.45; focus = d; range = 40; }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.dur); const k = smooth(0, 1, this.blend); P.lerpVectors(this.p0, P, k); T.lerpVectors(this.t0, T, k); fov = mix(this.f0, fov, k); }
    this.pos.copy(P); this.tar.copy(T); const k2 = 1 - Math.exp(-dt * 3); L.sun += (sun - L.sun) * (this.mode === 'intro' ? 1 : k2); L.dof += (dof - L.dof) * k2; L.focus += (focus - L.focus) * k2; L.range += (range - L.range) * k2;
    if (this.shake > 0.001 && !this.calm) { const s = this.shake * 0.35; P.x += Math.sin(this.t * 61) * s; P.y += Math.sin(this.t * 73) * s; P.z += Math.sin(this.t * 53) * s; } this.shake *= Math.exp(-dt * 7);
    this.c.position.copy(P); this.c.lookAt(T); if (Math.abs(this.c.fov - fov) > 1e-3 || this.c.aspect !== this.w / this.h) { this.c.fov = fov; this.c.aspect = this.w / this.h; } const near = Math.max(0.3, Math.min(8, P.length() * 0.09)); this.c.near = near; this.c.far = 700; this.c.updateProjectionMatrix(); this.c.updateMatrixWorld();
  }
}
