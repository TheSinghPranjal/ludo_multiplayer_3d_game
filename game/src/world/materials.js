import * as THREE from 'three';
import { G, NOISE, WIND, Q } from './shared.js';

/**
 * Collects many small pieces into one mesh with one material.
 * Each piece carries its own colour, metalness, roughness, glow and "takes the player's colour" amount.
 */
export class Kit {
  constructor() { this.g = []; }
  add(geo, o = {}) {
    const g = geo.clone(), m = o.mat ?? new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))), typeof o.s === 'number' ? new THREE.Vector3(o.s, o.s, o.s) : new THREE.Vector3(...(o.s ?? [1, 1, 1])));
    g.applyMatrix4(m); g.userData = { c: new THREE.Color(o.c ?? '#ffffff'), mat: [o.m ?? 0, o.ro ?? 0.55, o.e ?? 0, o.t ?? 0], ao: o.ao }; this.g.push(g); return this;
  }
  build() {
    let nv = 0, ni = 0; for (const g of this.g) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), M = new Float32Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
    for (const g of this.g) {
      const p = g.attributes.position, n = g.attributes.normal, u = g.userData; P.set(p.array, v * 3); N.set(n.array, v * 3);
      for (let k = 0; k < p.count; k++) { const a = u.ao ? u.ao(p.getX(k), p.getY(k), p.getZ(k), n.getY(k)) : 1; C[(v + k) * 3] = u.c.r * a; C[(v + k) * 3 + 1] = u.c.g * a; C[(v + k) * 3 + 2] = u.c.b * a; M.set(u.mat, (v + k) * 4); }
      if (g.index) for (let k = 0; k < g.index.count; k++) I[i++] = g.index.getX(k) + v; else for (let k = 0; k < p.count; k++) I[i++] = k + v;
      v += p.count; g.dispose();
    }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setAttribute('aMat', new THREE.BufferAttribute(M, 4)); o.setIndex(new THREE.BufferAttribute(I, 1)); this.g = [];
    o.computeBoundingSphere(); return o;
  }
}
export const aoUp = (y0, y1, lo = 0.35) => (x, y) => lo + (1 - lo) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));

/** The material for everything made with Kit. With `tinted`, each instance brings aTint = player colour + glow. */
export function propMaterial({ tinted = false, wear = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1 });
  m.defines = { ...m.defines, ...(tinted ? { TINTED: '' } : {}) };
  m.onBeforeCompile = s => {
    s.uniforms.uTime = G.uTime; s.uniforms.uTint = m.userData.uTint ??= { value: new THREE.Vector4(1, 1, 1, 1) };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aMat; varying vec4 vMat; varying vec3 vLoc; varying vec4 vTint;
      #ifdef TINTED
      attribute vec4 aTint;
      #else
      uniform vec4 uTint;
      #endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vMat=aMat; vLoc=position;
      #ifdef TINTED
      vTint=aTint;
      #else
      vTint=uTint;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vMat; varying vec3 vLoc; varying vec4 vTint; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vTint.rgb,vMat.w);
      float wr=${Q.low ? '.5' : 'vn3(vLoc*9.)*.65+vn3(vLoc*31.)*.35'};
      diffuseColor.rgb*=1.+(wr-.5)*${(wear * 0.35).toFixed(3)};`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(vMat.y+(wr-.5)*${wear.toFixed(3)}*.45,.05,1.);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMat.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vMat.z*vTint.w;');
  };
  m.customProgramCacheKey = () => 'prop' + tinted + wear + Q.low;
  return m;
}

/** Wood with a baked grain. Projects the texture by the strongest axis, so generated shapes need no UVs. */
export function woodMaterial(set, { scale = 0.16, rough = 1, tint = '#ffffff', along = 'x' } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, vertexColors: true, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.tA = { value: set.A }; s.uniforms.tN = { value: set.N };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vLn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vLn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vLn;uniform sampler2D tA,tN;vec4 wA,wN;vec2 wuv;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 an=abs(vLn); wuv=an.y>.6?${along === 'x' ? '(abs(vL.x)>abs(vL.z)?vL.zx:vL.xz)' : 'vL.zx'}:(an.x>an.z?vL.zy:vL.xy); wuv*=${scale.toFixed(3)};
      wA=texture2D(tA,wuv);wN=texture2D(tN,wuv);diffuseColor.rgb*=wA.rgb*wA.rgb*wN.a*1.25;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(wN.z*${rough.toFixed(2)},.08,1.);`)
      .replace('#include <normal_fragment_maps>', `vec2 wn=(wN.xy*2.-1.)*.7; vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition); vec2 dux=dFdx(wuv),duy=dFdy(wuv);
      float det=dux.x*duy.y-dux.y*duy.x; if(abs(det)>1e-9){vec3 T=normalize((dpx*duy.y-dpy*dux.y)*sign(det)),B=normalize((dpy*dux.x-dpx*duy.x)*sign(det)); normal=normalize(normal+T*wn.x+B*wn.y);}`);
  };
  m.customProgramCacheKey = () => 'wood' + scale + rough + along;
  return m;
}

