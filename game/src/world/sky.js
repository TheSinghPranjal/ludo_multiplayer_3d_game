import * as THREE from 'three';
import { G, NOISE } from './shared.js';
/** Golden-hour sky with drifting clouds. It also lights the world: see environment(). */
export function buildSky() {
  const uniforms = { uTime: G.uTime, uSunDir: G.uSunDir, uSunCol: G.uSunCol, uHor: { value: new THREE.Color(0.80, 0.34, 0.13) }, uZen: { value: new THREE.Color(0.09, 0.20, 0.33) }, uDisk: { value: 1 } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform vec3 uSunDir,uSunCol,uHor,uZen;uniform float uTime,uDisk;${NOISE}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn2(p);p=p*2.1+3.7;a*=.5;}return s;}
      void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(y,.42));c=mix(c,vec3(.95,.42,.33),exp(-abs(y-.13)*11.)*.32);
        float s=max(dot(d,uSunDir),0.);c+=uSunCol*(pow(s,4.)*.2+pow(s,40.)*.7);
        if(d.y>.01){vec2 p=d.xz/(d.y+.12);float n=fb(p*.85+uTime*.006),n2=fb(p*.85+uSunDir.xz*.22+uTime*.006);float cl=smoothstep(.42,.66,n)*smoothstep(.015,.10,d.y);float li=clamp((n-n2)*3.2+.45,0.,1.);
          vec3 cc=mix(vec3(.24,.15,.22),vec3(1.45,.72,.38),li)+uSunCol*pow(s,8.)*.9;c=mix(c,cc,cl*.9);}
        c+=vec3(1.,.55,.20)*smoothstep(.99955,.9998,s)*9.*uDisk;
        if(d.y<0.)c=mix(c,vec3(.06,.12,.12),smoothstep(-.03,-.3,d.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); o.frustumCulled = false; o.renderOrder = -10; o.name = 'sky'; o.uniforms = uniforms; return o;
}
/** Bakes the sky into the image-based light that every material reflects. */
export function environment(renderer, sky) {
  const s = new THREE.Scene(), d = sky.clone(); d.material = sky.material; const old = sky.uniforms.uDisk.value; sky.uniforms.uDisk.value = 0.12; s.add(d);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0, 0.1, 10); p.dispose(); sky.uniforms.uDisk.value = old; return t.texture;
}
