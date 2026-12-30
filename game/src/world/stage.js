import * as THREE from 'three';
import { G, Q, WATER_Y, PLAYER_COLORS, smooth, mix } from './shared.js';
import { bakeSet, leafAtlas, glowTexture } from './textures.js';
import { buildBoard, Markers } from './board.js';
import { TokenSet } from './tokens.js';
import { Die, buildTray, TRAY } from './dice.js';
import { buildLagoon } from './lagoon.js';
import { Water, buildWaterfall, waveAt } from './water.js';
import { buildSky, environment } from './sky.js';
import { Plants } from './plants.js';
import { Lanterns } from './lanterns.js';
import { Ambient, Bursts, Shocks, lightShafts } from './fx.js';
import { Post } from './post.js';
import { CameraRig } from './camera.js';
import { cellXZ, BASE, FINISH, HOME0 } from '../engine/board.js';

export const TIERS = {
  low: { tex: 512, px: 1.1, msaa: 0, ao: false, bloom: false, post: false, mirror: 0, shadow: 1024, lights: 0, amb: 45 },
  medium: { tex: 512, px: 1.5, msaa: 0, ao: false, bloom: true, post: true, mirror: 0.35, shadow: 1024, lights: 2, amb: 120 },
  high: { tex: 1024, px: 2, msaa: 4, ao: true, bloom: true, post: true, mirror: 0.5, shadow: 2048, lights: 4, amb: 230 },
};
const wait = ms => new Promise(r => setTimeout(r, ms)), DECK = 0.02, SOCKET = 0.13;
const easeOut = x => 1 - (1 - x) ** 3;

