import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, propMaterial, aoUp } from './materials.js';
import { WATER_Y, mulberry, G } from './shared.js';
import { waveAt } from './water.js';
const WARM = new THREE.Color(1, 0.62, 0.27), BR = '#b9853a', WOOD = '#5a3219', PAPER = '#ffe3b0';
const L = (p, n = 14) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);
function post(k) {
  k.add(new RoundedBoxGeometry(0.72, 0.34, 0.72, 2, 0.06), { p: [0, 0.14, 0], c: '#8d7a63', ro: 0.85 }); k.add(new RoundedBoxGeometry(0.24, 1.7, 0.24, 2, 0.05), { p: [0, 1.05, 0], c: WOOD, ro: 0.6, ao: aoUp(0.2, 0.9, 0.5) });
  k.add(new RoundedBoxGeometry(0.62, 0.09, 0.62, 2, 0.03), { p: [0, 1.92, 0], c: BR, m: 1, ro: 0.3 }); k.add(new RoundedBoxGeometry(0.4, 0.56, 0.4, 2, 0.05), { p: [0, 2.24, 0], c: PAPER, t: 0.6, ro: 0.4, e: 2.6 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(new RoundedBoxGeometry(0.06, 0.6, 0.06, 1, 0.015), { p: [x * 0.215, 2.24, z * 0.215], c: BR, m: 1, ro: 0.3 });
  k.add(new THREE.ConeGeometry(0.58, 0.36, 4), { p: [0, 2.72, 0], r: [0, Math.PI / 4, 0], c: BR, m: 1, ro: 0.32 }); k.add(new THREE.SphereGeometry(0.075, 12, 8), { p: [0, 2.94, 0], c: BR, m: 1, ro: 0.2 });
}
function floater(k) {
  k.add(L([[0, 0], [0.42, 0.02], [0.5, 0.1], [0.44, 0.15], [0, 0.15]]), { c: WOOD, ro: 0.5 }); k.add(L([[0.27, 0.14], [0.32, 0.3], [0.3, 0.52], [0.21, 0.66]], 12), { c: PAPER, t: 0.55, ro: 0.5, e: 2.4 });
  for (let i = 0; i < 8; i++) { const a = i * 0.785; k.add(new THREE.SphereGeometry(1, 7, 4), { p: [Math.cos(a) * 0.43, 0.19, Math.sin(a) * 0.43], r: [0, -a, 0.6], s: [0.2, 0.035, 0.13], c: i % 2 ? '#ff9bb0' : '#ffc0c4', ro: 0.5, e: 0.12 }); } k.add(new THREE.TorusGeometry(0.21, 0.02, 6, 18), { p: [0, 0.66, 0], r: [1.57, 0, 0], c: BR, m: 1, ro: 0.3 });
}
function hanging(k) {
  k.add(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 5), { p: [0, 0.98, 0], c: '#2a1a10', ro: 0.9 }); k.add(new THREE.SphereGeometry(0.38, 14, 10), { s: [1, 0.86, 1], c: PAPER, t: 0.6, ro: 0.5, e: 2.2 }); for (let i = 0; i < 5; i++) { const y = -0.24 + i * 0.12, r = 0.385 * Math.sqrt(Math.max(0.05, 1 - (y / 0.335) ** 2)); k.add(new THREE.TorusGeometry(r, 0.01, 3, 14), { p: [0, y, 0], r: [1.57, 0, 0], c: '#a8622a', ro: 0.7 }); }
  k.add(L([[0, 0.3], [0.14, 0.3], [0.15, 0.37], [0, 0.4]]), { c: BR, m: 1, ro: 0.3 }); k.add(L([[0, -0.36], [0.12, -0.35], [0.12, -0.3], [0, -0.3]]), { c: BR, m: 1, ro: 0.3 }); k.add(new THREE.ConeGeometry(0.05, 0.3, 7), { p: [0, -0.5, 0], c: '#b3242a', ro: 0.8 });
}
const M = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export class Lanterns {
  constructor(glowMap, nLights) {
    this.group = new THREE.Group(); const mat = propMaterial({ tinted: true, wear: 0.4 }), R = mulberry(5); this.color = WARM.clone(); this.target = WARM.clone(); this.boost = 1; this.boostT = 1;
    this.posts = [[-8.75, -0.86, -8.75], [8.75, -0.86, -8.75], [-8.75, -0.86, 8.75], [8.75, -0.86, 8.75]]; this.floats = [[-6.4, -12.4], [0.6, -11.6], [-11.8, -4.6], [12, -3.4], [6.3, 15.2], [-6.5, 15.6], [-13.2, 4], [13.6, 5.4], [-9.6, -19.5], [-1.8, 19.4]]; this.hang = [[-9.9, 3.9, -13.9], [-12.6, 4.4, -12.8], [11.4, 4.2, -11.7], [13.4, 4.9, -12], [-17.5, 4.6, -4], [17.4, 5, -6.4], [18, 4.6, 4.4], [9.3, 3.6, -14.4]];
    const inst = (f, n) => { const k = new Kit(); f(k); const g = k.build(); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.layers.enable(1); m.receiveShadow = true; this.group.add(m); return m; };
    this.mp = inst(post, 4); this.mp.castShadow = true; this.mf = inst(floater, this.floats.length); this.mh = inst(hanging, this.hang.length); this.posts.forEach((p, i) => this.mp.setMatrixAt(i, M.makeTranslation(...p)));
    const n = 4 + this.floats.length + this.hang.length; const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); this.gp = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aP', this.gp); g.instanceCount = n;
    this.glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { t: { value: glowMap }, c: { value: this.color }, k: { value: 0.5 } }, vertexShader: 'attribute vec4 aP;varying vec2 vUv;void main(){vUv=uv;vec4 p=viewMatrix*vec4(aP.xyz,1.);p.xy+=position.xy*aP.w;p.z+=.5;gl_Position=projectionMatrix*p;}', fragmentShader: `uniform sampler2D t;uniform vec3 c;uniform float k;varying vec2 vUv;void main(){float a=texture2D(t,vUv).a;gl_FragColor=vec4(c*a*k,0.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.glow = new THREE.Mesh(g, this.glowMat); this.glow.frustumCulled = false; this.glow.renderOrder = 6; this.glow.layers.enable(1); this.group.add(this.glow);
    this.lights = Array.from({ length: nLights }, (_, i) => { const l = new THREE.PointLight(WARM, 14, 13, 1.7); const p = this.posts[[0, 1, 2, 3][i]]; l.position.set(p[0] * 0.95, 1.5, p[2] * 0.95); l.layers.enable(1); this.group.add(l); return l; });
  }
  setColor(c, boost = 1) { this.target.copy(WARM); if (c) this.target.lerp(new THREE.Color(c), 0.72); this.boostT = boost; }
  update(t, dt) {
    this.color.lerp(this.target, 1 - Math.exp(-dt * 2.5)); this.boost += (this.boostT - this.boost) * (1 - Math.exp(-dt * 2)); const fl = i => (0.92 + 0.08 * Math.sin(t * 7.3 + i * 2.1) * Math.sin(t * 3.1 + i)) * this.boost; let g = 0;
    const set = (m, i, x, y, z, s) => { m.geometry.attributes.aTint.setXYZW(i, 0.35 + this.color.r * 0.65, 0.3 + this.color.g * 0.75, 0.25 + this.color.b * 0.9, fl(g)); this.gp.setXYZW(g++, x, y, z, s * (0.9 + 0.1 * fl(g))); };
    this.posts.forEach((p, i) => set(this.mp, i, p[0], p[1] + 2.24, p[2], 3.4));
    this.floats.forEach(([x, z], i) => { const y = WATER_Y - 0.05 + waveAt(x, z, t) * 1.6, dx = Math.sin(t * 0.13 + i * 2) * 0.5, dz = Math.cos(t * 0.11 + i) * 0.5; E.set(Math.sin(t * 0.9 + i) * 0.05, t * 0.06 + i, Math.cos(t * 0.8 + i) * 0.05); this.mf.setMatrixAt(i, M.compose(P.set(x + dx, y, z + dz), Q4.setFromEuler(E), S.setScalar(1))); set(this.mf, i, x + dx, y + 0.4, z + dz, 2.7); });
    const w = G.uWind.value; this.hang.forEach(([x, y, z], i) => { const a = (0.1 + 0.08 * Math.sin(t * 1.4 + i)) * w.z; E.set(a * w.y, i, -a * w.x); this.mh.setMatrixAt(i, M.compose(P.set(x, y, z), Q4.setFromEuler(E), S.setScalar(1))); set(this.mh, i, x, y, z, 3.2); });
    for (const m of [this.mp, this.mf, this.mh]) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; } this.gp.needsUpdate = true; this.lights.forEach((l, i) => { l.color.copy(this.color); l.intensity = 15 * fl(i); });
  }
}
