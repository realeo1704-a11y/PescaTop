// Pannelli nel mondo 3D: suggerimento/tensione, cartellino del pesce, diario sul pontile.
import * as THREE from 'three';
import { SPECIES, SPECIES_IDS, fmtKg, fmtCm } from '../game/species.js';
import { DECK_Y } from '../core/config.js';
import { damp, clamp } from '../core/noise.js';
import { woodMat } from '../world/props.js';
import { box, paint, merge, place, cyl } from '../world/geo.js';

const FONT = '"Fredoka", "Trebuchet MS", sans-serif';
export const INK = '#fff6e3', NIGHT = 'rgba(13,34,40,.80)', GOLD = '#ffc65c', CORAL = '#ff6a4d', MINT = '#7fe0b4';

class Panel {
  constructor(w, h, pxPerM = 900) {
    this.c = document.createElement('canvas'); this.c.width = Math.round(w * pxPerM); this.c.height = Math.round(h * pxPerM); this.x = this.c.getContext('2d'); this.s = pxPerM;
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, fog: false, depthWrite: false, opacity: 0, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); this.mesh.renderOrder = 20; this.show = 0; this.key = '';
  }
  fade(target, dt, tau = 0.14) { this.show = damp(this.show, target, tau, dt); this.mat.opacity = this.show; this.mesh.visible = this.show > 0.01; }
}
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
function fit(c, text, size, weight, max) { do { c.font = `${weight} ${size}px ${FONT}`; size -= 1; } while (c.measureText(text).width > max && size > 10); return size; }

export class Hud extends Panel {
  constructor() { super(1.42, 0.5, 700); this.dir = 0; this.el = 0; this.first = true; }
  // d: { title, text, tone, fight:{ t, stamina, dist } }
  draw(d) {
    const key = JSON.stringify(d); if (key === this.key) return; this.key = key; const c = this.x, W = this.c.width, H = this.c.height; c.clearRect(0, 0, W, H);
    const h = d.fight ? H - 8 : H * (d.title && d.text ? 0.60 : 0.36), y0 = H - h - 4; c.fillStyle = NIGHT; rr(c, 4, y0, W - 8, h, 46); c.fill(); c.lineWidth = 5; c.strokeStyle = d.tone === 'alert' ? CORAL : 'rgba(255,214,140,.55)'; c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; let y = y0 + (d.fight ? 68 : d.title && d.text ? h * 0.34 : h * 0.53);
    if (d.title) { c.fillStyle = d.tone === 'alert' ? '#ffd9cf' : GOLD; fit(c, d.title, 80, 700, W - 80); c.fillText(d.title, W / 2, y); y += h * 0.40; }
    if (d.text && !d.fight) { c.fillStyle = INK; fit(c, d.text, 56, 500, W - 70); c.fillText(d.text, W / 2, y); }
    if (d.fight) {
      const f = d.fight, bx = 48, bw = W - 270, by = 132, bh = 62; c.save(); rr(c, bx, by, bw, bh, 31); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); c.clip();
      const g = c.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, MINT); g.addColorStop(0.55, GOLD); g.addColorStop(0.85, CORAL); g.addColorStop(1, '#ff2d2d'); c.fillStyle = g; c.fillRect(bx, by, bw * clamp(f.t / 100), bh); c.restore();
      c.fillStyle = 'rgba(255,246,227,.9)'; c.fillRect(bx + bw * 0.94, by - 7, 5, bh + 14);
      c.font = `600 40px ${FONT}`; c.fillStyle = '#143037'; c.textAlign = 'left'; c.globalAlpha = f.t > 34 ? 0.85 : 0; c.fillText('Tensione', bx + 26, by + bh / 2 + 3); c.globalAlpha = 1;
      c.fillStyle = INK; c.font = `700 70px ${FONT}`; c.textAlign = 'right'; c.fillText(`${f.dist} m`, W - 44, by + bh / 2 + 3);
      c.textAlign = 'left'; c.font = `500 44px ${FONT}`; c.fillStyle = 'rgba(255,246,227,.9)'; c.fillText('Forza del pesce', bx + 4, 262); const sx = bx + 350, sw = W - sx - 48; c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, sx, 249, sw, 26, 13); c.fill(); c.fillStyle = '#8fd0ff'; rr(c, sx, 249, Math.max(26, sw * f.stamina / 100), 26, 13); c.fill();
    }
    this.tex.needsUpdate = true;
  }
  place(headPos, headQuat, dt, aside = false) { // segue lo sguardo con calma, un po' in alto e a sinistra della canna
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(headQuat), yaw = Math.atan2(-f.x, -f.z) + (aside ? 0.36 : 0.10), pitch = Math.asin(clamp(f.y, -1, 1)); const d = Math.atan2(Math.sin(yaw - this.dir), Math.cos(yaw - this.dir)); if (this.first) { this.dir = yaw; this.first = false; } this.dir += d * (1 - Math.exp(-dt / 0.45));
    this.el = damp(this.el, clamp(pitch, -0.7, 0.35) + (aside ? 0.30 : 0.24), 0.4, dt); const D = 2.6, k = Math.cos(this.el) * D;
    this.mesh.position.set(headPos.x - Math.sin(this.dir) * k, headPos.y + Math.sin(this.el) * D, headPos.z - Math.cos(this.dir) * k); this.mesh.lookAt(headPos);
  }
}