export class Stage {
  constructor(canvas, tier) {
    this.tier = tier; this.T = TIERS[tier]; Q.tier = tier; Q.low = tier === 'low'; Q.tex = this.T.tex;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: !this.T.post, powerPreference: 'high-performance', alpha: false, stencil: false }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0x000000, 0); r.info.autoReset = false; if (!this.T.post) { r.toneMapping = THREE.CustomToneMapping; }
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0xffb070, 0.004); this.scene.fog.color.setRGB(0.66, 0.38, 0.22); this.camera = new THREE.PerspectiveCamera(35, 1, 0.5, 700); this.camera.layers.enable(0); this.rig = new CameraRig(this.camera); this.speed = 1; this.anims = []; this.time = 0; this.scale = 1; this.frame = { calls: 0, tris: 0 }; this.boardYaw = 0; this.look = { bloom: 0.085, dof: 0, focus: 40, range: 50, exposure: 1.02, fade: 1, warm: 0 }; this.fadeT = 0; this.sunUp = 0; this.busyIdle = true;
  }
  async load(onProgress) {
    const step = async (p, f) => { await wait(0); const o = f(); onProgress(p); return o; }, r = this.r, S = this.scene, T = this.T; const tex = this.tex = {};
    for (const [i, k] of ['stone', 'moss', 'sand', 'wood', 'ripple'].entries()) await step(0.04 + i * 0.03, () => (tex[k] = bakeSet(r, k, k === 'sand' || k === 'ripple' ? 512 : T.tex)));
    this.sky = await step(0.2, buildSky); S.add(this.sky); this.setSun(0.35); this.env = await step(0.26, () => environment(r, this.sky)); S.environment = this.env; S.environmentIntensity = 0.62;
    this.sun = new THREE.DirectionalLight(0xffc58a, 5.2); this.sun.castShadow = true; const sh = this.sun.shadow; sh.mapSize.set(T.shadow, T.shadow); Object.assign(sh.camera, { left: -16, right: 16, top: 17, bottom: -17, near: 5, far: 75 }); sh.bias = -0.0006; sh.normalBias = 0.05; sh.radius = Q.low ? 1.5 : 2.6; sh.camera.layers.enable(3); this.sun.layers.enable(1); S.add(this.sun, this.sun.target);
    this.fill = new THREE.HemisphereLight(0x7fb4c8, 0x9a6238, 0.55); this.fill.layers.enable(1); S.add(this.fill); this.setSun(0);
    this.lagoon = await step(0.46, () => buildLagoon(tex)); S.add(this.lagoon); this.water = await step(0.56, () => new Water(tex, this.sky)); S.add(this.water.mesh); this.fall = buildWaterfall(); S.add(this.fall);
    this.table = new THREE.Group(); S.add(this.table); this.board = await step(0.62, () => buildBoard(tex)); this.table.add(this.board); this.board.children[1].layers.enable(1); this.tray = buildTray(tex); this.tray.children.forEach(m => m.layers.enable(1)); S.add(this.tray); this.tokens = new TokenSet(this.table); this.die = new Die(S); this.markers = new Markers(); this.table.add(this.markers.mesh, this.markers.arrows);
    const glow = glowTexture(); this.lanterns = await step(0.7, () => new Lanterns(glow, T.lights)); S.add(this.lanterns.group);
    const atlas = await step(0.76, leafAtlas); this.plants = await step(0.88, () => new Plants(r, atlas, tex, T.msaa > 0)); S.add(this.plants.group); this.plants.photograph(r, [this.sun, this.fill], this.env);
    this.ambient = new Ambient(230); this.ambient.count = T.amb; S.add(this.ambient.mesh); this.bursts = new Bursts(); this.bursts.budget = Q.low ? 0.45 : 1; S.add(this.bursts.mesh); this.shocks = new Shocks(); S.add(this.shocks.group); this.shafts = lightShafts(); S.add(this.shafts);
    if (T.post) { this.post = new Post(r); Object.assign(this.post.opt, { msaa: T.msaa, ao: T.ao, bloom: T.bloom }); }
    // Warm-up: draw everything once behind the loading screen so no shader compiles during play
    await step(0.94, () => { this.resize(); this.tokens.setup(['lantern', 'turtle', null, null]); this.markers.add(1, 0, 0, 0, '#fff'); this.markers.spots.push(this.tokens.get(0, 0)); this.shocks.fire(0, 0, 0, '#fff'); this.bursts.emit(4, { x: 0, y: 1, z: 0 }); this.bursts.update(0.001); this.tokens.sync(); this.rig.mode = 'home'; this.tick(0.016); this.rig.mode = 'play'; this.tick(0.016); this.markers.clear(); for (const s of this.shocks.list) s.m.visible = false; }); this.rig.mode = 'home'; this.rig.blend = 1; await step(1, () => this.tick(0.016)); this.look.fade = 1; this.rig.look.sun = 1; if (!this.post) this.sky.uniforms.uDisk.value = 3;
  }
  /** k = 1 is the low, dramatic sun of the intro and menus, k = 0 the higher sun that keeps board shadows short. */
  setSun(k) { this.sunUp = k; const el = mix(36, 15, k) * Math.PI / 180, az = Math.atan2(-0.84, -0.5), d = G.uSunDir.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); G.uSunCol.value.setRGB(1, mix(0.74, 0.60, k), mix(0.46, 0.27, k)); if (this.sun) { this.sun.position.copy(d).multiplyScalar(40).add(V.set(0, 0, 1.5)); this.sun.target.position.set(0, 0, 1.5); this.sun.color.setRGB(1, mix(0.76, 0.60, k), mix(0.50, 0.30, k)); this.sun.intensity = mix(5.0, 5.6, k); } }
  resize(w = innerWidth, h = innerHeight, safe) { const pr = Math.min(devicePixelRatio || 1, this.T.px) * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); const W = Math.floor(w * pr), H = Math.floor(h * pr); this.post?.resize(W, H); this.water?.setScale(this.r, W, H, this.T.mirror); this.rig.size(w, h, safe); this.w = w; this.h = h; }
  // ---- animation helpers. Every animation obeys the game speed ----
  tween(d, f, ease = x => x) { return new Promise(res => { if (d / this.speed < 0.02) { f(1); res(); return; } this.anims.push({ t: 0, d, f, ease, res }); }); }
  pause(d) { return this.tween(d, () => {}); }
  /** Waits in real time, whatever the game speed. */
  pauseReal(d) { return this.tween(d * this.speed, () => {}); }
  // ---- tokens ----
  setMatch(s, skins, yaw) { this.match = s; this.boardYaw = yaw; this.table.rotation.y = yaw * Math.PI / 2; this.tokens.setup(s.players.map((p, i) => (p ? skins[i] : null))); this.layout(s, true); }
  home(seat, tok) { const [x, z] = cellXZ(seat, tok, BASE); return [x, SOCKET, z]; }
  /** Where every token stands, with neat groups when several share a square. */
  slots(s) {
    const by = {}, out = []; s.players.forEach((p, seat) => { if (p) s.pos[seat].forEach((pos, tok) => { const [x, z] = cellXZ(seat, tok, pos), k = pos === BASE || pos === FINISH ? `${seat}.${tok}.b` : `${x},${z}`; (by[k] ??= []).push({ seat, tok, x, z, pos }); }); });
    const F = { 1: [1, [[0, 0]]], 2: [0.8, [[-0.21, 0.06], [0.21, -0.06]]], 3: [0.7, [[-0.22, 0.16], [0.22, 0.16], [0, -0.2]]], 4: [0.62, [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]] };
    for (const g of Object.values(by)) { const n = g.length, f = F[Math.min(4, n)]; g.forEach((t, i) => { let [a, b] = n <= 4 ? f[1][i] : [Math.cos(i / n * 6.283) * 0.27, Math.sin(i / n * 6.283) * 0.27]; const c = Math.cos(-this.boardYaw * Math.PI / 2), q = Math.sin(-this.boardYaw * Math.PI / 2); [a, b] = [a * c + b * q, -a * q + b * c]; out.push({ ...t, x: t.x + a, z: t.z + b, y: t.pos === BASE ? SOCKET : t.pos === FINISH ? 0.06 : DECK, s: n <= 4 ? f[0] : 0.52 * (t.pos === FINISH ? 1.2 : 1), n }); }); }
    out.forEach(t => { if (t.pos === FINISH) t.s = 0.66; }); return out;
  }
  layout(s, now = false) { const all = this.slots(s), P = []; for (const q of all) { const t = this.tokens.get(q.seat, q.tok); if (!t || t.busy) continue; t.pos = q.pos; t.ry = this.face(); if (now) Object.assign(t, { x: q.x, y: q.y, z: q.z, s: q.s, sq: 1, vis: true }); else if (Math.abs(t.x - q.x) + Math.abs(t.z - q.z) + Math.abs(t.s - q.s) > 0.01) { const a = { x: t.x, y: t.y, z: t.z, s: t.s }; P.push(this.tween(0.16, k => { t.x = mix(a.x, q.x, k); t.y = mix(a.y, q.y, k); t.z = mix(a.z, q.z, k); t.s = mix(a.s, q.s, k); }, easeOut)); } } return Promise.all(P); }
  face() { return -this.boardYaw * Math.PI / 2; }
  world(x, y, z) { return V.set(x, y, z).applyAxisAngle(UP, this.table.rotation.y).clone(); }
  async drop(seats) { const L = []; this.tokens.each(t => { if (!seats.includes(t.seat)) return; const y = t.y; t.y = 9; t.vis = false; L.push((async () => { await this.pause(0.05 * (t.tok + t.seat * 1.3)); t.vis = true; await this.tween(0.38, k => { t.y = mix(9, y, k * k); }); this.sound?.('land', 0.35 + Math.random() * 0.2); await this.tween(0.18, k => { t.sq = 1 - 0.28 * Math.sin(k * Math.PI); }); t.sq = 1; })()); }); await Promise.all(L); }
  /** Hops along the squares, one arc each, with squash and a rising tick. */
  async hop(seat, tok, path, die) {
    const t = this.tokens.get(seat, tok); t.busy = true; const s0 = t.s; for (let i = 0; i < path.length; i++) {
      const [x, z] = cellXZ(seat, tok, path[i]), a = { x: t.x, y: t.y, z: t.z }, y1 = path[i] === FINISH ? 0.06 : DECK, first = i === 0 && a.y > 0.1, d = first ? 0.26 : 0.145, H = first ? 1.1 : 0.62, dx = x - a.x, dz = z - a.z, tr = Math.atan2(dx, dz); let dr = tr - t.ry; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); const r0 = t.ry;
      await this.tween(d, k => { t.x = mix(a.x, x, k); t.z = mix(a.z, z, k); t.y = mix(a.y, y1, k) + H * 4 * k * (1 - k); t.sq = 1 + 0.14 * Math.sin(k * Math.PI); t.s = mix(s0, 1, Math.min(1, (i + k) * 1.5)); t.ry = r0 + dr * Math.min(1, k * 2); t.rx = 0.16 * Math.sin(k * Math.PI); }); t.sq = 0.8; this.tween(0.12, k => { t.sq = 0.8 + 0.2 * k; }); this.sound?.('hop', i); const w = this.world(x, 0.08, z); this.bursts.emit(4, { x: w.x, y: w.y, z: w.z, color: '#e8cfa2', kind: 1, speed: 0.9, up: 0.5, g: 0.6, size: 0.22, life: 0.35, alpha: 0.4 }); }
    t.rx = 0; t.sq = 1; const r = t.ry, f = this.face(); let d = f - r; d = Math.atan2(Math.sin(d), Math.cos(d)); this.tween(0.2, k => { t.ry = r + d * k; }); t.busy = false;
  }
  async capture(ev, first) {
    const v = this.tokens.get(ev.victim, ev.vtok), a = this.tokens.get(ev.seat, ev.tok); v.busy = true; const w = this.world(a.x, 0.1, a.z), col = PLAYER_COLORS[ev.victim];
    if (first) { this.rig.pushT = 1; this.rig.shake = 0.5; this.sound?.('hit'); this.haptic?.('heavy'); this.shocks.fire(w.x, 0.09, w.z, '#ffd68a', 2.6, 0.55); this.bursts.emit(26, { x: w.x, y: 0.4, z: w.z, color: ['#ffd27a', col, '#fff3cf'], speed: 5, up: 4, size: 0.24, life: 0.6 }); }
    const f = { x: v.x, y: v.y, z: v.z }, yaw = this.boardYaw * Math.PI / 2, ang = Math.atan2(f.x, f.z), side = this.world(f.x, 0, f.z), s = side.x >= 0 ? 1 : -1; const T = V.set(s * 10.9, WATER_Y, Math.max(-9, Math.min(7.5, side.z * 0.8))).clone(), L = T.clone().applyAxisAngle(UP, -yaw), r0 = v.ry;
    await this.tween(0.5, k => { v.x = mix(f.x, L.x, k); v.z = mix(f.z, L.z, k); v.y = mix(f.y, WATER_Y - 0.5, k) + 4.6 * 4 * k * (1 - k) * 0.8; v.rx = k * 9; v.ry = r0 + k * 7; });
    this.splash(T.x, T.z, 1); v.vis = false; v.rx = 0; v.ry = r0; const h = this.home(ev.victim, ev.vtok); await this.pause(0.08); v.x = h[0]; v.z = h[2]; v.vis = true; this.sound?.('pop'); await this.tween(0.26, k => { v.y = h[1] + Math.sin(k * Math.PI) * 0.9; v.s = Math.min(1, k * 1.4); }); v.y = h[1]; v.s = 1; v.busy = false; this.rig.pushT = 0; void ang;
  }
  splash(x, z, p = 1) { this.sound?.('splash'); this.water.ripple(x, z, p); this.bursts.emit(26, { x, y: WATER_Y + 0.1, z, color: ['#fff2d8', '#cfeee6'], kind: 1, speed: 2.4, up: 6.5, g: 15, size: 0.2, life: 0.6, r: 0.25, alpha: 0.9 }); this.bursts.emit(7, { x, y: WATER_Y + 0.2, z, color: '#ffe9cc', kind: 1, speed: 1, up: 1.2, g: 0.5, size: 1.5, life: 0.7, alpha: 0.3, grow: 1 }); }
  async finish(ev) { const t = this.tokens.get(ev.seat, ev.tok), w = this.world(t.x, 0.2, t.z), c = PLAYER_COLORS[ev.seat]; this.sound?.('finish'); this.haptic?.('medium'); this.shocks.fire(w.x, 0.12, w.z, c, 3.4, 0.8); this.bursts.emit(34, { x: w.x, y: 0.8, z: w.z, color: [c, '#ffd98c', '#ffb0a0'], kind: 2, speed: 2.6, up: 6, g: 5, size: 0.3, life: 1.2 }); this.bursts.emit(18, { x: w.x, y: 0.8, z: w.z, color: '#ffd27a', speed: 3, up: 5, size: 0.26, life: 0.8 }); this.lanterns.setColor(c, 1.5); await this.tween(0.5, k => { t.y = 0.06 + Math.sin(k * Math.PI) * 1.3; t.ry = this.face() + k * 6.283; t.glow = 1 + 2.4 * Math.sin(k * Math.PI); }); t.glow = 1; t.ry = this.face(); }
  async roll(value, yaw = 0) {
    const { seconds, hits } = this.die.start(value, yaw + (Math.random() - 0.5) * 0.9); let h = 0; await this.tween(seconds, k => { const t = k * seconds; this.die.sample(t); while (h < hits.length && hits[h][0] <= t) { this.sound?.('dice', hits[h][1]); if (h === 0) this.haptic?.('light'); h++; } });
    if (value === 6) { this.shocks.fire(TRAY.x, TRAY.y + 1.5, TRAY.z, '#ffc34d', 5.2, 0.7); this.bursts.emit(20, { x: TRAY.x, y: TRAY.y + 1.6, z: TRAY.z, color: ['#ffd27a', '#fff0c0'], speed: 3.6, up: 4.5, size: 0.28, life: 0.7, r: 2.4 }); this.sound?.('six'); this.haptic?.('medium'); }
  }
  turn(seat) { this.active = seat; this.lanterns.setColor(PLAYER_COLORS[seat], 1.12); }
  highlight(moves, seat, focus) {
    const M = this.markers; M.clear(); this.playable = moves; if (!moves?.length) return; const c = PLAYER_COLORS[seat]; const L = new THREE.Color(c).lerp(new THREE.Color('#fff2c8'), 0.35);
    for (const m of moves) { const t = this.tokens.get(seat, m.tok); M.add(1, t.x, t.y < 0.1 ? 0.045 : 0.165, t.z, L, 1.2 * Math.max(0.78, t.s)); M.spots.push(t); }
    const show = focus ? moves.filter(m => m.tok === focus) : moves.length === 1 ? moves : moves; for (const m of show) { const [x, z] = cellXZ(seat, m.tok, m.to); M.add(2, x, 0.05, z, L, 1); if (focus !== undefined || moves.length === 1) for (const p of m.path.slice(0, -1)) { const [a, b] = cellXZ(seat, m.tok, p); M.add(3, a, 0.05, b, L, 0.62); } }
  }
  focusMove(tok, seat) { this.focusTok = tok; const mv = this.playable; if (!mv) return; const all = mv; this.markers.clear(); const c = new THREE.Color(PLAYER_COLORS[seat]).lerp(new THREE.Color('#fff2c8'), 0.35); for (const m of all) { const t = this.tokens.get(seat, m.tok); this.markers.add(1, t.x, t.y < 0.1 ? 0.045 : 0.165, t.z, c, 1.2 * Math.max(0.78, t.s)); if (tok === null || m.tok === tok) this.markers.spots.push(t); if (tok === null || m.tok === tok) { const [x, z] = cellXZ(seat, m.tok, m.to); this.markers.add(2, x, 0.05, z, c); if (m.tok === tok) for (const p of m.path.slice(0, -1)) { const [a, b] = cellXZ(seat, m.tok, p); this.markers.add(3, a, 0.05, b, c, 0.62); } } } }
  toScreen(x, y, z) { const p = this.world(x, y, z).project(this.camera); return [(p.x * 0.5 + 0.5) * this.w, (-p.y * 0.5 + 0.5) * this.h]; }
  /** Nearest playable token to a touch. Squares are small on a phone, so an exact hit is never needed. */
  pick(px, py, moves, seat, reach = 34) { let best = null, bd = reach; for (const m of moves) { const t = this.tokens.get(seat, m.tok); for (const y of [0.15, 0.8]) { const [x, q] = this.toScreen(t.x, t.y + y * t.s, t.z), d = Math.hypot(x - px, q - py); if (d < bd) { bd = d; best = m.tok; } } } return best; }
  overTray(px, py) { const [x, y] = [0, 0]; const p = V.set(TRAY.x, TRAY.y + 1, TRAY.z).clone().project(this.camera), sx = (p.x * 0.5 + 0.5) * this.w, sy = (-p.y * 0.5 + 0.5) * this.h, e = V.set(TRAY.x + 3.9, TRAY.y + 1, TRAY.z).clone().project(this.camera), R = Math.max(44, Math.abs((e.x * 0.5 + 0.5) * this.w - sx)); void x; void y; return Math.hypot(px - sx, (py - sy) * 1.15) < R * 1.08; }
  trayScreen() { const p = V.set(TRAY.x, TRAY.y + 1, TRAY.z).clone().project(this.camera); return [(p.x * 0.5 + 0.5) * this.w, (-p.y * 0.5 + 0.5) * this.h]; }
  celebrate(seat) { const c = PLAYER_COLORS[seat]; this.party = { seat, t: 0 }; this.lanterns.setColor(c, 1.7); this.rig.setMode('win', 2.4); this.sound?.('win'); this.haptic?.('heavy'); }
  endParty() { if (this.party) { this.tokens.each(t => { t.ry = this.face(); }); } this.party = null; this.lanterns.setColor(null, 1); }
  playIntro(dur) { return new Promise(res => { this.rig.introDur = dur; this.rig.mode = 'intro'; this.rig.t = 0; this.rig.blend = 1; this.rig.onIntro = res; }); }
  skipIntro() { if (this.rig.mode === 'intro') this.rig.t = Math.max(this.rig.t, this.rig.introDur * 0.86); }
  // ---- frame ----
  tick(dt) {
    dt = Math.min(Math.max(dt, 0), 0.05); this.time += dt; G.uTime.value = this.time; const W = G.uWind.value; W.z = 0.75 + 0.35 * Math.sin(this.time * 0.13) + 0.3 * Math.max(0, Math.sin(this.time * 0.71)) ** 4; W.w += dt * (0.8 + W.z); this.markers.uTime.value = this.time; this.markers.update(this.time);
    const st = dt * this.speed; if (this.anims.length) { const A = this.anims; this.anims = []; for (const a of A) { a.t += st; const k = Math.min(1, a.t / a.d); a.f(a.ease(k)); if (k < 1) this.anims.push(a); else a.res(); } }
    if (this.party) { const p = this.party; p.t += dt; this.tokens.each(t => { if (t.seat === p.seat) { const h = Math.abs(Math.sin(p.t * 4.2 + t.tok * 0.8)); t.y = (t.pos === FINISH ? 0.06 : t.pos === BASE ? SOCKET : DECK) + h * 0.7; t.ry = this.face() + Math.sin(p.t * 2 + t.tok) * 0.9; t.glow = 1.3 + h; } }); if (Math.random() < dt * 9) this.bursts.emit(3, { x: (Math.random() - 0.5) * 15, y: 7 + Math.random() * 3, z: (Math.random() - 0.5) * 13, color: [PLAYER_COLORS[p.seat], '#ffd98c', '#ff9fae', '#fff1d0'], kind: 3, speed: 1, up: 0.2, g: 1.6, drag: 1, size: 0.3, life: 3.2 }); if (Math.random() < dt * 0.9) { const x = (Math.random() - 0.5) * 16, z = -6 - Math.random() * 8, y = 6 + Math.random() * 4, c = ['#ffd27a', PLAYER_COLORS[p.seat], '#ff8d7a'][Math.random() * 3 | 0]; this.bursts.emit(36, { x, y, z, color: [c, '#fff0c8'], speed: 6, up: 3, g: 3.2, drag: 2, size: 0.32, life: 1.3 }); this.sound?.('firework'); } }
    else if (this.playable?.length && this.active !== undefined) for (const m of this.playable) { const t = this.tokens.get(this.active, m.tok); if (t && !t.busy) t.sq = 1 + 0.05 * Math.sin(this.time * 6 + m.tok); }
    this.rig.update(dt); const L = this.rig.look; if (Math.abs(L.sun - this.sunUp) > 0.004) this.setSun(L.sun); const lk = this.look; lk.dof = L.dof; lk.focus = L.focus; lk.range = L.range; lk.warm = L.sun * 0.8; lk.exposure = mix(1.14, 0.84, L.sun); if (!this.post) this.r.toneMappingExposure = lk.exposure * 0.92; lk.fade += (this.fadeT - lk.fade) * Math.min(1, dt * 3.4); this.scene.fog.density = mix(0.0022, 0.0034, L.sun); this.shafts.material.uniforms.uK.value = mix(0.62, 0.8, L.sun) * (this.post ? 1 : 0.42);
    this.shafts.visible = this.sky.visible = true; const play = this.rig.mode === 'play' && this.rig.blend >= 1; this.sky.visible = !play; for (const m of this.tokens.meshes) m.layers[play ? 'disable' : 'enable'](1); this.lagoon.userData.far.visible = !play || this.w > this.h * 0.8;
    this.tokens.sync(); this.lanterns.update(this.time, dt); this.plants.update(this.camera); this.plants.float(this.time); this.bursts.update(st); this.shocks.update(st);
    const r = this.r; r.info.reset(); if (this.water.rt) { this.ambient.mesh.visible = this.shafts.visible = false; this.water.mesh.visible = false; const f = this.scene.fog.density; this.scene.fog.density = f * 0.6; this.water.renderMirror(r, this.scene, this.camera); this.scene.fog.density = f; this.water.mesh.visible = true; this.ambient.mesh.visible = this.shafts.visible = true; }
    if (this.post) this.post.render(this.scene, this.camera, lk); else { r.setClearAlpha(1); r.render(this.scene, this.camera); r.setClearAlpha(0); } this.frame.calls = r.info.render.calls; this.frame.tris = r.info.render.triangles;
  }
}
const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
