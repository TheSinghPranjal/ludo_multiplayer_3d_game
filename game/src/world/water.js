import * as THREE from 'three';
import { G, NOISE, FOG_FN, WATER_Y, Q, smooth } from './shared.js';
import { shore, ground, ROCKS, FALL } from './lagoon.js';

/** Bakes the flow map: which way water runs (RG), distance to the nearest edge (B) and depth (A). */
export function flowMap(n = 160, half = 40) {
  const d = new Uint8Array(n * n * 4), box = (x, z) => { const q = Math.max(Math.abs(x) - 7.2, 0), w = Math.max(Math.abs(z) - 7.2, 0); return Math.hypot(q, w) - 2.45; };
  const edge = (x, z) => { let e = Math.min(-shore(x, z), box(x, z)); for (const r of ROCKS) e = Math.min(e, Math.hypot(x - r[0], z - r[1]) - r[2] * 0.82); return e; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) * 2 - 1) * half, z = (j / (n - 1) * 2 - 1) * half, e = edge(x, z);
    // away from the waterfall, out toward the open sea, and around anything solid
    let fx = -0.35, fz = -0.2; const wx = x - FALL.x, wz = z - FALL.z, wl = Math.hypot(wx, wz) + 0.6; fx += wx / wl * 5 / (1 + wl * 0.35); fz += wz / wl * 5 / (1 + wl * 0.35);
    const h = 0.4, gx = (edge(x + h, z) - edge(x - h, z)) / (2 * h), gz = (edge(x, z + h) - edge(x, z - h)) / (2 * h), dot = fx * gx + fz * gz; if (dot < 0) { const k = smooth(4, 0.2, e); fx -= gx * dot * k; fz -= gz * dot * k; }
    const l = Math.hypot(fx, fz) || 1, m = Math.min(1, l / 2.4) / l; const o = (j * n + i) * 4;
    d[o] = 127.5 + 127.5 * fx * m; d[o + 1] = 127.5 + 127.5 * fz * m; d[o + 2] = 255 * Math.min(1, Math.max(0, e / 8 + 0.1)); d[o + 3] = 255 * Math.min(1, Math.max(0, (WATER_Y - ground(x, z)) / 3 + 0.05));
  }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.userData = { half }; return t;
}
export const WAVE = /* glsl */`float wave(vec2 p,float t){return sin(p.x*.42+t*.9)*.022+sin(p.y*.55-t*.75+p.x*.2)*.02+sin((p.x+p.y)*.9+t*1.4)*.009;}`;
export const waveAt = (x, z, t) => Math.sin(x * 0.42 + t * 0.9) * 0.022 + Math.sin(z * 0.55 - t * 0.75 + x * 0.2) * 0.02 + Math.sin((x + z) * 0.9 + t * 1.4) * 0.009;

