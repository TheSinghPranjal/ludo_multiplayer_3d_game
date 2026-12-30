import * as THREE from 'three';

export const WATER_Y = -1.6;
export const PLAYER_COLORS = ['#d5322b', '#1f9a57', '#f3ae12', '#2467d6'];
export const PLAYER_NAMES = ['Red', 'Green', 'Yellow', 'Blue'];

/** Uniforms every material shares, so one write per frame moves the whole world. */
export const G = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector4(0.8, 0.6, 1, 0) }, // direction x,z, strength, gust travel
  uSunDir: { value: new THREE.Vector3(-0.5, 0.6, -0.62).normalize() },
  uSunCol: { value: new THREE.Color(1, 0.72, 0.42) },
};

export function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Small CPU noise used for terrain, rocks and plant placement
const hash3 = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let u = x - X, v = y - Y, w = z - Z;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a, b, t) => a + (b - a) * t, H = (a, b, c) => hash3(X + a, Y + b, Z + c);
  return l(l(l(H(0, 0, 0), H(1, 0, 0), u), l(H(0, 1, 0), H(1, 1, 0), u), v), l(l(H(0, 0, 1), H(1, 0, 1), u), l(H(0, 1, 1), H(1, 1, 1), u), v), w) * 2 - 1;
}
export const fbm3 = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= 0.5; } return s; };
export const ridged3 = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise3(x, y, z)); s += a * n * n; x = x * 2.1 + 5.2; y = y * 2.1 + 1.3; z = z * 2.1 + 8.1; a *= 0.5; } return s; };
export function worley3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = 9, b = 9;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
    const p = X + i, q = Y + j, r = Z + k, d = Math.hypot(p + hash3(p, q, r) - x, q + hash3(p + 31, q, r) - y, r + hash3(p, q + 57, r) - z);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return [a, b];
}
export const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const mix = (a, b, t) => a + (b - a) * t;

export const NOISE = /* glsl */`
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
`;

/** One wind for the whole world: slow sway, travelling gusts and fast leaf flutter. */
export const WIND = /* glsl */`
uniform float uTime; uniform vec4 uWind;
float gust(vec2 p){ float a=dot(p,uWind.xy); return .45+.35*sin(a*.11-uWind.w*.9)+.3*sin(a*.23-uWind.w*1.7+p.y*.13); }
vec3 windAt(vec3 wp, vec3 w){ // w: sway, flutter, phase
  float g=gust(wp.xz)*uWind.z, t=uTime;
  vec3 o=vec3(uWind.x,0.,uWind.y)*w.x*(g*1.1+.18*sin(t*1.3+w.z*6.28+wp.x*.2));
  o.y-=w.x*g*.28;
  float f=w.y*(.35+g);
  o+=vec3(sin(t*5.1+wp.x*2.1+w.z*9.),sin(t*4.3+wp.z*2.3+w.z*5.),cos(t*4.7+wp.y*2.7+w.z*7.))*f*.09;
  return o; }
`;

// Height fog with golden light scattering toward the sun, for every material in the scene.
THREE.ShaderChunk.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
varying vec3 vFogW;
#endif`;
THREE.ShaderChunk.fog_vertex = /* glsl */`
#ifdef USE_FOG
vFogW=cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz;
#endif`;
export const FOG_FN = /* glsl */`
vec3 applyFog(vec3 col, vec3 w, vec3 fc, float dens){
  vec3 v=w-cameraPosition; float d=length(v); vec3 rd=v/max(d,1e-3);
  float k=.22, y0=-1.6, ry=abs(rd.y)<1e-3?1e-3:rd.y;
  float hf=dens*26.*exp(-max(cameraPosition.y-y0,-2.)*k)*(1.-exp(-clamp(d*ry*k,-30.,30.)))/(ry*k);
  float f=1.-exp(-max(hf,0.)*.1-d*dens*.32);
  float s=max(dot(rd,normalize(vec3(-.5,.2,-.84))),0.);
  vec3 c=mix(fc,vec3(1.35,.62,.24),.7*s*s*s);
  return mix(col,c,clamp(f,0.,.96)); }`;
THREE.ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
uniform vec3 fogColor; varying vec3 vFogW; uniform float fogDensity;
${FOG_FN}
#endif`;
THREE.ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vFogW,fogColor,fogDensity);
#endif`;
// three applies fog after tone mapping. In this game fog must be mixed in linear light, so swap the order.
for (const k of ['meshphysical', 'standard', 'physical', 'basic', 'points']) {
  const L = THREE.ShaderLib[k]; if (!L) continue;
  L.fragmentShader = L.fragmentShader.replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#include <fog_fragment>\n#include <tonemapping_fragment>');
}
/** Film curve and colour grade: warm highlights, teal shadows, soft shoulder. Used by every quality level. */
export const GRADE = /* glsl */`
vec3 aces(vec3 x){const mat3 m1=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),m2=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=m1*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(m2*x,0.,1.);}
vec3 grade(vec3 c,float warm){c=aces(c*1.08);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(c,c*vec3(.90,1.03,1.10),(1.-smoothstep(0.,.42,l))*.55);c=mix(c,c*vec3(1.06,1.005,.92),smoothstep(.35,.95,l)*.6);c=mix(vec3(l),c,1.1+.22*warm);c=mix(c,c*c*(3.-2.*c),.18);return max(c*mix(vec3(1.),vec3(1.05,.99,.9),warm),0.);}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, GRADE + '\nvec3 CustomToneMapping(vec3 color){return grade(color*toneMappingExposure,.35);}');
/** Renderer info shared by modules. Filled in by the stage. */
export const Q = { tier: 'high', tex: 1024, low: false };
