// Developer view: draws one still from a named shot. Used for screenshots while building.
import { Stage } from './world/stage.js';
import { newMatch } from './engine/rules.js';
import { seedFrom } from './engine/rng.js';
const q = new URLSearchParams(location.search);
(async () => {
  const c = document.getElementById('c'), s = (window.S = new Stage(c, q.get('tier') || 'high')); const t0 = performance.now(); await s.load(() => {}); console.log('load ms', Math.round(performance.now() - t0));
  const m = newMatch({ players: ['Asha', 'Ben', 'Chen', 'Dev'].map(n => ({ name: n, kind: 'human' })), seed: seedFrom(1) }); m.pos = [[4, 27, -1, 65], [8, -1, 20, -1], [-1, 30, 62, 8], [15, -1, -1, 41]]; s.setMatch(m, (q.get('skins') || 'lantern,lantern,lantern,lantern').split(','), +(q.get('yaw') || 1));
  const mode = q.get('shot') || 'play'; s.rig.mode = mode; s.rig.blend = 1; s.look.fade = 0; s.look.sun = 0; const L = s.rig.look; if (mode === 'intro') { s.rig.introDur = 5.5; s.rig.t = +(q.get('t') || 0) * 5.5; }
  if (q.get('pitch')) s.rig.tp = s.rig.pitch = +q.get('pitch'); if (q.get('zoom')) s.rig.tz = s.rig.zoom = +q.get('zoom'); if (mode === 'play') L.dof = 0; if (q.get('cam')) { const v = q.get('cam').split(',').map(Number); s.rig.update = () => { s.camera.position.set(v[0], v[1], v[2]); s.camera.fov = v[6] || 35; s.camera.aspect = s.w / s.h; s.camera.near = 0.2; s.camera.lookAt(v[3], v[4], v[5]); s.camera.updateProjectionMatrix(); s.camera.updateMatrixWorld(); }; }
  s.active = 0; for (let i = 0; i < +(q.get('n') || 6); i++) { if (mode === 'intro') s.rig.t = +(q.get('t') || 0) * 5.5; s.tick(0.05); } s.r.getContext().finish(); window.done = JSON.stringify({ ...s.frame, lod: s.plants.stats });
})().catch(e => { console.error(e.stack || e); window.done = 'error'; });
