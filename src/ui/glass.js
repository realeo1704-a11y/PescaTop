// Vetro: la base di tutti i pannelli. Testi e immagini si disegnano una volta sola; bordi, luci, evidenziazioni,
// barre e passaggi da una pagina all'altra li muove lo shader, quindi restano fluidi a qualunque frequenza.
import * as THREE from 'three';
import { clamp, Spring } from '../core/noise.js';

export const FONT = '"Fredoka", "Trebuchet MS", sans-serif', INK = '#fff6e3', GOLD = '#ffc65c', CORAL = '#ff6a4d', MINT = '#7fe0b4', DEEP = '#143f44', DIM = 'rgba(255,246,227,.68)';
export const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
export function fit(c, text, size, weight, max) { do { c.font = `${weight} ${size}px ${FONT}`; size -= 1; } while (c.measureText(text).width > max && size > 10); return size; }
export function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

const FRAG = `varying vec2 vU; uniform sampler2D tA,tB; uniform vec2 uPx,uDir,uAnc; uniform vec4 uBox,uHot,uRip,uB1,uB2; uniform vec3 uTop,uBot,uEdge,uAcc; uniform vec4 uTip; uniform float uK,uA,uAl,uR,uHotR,uHotK,uBoot,uV1,uV2,uBarK,uLite,uT;
float rr(vec2 p, vec2 b, float r){ r=min(r,min(b.x,b.y)); vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec4 pg(sampler2D t, vec2 u, float w){ vec2 k=step(vec2(0.),u)*step(u,vec2(1.)); return texture2D(t,vec2(u.x,1.-u.y))*(w*k.x*k.y); }
vec3 ramp(float x){ vec3 a=vec3(.42,.90,.68), b=vec3(1.,.78,.36), c=vec3(1.,.40,.28), d=vec3(1.,.16,.16); return x<.5?mix(a,b,smoothstep(.18,.5,x)):mix(mix(b,c,smoothstep(.5,.80,x)),d,smoothstep(.82,1.,x)); }
void main(){
  vec2 u=vec2(vU.x,1.-vU.y), p=u*uPx; float d=rr(p-uBox.xy,uBox.zw,uR), aa=max(fwidth(d),.6)*.8, m=smoothstep(aa,-aa,d); if(m<.002) discard;
  float gy=clamp((p.y-uBox.y+uBox.w)/(2.*uBox.w),0.,1.); vec3 c=mix(uTop,uBot,gy); c+=mix(vec3(.10,.13,.13),vec3(.05),uLite)*exp(-(p.y-uBox.y+uBox.w)/64.);
  c+=mix(.045,.03,uLite)*smoothstep(.55,.0,abs(fract((p.x+p.y*.6)/uPx.x*.55+.18)-.5))*(1.-gy);
  vec2 q=p-uTip.xy; float tg=uTip.z*exp(-dot(q,q)/26000.); c+=uAcc*tg*.15;
  float h=rr(p-uHot.xy,uHot.zw,uHotR), hi=smoothstep(1.5,-1.5,h); c+=(uAcc*.17+.05)*hi*uHotK;
  float kb=smoothstep(0.,1.,clamp(uK*1.5-.5*u.y*step(.001,dot(uDir,uDir)),0.,1.)); vec4 A=pg(tA,u+uDir*uK*.14,pow(1.-uK,1.7)), B=pg(tB,u-uDir*(1.-kb)*.14,kb); c=c*(1.-A.a)+A.rgb; c=c*(1.-B.a)+B.rgb;
  if(uBarK>.01){ if(uB1.z>0.){ float s=rr(p-uB1.xy,uB1.zw,99.), x=(p.x-uB1.x+uB1.z)/(2.*uB1.z); float ins=smoothstep(1.,-1.,s); c=mix(c,vec3(1.),ins*.12*uBarK); float f=rr(p-vec2(uB1.x-uB1.z*(1.-uV1),uB1.y),vec2(max(uB1.z*uV1,uB1.w*.96),uB1.w),99.); vec3 rc=ramp(uV1*.55+x*.45*step(x,uV1)); rc+=.18*smoothstep(uB1.w,-uB1.w,p.y-uB1.y)+.25*smoothstep(26.,0.,abs(x-uV1)*2.*uB1.z)*step(x,uV1); rc*=1.+.22*sin(uT*16.)*smoothstep(.76,.9,uV1); c=mix(c,rc,smoothstep(1.,-1.,f)*uBarK); c=mix(c,vec3(1.,.96,.88),smoothstep(3.2,1.8,abs(x-.94)*2.*uB1.z)*smoothstep(uB1.w+8.,uB1.w+6.,abs(p.y-uB1.y))*uBarK); }
    if(uB2.z>0.){ float s=rr(p-uB2.xy,uB2.zw,99.); c=mix(c,vec3(1.),smoothstep(1.,-1.,s)*.13*uBarK); float f=rr(p-vec2(uB2.x-uB2.z*(1.-uV2),uB2.y),vec2(max(uB2.z*uV2,uB2.w),uB2.w),99.); c=mix(c,mix(vec3(.45,.78,1.),vec3(.70,.92,1.),smoothstep(uB2.w,-uB2.w,p.y-uB2.y)),smoothstep(1.,-1.,f)*uBarK); } }
  c=mix(c,uAcc,smoothstep(4.5,2.,abs(h+3.))*uHotK*.95); c+=uAcc*exp(-max(h,0.)/18.)*step(0.,h)*uHotK*.20;
  if(uRip.z<1.){ float R=uRip.z*uRip.w; c+=uAcc*smoothstep(60.,0.,abs(length(p-uRip.xy)-R))*(1.-uRip.z)*(1.-uRip.z)*.75*mix(.35,1.,hi); }
  float cr=length(q)-(8.+uTip.w); c=mix(c,vec3(1.),smoothstep(3.4,1.4,abs(cr))*min(1.,uTip.z*1.3)*.85); c=mix(c,vec3(1.),smoothstep(1.,-3.,cr)*uTip.z*.16);
  float e=smoothstep(6.,2.,abs(d+4.)); c=mix(c,mix(uEdge,uAcc,clamp(tg*1.7,0.,1.)),e*min(1.,.50+.35*(1.-gy)+tg));
  float bd=length(p-uAnc)-uBoot*1.2*length(uPx), a=m*uAl*smoothstep(0.,-120.,bd); c+=uAcc*smoothstep(120.,0.,abs(bd+60.))*(1.-uBoot)*1.1; gl_FragColor=vec4(c,a*uA); }`;

