// La finestra sull'acqua: a tutto campo (360°) mentre l'esca lavora, poi si restringe in alto a sinistra quando un pesce abbocca.
import * as THREE from 'three';
import { clamp, lerp } from '../core/noise.js';
import { STENCIL } from '../world/underwater.js';

const SHAPE = `uniform vec4 uW; uniform float uF; varying vec2 vU; vec3 dirAt(vec2 u, float grow){ float az=uW.x+u.x*(uW.z+grow), el=clamp(uW.y+u.y*(uW.w+grow),-1.5707,1.5707); return vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)); }`;
const EDGE = `float sd(vec2 u, vec2 hw, float r){ vec2 q=abs(u)*hw-hw+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }`;
export class ViewWindow {
  constructor() {
    this.k = this.k0 = 1; this.show = this.show0 = 0; this.state = 'off'; this.t = 0; const g = new THREE.PlaneGeometry(2, 2, 72, 40), U = this.u = { uW: { value: new THREE.Vector4(0, 0, Math.PI, Math.PI / 2) }, uF: { value: 0 }, uA: { value: 1 }, uHead: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Color(1, 1, 1) } };
    const V = (grow) => `${SHAPE} uniform vec3 uHead; void main(){ vU=position.xy; vec3 d=dirAt(position.xy,${grow}); gl_Position=projectionMatrix*viewMatrix*vec4(uHead+d*mix(3.,1.7,uF),1.); }`;
    this.mask = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: V('0.'), fragmentShader: `varying vec2 vU; uniform vec4 uW; uniform float uF; ${EDGE} void main(){ if(uF>.01 && sd(vU,uW.zw,min(uW.z,uW.w)*.30)>0.) discard; gl_FragDepth=1.; gl_FragColor=vec4(0.); }`, colorWrite: false, depthFunc: THREE.AlwaysDepth, stencilWrite: true, stencilRef: STENCIL, stencilZPass: THREE.ReplaceStencilOp }));
    this.frame = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, uniforms: U, vertexShader: V('.03'), fragmentShader: `varying vec2 vU; uniform vec4 uW; uniform float uF,uA; uniform vec3 uGlow; ${EDGE} void main(){ vec2 hw=uW.zw+.03; float r=min(uW.z,uW.w)*.30+.03, d=sd(vU,hw,r)+.03; vec2 nn=vU; float dg=pow(abs(dot(normalize(nn+1e-4),normalize(vec2(-.55,.85)))),1.5); float line=smoothstep(.0042,.0014,abs(d))*(.42+.55*dg), rimG=smoothstep(.016,.0,abs(d+.008))*.16, inn=smoothstep(-.06,.0,d)*step(d,0.)*.26, out_=smoothstep(.030,.0,d)*step(0.,d)*.30; float al=max(line,max(inn,out_)); gl_FragColor=vec4(mix(vec3(0.,.02,.03),uGlow,clamp((line+rimG)/max(al,.001),0.,1.)),max(al,rimG)*uA); }` }));
    this.mask.frustumCulled = this.frame.frustumCulled = false; this.maskScene = new THREE.Scene(); this.maskScene.add(this.mask); this.frameScene = new THREE.Scene(); this.frameScene.add(this.frame); this.az = 0; this.dirW = new THREE.Vector3(0, 0, -1);
  }
  // off → full (immersione) → win (finestra) → off
  set(s) { if (s === this.state) return; this.prev = this.state; this.state = s; this.t = 0; this.k0 = this.k; this.show0 = this.show; }
  get full() { return this.state === 'full' && this.k < 0.001 && this.show > 0.999; }
  get visible() { return this.show > 0.001; }
  update(dt, head, yaw, pitch, fit) { // fit: { az, el, w, h } della finestra rispetto allo sguardo
    this.t += dt; const e = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); if (this.state === 'full') { const q = clamp(this.t / 0.9); if (this.prev === 'win') { this.k = lerp(this.k0, 0, e(q)); this.show = 1; } else { this.k = 0; this.show = lerp(this.show0, 1, e(q)); } } else if (this.state === 'win') { if (this.prev === 'off') { this.k = 1; this.show = lerp(this.show0, 1, e(clamp(this.t / 0.6))); } else { this.k = lerp(this.k0, 1, e(clamp(this.t / 1.05))); this.show = 1; } } else { this.show = lerp(this.show0, 0, e(clamp(this.t / 0.45))); }
    const d = Math.atan2(Math.sin(yaw - this.az), Math.cos(yaw - this.az)); this.az += d * (1 - Math.exp(-dt / 0.28)); this.pt = lerp(this.pt ?? pitch, clamp(pitch, -0.55, 0.35), 1 - Math.exp(-dt / 0.35)); const k = this.k, az = -this.az + fit.az, el = this.pt + fit.el;
    // apertura all'immersione: si allarga dal centro; chiusura in finestra: scivola in alto a sinistra
    const open = this.state === 'win' || this.prev === 'win' ? 1 : this.show, W = this.u.uW.value, big = 1 - k; W.x = lerp(-this.az, az, k); W.y = lerp(0, el, k); W.z = lerp(Math.PI * lerp(0.02, 1, open), fit.w, 1 - Math.pow(big, 1.0)); W.w = lerp(Math.PI / 2 * lerp(0.02, 1.02, open), fit.h, 1 - Math.pow(big, 1.0)); if (this.state === 'off' || this.state === 'win' && this.prev === 'off') { W.z *= Math.max(0.02, this.show); W.w *= Math.max(0.02, this.show); if (k < 0.5 && this.state === 'off') W.y = lerp(this.pt, 0, this.show); }
    this.u.uF.value = this.full ? 0 : 1; this.u.uA.value = clamp(Math.max(k, 1 - open, this.state === 'off' ? 1 : 0) * 3); this.u.uHead.value.copy(head); this.dirW.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  }
}
