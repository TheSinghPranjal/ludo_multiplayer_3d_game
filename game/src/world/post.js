import * as THREE from 'three';
import { pass } from './textures.js';
import { GRADE } from './shared.js';
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const mat = (uniforms, fs) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'varying vec2 vUv;' + fs, depthTest: false, depthWrite: false });
/** HDR frame -> ambient occlusion -> bloom -> depth blur -> film grade. Every step can be switched off per quality level. */
export class Post {
  constructor(renderer) {
    this.r = renderer; this.opt = { msaa: 4, ao: true, bloom: true }; this.mips = [];
    const T = () => ({ value: null }), px = () => ({ value: new THREE.Vector2() });
    this.down = mat({ t: T(), p: px(), first: { value: 0 } }, `uniform sampler2D t;uniform vec2 p;uniform float first;vec3 g(vec2 o){vec3 c=min(texture2D(t,vUv+o*p).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.05,2.1,l);c/=1.+.06*l;}return c;}void main(){vec3 c=g(vec2(0))*.25+(g(vec2(-1.2,-1.2))+g(vec2(1.2,-1.2))+g(vec2(-1.2,1.2))+g(vec2(1.2,1.2)))*.1875;gl_FragColor=vec4(c,1.);}`);
    this.up = mat({ t: T(), p: px(), k: { value: 1 } }, `uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*.25;c+=(texture2D(t,vUv+vec2(p.x,0)).rgb+texture2D(t,vUv-vec2(p.x,0)).rgb+texture2D(t,vUv+vec2(0,p.y)).rgb+texture2D(t,vUv-vec2(0,p.y)).rgb)*.125+(texture2D(t,vUv+p).rgb+texture2D(t,vUv-p).rgb+texture2D(t,vUv+vec2(p.x,-p.y)).rgb+texture2D(t,vUv+vec2(-p.x,p.y)).rgb)*.0625;gl_FragColor=vec4(c*k,1.);}`); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.aoM = mat({ d: T(), p: px(), pr: { value: new THREE.Matrix4() }, pi: { value: new THREE.Matrix4() }, R: { value: 0.9 } }, `uniform sampler2D d;uniform vec2 p;uniform mat4 pr,pi;uniform float R;
      vec3 V(vec2 u){float z=textureLod(d,u,0.).r;vec4 q=pi*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}
      void main(){float z0=textureLod(d,vUv,0.).r;if(z0>.99999){gl_FragColor=vec4(1.);return;}vec3 P=V(vUv);vec3 l=P-V(vUv-vec2(p.x,0)),r=V(vUv+vec2(p.x,0))-P,b=P-V(vUv-vec2(0,p.y)),t=V(vUv+vec2(0,p.y))-P;vec3 dx=abs(l.z)<abs(r.z)?l:r,dy=abs(b.z)<abs(t.z)?b:t;vec3 N=normalize(cross(dx,dy));
        float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;float s=R*pr[1][1]*.5/-P.z;s=min(s,.12);float o=0.;for(int i=0;i<10;i++){float k=(float(i)+.5)/10.;float an=a+float(i)*2.399963;vec2 u=vUv+vec2(cos(an)*p.x/p.y,sin(an))*s*sqrt(k);vec3 v=V(u)-P;float dd=dot(v,v);o+=max(0.,dot(v,N)-.035)/(dd+.06)*max(0.,1.-dd/(R*R*1.6));}
        gl_FragColor=vec4(clamp(1.-o*R*.2,0.,1.),clamp(-P.z/200.,0.,1.),0.,1.);}`);
    this.aoB = mat({ t: T(), p: px() }, `uniform sampler2D t;uniform vec2 p;void main(){vec2 c=texture2D(t,vUv).rg;float s=0.,w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec2 q=texture2D(t,vUv+vec2(i,j)*p).rg;float k=exp(-abs(q.g-c.g)*500.);s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,0.,0.,1.);}`);
    this.fin = mat({ t: T(), b: T(), a: T(), d: T(), blur: T(), pi: { value: new THREE.Matrix4() }, kB: { value: 0.09 }, kA: { value: 0 }, dof: { value: new THREE.Vector3(0, 20, 30) }, ex: { value: 1 }, tm: { value: 0 }, vig: { value: 0.32 }, px: px(), fx: { value: 0 }, fade: { value: 0 }, warm: { value: 0 } }, `uniform sampler2D t,b,a,d,blur;uniform mat4 pi;uniform float kB,kA,ex,tm,vig,fx,fade,warm;uniform vec3 dof;uniform vec2 px;
      ${GRADE}
      vec3 grab(vec2 u){vec3 c=texture2D(t,u).rgb;if(kA>.0)c*=mix(1.,texture2D(a,u).r,kA);if(dof.x>0.){float z=texture2D(d,u).r;vec4 q=pi*vec4(0.,0.,z*2.-1.,1.);float v=-q.z/q.w;float k=clamp(abs(v-dof.y)-dof.z*.35,0.,dof.z)/dof.z;c=mix(c,texture2D(blur,u).rgb,smoothstep(0.,.8,k)*dof.x);}return c;}
      void main(){vec3 c=grab(vUv);
        if(fx>.5){vec3 L=vec3(.3,.59,.11);float m=dot(min(c,vec3(4.)),L),n=dot(min(texture2D(t,vUv+vec2(-1,-1)*px).rgb,4.),L),e=dot(min(texture2D(t,vUv+vec2(1,-1)*px).rgb,4.),L),s=dot(min(texture2D(t,vUv+vec2(-1,1)*px).rgb,4.),L),w=dot(min(texture2D(t,vUv+vec2(1,1)*px).rgb,4.),L);float lo=min(m,min(min(n,e),min(s,w))),hi=max(m,max(max(n,e),max(s,w)));if(hi-lo>max(.03,hi*.12)){vec2 dr=vec2(-((n+e)-(s+w)),(n+s)-(e+w));dr=clamp(dr/(min(abs(dr.x),abs(dr.y))+.03),-6.,6.)*px;c=.5*(grab(vUv+dr*(1./3.-.5))+grab(vUv+dr*(2./3.-.5)));}}
        c+=texture2D(b,vUv).rgb*kB;c*=ex;
        c=grade(c,warm);
        vec2 q=vUv-.5;c*=1.-vig*smoothstep(.12,.72,dot(q,q)*1.9);
        c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
        float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+tm*61.,vec2(.06711056,.00583715))));c+=(g-.5)*.014;c=mix(c,vec3(.035,.055,.06),fade);gl_FragColor=vec4(c,1.);}`);
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
  }
  resize(w, h) {
    this.dispose(); const o = this.opt; this.w = w; this.h = h; const H = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: o.msaa }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.mips = []; if (o.bloom) for (let i = 0, a = w >> 1, b = h >> 1; i < 6 && Math.min(a, b) > 6; i++, a >>= 1, b >>= 1) this.mips.push(new THREE.WebGLRenderTarget(a, b, H)); if (o.bloom) { this.bl = [new THREE.WebGLRenderTarget(w >> 1, h >> 1, H), new THREE.WebGLRenderTarget(w >> 2, h >> 2, H), new THREE.WebGLRenderTarget(w >> 3, h >> 3, H)]; }
    if (o.ao) this.ao = [0, 1].map(() => new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false }));
  }
  dispose() { for (const x of [this.rt, ...this.mips, ...(this.ao ?? []), ...(this.bl ?? [])]) x?.dispose(); this.rt?.depthTexture?.dispose(); this.ao = null; this.bl = null; this.mips = []; }
  render(scene, camera, look) {
    const r = this.r, o = this.opt; r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera); r.setRenderTarget(null); const f = this.fin.uniforms;
    if (o.ao) { const u = this.aoM.uniforms; u.d.value = this.rt.depthTexture; u.p.value.set(2 / this.w, 2 / this.h); u.pr.value.copy(camera.projectionMatrix); u.pi.value.copy(camera.projectionMatrixInverse); pass(r, this.ao[0], this.aoM); this.aoB.uniforms.t.value = this.ao[0].texture; this.aoB.uniforms.p.value.copy(u.p.value); pass(r, this.ao[1], this.aoB); f.a.value = this.ao[1].texture; }
    f.kA.value = o.ao ? 0.85 : 0; const M = this.mips;
    if (o.bloom) { let src = this.rt.texture, sw = this.w, sh = this.h; M.forEach((m, i) => { const u = this.down.uniforms; u.t.value = src; u.p.value.set(1 / sw, 1 / sh); u.first.value = i ? 0 : 1; pass(r, m, this.down); src = m.texture; sw = m.width; sh = m.height; }); r.autoClear = false; for (let i = M.length - 1; i > 0; i--) { const u = this.up.uniforms; u.t.value = M[i].texture; u.p.value.set(1 / M[i].width, 1 / M[i].height); u.k.value = 0.86; pass(r, M[i - 1], this.up); } r.autoClear = true;
      if (look.dof > 0) { let s = this.rt.texture, a = this.w, b = this.h; for (const m of this.bl) { const u = this.down.uniforms; u.t.value = s; u.p.value.set(1 / a, 1 / b); u.first.value = 0; pass(r, m, this.down); s = m.texture; a = m.width; b = m.height; } } }
    f.t.value = this.rt.texture; f.b.value = o.bloom ? M[0].texture : this.black; f.kB.value = o.bloom ? look.bloom : 0; f.d.value = this.rt.depthTexture; f.blur.value = o.bloom ? this.bl[2].texture : this.rt.texture; f.dof.value.set(o.bloom ? look.dof : 0, look.focus, look.range); f.pi.value.copy(camera.projectionMatrixInverse); f.ex.value = look.exposure; f.tm.value = (f.tm.value + 1) % 64; f.px.value.set(1 / this.w, 1 / this.h); f.fx.value = o.msaa ? 0 : 1; f.fade.value = look.fade; f.warm.value = look.warm; pass(r, null, this.fin);
  }
}
