// Vetro smerigliato: la base di finestre, scritte e pulsanti. Lo sfondo sfocato viene dalla foto dei riflessi del luogo,
// quindi il vetro prende i colori di dove sei. Testi e immagini si disegnano una volta sola: luci, barre e passaggi
// da una pagina all'altra li muove lo shader, così restano fluidi a qualunque frequenza.
import * as THREE from 'three';
import { clamp, Spring } from '../core/noise.js';

export const FONT = 'Inter, "Helvetica Neue", Arial, sans-serif', INK = '#ffffff', DIM = 'rgba(255,255,255,.66)', DARK = '#17191c', BLUE = '#2f8cff', GREEN = '#34c759', YELLOW = '#ffd60a', RED = '#ff453a';
export const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
export function fit(c, text, size, weight, max) { do { c.font = `${weight} ${size}px ${FONT}`; size -= 1; } while (c.measureText(text).width > max && size > 10); return size; }
export function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
export const ENV = { uEnv: { value: null }, uAmb: { value: new THREE.Vector4(0.3, 0.32, 0.34, 0) } }; // riflessi del luogo e colore di riserva (sott'acqua, verso terra)
export const FROST = `uniform samplerCube uEnv; uniform vec4 uAmb; varying vec3 vW;
vec3 frost(){ vec3 d=normalize(vW-cameraPosition); vec3 e=min(textureLod(uEnv,d,6.6).rgb,vec3(4.)); e=mix(e,uAmb.rgb,max(uAmb.a,smoothstep(.06,-.40,d.y)*.85)); e=clamp((e*(2.51*e+.03))/(e*(2.43*e+.59)+.14),0.,1.); e=pow(e,vec3(.4545)); float l=dot(e,vec3(.3,.59,.11)); e=max(mix(vec3(l),e,1.45),0.); e=mix(e,vec3(.44,.46,.49),.26); vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); vec3 r=reflect(d,n); vec3 g=min(textureLod(uEnv,vec3(r.x,abs(r.y),r.z),5.).rgb,vec3(1.6)); return clamp(e*.70+g*.075*(1.-uAmb.a),vec3(.14),vec3(.50)); }`;
export const VERT = 'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';

const FRAG = `varying vec2 vU; uniform sampler2D tA,tB; uniform vec2 uPx,uDir; uniform vec4 uBox,uBox2,uHot,uRip,uB1,uB2,uTip,uTint; uniform float uK,uA,uR,uR2,uHotR,uHotK,uV1,uV2,uBarK,uT; ${FROST}
float rr(vec2 p, vec2 b, float r){ r=min(r,min(b.x,b.y)); vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec4 pg(sampler2D t, vec2 u, float w){ vec2 k=step(vec2(0.),u)*step(u,vec2(1.)); return texture2D(t,vec2(u.x,1.-u.y),(1.-w)*4.5)*(w*k.x*k.y); }
vec3 ramp(float x){ vec3 a=vec3(.20,.80,.36), b=vec3(1.,.84,.05), c=vec3(1.,.58,.05), d=vec3(1.,.25,.22); return x<.55?mix(a,b,smoothstep(.30,.55,x)):mix(mix(b,c,smoothstep(.55,.76,x)),d,smoothstep(.76,.9,x)); }
void main(){
  vec2 u=vec2(vU.x,1.-vU.y), p=u*uPx; float d1=rr(p-uBox.xy,uBox.zw,uR), d2=uBox2.z>0.?rr(p-uBox2.xy,uBox2.zw,uR2):1e4, d=min(d1,d2); vec4 bx=d1<d2?uBox:uBox2; float aa=max(fwidth(p.y),.6), m=smoothstep(aa,-aa*.2,d);
  float sh=exp(-max(d,0.)/16.)*.20*(1.-m); if(m+sh<.004) discard;
  vec3 c=frost(); float gy=clamp((p.y-bx.y+bx.w)/(2.*bx.w),0.,1.); c+=.055*(1.-gy)-.035*gy; c=mix(c,uTint.rgb,uTint.a);
  vec2 q=p-uTip.xy; float tg=uTip.z*exp(-dot(q,q)/30000.); c+=tg*.07;
  float h=rr(p-uHot.xy,uHot.zw,uHotR), hi=smoothstep(1.5,-1.5,h);
  float kb=smoothstep(0.,1.,clamp(uK*1.25-.25*u.y*step(.001,dot(uDir,uDir)),0.,1.)); vec4 A=pg(tA,u+uDir*uK*.07,pow(max(1.-uK,0.),2.2)), B=pg(tB,u-uDir*(1.-kb)*.07,kb); c=c*(1.-A.a)+A.rgb; c=c*(1.-B.a)+B.rgb;
  c+=hi*uHotK*(.055+.17*exp(-dot(q,q)/22000.)*min(1.,uTip.z*1.4)); if(uRip.z<1.) c+=hi*(1.-uRip.z)*(1.-uRip.z)*.20;
  if(uBarK>.01){ if(uB1.z>0.){ float s=rr(p-uB1.xy,uB1.zw,99.), x=(p.x-uB1.x+uB1.z)/(2.*uB1.z); c=mix(c,vec3(0.),smoothstep(1.,-1.,s)*.26*uBarK); float f=rr(p-vec2(uB1.x-uB1.z*(1.-uV1),uB1.y),vec2(max(uB1.z*uV1,uB1.w*.98),uB1.w),99.); vec3 rc=ramp(uV1); rc+=.16*smoothstep(uB1.w,-uB1.w,p.y-uB1.y); rc*=1.+.16*sin(uT*16.)*smoothstep(.78,.9,uV1); c=mix(c,rc,smoothstep(1.,-1.,f)*uBarK); c=mix(c,vec3(1.),smoothstep(3.,1.6,abs(x-.94)*2.*uB1.z)*smoothstep(uB1.w-5.,uB1.w-8.,abs(p.y-uB1.y))*uBarK*.9); }
    if(uB2.z>0.){ float s=rr(p-uB2.xy,uB2.zw,99.); c=mix(c,vec3(0.),smoothstep(1.,-1.,s)*.24*uBarK); float f=rr(p-vec2(uB2.x-uB2.z*(1.-uV2),uB2.y),vec2(max(uB2.z*uV2,uB2.w),uB2.w),99.); c=mix(c,vec3(1.),smoothstep(1.,-1.,f)*uBarK*.92); } }
  vec2 n=(p-bx.xy)/bx.zw; float dg=pow(abs(dot(normalize(n+1e-4),normalize(vec2(-.55,-.85)))),1.6), e=smoothstep(3.6,.8,abs(d+2.2)); c+=e*(.10+.42*dg); // filo di luce sul bordo
  float k=max(m*.915,max(A.a,B.a)*m); gl_FragColor=vec4(c*m,(k+sh)*uA); gl_FragColor.rgb/=max(m+sh,1e-3); }`;

