// Superficie dell'acqua: riflessi da cubemap corretti per parallasse, fondale visibile in riva con rifrazione,
// corrente, schiuma, pioggia, scintillio del sole e cerchi generati dal gioco.
import * as THREE from 'three';
import { makeNoise } from '../core/noise.js';
import { HAZE_GLSL, ATM } from './atmosphere.js';
import { ground } from './materials.js';
import { uTime } from '../core/config.js';

const WAVES = [[0.8, 0.6, 1.1, 0.016, 1.5], [-0.5, 0.86, 1.9, 0.010, 2.1], [0.95, -0.3, 0.55, 0.018, 1.0], [0.15, 0.99, 0.32, 0.026, 0.72]]; // direzione, numero d'onda, ampiezza, velocità
let scale = 1;
export function waveHeight(x, z, t) { let h = 0; for (const [dx, dz, k, a, w] of WAVES) h += a * Math.sin((x * dx + z * dz) * k - t * w); return h * scale; }
const f = (v) => v.toFixed(4);
const WAVE_GLSL = `uniform float uWave; vec3 waveH(vec2 p, float t){ vec3 r=vec3(0.); float s,k; ${WAVES.map(([x, z, k, a, w]) => `s=dot(p,vec2(${f(x)},${f(z)}))*${f(k)}-t*${f(w)}; r.x+=${f(a)}*sin(s); k=${f(a * k)}*cos(s); r.yz+=k*vec2(${f(x)},${f(z)});`).join(' ')} return r*uWave; }`;

let nTex;
export function normalTexture() {
  if (nTex) return nTex; const n = 512, N = makeNoise(5), h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = N.fbm(i / n * 8, j / n * 8, 5, 8) + 0.35 * Math.abs(N.noise(i / n * 14, j / n * 14, 14));
  const d = new Uint8Array(n * n * 4), c = (v) => Math.max(0, Math.min(255, v));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = (a, b) => h[((b + n) % n) * n + ((a + n) % n)], o = (j * n + i) * 4; d[o] = c(127.5 + (g(i + 1, j) - g(i - 1, j)) * 1500); d[o + 1] = c(127.5 + (g(i, j + 1) - g(i, j - 1)) * 1500); d[o + 2] = c(127.5 + h[j * n + i] * 120); d[o + 3] = 255; }
  nTex = new THREE.DataTexture(d, n, n); nTex.wrapS = nTex.wrapT = THREE.RepeatWrapping; nTex.generateMipmaps = true; nTex.minFilter = THREE.LinearMipmapLinearFilter; nTex.magFilter = THREE.LinearFilter; nTex.anisotropy = 8; nTex.needsUpdate = true; return nTex;
}

export const MAX_RIPPLES = 10;
// Mai pow() con una base che può scendere sotto zero: su molte schede (Quest compreso) il risultato non è un numero e rompe l'acqua
export const RIPPLE_GLSL = `uniform vec4 uRipples[${MAX_RIPPLES}];
vec3 ripples(vec2 p, float t){ vec3 o=vec3(0.); for(int i=0;i<${MAX_RIPPLES};i++){ vec4 r=uRipples[i]; float age=t-r.z; if(age<0.||age>5.) continue; vec2 q=p-r.xy; float d=length(q), front=age*1.15, a=(d-front*.72)/(.16+age*.36), b=(d-front*.55)/(.05+age*.08); float env=exp(-a*a)*exp(-age*.95)*smoothstep(0.,.08,age); o.xy+=(q/max(d,.02))*cos((d-front)*17.)*env*r.w*.42; o.z+=exp(-b*b)*exp(-age*3.2)*r.w*.5; } return o; }`;

