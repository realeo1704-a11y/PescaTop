// Le app rotonde: dischi di vetro con una figura in rilievo che si solleva quando il dito si avvicina.
import * as THREE from 'three';
import { Glass, FONT, INK, DIM, YELLOW, star, rr } from './glass.js';
import { Spring, clamp } from '../core/noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PLANE = new THREE.PlaneGeometry(1, 1), COLS = 5, ROWS = 3;
export const D = 0.0300; // diametro di un'icona, in metri
// id, nome, figura nel foglio, tinte dello sfondo, quanto è grande la figura
export const APPS = [
  ['luoghi', 'Luoghi', 0, ['#dff3ff', '#7cc4e8'], 0.66], ['mappa', 'Mappa', 10, ['#8df0c0', '#0f9a6c'], 0.80], ['bestiario', 'Bestiario', 4, ['#5fd0ff', '#0a62e8'], 0.84],
  ['esche', 'Esche', 2, ['#4fe3cf', '#0b8f9a'], 0.92], ['tecnica', 'Tecnica', 1, ['#ffb45e', '#f2542d'], 0.80], ['canne', 'Canne', 3, ['#c4ccff', '#6a6df0'], 0.76], ['record', 'Record', 11, ['#ff9ac0', '#d8246a'], 0.76],
  ['cielo', 'Meteo', 6, ['#8fd0ff', '#2a78e4'], 0.78], ['missioni', 'Missioni', 5, ['#c58bff', '#6128d0'], 0.70], ['opzioni', 'Opzioni', 7, ['#c3c9d1', '#6b727c'], 0.72],
];
const SLOT = [[-1, 1], [0, 1], [1, 1], [-1.5, 0], [-0.5, 0], [0.5, 0], [1.5, 0], [-1, -1], [0, -1], [1, -1]], DX = 0.0352, DY = 0.0410; // tre, quattro, tre: a nido d'ape
const DISC = `varying vec2 vU; uniform sampler2D tBg,tFg; uniform vec4 uCell; uniform float uA,uHov,uPress,uS; uniform vec2 uTip;
void main(){ vec2 p=vU*2.-1.; float r=length(p), aa=fwidth(r)*1.3, m=1.-smoothstep(1.-aa,1.,r); if(m*uA<.004) discard; vec3 c=texture2D(tBg,vU).rgb;
  vec2 f=(vU-.5)/uS+.5+vec2(-.012,.050)*(1.+uHov*1.5); float in1=step(0.,f.x)*step(f.x,1.)*step(0.,f.y)*step(f.y,1.); c*=1.-.46*in1*texture2D(tFg,uCell.xy+clamp(f,.04,.96)*uCell.zw,3.6).a;
  c+=.13*smoothstep(1.1,.0,length(p-vec2(-.25,.75))); c*=1.-.20*smoothstep(.55,1.,r)*smoothstep(.35,-1.,p.y);
  float rim=smoothstep(.075,.01,abs(r-.955)), dg=pow(abs(dot(normalize(p+1e-4),normalize(vec2(-.5,.86)))),2.2); c+=rim*(.10+.62*dg); c+=uHov*(.05+.26*exp(-dot(p-uTip,p-uTip)*2.4)); c*=1.-.28*uPress; gl_FragColor=vec4(c,m*uA); }`;
const FIG = `varying vec2 vU; uniform sampler2D tFg; uniform vec4 uCell; uniform float uA,uHov,uPress; void main(){ vec4 t=texture2D(tFg,uCell.xy+clamp(vU,.004,.996)*uCell.zw,-.4); if(t.a<.01) discard; gl_FragColor=vec4(t.rgb/t.a*(1.+uHov*.06)*(1.-.24*uPress),t.a*uA); }`;
const BLUR = 'varying vec2 vU; uniform float uA; void main(){ float r=length(vU*2.-1.); gl_FragColor=vec4(0.,0.02,0.04,uA*.42*pow(max(0.,1.-r),1.35)); }';
const VS = 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const mat = (u, f) => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VS, fragmentShader: f });
let sheet = null; // foglio delle figure
export async function loadIcons() { const i = await new Promise((r) => { const q = new Image(); q.onload = () => r(q); q.onerror = () => r(null); q.src = 'assets/ui/icone.webp'; }); if (!i) return; const c = document.createElement('canvas'); c.width = 1600; c.height = 960; c.getContext('2d').drawImage(i, 0, 0); sheet ||= new THREE.CanvasTexture(c); sheet.image = c; sheet.colorSpace = THREE.NoColorSpace; sheet.premultiplyAlpha = true; sheet.anisotropy = 8; sheet.needsUpdate = true; return sheet; }
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return t; };

