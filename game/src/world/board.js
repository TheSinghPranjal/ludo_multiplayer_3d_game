import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, propMaterial, woodMaterial, aoUp } from './materials.js';
import { PLAYER_COLORS, Q } from './shared.js';
import { TRACK, HOME, START, STARS, BASE_CORNER } from '../engine/board.js';

const BRASS = '#c9923c', IVORY = '#e9dcc0', IVORY2 = '#ded0b2';
export const TOP = 0; // playing surface

const extrude = (shape, d, bevel = 0.02) => { const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 }); g.rotateX(-Math.PI / 2); return g; };
function star(r, r2, n = 5) { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI + Math.PI / 2, q = i % 2 ? r2 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; }
const circle = (x, y, r) => { const s = new THREE.Shape(); s.absarc(x, y, r, 0, Math.PI * 2); return s; };
function petal(a, L, W) { const s = new THREE.Shape(), c = Math.cos(a), n = Math.sin(a), P = (x, y) => [x * c - y * n, x * n + y * c]; s.moveTo(0, 0); s.bezierCurveTo(...P(L * 0.3, -W), ...P(L * 0.95, -W), ...P(L, 0)); s.bezierCurveTo(...P(L * 0.95, W), ...P(L * 0.3, W), 0, 0); return s; }
/** Each colour also has its own symbol, so the game never depends on colour alone. */
export function crest(seat, r) {
  if (seat === 0) return [...[0, 1, 2, 3, 4].map(i => petal(i * Math.PI * 0.4 + Math.PI / 2, r, r * 0.42)), circle(0, 0, r * 0.2)];            // hibiscus
  if (seat === 1) { const a = petal(Math.PI / 2, r * 1.9, r * 0.75); return [a]; }                                                              // leaf
  if (seat === 2) return [circle(0, 0, r * 0.48), ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, s = new THREE.Shape(); s.moveTo(Math.cos(a - 0.2) * r * 0.6, Math.sin(a - 0.2) * r * 0.6); s.lineTo(Math.cos(a) * r, Math.sin(a) * r); s.lineTo(Math.cos(a + 0.2) * r * 0.6, Math.sin(a + 0.2) * r * 0.6); return s; })]; // sun
  return [-0.48, 0, 0.48].map(k => { const s = new THREE.Shape(), w = r * 0.95, y = k * r, h = r * 0.13; s.moveTo(-w, y); s.bezierCurveTo(-w * 0.5, y + r * 0.5, -w * 0.2, y + r * 0.3, 0, y); s.bezierCurveTo(w * 0.2, y - r * 0.3, w * 0.5, y - r * 0.5, w, y); s.lineTo(w, y + h * 1.4); s.bezierCurveTo(w * 0.5, y - r * 0.5 + h * 1.6, w * 0.2, y - r * 0.3 + h * 1.6, 0, y + h * 1.6); s.bezierCurveTo(-w * 0.2, y + r * 0.3 + h * 1.6, -w * 0.5, y + r * 0.5 + h * 1.6, -w, y + h * 1.4); return s; }); // waves
}
const crestGeo = (seat, r, d) => { const gs = crest(seat, r).map(s => extrude(s, d, 0.012)); if (seat === 1) gs.forEach(g => g.translate(0, 0, r * 0.95)); return gs; };

