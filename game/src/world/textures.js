import * as THREE from 'three';
import { NOISE } from './shared.js';

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam = new THREE.Camera(), scn = new THREE.Scene(); scn.add(quad); quad.frustumCulled = false;
export function pass(renderer, rt, material) { quad.material = material; const o = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scn, cam); renderer.setRenderTarget(o); }

const LIB = NOISE + /* glsl */`
varying vec2 vUv;
float ph(vec2 i,float P){return h12(mod(i,P)+.5);}
float pn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(ph(i,P),ph(i+vec2(1,0),P),f.x),mix(ph(i+vec2(0,1),P),ph(i+vec2(1,1),P),f.x),f.y);}
float pf(vec2 u,float P){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*pn(u*P,P);P*=2.;a*=.5;}return s;}
vec2 pw(vec2 u,float P){vec2 p=u*P,i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=i+o;vec2 r=o+vec2(ph(c,P),ph(c+17.,P))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
`;
// Each recipe returns colour in rgb (linear) and height in a. Everything tiles.
const RECIPES = {
  stone: /* glsl */`vec4 S(vec2 u){vec2 w=u+.035*vec2(pf(u,4.),pf(u+.37,4.));vec2 c=pw(w,5.);float crack=smoothstep(.0,.09,c.y-c.x);float m=smoothstep(.35,.6,pf(u+.2,3.));crack=mix(1.,crack,m);
   float n=pf(u,6.),g=pf(u+.5,40.);float h=n*.62+.28*crack+.16*g;float lich=smoothstep(.56,.68,pf(u+.71,9.))*smoothstep(.4,.6,g);
   vec3 col=mix(vec3(.17,.145,.12),vec3(.47,.40,.32),n*.9+.25*g);col*=mix(.42,1.,crack);col=mix(col,vec3(.52,.5,.34),lich*.45);return vec4(col,h);}`,
  moss: /* glsl */`vec4 S(vec2 u){float n=pf(u,5.),g=pf(u+.3,48.),t=pf(u+.6,22.);float h=.35*n+.4*t+.35*g;vec3 col=mix(vec3(.035,.075,.012),vec3(.19,.27,.045),h);col=mix(col,vec3(.34,.30,.08),smoothstep(.55,.75,n)*.45);return vec4(col,h);}`,
  sand: /* glsl */`vec4 S(vec2 u){float r=.5+.5*sin((u.y+.05*pf(u,4.))*6.2832*9.+3.*pf(u,3.));float g=pf(u,64.);float h=.4*r+.3*g+.3*pf(u,5.);vec3 col=mix(vec3(.50,.36,.21),vec3(.86,.69,.45),h);return vec4(col,h);}`,
  wood: /* glsl */`vec4 S(vec2 u){float pl=floor(u.y*4.);float o=h12(vec2(pl,3.));vec2 q=vec2(u.x+o,u.y);float wob=pf(vec2(q.x,q.y),3.)*.9;float rings=.5+.5*sin((q.y*4.*7.+wob*7.+o*20.)*3.);float fib=pn(vec2(q.x*6.,q.y*160.),160.);float fine=pn(vec2(q.x*24.,q.y*256.),256.);
   float seam=smoothstep(0.,.018,abs(fract(u.y*4.+.5)-.5));float v=.5*rings+.3*fib+.2*fine;vec3 col=mix(vec3(.155,.06,.022),vec3(.50,.245,.095),v)*(.78+.42*o);col*=mix(.25,1.,seam);return vec4(col,.55*seam+.2*fib+.18*rings+.07*fine);}`,
  ripple: /* glsl */`vec4 S(vec2 u){float a=pf(u,5.),b=1.-abs(2.*pf(u+.31+.05*a,7.)-1.);float h=.55*a+.45*b;return vec4(vec3(pf(u+.13,12.)),h);}`,
};
const ROUGH = { stone: '.78+.2*(1.-h)', moss: '.93', sand: '.9', wood: '.30+.35*(1.-h)', ripple: '.1' };
const BUMP = { stone: 5.5, moss: 7, sand: 2.4, wood: 2.2, ripple: 3.2 };

