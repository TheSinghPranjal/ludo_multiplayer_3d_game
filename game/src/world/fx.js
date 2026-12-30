import * as THREE from 'three';
import { G, Q, mulberry, WATER_Y, NOISE } from './shared.js';
import { FALL } from './lagoon.js';
import { surfaceTail } from './glsl.js';

const quadGeo = n => { const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); g.instanceCount = n; return g; };
const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
/** Mist, spray, fireflies and petals. Motion is computed on the GPU from a seed, so nothing is allocated or updated per particle. */
export class Ambient {
  constructor(n) {
    const R = mulberry(9), A = new Float32Array(n * 4), B = new Float32Array(n * 4); this.max = n;
    for (let i = 0; i < n; i++) { const u = i / n, k = i % 10; let p; // type, size
      if (k < 3) p = [FALL.x + (R() - 0.5) * 4, WATER_Y + 0.3, FALL.z + 1 + R() * 2, 0, 2.6 + R() * 2.6]; else if (k < 6) p = [FALL.x + (R() - 0.5) * 2.8, WATER_Y + 0.2, FALL.z + 0.9 + R(), 1, 0.05 + R() * 0.09];
      else if (k < 7) { const a = R() * 6.28, d = 11 + R() * 9; p = [Math.cos(a) * d, WATER_Y + 0.5, Math.sin(a) * d - 2, 0.5, 5 + R() * 5]; } else if (k < 9) { const a = R() * 6.28, d = 9.5 + R() * 11; p = [Math.cos(a) * d, 0.2 + R() * 3.4, Math.sin(a) * d - 3, 2, 0.13 + R() * 0.1]; } else p = [(R() - 0.5) * 36, 5 + R() * 5, (R() - 0.6) * 34, 3, 0.13 + R() * 0.09];
      A.set(p.slice(0, 4), i * 4); B.set([R(), p[4], 0.6 + R() * 0.8, R()], i * 4); }
    const g = this.g = quadGeo(n); g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...BLEND, uniforms: { uTime: G.uTime, uWind: G.uWind, uSunCol: G.uSunCol }, vertexShader: `attribute vec4 aA,aB;uniform float uTime;uniform vec4 uWind;varying vec2 vU;varying vec4 vC;varying float vT;
      void main(){float s=aB.x,k=aA.w,z=aB.y;vec3 p=aA.xyz;float a=1.;vU=uv;vT=k;vec2 q=position.xy;
        if(k<.75){float c=fract(uTime*(k<.25?.13:.045)*aB.z+s);p+=vec3(uWind.x*c*3.+sin(s*40.)*c*2.,c*(k<.25?2.6:.5),uWind.y*c*2.+c*(k<.25?3.:0.));z*=.55+c;a=sin(c*3.1416)*(k<.25?.17:.10);}
        else if(k<1.5){float c=fract(uTime*.85*aB.z+s);vec2 d=vec2(sin(s*91.),cos(s*57.));p+=vec3(d.x*c*1.7,(1.9+1.5*aB.w)*c-3.9*c*c,(.5+abs(d.y))*c*1.7);a=(1.-c)*.85;}
        else if(k<2.5){float t=uTime*aB.z*.5+s*50.;p+=vec3(sin(t)*1.2+sin(t*2.3)*.4,sin(t*1.7)*.5,cos(t*.8)*1.2);a=pow(.5+.5*sin(uTime*2.2*aB.z+s*30.),3.);}
        else{float c=fract(uTime*.045*aB.z+s);p+=vec3((uWind.x*9.+sin(uTime*.9+s*30.)*.8)*c+sin(uTime*1.7+s*20.)*.2,-c*11.,(uWind.y*7.+cos(uTime*.8+s*20.)*.7)*c);a=smoothstep(0.,.06,c)*smoothstep(1.,.9,c)*step(${WATER_Y.toFixed(1)},p.y);float r=uTime*2.*aB.z+s*20.;q=mat2(cos(r),sin(r),-sin(r),cos(r))*q;q.y*=.35+.65*abs(sin(uTime*2.6*aB.z+s*11.));}
        vC=vec4(aB.w,s,0.,a);vec4 mv=viewMatrix*vec4(p,1.);mv.xy+=q*z;if(k<.75)mv.z+=z*.62;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 uSunCol;varying vec2 vU;varying vec4 vC;varying float vT;${NOISE}
      void main(){vec2 p=vU*2.-1.;float r=length(p),a;vec4 c;
        if(vT<.75){a=smoothstep(1.,0.,r);a*=a*(.45+.9*vn2(vU*3.+vC.xy*20.))*vC.a;c=vec4(mix(vec3(1.,.80,.60),uSunCol*1.3,.35)*a*${Q.low ? '.5' : '1.'},a*.8);}
        else if(vT<1.5){a=smoothstep(1.,.2,r)*vC.a;c=vec4(vec3(1.1,.95,.82)*a,a);}
        else if(vT<2.5){a=exp(-r*r*7.)*vC.a;c=vec4(vec3(1.9,1.35,.35)*a*1.5,0.);}
        else{float d=length(p*vec2(1.,1.5)-vec2(0.,.12*p.x*p.x));a=smoothstep(.95,.8,d)*vC.a;c=vec4(mix(vec3(1.,.42,.48),vec3(1.,.72,.62),vC.x)*(.75+.35*p.y)*a,a);}
        gl_FragColor=c;${surfaceTail}}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'ambient';
  }
  set count(n) { this.g.instanceCount = Math.min(n, this.max); }
}
/** Pooled effect particles: dust, sparks, petals, splash, confetti. The pool never grows. */
export class Bursts {
  constructor(n = 260) {
    this.n = n; this.p = Array.from({ length: n }, () => ({ life: 0 })); this.i = 0; const g = this.g = quadGeo(0); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.d = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); for (const x of [this.a, this.c, this.d]) x.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', this.a); g.setAttribute('aC', this.c); g.setAttribute('aD', this.d);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...BLEND, vertexShader: 'attribute vec4 aA,aC;attribute vec2 aD;varying vec2 vU;varying vec4 vC;varying float vK;void main(){vU=uv*2.-1.;vC=aC;vK=aD.y;float r=aD.x;vec2 q=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy;if(aD.y>1.5)q.y*=.3+.7*abs(sin(r*1.7));vec4 mv=viewMatrix*vec4(aA.xyz,1.);mv.xy+=q*aA.w;mv.z+=.05;gl_Position=projectionMatrix*mv;}',
      fragmentShader: `varying vec2 vU;varying vec4 vC;varying float vK;void main(){float r=length(vU),a;if(vK<.5){a=exp(-r*r*5.)*vC.a;gl_FragColor=vec4(vC.rgb*a*2.4,0.);}else if(vK<1.5){a=smoothstep(1.,.1,r)*vC.a;gl_FragColor=vec4(vC.rgb*a,a);}else{a=smoothstep(1.,.85,vK<2.5?length(vU*vec2(1.,1.5)):max(abs(vU.x),abs(vU.y)*1.3))*vC.a;gl_FragColor=vec4(vC.rgb*a,a);}${surfaceTail}}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.col = new THREE.Color(); this.budget = 1;
  }
  /** kind: 0 spark, 1 soft puff, 2 petal, 3 confetti */
  emit(count, o) {
    count = Math.ceil(count * this.budget); for (let k = 0; k < count; k++) { const p = this.p[this.i++ % this.n], a = Math.random() * 6.283, s = (o.speed ?? 2) * (0.5 + Math.random() * 0.8), u = o.up ?? 2; this.col.set(Array.isArray(o.color) ? o.color[Math.random() * o.color.length | 0] : o.color ?? '#fff');
      Object.assign(p, { life: 1, dec: 1 / ((o.life ?? 0.8) * (0.7 + Math.random() * 0.6)), x: o.x + Math.cos(a) * (o.r ?? 0), y: o.y, z: o.z + Math.sin(a) * (o.r ?? 0), vx: Math.cos(a) * s, vy: u * (0.6 + Math.random() * 0.7), vz: Math.sin(a) * s, g: o.g ?? 6, drag: o.drag ?? 1.5, size: (o.size ?? 0.2) * (0.6 + Math.random() * 0.8), grow: o.grow ?? 0, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9, kind: o.kind ?? 0, r: this.col.r, gg: this.col.g, b: this.col.b, al: o.alpha ?? 1 }); }
  }
  update(dt) {
    let n = 0; for (const p of this.p) { if (p.life <= 0) continue; p.life -= dt * p.dec; if (p.life <= 0) continue; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; const f = Math.min(1, p.life * 2.5); this.a.setXYZW(n, p.x, p.y, p.z, p.size * (1 + p.grow * (1 - p.life))); this.c.setXYZW(n, p.r, p.gg, p.b, f * p.al); this.d.setXY(n, p.rot, p.kind); n++; }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) this.a.needsUpdate = this.c.needsUpdate = this.d.needsUpdate = true;
  }
}
/** Expanding rings of light for captures, sixes and finishes. */
export class Shocks {
  constructor(n = 6) { this.list = []; this.group = new THREE.Group(); const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, a: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 c;uniform float a;varying vec2 v;void main(){float r=length(v);float k=smoothstep(.5,.93,r)*smoothstep(1.,.95,r);gl_FragColor=vec4(c*(k*1.8+.045*step(r,.95))*a,1.);${surfaceTail}}` })); m.visible = false; m.renderOrder = 4; this.group.add(m); this.list.push({ m, t: 1, d: 1, R: 1 }); } this.i = 0; }
  fire(x, y, z, color, R = 2, d = 0.6) { const s = this.list[this.i++ % this.list.length]; s.t = 0; s.d = d; s.R = R; s.m.position.set(x, y, z); s.m.material.uniforms.c.value.set(color); s.m.visible = true; }
  update(dt) { for (const s of this.list) if (s.m.visible) { s.t += dt / s.d; if (s.t >= 1) { s.m.visible = false; continue; } const e = 1 - Math.pow(1 - s.t, 3); s.m.scale.set(s.R * e + 0.01, 1, s.R * e + 0.01); s.m.material.uniforms.a.value = (1 - s.t) ** 1.5; } }
}
/** Golden light shafts through haze: soft cards that brighten and fade like moving cloud gaps. */
export function lightShafts() {
  const n = 7, g = quadGeo(n), A = new Float32Array(n * 4), R = mulberry(3); [[-13, -12], [-9.5, -16.5], [-5, -15], [-16.5, -7], [-1.2, -19], [-19, -14], [-12, -20]].forEach(([x, z], i) => A.set([x, z, 2.4 + R() * 2.6, R()], i * 4)); g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: G.uTime, uSunCol: G.uSunCol, uK: { value: 1 } }, vertexShader: 'attribute vec4 aA;varying vec2 vU;varying float vS;uniform float uTime;void main(){vU=uv;vS=aA.w;vec3 a=vec3(aA.x+7.5,-1.6,aA.y+7.),b=vec3(aA.x-4.,12.,aA.y-5.);vec3 c=mix(a,b,uv.y);vec3 s=normalize(cross(b-a,cameraPosition-c));c+=s*(uv.x-.5)*aA.z*(1.25-.5*uv.y);gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);}',
    fragmentShader: `varying vec2 vU;varying float vS;uniform float uTime,uK;uniform vec3 uSunCol;${NOISE}void main(){float x=abs(vU.x-.5)*2.;float e=pow(1.-x,1.6)*(.55+.45*vn2(vec2(vU.x*9.+vS*30.,uTime*.12)));float v=smoothstep(0.,.18,vU.y)*smoothstep(1.,.35,vU.y);float f=.55+.45*sin(uTime*.22+vS*20.);gl_FragColor=vec4(uSunCol*e*v*f*.17*uK,1.);${surfaceTail}}` })); m.frustumCulled = false; m.renderOrder = 8; m.name = 'shafts'; return m;
}