export class Glass {
  // w, h in metri; ppm: punti per metro
  constructor(w, h, ppm, o = {}) {
    this.w = w; this.h = h; const W = this.W = Math.round(w * ppm), H = this.H = Math.round(h * ppm), v2 = (x, y) => ({ value: new THREE.Vector2(x, y) }), v4 = (...a) => ({ value: new THREE.Vector4(...a) }), f = (v) => ({ value: v }), lite = o.lite;
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 8; return { c, x: c.getContext('2d'), t }; }; this.pages = o.single ? [mk()] : [mk(), mk()]; this.cur = 0;
    this.u = { tA: f(this.pages[0].t), tB: f(this.pages[0].t), uPx: v2(W, H), uDir: v2(0, 0), uAnc: v2(W / 2, H * 0.62), uBox: v4(W / 2, H / 2, W / 2 - 5, H / 2 - 5), uHot: v4(0, 0, 10, 10), uRip: v4(0, 0, 1, 400), uB1: v4(0, 0, 0, 0), uB2: v4(0, 0, 0, 0), uTop: { value: rgb(o.top || (lite ? '#fffaf0' : '#1c4a52')) }, uBot: { value: rgb(o.bot || (lite ? '#f3e6c8' : '#0b2329')) }, uEdge: { value: rgb(o.edge || (lite ? '#ffffff' : '#7fb9b4')) }, uAcc: { value: rgb(o.acc || GOLD) }, uTip: v4(0, 0, 0, 0), uK: f(1), uA: f(0), uAl: f(o.alpha ?? (lite ? 0.97 : 0.93)), uR: f(o.r ?? 60), uHotR: f(36), uHotK: f(0), uBoot: f(1), uV1: f(0), uV2: f(0), uBarK: f(0), uLite: f(lite ? 1 : 0), uT: f(0) };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: FRAG });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); this.mesh.renderOrder = o.order ?? 20; this.mesh.visible = false; this.show = 0; this.kt = 1; this.dur = 0.3; this.hot = [0, 0, 10, 10].map(() => new Spring(0, 30)); this.acc = rgb(o.acc || GOLD); this.rip = 1;
  }
  get x() { return this.pages[this.cur].x; }
  accent(hex) { this.acc = rgb(hex); }
  // cambia pagina: dir [x, y] è il verso di scorrimento, [0,0] solo dissolvenza
  flip(draw, dir = [0, 0], dur = 0.34) { const b = this.pages.length > 1 ? 1 - this.cur : 0, P = this.pages[b]; P.x.clearRect(0, 0, this.W, this.H); draw(P.x); P.t.needsUpdate = true; this.u.tA.value = this.pages[this.cur].t; this.u.tB.value = P.t; this.cur = b; this.u.uDir.value.set(...dir); this.kt = this.pages.length > 1 ? 0 : 1; this.dur = dur; }
  repaint(draw) { const P = this.pages[this.cur]; P.x.clearRect(0, 0, this.W, this.H); draw(P.x); P.t.needsUpdate = true; }
  hover(z, dt) { // z: { x, y, w, h, r } in punti, oppure null
    const U = this.u; if (z) { const T = [z.x + z.w / 2, z.y + z.h / 2, z.w / 2, z.h / 2]; if (U.uHotK.value < 0.03) this.hot.forEach((s, i) => s.set(T[i])); else this.hot.forEach((s, i) => s.to(T[i], dt)); U.uHot.value.set(...this.hot.map((s) => s.x)); U.uHotR.value += ((z.r ?? 36) - U.uHotR.value) * (1 - Math.exp(-dt / 0.05)); } U.uHotK.value += ((z ? 1 : 0) - U.uHotK.value) * (1 - Math.exp(-dt / (z ? 0.05 : 0.10)));
  }
  finger(p, near, dt) { const T = this.u.uTip.value, k = 1 - Math.exp(-dt / 0.03), on = p ? clamp(1.15 - near / 0.07) : 0; if (p) { const x = (p.x / this.w + 0.5) * this.W, y = (0.5 - p.y / this.h) * this.H; if (T.z < 0.02) { T.x = x; T.y = y; } else { T.x += (x - T.x) * k; T.y += (y - T.y) * k; } T.w += (Math.max(0, near) * this.W / this.w * 0.55 - T.w) * k; } T.z += (on - T.z) * (1 - Math.exp(-dt / 0.07)); }
  ripple(x, y, r = 460) { this.u.uRip.value.set(x, y, 0, r); this.rip = 0; }
  fade(t, dt, tau = 0.12) { this.show += (t - this.show) * (1 - Math.exp(-dt / tau)); if (Math.abs(this.show - t) < 0.002) this.show = t; this.mesh.visible = this.show > 0.004; this.u.uA.value = this.show; this.tick(dt); }
  tick(dt) { const U = this.u; U.uT.value += dt; if (this.kt < 1) this.kt = Math.min(1, this.kt + dt / this.dur); U.uK.value = 1 - Math.pow(1 - this.kt, 3); if (this.rip < 1) { this.rip = Math.min(1, this.rip + dt / 0.55); U.uRip.value.z = 1 - Math.pow(1 - this.rip, 2); } U.uAcc.value.lerp(this.acc, 1 - Math.exp(-dt / 0.12)); }
}