/** Bakes one tiling PBR set on the GPU: A = sqrt colour + height, N = normal xy, roughness, cavity. */
export function bakeSet(renderer, kind, size) {
  const mk = () => { const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) }); return t; };
  const A = mk(), N = mk();
  const ma = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: LIB + RECIPES[kind] + 'void main(){vec4 c=S(vUv);gl_FragColor=vec4(sqrt(clamp(c.rgb,0.,1.)),clamp(c.a,0.,1.));}', depthTest: false });
  pass(renderer, A, ma); ma.dispose();
  const mn = new THREE.ShaderMaterial({ vertexShader: VS, uniforms: { t: { value: A.texture } }, fragmentShader: `uniform sampler2D t;varying vec2 vUv;void main(){float e=1./${size}.;float h=textureLod(t,vUv,0.).a;float x=textureLod(t,vUv+vec2(e,0),0.).a-textureLod(t,vUv-vec2(e,0),0.).a,y=textureLod(t,vUv+vec2(0,e),0.).a-textureLod(t,vUv-vec2(0,e),0.).a;
   vec3 n=normalize(vec3(-vec2(x,y)*${(BUMP[kind] * size / 512).toFixed(2)},1.));float b=textureLod(t,vUv,4.).a;gl_FragColor=vec4(n.xy*.5+.5,${ROUGH[kind]},clamp(.75+(h-b)*1.8,0.,1.));}`, depthTest: false });
  pass(renderer, N, mn); mn.dispose();
  return { A: A.texture, N: N.texture };
}