export class Water {
  constructor(tex, sky) {
    const nr = 46, na = 72, P = [], I = []; for (let i = 0; i <= nr; i++) { const t = i / nr, r = 5 + 34 * t + 620 * Math.pow(t, 6); for (let j = 0; j < na; j++) { const a = j / na * 6.28318; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } } for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    this.flow = flowMap(); this.rt = null; this.reflectOn = { value: 0 }; this.mat4 = new THREE.Matrix4(); this.rings = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0));
    this.uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: G.uTime, uSunDir: G.uSunDir, uSunCol: G.uSunCol, tR: { value: tex.ripple.N }, tC: { value: tex.ripple.A }, tF: { value: this.flow }, tM: { value: null }, uMirror: { value: this.mat4 }, uOn: this.reflectOn, uRings: { value: this.rings }, uHor: sky.uniforms.uHor, uZen: sky.uniforms.uZen, uGlow: { value: new THREE.Vector4(1, 0.6, 0.25, 0) } };
    this.material = new THREE.ShaderMaterial({ transparent: true, fog: true, uniforms: this.uniforms,
      vertexShader: `uniform float uTime;uniform mat4 uMirror;varying vec3 vW;varying vec4 vM;${WAVE}
        #include <common>
        #include <fog_pars_vertex>
        void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;float r=length(p.xz);p.y+=wave(p.xz,uTime)*smoothstep(90.,20.,r);vW=p;vM=uMirror*vec4(p.x,${WATER_Y.toFixed(2)},p.z,1.);vec4 mvPosition=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uTime,uOn;uniform vec3 uSunDir,uSunCol,uHor,uZen;uniform sampler2D tR,tC,tF,tM;uniform vec4 uRings[4],uGlow;varying vec3 vW;varying vec4 vM;
        #include <common>
        #include <fog_pars_fragment>
        ${NOISE}
        vec3 skyCol(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(y,.45));float s=max(dot(d,uSunDir),0.);return c+uSunCol*(pow(s,5.)*.35+pow(s,60.)*1.2);}
        void main(){
          vec2 fuv=vW.xz/80.+.5;float in_=step(abs(fuv.x-.5),.499)*step(abs(fuv.y-.5),.499);vec4 F=mix(vec4(.45,.47,1.,1.),texture2D(tF,clamp(fuv,.002,.998)),in_);
          vec2 fl=(F.xy*2.-1.);float ed=(F.z-.1)*8.,dep=(F.w-.05)*3.;
          // two samples half a cycle apart, cross-faded: water streams along the flow map without a visible jump
          float t=uTime*.16,p0=fract(t),p1=fract(t+.5),k=abs(1.-2.*p0);vec2 q=vW.xz*.085;
          vec2 a=mix(texture2D(tR,q-fl*p0*.33).xy,texture2D(tR,q+.37-fl*p1*.33).xy,k)*2.-1.;
          vec2 b=mix(texture2D(tR,q*2.9-fl*p0*.7+uTime*.006).xy,texture2D(tR,q*2.9+.61-fl*p1*.7).xy,k)*2.-1.;
          float V=length(cameraPosition-vW);float far_=smoothstep(140.,18.,V);vec2 n2=(a*.55+b*.5)*mix(.16,1.,far_);
          for(int i=0;i<4;i++){vec2 o=vW.xz-uRings[i].xy;float age=uTime-uRings[i].z,d=length(o),w=d-age*3.4;n2+=normalize(o+1e-4)*sin(w*5.)*exp(-w*w*1.6)*exp(-age*1.5)*uRings[i].w*step(0.,age)*1.4;}
          vec3 N=normalize(vec3(n2.x*.42,1.,n2.y*.42)),E=normalize(cameraPosition-vW);
          float nv=max(dot(N,E),0.),fr=.03+.97*pow(1.-nv,4.2);
          vec3 R=reflect(-E,N);R.y=abs(R.y);vec3 rf=skyCol(R);if(uOn<.5)rf*=mix(.45,1.,smoothstep(.0,.35,dot(normalize(R.xz+1e-4),normalize(uSunDir.xz))))*.8;
          if(uOn>.5){vec2 m=vM.xy/vM.w+N.xz*vec2(.075,.11)*min(1.,18./V*2.2);vec4 mr=texture2D(tM,clamp(m,.003,.997));rf=mix(rf,mr.rgb,mr.a);}
          vec3 deep=vec3(.006,.052,.06),shal=vec3(.05,.27,.23),body=mix(shal,deep,1.-exp(-max(dep,0.)*.95));
          body+=vec3(.05,.12,.06)*pow(max(dot(-E,uSunDir),0.),2.)*.6+vec3(.02,.06,.045)*(n2.x+n2.y)*.6;
          float ao=mix(.42,1.,smoothstep(0.,2.6,ed));body*=ao;
          vec3 col=mix(body,rf,clamp(fr*1.08+.05,0.,1.));
          vec3 Hh=normalize(uSunDir+E);float sp=pow(max(dot(normalize(vec3(n2.x*.85,1.,n2.y*.85)),Hh),0.),520.);col+=uSunCol*sp*6.;
          // foam where water meets anything solid, streaming with the current
          vec4 c0=texture2D(tC,vW.xz*.23-fl*p0*.6),c1=texture2D(tC,vW.xz*.23+.43-fl*p1*.6);float fo=mix(c0.a,c1.a,k),fn=mix(c0.r,c1.r,k);
          float line=smoothstep(.34+.12*sin(uTime*.8+vW.x*.7+vW.z*.5),.0,ed)*smoothstep(.50,.72,fo+.1);line+=smoothstep(1.1,.25,ed)*smoothstep(.60,.74,fo)*.35;
          float wf=length((vW.xz-vec2(${FALL.x.toFixed(1)},${(FALL.z + 0.9).toFixed(1)}))*vec2(.8,1.));line+=smoothstep(4.2,.5,wf)*smoothstep(.42,.66,fo+.26*smoothstep(3.,.3,wf));
          line=clamp(line,0.,1.)*in_;col=mix(col,vec3(.93,.80,.64)*(.55+.5*fn),line*.7);
          float al=mix(1.,smoothstep(-.05,.85,dep)*.93+.07,in_);al=max(al,line);al=mix(al,1.,fr);
          gl_FragColor=vec4(col,al);
          #include <fog_fragment>
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.position.y = WATER_Y; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.name = 'water';
    this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(1); this.plane = new THREE.Plane(); this.cp = new THREE.Vector4(); this.ringI = 0;
  }
  setScale(renderer, w, h, scale) {
    this.rt?.dispose(); this.rt = null; this.uniforms.tM.value = null; this.reflectOn.value = 0; if (!scale) return;
    this.rt = new THREE.WebGLRenderTarget(Math.max(64, w * scale | 0), Math.max(64, h * scale | 0), { type: THREE.HalfFloatType, depthBuffer: true }); this.uniforms.tM.value = this.rt.texture; this.reflectOn.value = 1;
  }
  ripple(x, z, power = 1) { const r = this.rings[this.ringI++ % 4]; r.set(x, z, G.uTime.value, power); }
  /** Planar reflection: draws layer 1 once more from below the water with everything under it clipped away. */
  renderMirror(renderer, scene, camera) {
    if (!this.rt) return; const c = this.cam, y = WATER_Y; c.projectionMatrix.copy(camera.projectionMatrix); c.up.set(0, 1, 0);
    camera.updateMatrixWorld(); const e = V1.setFromMatrixPosition(camera.matrixWorld), d = V2.set(0, 0, -1).transformDirection(camera.matrixWorld), u = V3.set(0, 1, 0).transformDirection(camera.matrixWorld);
    c.position.set(e.x, 2 * y - e.y, e.z); c.up.set(u.x, -u.y, u.z); c.lookAt(e.x + d.x, 2 * y - e.y - d.y, e.z + d.z); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.mat4.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.mat4.multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    this.plane.setComponents(0, 1, 0, -y + 0.04).applyMatrix4(c.matrixWorldInverse); this.cp.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant);
    const p = c.projectionMatrix, m = p.elements, qx = (Math.sign(this.cp.x) + m[8]) / m[0], qy = (Math.sign(this.cp.y) + m[9]) / m[5], qw = (1 + m[10]) / m[14], s = 2 / (this.cp.x * qx + this.cp.y * qy - this.cp.z + this.cp.w * qw);
    m[2] = this.cp.x * s; m[6] = this.cp.y * s; m[10] = this.cp.z * s + 1; m[14] = this.cp.w * s;
    const o = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate, ca = renderer.getClearAlpha(); renderer.shadowMap.autoUpdate = false; renderer.setClearAlpha(0); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(o); renderer.shadowMap.autoUpdate = sh; renderer.setClearAlpha(ca);
  }
}
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();

export function buildWaterfall() {
  const nx = 14, ny = 26, P = [], U = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, w = FALL.w * (0.82 + 0.3 * v), arc = Math.min(1, v * 5), z = FALL.z - 2.6 + 2.2 * Math.sin(arc * 1.57) + v * 0.9 + 0.25 * Math.sin(u * 9) * v + 0.35 * Math.cos((u - 0.5) * 3.1); const y = v < 0.1 ? FALL.top - v * 2 : FALL.top - 0.2 - (v - 0.1) / 0.9 * (FALL.top - WATER_Y); P.push(FALL.x + (u - 0.5) * w, y, z); U.push(u, v); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: G.uTime, uSunCol: G.uSunCol },
    vertexShader: `varying vec2 vUv;uniform float uTime;
      #include <common>
      #include <fog_pars_vertex>
      void main(){vUv=uv;vec3 p=position;p.z+=sin(uv.y*20.-uTime*6.+uv.x*12.)*.05*uv.y;vec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vUv;uniform float uTime;uniform vec3 uSunCol;
      #include <common>
      #include <fog_pars_fragment>
      ${NOISE}
      void main(){float s=vUv.y;float d=uTime*1.5;float a=vn2(vec2(vUv.x*13.,s*3.2-d*1.2)),b=vn2(vec2(vUv.x*31.,s*6.-d*2.3)),c=vn2(vec2(vUv.x*70.,s*10.-d*3.6));float n=a*.5+b*.32+c*.18;
        float e=smoothstep(0.,.14,vUv.x+.1*(a-.5))*smoothstep(1.,.86,vUv.x-.1*(b-.5));float foam=smoothstep(.36,.72,n+.14*s);
        vec3 col=mix(vec3(.10,.27,.27),vec3(1.05,.93,.80),foam)+uSunCol*pow(foam,3.)*.3;float al=e*(.5+.5*foam)*smoothstep(0.,.04,s);
        gl_FragColor=vec4(col,al);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.layers.enable(1); o.renderOrder = 2; o.name = 'waterfall'; return o;
}
