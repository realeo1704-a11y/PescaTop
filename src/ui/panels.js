// Pannelli nel mondo 3D: suggerimenti e tensione, cartellino del pesce, pulsanti Tieni/Libera.
import * as THREE from 'three';
import { fmtKg, fmtCm } from '../game/species.js';
import { damp, clamp } from '../core/noise.js';

export const FONT = '"Fredoka", "Trebuchet MS", sans-serif', INK = '#fff6e3', NIGHT = 'rgba(12,26,32,.82)', GOLD = '#ffc65c', CORAL = '#ff6a4d', MINT = '#7fe0b4', DEEP = '#143f44';
export const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
export function fit(c, text, size, weight, max) { do { c.font = `${weight} ${size}px ${FONT}`; size -= 1; } while (c.measureText(text).width > max && size > 10); return size; }
export function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
export class Panel {
  constructor(w, h, pxPerM = 900) { this.w = w; this.h = h; this.c = document.createElement('canvas'); this.c.width = Math.round(w * pxPerM); this.c.height = Math.round(h * pxPerM); this.x = this.c.getContext('2d'); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, fog: false, depthWrite: false, depthTest: false, opacity: 0, side: THREE.DoubleSide }); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); this.mesh.renderOrder = 20; this.show = 0; this.key = ''; }
  fade(target, dt, tau = 0.14) { this.show = damp(this.show, target, tau, dt); this.mat.opacity = this.show; this.mesh.visible = this.show > 0.01; }
}
export class Hud extends Panel {
  constructor() { super(1.42, 0.5, 700); this.dir = 0; this.el = 0; this.first = true; }
  // d: { title, text, tone, fight:{ t, stamina, dist }, bar: 0..1 interesse }
  draw(d) {
    const key = JSON.stringify(d); if (key === this.key) return; this.key = key; const c = this.x, W = this.c.width, H = this.c.height; c.clearRect(0, 0, W, H); const h = d.fight ? H - 8 : H * (d.title && d.text ? 0.60 : 0.36), y0 = H - h - 4; c.fillStyle = NIGHT; rr(c, 4, y0, W - 8, h, 46); c.fill(); c.lineWidth = 5; c.strokeStyle = d.tone === 'alert' ? CORAL : 'rgba(255,214,140,.55)'; c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; let y = y0 + (d.fight ? 68 : d.title && d.text ? h * 0.34 : h * 0.53); if (d.title) { c.fillStyle = d.tone === 'alert' ? '#ffd9cf' : GOLD; fit(c, d.title, 80, 700, W - 80); c.fillText(d.title, W / 2, y); y += h * 0.40; } if (d.text && !d.fight) { c.fillStyle = INK; fit(c, d.text, 56, 500, W - 70); c.fillText(d.text, W / 2, y); }
    if (d.fight) { const f = d.fight, bx = 48, bw = W - 270, by = 132, bh = 62; c.save(); rr(c, bx, by, bw, bh, 31); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); c.clip(); const g = c.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, MINT); g.addColorStop(0.55, GOLD); g.addColorStop(0.85, CORAL); g.addColorStop(1, '#ff2d2d'); c.fillStyle = g; c.fillRect(bx, by, bw * clamp(f.t / 100), bh); c.restore(); c.fillStyle = 'rgba(255,246,227,.9)'; c.fillRect(bx + bw * 0.94, by - 7, 5, bh + 14);
      c.font = `600 40px ${FONT}`; c.fillStyle = '#143037'; c.textAlign = 'left'; c.globalAlpha = f.t > 34 ? 0.85 : 0; c.fillText('Tensione', bx + 26, by + bh / 2 + 3); c.globalAlpha = 1; c.fillStyle = INK; c.font = `700 70px ${FONT}`; c.textAlign = 'right'; c.fillText(`${f.dist} m`, W - 44, by + bh / 2 + 3); c.textAlign = 'left'; c.font = `500 44px ${FONT}`; c.fillStyle = 'rgba(255,246,227,.9)'; c.fillText('Forza del pesce', bx + 4, 262); const sx = bx + 350, sw = W - sx - 48; c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, sx, 249, sw, 26, 13); c.fill(); c.fillStyle = '#8fd0ff'; rr(c, sx, 249, Math.max(26, sw * f.stamina / 100), 26, 13); c.fill(); }
    this.tex.needsUpdate = true;
  }
  place(headPos, headQuat, dt, aside = 0, lift = 0, size = 1) { // segue lo sguardo con calma
    this.mesh.scale.setScalar(size);
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(headQuat), yaw = Math.atan2(-f.x, -f.z) + aside, pitch = Math.asin(clamp(f.y, -1, 1)), d = Math.atan2(Math.sin(yaw - this.dir), Math.cos(yaw - this.dir)); if (this.first) { this.dir = yaw; this.first = false; } this.dir += d * (1 - Math.exp(-dt / 0.45)); this.el = damp(this.el, clamp(pitch, -0.7, 0.35) + 0.24 + lift, 0.4, dt); const D = 2.6, k = Math.cos(this.el) * D; this.mesh.position.set(headPos.x - Math.sin(this.dir) * k, headPos.y + Math.sin(this.el) * D, headPos.z - Math.cos(this.dir) * k); this.mesh.lookAt(headPos);
  }
}
export class FishCard extends Panel {
  constructor() { super(0.5, 0.40, 1400); }
  draw(f, rec, points) {
    const c = this.x, W = this.c.width, H = this.c.height, S = f.species; c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(253,244,224,.96)'; rr(c, 6, 6, W - 12, H - 12, 46); c.fill(); c.lineWidth = 7; c.strokeStyle = S.gold ? '#e8961e' : '#1d5b5f'; c.stroke(); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = DEEP; fit(c, S.name, 92, 700, W - 96); c.fillText(S.name, 48, 122); for (let i = 0; i < 3; i++) star(c, 76 + i * 66, 176, 27, i < f.stars ? '#f0a022' : 'rgba(20,63,68,.16)');
    if (rec) { c.fillStyle = '#d9472b'; rr(c, W - 300, 146, 252, 60, 30); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `600 33px ${FONT}`; c.fillText('Nuovo record!', W - 174, 188); c.textAlign = 'left'; } c.fillStyle = DEEP; c.font = `700 104px ${FONT}`; c.fillText(fmtKg(f.weight), 48, 328); c.textAlign = 'right'; c.font = `600 62px ${FONT}`; c.fillStyle = '#2f7479'; c.fillText(fmtCm(f.length), W - 48, 324); c.textAlign = 'left'; c.fillStyle = 'rgba(20,63,68,.18)'; c.fillRect(48, 362, W - 96, 4); c.fillStyle = '#4a5f5c'; fit(c, S.note, 37, 500, W - 96); c.fillText(S.note, 48, 420); c.fillStyle = '#b1641a'; c.font = `600 38px ${FONT}`; c.fillText(`${points} punti, che tu lo tenga o lo liberi`, 48, 488); this.tex.needsUpdate = true;
  }
}
// Due pulsanti tondi da toccare con un dito, col raggio o col mouse
export class Choice {
  constructor() { this.group = new THREE.Group(); this.b = [['keep', 'Tieni', GOLD, '#3a2205'], ['release', 'Libera', '#7fd4e0', '#0c3238']].map(([id, label, bg, ink], i) => { const p = new Panel(0.17, 0.17, 1500), c = p.x, W = p.c.width; const paint = (hot) => { c.clearRect(0, 0, W, W); c.beginPath(); c.arc(W / 2, W / 2, W / 2 - 8, 0, 7); c.fillStyle = bg; c.globalAlpha = hot ? 1 : 0.94; c.fill(); c.globalAlpha = 1; c.lineWidth = hot ? 12 : 6; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 54px ${FONT}`; c.fillText(label, W / 2, W * 0.70); c.strokeStyle = ink; c.lineWidth = 9; c.lineCap = c.lineJoin = 'round'; c.beginPath(); const x = W / 2, y = W * 0.36; if (i === 0) { c.rect(x - 38, y - 6, 76, 40); c.moveTo(x - 48, y - 6); c.lineTo(x + 48, y - 6); c.moveTo(x - 18, y - 6); c.arc(x, y - 6, 18, Math.PI, 0); } else { for (const q of [-12, 20]) { c.moveTo(x - 50, y + q); c.bezierCurveTo(x - 25, y + q - 26, x - 10, y + q + 24, x + 12, y + q); c.bezierCurveTo(x + 26, y + q - 16, x + 38, y + q - 6, x + 50, y + q); } } c.stroke(); p.tex.needsUpdate = true; }; paint(false); this.group.add(p.mesh); return { id, p, paint, hot: false }; }); this.near = 9; }
  // punti: polpastrelli; ray: {o,d,press}; restituisce 'keep' | 'release' | null
  update(dt, on, center, right, head, tips, ray) {
    let out = null; this.on = on; this.b.forEach((q, i) => { const m = q.p.mesh; q.p.fade(on ? 1 : 0, dt, 0.1); const p = center.clone().addScaledVector(right, (i ? 1 : -1) * 0.115); if (q.p.show < 0.05) m.position.copy(p); else m.position.lerp(p, 1 - Math.exp(-dt / 0.16)); m.lookAt(head); let hot = false; const n = new THREE.Vector3(0, 0, 1).applyQuaternion(m.quaternion); if (on && q.p.show > 0.6) { for (const t of tips) { const v = t.clone().sub(m.position), z = v.dot(n), r = v.addScaledVector(n, -z).length(); if (r < 0.095 && z < 0.07 && z > -0.09) { hot = true; if (z < 0.016) out = q.id; } } if (ray) { const k = m.position.clone().sub(ray.o).dot(n) / (ray.d.dot(n) || 1e-6), h = ray.o.clone().addScaledVector(ray.d, k); if (k > 0 && h.distanceTo(m.position) < 0.09) { hot = true; if (ray.press) out = q.id; } } } if (hot !== q.hot) { q.hot = hot; q.paint(hot); } m.scale.setScalar(hot ? 1.1 : 1); }); return out;
  }
}
