// Throws a real die in a physics engine, keeps the good throws and saves their motion.
// The game only plays these recordings back, so dice cost nothing while playing.
import R from '@dimforge/rapier3d-compat';
import { writeFileSync } from 'node:fs';
import { seedFrom, nextU32 } from '../src/engine/rng.js';
await R.init();
const S = seedFrom(2026), rnd = (a = 0, b = 1) => a + (nextU32(S) / 4294967296) * (b - a);
const H = 1.0, RAD = 3.2, FPS = 60, out = [];
let tries = 0;
while (out.length < 24 && tries++ < 6000) {
  const w = new R.World({ x: 0, y: -62, z: 0 }); w.timestep = 1 / 120;
  const fixed = w.createRigidBody(R.RigidBodyDesc.fixed());
  w.createCollider(R.ColliderDesc.cuboid(6, 0.5, 6).setTranslation(0, -0.5, 0).setFriction(0.75).setRestitution(0.28), fixed);
  for (let i = 0; i < 20; i++) { // leaning bowl wall
    const a = (i / 20) * Math.PI * 2, r = RAD + 0.42, t = 0.42;
    const q = new R.Quaternion(0, 0, 0, 1), cy = Math.cos(-a / 2), sy = Math.sin(-a / 2), cz = Math.cos(-t / 2), sz = Math.sin(-t / 2);
    q.w = cy * cz; q.x = sy * sz; q.y = sy * cz; q.z = cy * sz;
    w.createCollider(R.ColliderDesc.cuboid(0.4, 2.4, 0.75).setTranslation(Math.cos(a) * r, 1.6, Math.sin(a) * r).setRotation(q).setFriction(0.3).setRestitution(0.3), fixed);
  }
  const u = [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)], l = Math.hypot(...u);
  const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(rnd(-0.5, 0.5), rnd(4.4, 5.2), rnd(1.4, 1.9)).setRotation({ x: u[0] / l, y: u[1] / l, z: u[2] / l, w: u[3] / l })
    .setLinvel(rnd(-3, 3), rnd(-9, -4), rnd(-11, -6)).setAngvel({ x: rnd(-22, -8), y: rnd(-9, 9), z: rnd(-12, 12) }).setCcdEnabled(true).setAngularDamping(0.35));
  w.createCollider(R.ColliderDesc.roundCuboid(H - 0.2, H - 0.2, H - 0.2, 0.2).setFriction(0.6).setRestitution(0.3).setDensity(1), b);
  const f = [], hits = []; let ok = true, still = 0, pv = b.linvel();
  for (let k = 0; k < 170; k++) {
    if (k % 2 === 0) { const p = b.translation(), q = b.rotation(); f.push([p.x, p.y, p.z, q.x, q.y, q.z, q.w]); if (Math.hypot(p.x, p.z) > 3.4 || p.y > 5.6) { ok = false; break; } }
    w.step(); const v = b.linvel(), o = b.angvel(), dv = Math.hypot(v.x - pv.x, v.y - pv.y, v.z - pv.z);
    if (dv > 3.2 && (!hits.length || k / 120 - hits[hits.length - 1][0] > 0.06)) hits.push([+(k / 120).toFixed(3), +Math.min(1, dv / 22).toFixed(2)]);
    pv = v; still = Math.hypot(v.x, v.y, v.z) + Math.hypot(o.x, o.y, o.z) < 0.25 ? still + 1 : 0;
    if (still > 5) break;
  }
  const t = f.length / FPS, L = f[f.length - 1], q = L.slice(3);
  // local axis that points up at the end
  const up = [2 * (q[0] * q[1] + q[3] * q[2]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]), 2 * (q[1] * q[2] - q[3] * q[0])];
  const mx = Math.max(...up.map(Math.abs));
  if (ok && still > 5 && t < 1.0 && t > 0.68 && hits.length >= 3 && mx > 0.9995 && Math.hypot(L[0], L[2]) < 1.7) {
    const ax = up.findIndex(x => Math.abs(x) === mx);
    out.push({ up: ax * 2 + (up[ax] < 0 ? 1 : 0), hits, f: f.map(r => r.map((x, i) => Math.round(x * (i < 3 ? 1000 : 10000)))) });
  }
  w.free();
}
if (out.length < 24) throw new Error('only ' + out.length);
writeFileSync(new URL('../src/world/throws.json', import.meta.url), JSON.stringify(out));
console.log('kept', out.length, 'of', tries, 'seconds', out.map(o => (o.f.length / 60).toFixed(2)).join(' '), 'faces', out.map(o => o.up).join(''), 'rest y', out.map(o => o.f.at(-1)[1]).join(' '));