/** Rock, moss and sand in one material. Moss grows on tops, sand near the water, and stone turns dark where wet. */
export function terrainMaterial(tex, { moss = 1, sand = 1, scale = 0.17 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0 }), low = Q.low;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { sA: { value: tex.stone.A }, sN: { value: tex.stone.N }, mA: { value: tex.moss.A }, mN: { value: tex.moss.N }, dA: { value: tex.sand.A }, uTime: G.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vWn;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 w4=vec4(transformed,1.); mat3 nm=mat3(modelMatrix);
      #ifdef USE_INSTANCING
      w4=instanceMatrix*w4; nm=nm*mat3(instanceMatrix);
      #endif
      vW=(modelMatrix*w4).xyz; vWn=normalize(nm*normal);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW,vWn; uniform sampler2D sA,sN,mA,mN,dA; uniform float uTime; float tR; vec3 tNrm; ${NOISE}
      vec4 tri(sampler2D t,vec3 p,vec3 b){return texture2D(t,p.zy)*b.x+texture2D(t,p.xz)*b.y+texture2D(t,p.xy)*b.z;}`)
      .replace('#include <color_fragment>', `
      vec3 wn=normalize(vWn),b=pow(abs(wn),vec3(5.)); b/=b.x+b.y+b.z; vec3 p=vW*${scale.toFixed(3)};
      vec4 a=tri(sA,p,b); vec3 st=a.rgb*a.rgb; float big=vn3(vW*.33);
      st*=.72+.6*big;
      ${low ? 'tNrm=wn;float cav=.6+.5*a.a;' : `vec3 nx=texture2D(sN,p.zy).xyw,ny=texture2D(sN,p.xz).xyw,nz=texture2D(sN,p.xy).xyw;
      vec3 q=vec3(0.,(nx.yx*2.-1.))*b.x+vec3(ny.x*2.-1.,0.,ny.y*2.-1.)*b.y+vec3(nz.xy*2.-1.,0.)*b.z; tNrm=normalize(wn+q*1.1); float cav=nx.z*b.x+ny.z*b.y+nz.z*b.z;`}
      st*=mix(.55,1.2,cav);
      vec4 mo=texture2D(mA,vW.xz*.31); vec3 mc=mo.rgb*mo.rgb*(.7+.7*vn3(vW*.21+4.));
      float mk=smoothstep(.42,.78,wn.y+(mo.a-.5)*.7+(big-.5)*.8)*smoothstep(-1.35,-.2,vW.y+big*.5)*${moss.toFixed(2)};
      vec4 sd=texture2D(dA,vW.xz*.2); float sk=smoothstep(.5,.85,wn.y)*(1.-smoothstep(-1.25,-.35,vW.y+(big-.5)*1.1))*${sand.toFixed(2)};
      vec3 col=mix(st,mc,mk); col=mix(col,sd.rgb*sd.rgb*.9,sk);
      float wet=1.-smoothstep(-1.52,-1.02+.25*big,vW.y); col*=mix(1.,.38,wet); 
      diffuseColor.rgb=col*vColor.rgb; tR=mix(mix(.86,.95,mk),.24,wet);
      ${low ? '' : 'vec2 mn=texture2D(mN,vW.xz*.31).xy*2.-1.; tNrm=normalize(mix(tNrm,normalize(wn+vec3(mn.x,0.,mn.y)*.9),mk));'}
      float cs=pow(vn2(vW.xz*1.6+uTime*.35)*vn2(vW.zx*1.9-uTime*.3),2.)*3.; diffuseColor.rgb*=1.+cs*(1.-smoothstep(-2.6,-1.55,vW.y))*step(vW.y,-1.55)*1.4;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=tR;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(tNrm,0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'terrain' + moss + sand + scale + low;
  return m;
}

const leafVS = s => {
  s.uniforms.uTime = G.uTime; s.uniforms.uWind = G.uWind;
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aWind; ${WIND}`).replace('#include <project_vertex>', `
    vec4 w4=vec4(transformed,1.); float iph=0.;
    #ifdef USE_INSTANCING
    w4=instanceMatrix*w4; iph=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);
    #endif
    w4=modelMatrix*w4; w4.xyz+=windAt(w4.xyz,vec3(aWind.xy,aWind.z+iph));
    vec4 mvPosition=viewMatrix*w4; gl_Position=projectionMatrix*mvPosition;`);
};
/** Leaves: alpha-masked, two-sided, wind-driven, and lit from behind like real foliage. */
export function leafMaterial(map, { a2c = false, tint = '#ffffff' } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, color: tint, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.68, metalness: 0, envMapIntensity: 0.8 });
  m.alphaToCoverage = a2c;
  m.onBeforeCompile = s => {
    leafVS(s); s.uniforms.uSunDir = G.uSunDir; s.uniforms.uSunCol = G.uSunCol;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunDir,uSunCol;')
      .replace('#include <alphatest_fragment>', `diffuseColor.a*=1.+max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*1024.))*.22;
      #include <alphatest_fragment>`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 vv=normalize(vViewPosition); normal=normalize(normal+vv*max(0.,.42-dot(normal,vv))); vec3 nonPerturbedNormal=normal; float faceDirection=1.;')
      .replace('#include <emissivemap_fragment>', `vec3 sv=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float bk=pow(max(dot(normalize(-vViewPosition),sv),0.),4.)*.55+max(dot(-normalize(vNormal),sv),0.)*.34;
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.25,1.1,.35)*uSunCol*bk*.95;`);
  };
  m.customProgramCacheKey = () => 'leaf' + a2c;
  return m;
}
export function barkMaterial(set) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  m.onBeforeCompile = s => {
    leafVS(s); s.uniforms.tA = { value: set.A };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;uniform sampler2D tA;').replace('#include <color_fragment>', '#include <color_fragment>\nvec4 bk=texture2D(tA,vB);diffuseColor.rgb*=vec3(.36,.245,.16)*(.35+bk.a*1.1)*(.6+bk.r);');
  };
  m.customProgramCacheKey = () => 'bark';
  return m;
}
export function leafDepthMaterial(map) {
  const m = new THREE.MeshDepthMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide }); m.onBeforeCompile = leafVS; m.customProgramCacheKey = () => 'leafdepth' + !!map; return m;
}