/** Leaf atlas, painted once: frond, leaf spray, big leaf, fern, grass, flower, lily pad, petals. 4 x 2 cells. */
export function leafAtlas() {
  const S = 1024, c = document.createElement('canvas'); c.width = S; c.height = S; const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const cell = (x, y, w, h, f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const hsl = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;
  let sd = 7; const R = () => ((sd = Math.imul(sd, 48271) % 2147483647) & 0x7fffffff) / 2147483647;
  const leaf = (x, y, a, L, W, col, vein) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.25, -W, L * 0.7, -W * 0.8, L, 0); g.bezierCurveTo(L * 0.7, W * 0.8, L * 0.25, W, 0, 0); g.fill(); if (vein) { g.strokeStyle = vein; g.lineWidth = Math.max(1, W * 0.12); g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.92, 0); g.stroke(); } g.restore(); };
  // 0: palm frond, half blade is mirrored by geometry. x along length, y from midrib outwards
  cell(0, 0, 1024, 256, (w, h) => {
    for (let i = 0; i < 58; i++) { const t = i / 58, x = 14 + t * (w - 60), L = h * (0.98 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.93)), 0.65)) * (0.88 + 0.16 * R());
      leaf(x, h - 5, -Math.PI / 2 + 0.62 + 0.25 * t + R() * 0.06, L * 1.12, 5.5 + 2.5 * R(), hsl(80 + R() * 28, 46 + R() * 16, 24 + R() * 15 + t * 6)); }
    g.fillStyle = hsl(52, 45, 42); g.fillRect(0, h - 9, w * 0.97, 9);
  });
  // 1: leaf spray for the fractal trees
  cell(0, 256, 384, 384, (w, h) => { g.strokeStyle = '#4a3418'; g.lineWidth = 5; for (let b = 0; b < 7; b++) { const a = -Math.PI / 2 + (b - 3) * 0.42, L = w * 0.34; const x = w / 2 + Math.cos(a) * L, y = h * 0.62 + Math.sin(a) * L; g.beginPath(); g.moveTo(w / 2, h * 0.93); g.quadraticCurveTo(w / 2, h * 0.62, x, y); g.stroke();
      for (let i = 0; i < 9; i++) { const t = 0.25 + 0.75 * i / 8, px = w / 2 + (x - w / 2) * t, py = h * 0.75 + (y - h * 0.75) * t; leaf(px, py, a + (i & 1 ? 0.85 : -0.85) + (R() - 0.5) * 0.7, w * (0.13 + 0.06 * R()), 14, hsl(78 + R() * 34, 48 + R() * 18, 21 + R() * 20), hsl(75, 40, 48)); } } });
  // 2: big banana leaf, x along length, full width
  cell(384, 256, 640, 192, (w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, hsl(100, 52, 25)); gr.addColorStop(0.5, hsl(84, 56, 40)); gr.addColorStop(1, hsl(104, 52, 24)); g.fillStyle = gr; g.beginPath(); g.moveTo(4, h / 2); const top = [], bot = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60, y = h * 0.48 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.55), cut = R() < 0.16 ? 0.35 : 1; top.push([t * (w - 8) + 4, h / 2 - y * cut]); bot.push([t * (w - 8) + 4, h / 2 + y * (R() < 0.16 ? 0.4 : 1)]); }
    top.forEach(p => g.lineTo(...p)); bot.reverse().forEach(p => g.lineTo(...p)); g.fill(); g.strokeStyle = hsl(74, 50, 52); g.lineWidth = 6; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w - 12, h / 2); g.stroke(); g.lineWidth = 1.5; g.globalAlpha = 0.5; for (let i = 0; i < 40; i++) { const x = i / 40 * w; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 24, h / 2 + s * h * 0.25, x + 44, h / 2 + s * h * 0.5); g.stroke(); } } });
  // 3: fern, x along length
  cell(384, 448, 640, 192, (w, h) => { for (let i = 0; i < 40; i++) { const t = i / 40, L = h * 0.47 * Math.pow(1 - t, 0.6) * Math.min(1, 0.35 + t * 5); for (const s of [-1, 1]) leaf(8 + t * (w - 20), h / 2, s * (1.2 - t * 0.35), L * 1.05, 6.5, hsl(88 + R() * 22, 52, 25 + R() * 13 + t * 10)); } g.fillStyle = hsl(60, 40, 35); g.fillRect(0, h / 2 - 2.5, w * 0.95, 5); });
  // 4: grass tuft
  cell(0, 640, 384, 384, (w, h) => { for (let i = 0; i < 46; i++) { const x = w * (0.3 + 0.4 * R()), bend = (x / w - 0.5) * w * 1.6 + (R() - 0.5) * 60, H = h * (0.5 + 0.46 * R()); g.fillStyle = hsl(66 + R() * 34, 46 + R() * 14, 24 + R() * 24); g.beginPath(); g.moveTo(x - 6, h); g.quadraticCurveTo(x, h - H * 0.6, x + bend * 0.5, h - H); g.quadraticCurveTo(x + 6, h - H * 0.5, x + 6, h); g.fill(); } });
  // 5: hibiscus
  cell(384, 640, 320, 320, (w, h) => { g.translate(w / 2, h / 2); for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * Math.PI * 0.4); const q = g.createRadialGradient(0, 0, 8, 0, -70, 110); q.addColorStop(0, '#7a0f2c'); q.addColorStop(0.35, '#ef3e58'); q.addColorStop(1, '#ff9a7e'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-92, -58, -72, -160, 0, -142); g.bezierCurveTo(72, -160, 92, -58, 0, 0); g.fill(); g.restore(); } g.strokeStyle = '#ffd76a'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(26, -62); g.stroke(); });
  // 6: lily pad
  cell(704, 640, 320, 320, (w, h) => { g.translate(w / 2, h / 2); const q = g.createRadialGradient(0, 0, 10, 0, 0, 152); q.addColorStop(0, hsl(86, 48, 44)); q.addColorStop(0.75, hsl(104, 46, 28)); q.addColorStop(1, hsl(40, 48, 33)); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 152, 0.22, Math.PI * 2 - 0.22); g.fill(); g.strokeStyle = hsl(80, 42, 52); g.globalAlpha = 0.55; g.lineWidth = 3; for (let i = 0; i < 14; i++) { const a = 0.3 + i / 14 * 5.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 146, Math.sin(a) * 146); g.stroke(); } });
  // Fill colour under transparent texels so leaf edges never show dark fringes
  const im = g.getImageData(0, 0, S, S), d = im.data; const avg = [86, 104, 40];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = avg[0]; d[i + 1] = avg[1]; d[i + 2] = avg[2]; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
/** Atlas rectangles as [u0, v0, u1, v1], v downwards as painted. */
export const LEAF = { frond: [0, 0, 1, 0.25], spray: [0.012, 0.264, 0.363, 0.613], big: [0.375, 0.262, 1, 0.4255], fern: [0.375, 0.45, 1, 0.613], grass: [0.012, 0.637, 0.363, 0.998], flower: [0.385, 0.635, 0.6775, 0.9275], lily: [0.6975, 0.635, 0.99, 0.9275] };

export function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.18, 'rgba(255,255,255,.5)'); q.addColorStop(0.5, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); return t;
}