export class AppIcon {
  constructor(label, cell, cols, size, k = 1) {
    this.group = new THREE.Group(); const c = document.createElement('canvas'); c.width = c.height = 256; this.bx = c.getContext('2d'); this.bg = new THREE.CanvasTexture(c); this.bg.colorSpace = THREE.NoColorSpace; this.bg.anisotropy = 4; this.cols = cols; this.k = k; this.paintBg();
    const cx = cell % COLS, cy = Math.floor(cell / COLS), U = this.u = { tBg: { value: this.bg }, tFg: { value: sheet || blank() }, uCell: { value: new THREE.Vector4(cx / COLS, 1 - (cy + 1) / ROWS, 1 / COLS, 1 / ROWS) }, uA: { value: 0 }, uHov: { value: 0 }, uPress: { value: 0 }, uS: { value: size }, uTip: { value: new THREE.Vector2() } };
    const add = (m, s, z, o) => { const q = new THREE.Mesh(PLANE, m); q.scale.setScalar(s); q.position.z = z; q.renderOrder = o; this.group.add(q); return q; }; this.shadow = add(mat({ uA: U.uA }, BLUR), D * k * 1.5, -0.004 * k, 21); this.shadow.position.y = -0.0035 * k; this.disc = add(mat(U, DISC), D * k, 0, 22); this.fig = add(mat(U, FIG), D * k * size, 0.0035 * k, 23);
    const l = document.createElement('canvas'); l.width = 384; l.height = 84; const x = l.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 46px ${FONT}`; x.fillStyle = INK; x.shadowColor = 'rgba(0,14,24,.85)'; for (const b of [14, 6]) { x.shadowBlur = b; x.fillText(label, 192, 44); } this.lt = new THREE.CanvasTexture(l); this.lt.colorSpace = THREE.NoColorSpace; this.lt.anisotropy = 8; this.lm = mat({ t: { value: this.lt }, uA: { value: 0 } }, 'varying vec2 vU; uniform sampler2D t; uniform float uA; void main(){ vec4 c=texture2D(t,vU); gl_FragColor=vec4(c.rgb,c.a*uA); }'); this.label = add(this.lm, 1, 0.0005, 24); this.label.scale.set(0.0400 * k, 0.00875 * k, 1); this.label.position.y = -(D / 2 + 0.0052) * k;
    this.sc = new Spring(0.3, 15, 0.62); this.lift = new Spring(0, 18, 0.7); this.px = new Spring(0, 14, 0.8); this.py = new Spring(0, 14, 0.8); this.a = 0; this.press = 0; this.t = 0;
  }
  paintBg(photo) { const c = this.bx, g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, this.cols[0]); g.addColorStop(1, this.cols[1]); c.fillStyle = g; c.fillRect(0, 0, 256, 256); if (photo) { const h = photo.sh, w = photo.im.width, k = 256 / h; c.drawImage(photo.im, 0, photo.i * h, w, h, 128 - w * k * 0.5, 0, w * k, 256); } this.bg.needsUpdate = true; }
  // to: { x, y, on, wait, hot, tip, gone: 'scelta' | 'altre' }
  update(dt, to) {
    const U = this.u; if (sheet && U.tFg.value !== sheet) U.tFg.value = sheet; this.t = to.on ? this.t + dt : 0; const live = to.on && this.t > (to.wait || 0), k = (a, b, tau) => a + (b - a) * (1 - Math.exp(-dt / tau)); this.a = k(this.a, live ? 1 : 0, live ? 0.09 : 0.07); if (this.a < 0.004 && !live) { this.a = 0; this.sc.set(0.3); this.px.set(to.x * 0.35); this.py.set(to.y * 0.35); this.lift.set(-0.006); } this.group.visible = this.a > 0; if (!this.group.visible) return;
    this.press = k(this.press, 0, 0.12); const hot = live && to.hot; U.uHov.value = k(U.uHov.value, hot ? 1 : 0, hot ? 0.06 : 0.14); if (to.tip) U.uTip.value.set(clamp(to.tip.x / (D * this.k / 2), -1.4, 1.4), clamp(to.tip.y / (D * this.k / 2), -1.4, 1.4)); U.uPress.value = this.press; U.uA.value = this.a; this.lm.uniforms.uA.value = this.a * (0.90 + 0.1 * U.uHov.value);
    const s = this.sc.to(live ? (hot ? 1.13 : 1) * (1 - 0.14 * this.press) : to.gone === 'scelta' ? 1.9 : 0.72, dt), z = this.lift.to(live ? 0 : -0.006, dt); this.group.position.set(this.px.to(to.x, dt), this.py.to(to.y, dt), z); this.group.scale.setScalar(Math.max(0.05, s)); this.fig.position.z = (0.0035 + U.uHov.value * 0.0055) * this.k; this.fig.scale.setScalar(D * this.k * U.uS.value * (1 + 0.07 * U.uHov.value));
  }
}

export class Home {
  constructor() {
    this.group = new THREE.Group(); this.icons = APPS.map(([id, name, cell, cols, size], i) => { const q = new AppIcon(name, cell, cols, size); q.id = id; q.at = V(SLOT[i][0] * DX, SLOT[i][1] * DY + 0.0035, 0); this.group.add(q.group); return q; });
    this.info = new Glass(0.090, 0.0205, 7000, { r: 99, order: 22, pad: 12 }); this.info.mesh.position.set(0, -DY - 0.0300, 0.001); this.group.add(this.info.mesh); this.pick = null; this.first = true;
  }
  photo(im, i, n) { if (im) this.icons[0].paintBg({ im, i, sh: im.height / n }); }
  paint(L, pts) { const g = this.info; g.flip((c) => { const W = g.W, H = g.H, y = H / 2, r = 40; c.textBaseline = 'middle'; c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(74, y, r - 6, 0, 6.3); c.stroke(); c.strokeStyle = '#fff'; c.lineCap = 'round'; c.beginPath(); c.arc(74, y, r - 6, -1.571, -1.571 + 6.283 * Math.max(0.03, L.k)); c.stroke(); c.textAlign = 'center'; c.fillStyle = INK; c.font = `700 36px ${FONT}`; c.fillText(L.l, 74, y + 2); c.textAlign = 'left'; c.font = `600 38px ${FONT}`; c.fillText(L.name, 130, y + 2); c.textAlign = 'right'; const t = pts.toLocaleString('it-IT'); c.fillText(t, W - 44, y + 2); star(c, W - 44 - c.measureText(t).width - 30, y - 1, 17, YELLOW); }, [0, 0], 0.01); }
  // p: dito nel piano delle icone (metri), z: distanza
  hit(p) { let b = -1, m = D * 0.62; this.icons.forEach((q, i) => { const d = Math.hypot(p.x - q.at.x, p.y - q.at.y); if (d < m) { m = d; b = i; } }); return b; }
  update(dt, on, hot, p) { this.icons.forEach((q, i) => q.update(dt, { x: q.at.x, y: q.at.y, on, wait: Math.hypot(q.at.x, q.at.y) * 2.6, hot: i === hot, tip: p && i === hot ? { x: p.x - q.at.x, y: p.y - q.at.y } : null, gone: this.pick === q.id ? 'scelta' : 'altre' })); this.info.fade(on && this.icons[this.icons.length - 1].a > 0.5 ? 1 : 0, dt, on ? 0.12 : 0.05); this.group.visible = on || this.icons.some((q) => q.a > 0); }
  get ready() { return Math.min(...this.icons.map((q) => q.a)); }
}