export class FishCard extends Panel {
  constructor() { super(0.5, 0.40, 1400); }
  draw(f, rec, points) {
    const c = this.x, W = this.c.width, H = this.c.height, S = f.species; c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(253,244,224,.96)'; rr(c, 6, 6, W - 12, H - 12, 46); c.fill(); c.lineWidth = 7; c.strokeStyle = f.id === 'dorata' ? '#e8961e' : '#1d5b5f'; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#143f44'; fit(c, S.name, 92, 700, W - 96); c.fillText(S.name, 48, 122);
    c.font = `600 58px ${FONT}`; for (let i = 0; i < 3; i++) star(c, 76 + i * 66, 176, 27, i < f.stars ? '#f0a022' : 'rgba(20,63,68,.16)');
    if (rec) { c.fillStyle = '#d9472b'; rr(c, W - 300, 146, 252, 60, 30); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `600 33px ${FONT}`; c.fillText('Nuovo record!', W - 174, 188); c.textAlign = 'left'; }
    c.fillStyle = '#143f44'; c.font = `700 104px ${FONT}`; c.fillText(fmtKg(f.weight), 48, 328); c.textAlign = 'right'; c.font = `600 62px ${FONT}`; c.fillStyle = '#2f7479'; c.fillText(fmtCm(f.length), W - 48, 324); c.textAlign = 'left';
    c.fillStyle = 'rgba(20,63,68,.18)'; c.fillRect(48, 362, W - 96, 4); c.fillStyle = '#4a5f5c'; fit(c, S.note, 37, 500, W - 96); c.fillText(S.note, 48, 420); c.fillStyle = '#b1641a'; c.font = `600 40px ${FONT}`; c.fillText(`+${points} punti nel secchio`, 48, 488); this.tex.needsUpdate = true;
  }
}
function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }

export class Diary { // bacheca di legno dietro a sinistra
  constructor() {
    this.group = new THREE.Group(); this.group.position.set(-1.36, DECK_Y + 1.18, 0.28); this.group.rotation.y = 1.22;
    const p = [paint(box(0.86, 0.68, 0.03), '#8a5f3c'), paint(place(box(0.94, 0.05, 0.055), 0, 0.355, 0.005), '#6b4427'), paint(place(box(0.94, 0.05, 0.055), 0, -0.355, 0.005), '#6b4427')];
    for (const s of [-1, 1]) p.push(paint(place(box(0.05, 0.75, 0.055), s * 0.445, 0, 0.005), '#6b4427'), paint(place(cyl(0.03, 0.034, 2.4, 8), s * 0.36, -1.1, -0.04), '#6b4427'));
    const m = new THREE.Mesh(merge(p), woodMat()); m.castShadow = m.receiveShadow = true; this.group.add(m);
    this.p = new Panel(0.8, 0.62, 1250); this.p.mat.opacity = 1; this.p.mat.transparent = false; this.p.mat.toneMapped = true; this.p.mat.color.setScalar(0.92); this.p.mesh.renderOrder = 0; this.p.mesh.position.z = 0.019; this.group.add(this.p.mesh);
  }
  draw(save, bucket) {
    const c = this.p.x, W = this.p.c.width, H = this.p.c.height; c.fillStyle = '#efe0bf'; c.fillRect(0, 0, W, H); c.textBaseline = 'middle';
    c.fillStyle = '#7a2f1d'; c.textAlign = 'left'; c.font = `700 84px ${FONT}`; c.fillText('Diario di pesca', 48, 74); c.textAlign = 'right'; c.font = `600 46px ${FONT}`; c.fillText(`${save.points} punti`, W - 48, 78); c.fillStyle = '#b89b6a'; c.fillRect(48, 128, W - 96, 5);
    SPECIES_IDS.forEach((id, i) => { const y = 182 + i * 82, S = SPECIES[id], b = save.best[id]; if (i % 2 === 0) { c.fillStyle = 'rgba(150,110,60,.12)'; c.fillRect(36, y - 41, W - 72, 82); }
      c.fillStyle = b ? S.col.side : '#c7b58e'; c.beginPath(); c.ellipse(92, y, 34, 14, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(120, y); c.lineTo(146, y - 16); c.lineTo(146, y + 16); c.fill();
      c.fillStyle = b ? '#3a2a1a' : '#a08c66'; c.textAlign = 'left'; c.font = `600 48px ${FONT}`; c.fillText(b ? S.name : '? ? ?', 178, y + 2); c.textAlign = 'right'; c.font = `500 44px ${FONT}`; if (b) c.fillText(`${fmtKg(b)}  ×${save.count[id]}`, W - 48, y + 2); });
    c.textAlign = 'left'; c.fillStyle = '#7a2f1d'; c.font = `600 44px ${FONT}`; c.fillText(bucket.n ? `Nel secchio: ${bucket.n} – ${fmtKg(bucket.kg)}` : 'Il secchio è vuoto', 48, H - 48); this.p.tex.needsUpdate = true;
  }
}