export class Glass {
  // w, h in metri; ppm: punti per metro
  constructor(w, h, ppm, o = {}) {
    this.w = w; this.h = h; const W = this.W = Math.round(w * ppm), H = this.H = Math.round(h * ppm), v4 = (...a) => ({ value: new THREE.Vector4(...a) }), f = (v) => ({ value: v }), pad = this.pad = o.pad ?? 14;
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 8; return { c, x: c.getContext('2d'), t }; }; this.pages = o.single ? [mk()] : [mk(), mk()]; this.cur = 0;
    this.u = { ...ENV, tA: f(this.pages[0].t), tB: f(this.pages[0].t), uPx: { value: new THREE.Vector2(W, H) }, uDir: { value: new THREE.Vector2() }, uBox: v4(W / 2, H / 2, W / 2 - pad, H / 2 - pad), uBox2: v4(0, 0, 0, 0), uHot: v4(0, 0, 10, 10), uRip: v4(0, 0, 1, 0), uB1: v4(0, 0, 0, 0), uB2: v4(0, 0, 0, 0), uTip: v4(0, 0, 0, 0), uTint: v4(0.8, 0.12, 0.10, 0), uK: f(1), uA: f(0), uR: f(o.r ?? 60), uR2: f(99), uHotR: f(36), uHotK: f(0), uV1: f(0), uV2: f(0), uBarK: f(0), uT: f(0) };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, vertexShader: VERT, fragmentShader: FRAG }); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); this.mesh.renderOrder = o.order ?? 20; this.mesh.visible = false; this.show = 0; this.kt = 1; this.dur = 0.3; this.hot = [0, 0, 10, 10].map(() => new Spring(0, 32)); this.rip = 1;
  }
  get x() { return this.pages[this.cur].x; }
  // cambia pagina: la nuova si mette a fuoco mentre l'altra svanisce. dir [x, y]: verso di un leggero scorrimento
  flip(draw, dir = [0, 0], dur = 0.36) { const b = this.pages.length > 1 ? 1 - this.cur : 0, P = this.pages[b]; P.x.clearRect(0, 0, this.W, this.H); draw(P.x); P.t.needsUpdate = true; this.u.tA.value = this.pages[this.cur].t; this.u.tB.value = P.t; this.cur = b; this.u.uDir.value.set(...dir); this.kt = this.pages.length > 1 ? 0 : 1; this.dur = dur; }
  repaint(draw) { const P = this.pages[this.cur]; P.x.clearRect(0, 0, this.W, this.H); draw(P.x); P.t.needsUpdate = true; }
  hover(z, dt) { // z: { x, y, w, h, r } in punti, oppure null
    const U = this.u; if (z) { const T = [z.x + z.w / 2, z.y + z.h / 2, z.w / 2, z.h / 2]; if (U.uHotK.value < 0.03) { this.hot.forEach((s, i) => s.set(T[i])); U.uHotR.value = z.r ?? 36; } else this.hot.forEach((s, i) => s.to(T[i], dt)); U.uHot.value.set(...this.hot.map((s) => s.x)); U.uHotR.value += ((z.r ?? 36) - U.uHotR.value) * (1 - Math.exp(-dt / 0.05)); } U.uHotK.value += ((z ? 1 : 0) - U.uHotK.value) * (1 - Math.exp(-dt / (z ? 0.05 : 0.12)));
  }
  finger(p, near, dt) { const T = this.u.uTip.value, k = 1 - Math.exp(-dt / 0.03), on = p ? clamp(1.15 - near / 0.07) : 0; if (p) { const x = (p.x / this.w + 0.5) * this.W, y = (0.5 - p.y / this.h) * this.H; if (T.z < 0.02) { T.x = x; T.y = y; } else { T.x += (x - T.x) * k; T.y += (y - T.y) * k; } } T.z += (on - T.z) * (1 - Math.exp(-dt / 0.07)); }
  ripple() { this.rip = 0; }
  fade(t, dt, tau = 0.12) { this.show += (t - this.show) * (1 - Math.exp(-dt / tau)); if (Math.abs(this.show - t) < 0.002) this.show = t; this.mesh.visible = this.show > 0.004; this.u.uA.value = this.show; this.tick(dt); }
  tick(dt) { const U = this.u; U.uT.value += dt; if (this.kt < 1) this.kt = Math.min(1, this.kt + dt / this.dur); U.uK.value = 1 - Math.pow(1 - this.kt, 3); this.rip = Math.min(1, this.rip + dt / 0.4); U.uRip.value.z = this.rip; }
}