export function buildBoard(tex) {
  const root = new THREE.Group(), k = new Kit(), w = new Kit();
  // Teak body and raised frame
  w.add(new RoundedBoxGeometry(16.3, 0.62, 16.3, 3, 0.12), { p: [0, -0.52, 0], c: '#b98a62' });
  for (const s of [-1, 1]) {
    w.add(new RoundedBoxGeometry(16.5, 0.42, 0.72, 3, 0.13), { p: [0, -0.02, s * 7.92], c: '#ffffff' });
    w.add(new RoundedBoxGeometry(0.72, 0.42, 15.2, 3, 0.13), { p: [s * 7.92, -0.02, 0], c: '#ffffff' });
  }
  w.add(new THREE.BoxGeometry(15.1, 0.1, 15.1), { p: [0, -0.17, 0], c: '#0d0704' });
  // Brass corners, studs and a thin inner line
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.add(new RoundedBoxGeometry(1.25, 0.46, 1.25, 3, 0.12), { p: [x * 7.78, -0.015, z * 7.78], c: BRASS, m: 1, ro: 0.28 });
    k.add(new THREE.SphereGeometry(0.2, 16, 8, 0, 6.3, 0, 1.57), { p: [x * 7.92, 0.2, z * 7.92], s: [1, 0.6, 1], c: '#e0b05c', m: 1, ro: 0.2 });
  }
  for (const s of [-1, 1]) for (const a of [0, 1]) { const g = new RoundedBoxGeometry(a ? 0.07 : 13.6, 0.1, a ? 13.6 : 0.07, 1, 0.02); k.add(g, { p: a ? [s * 7.92, 0.165, 0] : [0, 0.165, s * 7.92], c: BRASS, m: 1, ro: 0.3 }); }
  // Cells: stone and enamel tiles with real bevels, sitting in a dark bed
  const tile = new RoundedBoxGeometry(0.93, 0.2, 0.93, Q.tier === 'high' ? 2 : 1, 0.05), H = -0.1;
  const paint = (c, r, col, ro = 0.42) => k.add(tile, { p: [c - 7, H, r - 7], c: col, ro, ao: (x, y, z, ny) => (ny > 0.8 ? 1 : ny > 0.3 ? 0.8 : 0.12) });
  TRACK.forEach(([c, r], i) => { const st = START.indexOf(i); paint(c, r, st >= 0 ? PLAYER_COLORS[st] : (c + r) % 2 ? IVORY : IVORY2, st >= 0 ? 0.2 : 0.42); });
  HOME.forEach((h, s) => h.forEach(([c, r]) => paint(c, r, PLAYER_COLORS[s], 0.2)));
  // Star squares and start squares carry raised brass inlays
  for (const i of STARS) { const [c, r] = TRACK[i]; k.add(extrude(star(0.36, 0.165), 0.02), { p: [c - 7, 0.0, r - 7], r: [0, 0, 0], c: '#b77f2c', m: 1, ro: 0.3 }); }
  START.forEach((i, s) => { const [c, r] = TRACK[i]; for (const g of crestGeo(s, s === 1 ? 0.28 : 0.3, 0.015)) k.add(g, { p: [c - 7, 0.0, r - 7], c: '#ffe9b8', m: 0.2, ro: 0.35 }); });
  // Direction arrows just before each home column
  START.forEach((_, s) => { const [c, r] = TRACK[(START[s] + 50) % 52], a = new THREE.Shape(); a.moveTo(0.26, 0); a.lineTo(-0.14, 0.24); a.lineTo(-0.04, 0); a.lineTo(-0.14, -0.24); const g = extrude(a, 0.012); k.add(g, { p: [c - 7, 0.0, r - 7], r: [0, -s * Math.PI / 2, 0], c: PLAYER_COLORS[s], ro: 0.25 }); });
  // Bases: enamel tray, ivory plate, four brass-ringed sockets and a crest
  BASE_CORNER.forEach(([c, r], s) => {
    const x = c - 7 + 2.5, z = r - 7 + 2.5, col = PLAYER_COLORS[s];
    k.add(new RoundedBoxGeometry(5.9, 0.26, 5.9, 3, 0.09), { p: [x, -0.07, z], c: col, ro: 0.2 });
    k.add(new RoundedBoxGeometry(4.5, 0.1, 4.5, 3, 0.05), { p: [x, 0.05, z], c: BRASS, m: 1, ro: 0.3 });
    k.add(new RoundedBoxGeometry(4.36, 0.1, 4.36, 3, 0.05), { p: [x, 0.065, z], c: IVORY, ro: 0.4 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      k.add(new THREE.TorusGeometry(0.56, 0.06, 6, 26), { p: [x + a, 0.12, z + b], r: [Math.PI / 2, 0, 0], c: BRASS, m: 1, ro: 0.25 });
      k.add(new THREE.CylinderGeometry(0.54, 0.54, 0.03, 32), { p: [x + a, 0.112, z + b], c: col, ro: 0.28, ao: (X, Y, Z) => 0.55 + 0.45 * Math.min(1, Math.hypot(X - x - a, Z - z - b) / 0.5) });
    }
    for (const g of crestGeo(s, 0.42, 0.02)) k.add(g, { p: [x, 0.115, z], c: col, ro: 0.3 });
  });
  // Home: four enamel wedges meeting at a brass sun
  [Math.PI / 2, 0, -Math.PI / 2, Math.PI].forEach((a, s) => { const t = new THREE.Shape(); t.moveTo(-1.43, 1.47); t.lineTo(1.43, 1.47); t.lineTo(0, 0.05); k.add(extrude(t, 0.05, 0.035), { p: [0, -0.03, 0], r: [0, a, 0], c: PLAYER_COLORS[s], ro: 0.2 }); });
  for (const a of [Math.PI / 4, -Math.PI / 4]) k.add(new RoundedBoxGeometry(4.1, 0.1, 0.07, 1, 0.02), { p: [0, 0.035, 0], r: [0, a, 0], c: BRASS, m: 1, ro: 0.25 });
  k.add(new THREE.CylinderGeometry(0.36, 0.42, 0.12, 32), { p: [0, 0.06, 0], c: '#dba648', m: 1, ro: 0.22 });
  k.add(extrude(star(0.3, 0.17, 8), 0.02), { p: [0, 0.12, 0], c: '#fff0c4', m: 0.3, ro: 0.25 });
  const inlay = new THREE.Mesh(k.build(), propMaterial({ wear: 0.16 })), wood = new THREE.Mesh(w.build(), woodMaterial(tex.wood, { rough: 0.75, tint: '#ffd9b0' }));
  for (const m of [inlay, wood]) { m.receiveShadow = true; m.castShadow = m === wood; root.add(m); }
  root.name = 'board'; return root;
}

