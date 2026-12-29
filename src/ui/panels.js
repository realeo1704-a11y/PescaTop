// Pannelli nel mondo 3D: suggerimenti e tensione, scheda del pesce, pulsanti Tieni/Libera.
import * as THREE from 'three';
import { fmtKg, fmtCm } from '../game/species.js';
import { damp, clamp, Spring, springTo } from '../core/noise.js';
import { Glass, FONT, INK, DIM, DARK, YELLOW, RED, rr, fit, star } from './glass.js';
import { AppIcon, D } from './home.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Hud extends Glass { // la targhetta si allarga e si stringe da sola attorno al testo
  constructor() { super(1.44, 0.44, 700, { r: 99, order: 20 }); this.dir = new Spring(0, 6.5); this.el = new Spring(0, 7); this.first = true; this.bw = new Spring(300, 17, 0.85); this.bh = new Spring(60, 17, 0.85); this.rad = new Spring(80, 16); this.t1 = new Spring(0, 16); this.t2 = new Spring(1, 9); this.sc = new Spring(1, 12); this.want = [300, 60]; this.kText = ''; this.dist = 0; this.red = 0; }
  // d: { title, text, tone, fight: { t, stamina, dist } }
  draw(d) {
    const kt = JSON.stringify([d.title, d.text, d.tone, !!d.fight]), f = d.fight, W = this.W, H = this.H, U = this.u; if (f) { this.v1 = clamp(f.t / 100); this.v2 = f.stamina / 100; } if (kt === this.kText && (!f || f.dist === this.dist)) return; this.dist = f?.dist; const same = kt === this.kText; this.kText = kt; this.alert = d.tone === 'alert'; this.fightOn = !!f;
    const paint = (c) => {
      c.textBaseline = 'middle'; c.textAlign = 'center'; const cy = H / 2; c.fillStyle = INK; if (f) {
        fit(c, d.title, 50, 600, W - 190); c.fillText(d.title, W / 2, 64); c.textAlign = 'right'; c.font = `600 54px ${FONT}`; c.fillText(`${f.dist} m`, W - 78, 143); c.fillStyle = DIM; c.font = `500 32px ${FONT}`; c.textAlign = 'left'; c.fillText('Forza del pesce', 82, 224);
      } else if (d.title && d.text) { fit(c, d.title, 56, 600, W - 150); c.fillText(d.title, W / 2, cy - 32); c.fillStyle = DIM; fit(c, d.text, 40, 500, W - 150); c.fillText(d.text, W / 2, cy + 34); } else { fit(c, d.title || d.text, 50, 600, W - 150); c.fillText(d.title || d.text, W / 2, cy + 2); } };
    const x = this.x; if (f) this.want = [W / 2 - 34, 126, 64]; else { let w = 0; if (d.title) { fit(x, d.title, d.text ? 56 : 50, 600, W - 150); w = x.measureText(d.title).width; } if (d.text) { fit(x, d.text, d.title ? 40 : 50, d.title ? 500 : 600, W - 150); w = Math.max(w, x.measureText(d.text).width); } this.want = d.title && d.text ? [w / 2 + 66, 88, 72] : [w / 2 + 58, 54, 54]; }
    if (same) this.repaint(paint); else this.flip(paint, [0, 0], 0.24); if (f) { U.uB1.value.set(82 + 322, 142, 322, 24); U.uB2.value.set(364 + 246, 226, 246, 9); }
  }
  update(dt, on) { const U = this.u; if (this.show < 0.02 && on) { this.bw.set(this.want[0] * 0.8); this.bh.set(this.want[1] * 0.8); } U.uBox.value.set(this.W / 2, damp(U.uBox.value.y, this.fightOn ? 142 : this.H / 2, 0.05, dt), this.bw.to(this.want[0], dt), this.bh.to(this.want[1], dt)); U.uR.value = this.rad.to(this.want[2] || 60, dt); this.red = damp(this.red, this.alert ? 0.42 : 0, 0.10, dt); U.uTint.value.w = this.red; U.uV1.value = clamp(this.t1.to(this.v1 || 0, dt), 0.001, 1); U.uV2.value = clamp(this.t2.to(this.v2 ?? 1, dt), 0.001, 1); U.uBarK.value = damp(U.uBarK.value, this.fightOn ? 1 : 0, 0.08, dt); this.fade(on ? 1 : 0, dt, on ? 0.08 : 0.12); }
  place(headPos, headQuat, dt, aside = 0, lift = 0, size = 1) { // segue lo sguardo con calma
    this.mesh.scale.setScalar(this.sc.to(size, dt)); const f = V(0, 0, -1).applyQuaternion(headQuat), yaw = Math.atan2(-f.x, -f.z) + aside, pitch = Math.asin(clamp(f.y, -1, 1)); if (this.first) { this.dir.set(yaw); this.first = false; } const d = Math.atan2(Math.sin(yaw - this.dir.x), Math.cos(yaw - this.dir.x)); this.dir.to(this.dir.x + d, dt); this.el.to(clamp(pitch, -0.7, 0.35) + 0.24 + lift, dt); const R = 2.6, e = this.el.x, k = Math.cos(e) * R; this.mesh.position.set(headPos.x - Math.sin(this.dir.x) * k, headPos.y + Math.sin(e) * R, headPos.z - Math.cos(this.dir.x) * k); this.mesh.lookAt(headPos);
  }
}
export class FishCard extends Glass { // scheda della cattura: il peso sale come su una bilancia
  constructor() { super(0.5, 0.40, 1440, { r: 64, order: 21 }); this.sp = new Spring(0.8, 13, 0.8); this.pos = V(); this.vel = V(); }
  draw(f, rec, points, top) { this.f = f; this.rec = rec; this.top = top; this.pts = points; this.n = 0; this.last = -1; this.u.uTint.value.set(0.86, 0.60, 0.12, f.species.legend ? 0.45 : 0); this.repaint((c) => this.paint(c, 0)); }
  paint(c, k) {
    const W = this.W, f = this.f, S = f.species; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = INK; fit(c, S.name, 64, 700, W - 120); c.fillText(S.name, 58, 108); for (let i = 0; i < 3; i++) { const q = clamp(k * 3.4 - i * 0.8), s = q < 1 ? 1.35 * Math.sin(q * 2.2) : 1; star(c, 78 + i * 52, 150, 20, 'rgba(255,255,255,.22)'); if (i < f.stars && q > 0) star(c, 78 + i * 52, 150, 20 * s, YELLOW); }
    if (this.rec && k > 0.8) { c.globalAlpha = clamp((k - 0.8) * 6); c.font = `600 28px ${FONT}`; const abs = this.top?.abs, lab = abs ? 'Il più grosso di sempre' : 'Nuovo record', w = c.measureText(lab).width + 48; c.fillStyle = abs ? YELLOW : RED; rr(c, W - 58 - w, 126, w, 50, 25); c.fill(); c.fillStyle = abs ? DARK : '#fff'; c.fillText(lab, W - 34 - w, 161); c.globalAlpha = 1; }
    c.fillStyle = INK; c.font = `700 100px ${FONT}`; c.fillText(fmtKg(f.weight * k), 54, 290); c.textAlign = 'right'; c.font = `600 52px ${FONT}`; c.fillStyle = DIM; c.fillText(fmtCm(f.length * Math.cbrt(Math.max(k, 0.001))), W - 58, 287); c.textAlign = 'left'; c.fillStyle = 'rgba(255,255,255,.20)'; c.fillRect(58, 326, W - 116, 2); c.fillStyle = 'rgba(255,255,255,.82)'; c.font = `500 32px ${FONT}`; let l = '', y = 380; for (const q of S.note.split(' ')) { if (c.measureText(l + q).width > W - 116) { c.fillText(l, 58, y); l = ''; y += 42; } l += q + ' '; } c.fillText(l, 58, y); c.fillStyle = INK; c.font = `600 34px ${FONT}`; c.fillText(`+${this.pts} punti`, 58, y + 70); const pw = c.measureText(`+${this.pts} punti`).width; c.fillStyle = DIM; c.font = `500 28px ${FONT}`; c.fillText('se lo tieni o se lo liberi', 78 + pw, y + 69);
  }
  update(dt, on, p, head) { if (on && this.f) { this.n = Math.min(1, this.n + dt / 1.15); const k = 1 - Math.pow(1 - this.n, 3); if (k !== this.last) { this.last = k; this.repaint((c) => this.paint(c, k)); } } this.fade(on ? 1 : 0, dt, on ? 0.10 : 0.12); this.mesh.scale.setScalar(this.sp.to(on ? 1 : 0.86, dt)); if (p) { if (this.show < 0.05) { this.pos.copy(p); this.vel.set(0, 0, 0); } else springTo(this.pos, this.vel, p, 6, dt); this.mesh.position.copy(this.pos); this.mesh.lookAt(head); } }
}
// Due app rotonde da toccare con un dito, col raggio o col mouse
const K = 0.135 / D;
export class Choice {
  constructor() { this.group = new THREE.Group(); this.b = [['keep', 'Tieni', 8, ['#ffd27a', '#f08a1e'], 0.80], ['release', 'Libera', 9, ['#9be8ff', '#1486d8'], 0.94]].map(([id, label, cell, cols, size]) => { const h = new THREE.Group(), q = new AppIcon(label, cell, cols, size, K); h.add(q.group); this.group.add(h); return { id, q, p: { mesh: h }, vel: V(), hot: false }; }); }
  // tips: polpastrelli; ray: {o,d,press}; restituisce 'keep' | 'release' | null
  update(dt, on, center, right, head, tips, ray) {
    let out = null; this.on = on; this.b.forEach((b, i) => {
      const m = b.p.mesh, p = center.clone().addScaledVector(right, (i ? 1 : -1) * 0.086); if (b.q.a < 0.05) { m.position.copy(p); b.vel.set(0, 0, 0); } else springTo(m.position, b.vel, p, 9, dt); m.lookAt(head); let hot = false, at = null; const n = V(0, 0, 1).applyQuaternion(m.quaternion), inv = m.quaternion.clone().invert();
      if (on && b.q.a > 0.6) { for (const t of tips) { const v = t.clone().sub(m.position), z = v.dot(n), r = v.clone().addScaledVector(n, -z).length(); if (r < 0.080 && z < 0.07 && z > -0.09) { hot = true; at = v.applyQuaternion(inv); if (z < 0.016) out = b.id; } } if (ray) { const k = m.position.clone().sub(ray.o).dot(n) / (ray.d.dot(n) || 1e-6), h = ray.o.clone().addScaledVector(ray.d, k); if (k > 0 && h.distanceTo(m.position) < 0.078) { hot = true; at = h.sub(m.position).applyQuaternion(inv); if (ray.press) out = b.id; } } } if (out === b.id) { b.q.press = 1; this.pick = b.id; } if (on && !out) this.pick = null; b.q.update(dt, { x: 0, y: 0, on, wait: i * 0.08, hot, tip: at, gone: this.pick === b.id ? 'scelta' : 'altre' }); }); return out;
  }
}