export class Water {
  constructor() {
    this.ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0)); this.next = 0; this.uR = { value: this.ripples };
    const R = 84, A = 160, pos = [], idx = []; for (let j = 0; j <= R; j++) for (let i = 0; i < A; i++) { const r = 0.05 + 1500 * Math.pow(j / R, 4.1), a = i / A * Math.PI * 2; pos.push(Math.sin(a) * r, 0, Math.cos(a) * r); }
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A, c = a + A, d = b + A; idx.push(a, c, b, b, c, d); }
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.geo.setIndex(idx); this.mesh = new THREE.Mesh(this.geo); this.mesh.renderOrder = -5; this.mesh.frustumCulled = false;
  }
  setSpot(spot, map) {
    const W = spot.water; this.spot = spot; scale = W.wave; this.mesh.material.dispose?.(); const v3 = (a) => ({ value: new THREE.Vector3(...a) });
    const U = this.u = { tNormal: { value: normalTexture() }, tMap: { value: map }, tAlb: ground.tAlb, tEnv: { value: null }, tShore: { value: this.shore(spot, W.probe) }, uProbe: { value: new THREE.Vector3(W.probe[0], 0, W.probe[1]) }, uRipples: this.uR, uDeep: v3(W.deep), uBody: v3(W.body), uAbs: v3(W.absorb), uFlow: { value: new THREE.Vector2(...W.flow) }, uArea: { value: new THREE.Vector3(W.center[0] - W.size / 2, W.center[1] - W.size / 2, W.size) }, uWave: { value: W.wave }, uLight: { value: 1 }, uTint: { value: spot.tint.map((c) => new THREE.Vector3(...c)) }, uLay: { value: new THREE.Vector4(...spot.layers) }, uScl: { value: new THREE.Vector4(...spot.scale) } };
    this.mesh.material = new THREE.ShaderMaterial({ uniforms: U, defines: W.glsl ? { SPOTFOAM: 1 } : {},
      vertexShader: `uniform float uTime; varying vec3 vP; varying vec2 vG; ${WAVE_GLSL} void main(){ vec4 w=modelMatrix*vec4(position,1.); float k=smoothstep(420.,60.,length(position.xz)); vec3 h=waveH(w.xz,uTime)*k; w.y+=h.x; vG=h.yz; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float; precision mediump sampler2DArray; uniform float uTime,uLight,uWave; uniform sampler2D tNormal,tMap,tShore; uniform sampler2DArray tAlb; uniform samplerCube tEnv; uniform vec3 uProbe,uDeep,uBody,uAbs,uArea,uTint[4]; uniform vec2 uFlow; uniform vec4 uLay,uScl; varying vec3 vP; varying vec2 vG;
        ${HAZE_GLSL} ${RIPPLE_GLSL} ${W.glsl}
        float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5453); }
        void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; float t=uTime; vec2 p=vP.xz, q=p-uFlow*t;
          vec2 n1=texture2D(tNormal,q*.034+vec2(.006,.004)*t).xy*2.-1.; vec4 s2=texture2D(tNormal,q*.121+vec2(-.013,.009)*t); vec2 n2=s2.xy*2.-1.; vec4 s3=texture2D(tNormal,q*.43+vec2(.021,-.030)*t); vec2 n3=s3.xy*2.-1.;
          float calm=texture2D(tNormal,p*.0045+vec2(.0012,.0007)*t).z, breeze=smoothstep(.40,.66,calm), far=1./(1.+dist*.014), fl=min(1.,length(uFlow)*1.3);
          vec2 g=(n1*(.045+.05*fl)+n2*(.050+.055*fl)*(.45+.55*breeze)+n3*(.038+.03*fl)*(.3+.7*breeze))*mix(.5,1.,far)*(1.+uAir.w*.5); g+=vG*mix(.4,1.,far);
          vec3 rp=ripples(p,t); g+=rp.xy; float foam=rp.z;
          if(uAir.w>.01 && dist<26.){ for(int k=0;k<3;k++){ float S=1.5+float(k)*.9; vec2 c=p*S+float(k)*7.3, id=floor(c); float o=h1(id+float(k)*3.), tt=fract(t*1.25+o); vec2 r=fract(c)-vec2(h1(id+2.),h1(id+5.))*.5-.25; float d=length(r), e=(d-tt*.42)*15., w=exp(-e*e)*(1.-tt); g+=r/max(d,.03)*w*uAir.w*.55*(1.-dist/26.); } }
          vec3 N=normalize(vec3(-g.x,1.,-g.y)); vec3 R=reflect(V,N); R.y=abs(R.y)+.004; R=normalize(R);
          vec3 o=vP-uProbe, Rc=R; float b=dot(o,R), oo=dot(o,o), rad=${f(W.rad)}; for(int i=0;i<3;i++){ float h=b*b-oo+rad*rad; Rc=h>0.?o+R*max(-b+sqrt(h),.1):o+R*20.; rad=mix(rad,texture2D(tShore,vec2(atan(Rc.x,-Rc.z)/6.2831853+.5,.5)).r*1000.,i==0?1.:.6); }
          vec3 refl=min(textureCube(tEnv,Rc).rgb,vec3(14.)); float ct=max(dot(-V,N),0.), F=.022+.978*pow(max(1.-ct,0.),5.); 
          vec2 muv=(p-uArea.xy)/uArea.z; vec4 m=vec4(0.,0.,0.,1.); float inA=step(0.,muv.x)*step(muv.x,1.)*step(0.,muv.y)*step(muv.y,1.); if(inA>.5) m=texture2D(tMap,vec2(muv.x,1.-muv.y)); float sd=m.a, depth=sd*sd*14.;
          // fondale rifratto, assorbito dall'acqua
          vec3 I=refract(V,N,.752); vec2 hit=p+I.xz/max(-I.y,.25)*min(depth,3.5); vec2 mu2=(hit-uArea.xy)/uArea.z; vec4 m2=inA>.5?texture2D(tMap,vec2(mu2.x,1.-mu2.y)):m; float dep=m2.a*m2.a*14., path=dep/max(-I.y,.35)+dep*.8; vec3 T=exp(-uAbs*path);
          vec3 col=mix(uBody,uDeep,smoothstep(0.,5.5,depth))*uLight; float sc=pow(max(dot(V,uSun)*.5+.5,0.),3.); col+=uBody*sc*.55*(.6+.6*n1.x)*uLight;
          if(T.g>.02){ vec4 w=vec4(m2.rgb,max(0.,1.-m2.r-m2.g-m2.b)); vec3 bed=vec3(0.); if(w.z>.03) bed+=w.z*texture(tAlb,vec3(hit*uScl.z,uLay.z)).rgb*uTint[2]; if(w.w>.03) bed+=w.w*texture(tAlb,vec3(hit*uScl.w,uLay.w)).rgb*uTint[3]; if(w.x+w.y>.03) bed+=(w.x+w.y)*vec3(.10,.11,.06); vec2 cq=hit*.21; float ca=min(texture2D(tNormal,cq+vec2(.021,.013)*t).z,texture2D(tNormal,cq*.8-vec2(.017,.024)*t+.4).z); bed*=(uSunCol*.20+vec3(.32,.36,.40)*uLight)*(.62+pow(ca*1.5,4.)*.8); col=mix(col,bed,T*(1.-smoothstep(.0,.03,.03-sd)*0.)); }
          col=mix(col,refl,F);
          vec3 Ns=normalize(vec3(-(g.x+n3.x*.06*far),1.,-(g.y+n3.y*.06*far))); float s=max(dot(reflect(V,Ns),uSun),0.); col+=uSunCol*(pow(s,1100.)*5.5+pow(s,160.)*.22)*(1.-uAir.w*.85);
          #ifdef SPOTFOAM
          foam+=inA*spotFoam(p,sd,s2.z,s3.z);
          #endif
          float cr=smoothstep(.085,.13,length(vG))*smoothstep(.60,.76,s2.z*.6+s3.z*.5)*step(2.,uWave); foam+=cr*.5*far;
          // schiuma a pizzo, leggera dove l'onda sale sulla sabbia
          float edge=smoothstep(.10,.0,sd+n2.x*.02); foam=clamp(foam+edge*.16*smoothstep(.45,.6,s3.z),0.,.94);
          { float s4=texture2D(tNormal,q*.83+vec2(-.017,.023)*t).z, near=smoothstep(34.,6.,dist), hole=mix(s3.z,s3.z*.5+s4*.5,near); float lace=smoothstep(.40,.66,hole+foam*.10); foam*=mix(.22,1.,lace)*mix(.34,1.,smoothstep(.004,.050,sd)); } col=mix(col,(uSunCol*.17+vec3(.42,.46,.50)*uLight),foam);
          col=airFog(col,vP-cameraPosition,cameraPosition.y); if(!(dot(abs(col),vec3(1.))<4096.)) col=uDeep*uLight; gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
  }
  // Sposta il punto da cui si fotografano i riflessi: vicino a chi gioca, così combaciano con quello che vede
  setProbe(x, z) { const U = this.u; if (Math.hypot(U.uProbe.value.x - x, U.uProbe.value.z - z) < 1) return; U.uProbe.value.set(x, 0, z); U.tShore.value.dispose(); U.tShore.value = this.shore(this.spot, [x, z]); }
  shore(spot, probe) { // distanza della riva dal punto di ripresa dei riflessi, per direzione
    const n = 512, W = spot.water, raw = new Float32Array(n), d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2 - Math.PI; let r = 2; const max = W.rad * 1.6; while (r < max && spot.h(probe[0] + Math.sin(a) * r, probe[1] - Math.cos(a) * r) < 0.5) r += Math.max(0.4, r * 0.012); raw[i] = Math.min(r + 2.5, 990); }
    for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = -16; k <= 16; k++) { const g = Math.exp(-k * k / 90); s += raw[(i + k + n) % n] * g; w += g; } d[i * 4] = s / w / 1000; } const h = new Uint16Array(n * 4); for (let i = 0; i < n * 4; i++) h[i] = THREE.DataUtils.toHalfFloat(d[i]); const t = new THREE.DataTexture(h, n, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
  }
  ripple(x, z, amp = 1) { this.ripples[this.next].set(x, z, uTime.value, amp); this.next = (this.next + 1) % MAX_RIPPLES; }
  follow(x, z) { this.mesh.position.set(Math.round(x), 0, Math.round(z)); }
  // Il gioco disegna senza pulizia automatica: qui va riaccesa, o nei riflessi resta il luogo di prima
  capture(renderer, scene, hide) {
    this.rt ||= new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const cam = this.cam ||= new THREE.CubeCamera(0.3, 2500, this.rt), P = this.u.uProbe.value; cam.position.set(P.x, 0.35, P.z);
    const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); this.mesh.visible = false; const xr = renderer.xr.enabled, clear = renderer.autoClear; renderer.xr.enabled = false; renderer.autoClear = true; cam.update(renderer, scene); renderer.xr.enabled = xr; renderer.autoClear = clear; hide.forEach((o, i) => { o.visible = vis[i]; }); this.mesh.visible = true; this.u.tEnv.value = this.rt.texture; return this.rt.texture;
  }
}