/** Glowing markers for playable tokens, the landing square and the path, all in one instanced draw. */
export class Markers {
  constructor(max = 40) {
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4));
    this.uTime = { value: 0 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: this.uTime }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec4 aK;varying vec4 vK;varying vec2 vP;void main(){vK=aK;vP=position.xz*2.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float uTime;varying vec4 vK;varying vec2 vP;float band(float x,float c,float w){return 1.-smoothstep(w*.6,w,abs(x-c));}
        void main(){float r=length(vP),k=vK.w,a=0.;vec3 c=vec3(1.25,.60,.02);float p=.5+.5*sin(uTime*5.5);
        if(k<1.5){float R=.80+.06*p;float o=band(r,R,.20),i=band(r,R,.115);c=mix(vec3(.05,.012,.0),c*(1.+.5*p),i);a=max(o*.9,i);}   // ring under a token you can move
        else if(k<2.5){vec2 q=abs(vP);float e=max(q.x,q.y);float b=band(e,.78,.20),f=band(e,.78,.115);float x=(1.-smoothstep(.6,.66,e))*(.55+.3*p);c=mix(mix(vK.rgb,vec3(.05,.012,0.),step(.6,e)),c*(1.+.4*p),f);a=max(x,max(b*.9,f));} // landing square
        else {a=1.-smoothstep(.42,.5,r);c=mix(c*1.2,vec3(.05,.012,.0),smoothstep(.27,.35,r));}                          // path dot
        gl_FragColor=vec4(c,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.max = max; this.k = g.attributes.aK; this.m4 = new THREE.Matrix4(); this.c = new THREE.Color();
    // Bouncing arrows above every token you can move
    const cone = new THREE.ConeGeometry(0.25, 0.42, 4); cone.rotateX(Math.PI); this.arrows = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ color: '#ff9a00', emissive: '#ff7a00', emissiveIntensity: 0.45, metalness: 0, roughness: 0.3, flatShading: true }), 4); this.arrows.count = 0; this.arrows.frustumCulled = false; this.spots = [];
  }
  update(t) { const n = this.arrows.count = this.spots.length; for (let i = 0; i < n; i++) { const s = this.spots[i]; this.m4.makeRotationY(t * 2.4 + i); this.m4.setPosition(s.x, s.y + 1.72 * s.s + 0.14 * Math.sin(t * 6 + i * 0.4), s.z); this.arrows.setMatrixAt(i, this.m4); } this.arrows.visible = n > 0; if (n) this.arrows.instanceMatrix.needsUpdate = true; }
  clear() { this.mesh.count = 0; this.spots.length = 0; }
  add(kind, x, y, z, color, s = 1) { const i = this.mesh.count; if (i >= this.max) return; this.c.set(color); this.m4.makeScale(s, 1, s).setPosition(x, y, z); this.mesh.setMatrixAt(i, this.m4); this.k.setXYZW(i, this.c.r + 0.05, this.c.g + 0.05, this.c.b + 0.05, kind); this.mesh.count++; this.mesh.instanceMatrix.needsUpdate = this.k.needsUpdate = true; }
}
