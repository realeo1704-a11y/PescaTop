// Pesca a mosca: l'esca non pesa nulla, a volare è la coda di topo. Qui la coda è una corda vera, con peso, inerzia e resistenza
// dell'aria: segue la mano qualunque cosa faccia. Volteggiando si allunga; quando tocca l'acqua si pesca.
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), N = 30, REST = 1.5;
export class FlyLine {
  constructor() { this.p = Array.from({ length: N }, V); this.v = Array.from({ length: N }, V); this.q = Array.from({ length: N }, V); this.fw = new THREE.Vector3(0, 0, -1); this.reset(); }
  // len: metri di coda fuori dalla punta; n: volteggi riusciti; dir: verso dell'ultima frustata; idle: secondi dall'ultima frustata
  reset(tip) { this.len = this.goal = REST; this.vp = 0; this.side = 0; this.lock = 0; this.n = 0; this.dir = 0; this.idle = 9; this.good = true; this.ext = this.best = 0; this.wet = 0; this.shot = false; this.hung = !!tip; if (tip) this.p.forEach((p, i) => { p.copy(tip); p.y -= REST * i / (N - 1); this.v[i].set(0, 0, 0); }); }
  get end() { return this.p[N - 1]; }
  get casting() { return this.idle < 3.0; }
  // si riparte dalla coda posata sull'acqua
  lift(tip, end, slack, wave) { const d = Math.max(REST, tip.distanceTo(end)); this.reset(tip); this.len = d; this.goal = clamp(d, REST, 8); this.p.forEach((p, i) => { laid(i / (N - 1), tip, end, slack, 0, p, wave); this.v[i].set(0, 0, 0); }); this.idle = 0; this.dir = 1; }
  // tip: punta della canna; sp: sua velocità in avanti (senza le vibrazioni); floor(x, z): quota sotto cui non si va; max: lunghezza massima
  step(dt, tip, sp, fw, floor, max) {
    if (!this.hung || this.p[0].distanceToSquared(tip) > 4) this.reset(tip); const P = this.p, W = this.v, Q = this.q; let ev = null; this.idle += dt; this.fw.lerp(fw, 1 - Math.exp(-dt / 0.3)).setY(0).normalize();
    // frustata: la punta accelera e poi si ferma. Allo stop la coda prosegue da sola e si stende
    const s = Math.abs(sp), d = Math.sign(sp); if (this.lock && (s < 1.4 || d !== this.lock)) this.lock = 0; if (!this.lock && s > 1.8 && d !== this.side) { this.side = d; this.vp = 0; } this.vp = Math.max(this.vp * (1 - 0.9 * dt), d === this.side ? s : 0);
    if (this.vp > 2.8 && (d !== this.side || s < this.vp * 0.45)) {
      const k = clamp((this.vp - 3) / 9), room = this.best > 0.6 && this.idle < 1.7 || this.len < 2.6; this.good = room; if (this.dir !== this.side || this.idle > 0.8) { if (room) { this.n++; this.goal = Math.min(max, Math.max(this.goal, 2.4) + 1.2 + 0.9 * k); } else this.goal = Math.max(2.4, this.goal - 0.2); }
      this.dir = this.side; this.idle = 0; this.vp = 0; this.side = 0; this.lock = this.dir; this.shot = false; this.best = 0; ev = this.dir > 0 ? 'avanti' : 'dietro'; const push = 7 + 9 * k; for (let i = 1; i < N; i++) { const w = i / (N - 1), h = W[i]; const go = h.dot(this.fw) * this.dir; h.addScaledVector(this.fw, this.dir * Math.max(0, push * (0.55 + 0.45 * w) - go) * 0.75); h.y += (this.dir < 0 ? 1.7 : 0.5) * w; }
    }
    if (this.dir > 0 && !this.shot && this.idle > 0.3 && this.good) { this.shot = true; this.goal = Math.min(max, this.goal + 0.7); } // in avanti scivola fuori ancora un po' di coda
    if (!this.casting) { this.n = 0; this.goal = damp(this.goal, REST, 0.8, dt); } const L0 = this.len; this.len = damp(this.len, this.goal, this.goal > this.len ? 0.22 : 0.35, dt); const seg = this.len / (N - 1), fresh = clamp(1 - this.idle / 0.9), grav = 9.81 * lerp(1, 0.30, fresh * clamp(this.len / 4)), near = Math.exp(-lerp(1.1, 2.6, 1 - fresh) * dt), across = Math.exp(-lerp(2.2, 3.4, 1 - fresh) * dt);
    Q[0].copy(P[0]); P[0].copy(tip); for (let i = 1; i < N; i++) { const v = W[i]; a.copy(P[Math.min(N - 1, i + 1)]).sub(P[i - 1]).normalize(); const t = v.dot(a); b.copy(a).multiplyScalar(t); v.sub(b).multiplyScalar(across).addScaledVector(b, near); v.y -= grav * dt; const m = v.length(); if (m > 32) v.multiplyScalar(32 / m); Q[i].copy(P[i]); P[i].addScaledVector(v, dt); }
    for (let k = 0; k < 16; k++) for (let i = 1; i < N; i++) { a.copy(P[i]).sub(P[i - 1]); const l = a.length() || 1e-6; if (l <= seg) continue; a.multiplyScalar((l - seg) / l); if (i === 1) P[1].sub(a); else { P[i].addScaledVector(a, -0.52); P[i - 1].addScaledVector(a, 0.48); } }
    for (let i = 1; i < N; i++) { a.copy(P[i]).sub(tip); const l = a.length(), m = seg * i; if (l > m) P[i].copy(tip).addScaledVector(a, m / l); const f = floor(P[i].x, P[i].z) + 0.006; let on = false; if (P[i].y < f) { P[i].y = f; on = true; } W[i].copy(P[i]).sub(Q[i]).divideScalar(dt); if (on) { const g = Math.exp(-9 * dt); W[i].x *= g; W[i].z *= g; W[i].y = Math.max(0, W[i].y); } if (i === N - 1) this.wet = on ? this.wet + dt : 0; }
    a.copy(this.end).sub(tip); this.ext = this.dir ? clamp(a.dot(this.fw) * this.dir / this.len) : 0; this.best = Math.max(this.best, this.ext); return ev;
  }
  // punto della coda a s metri dalla punta
  point(s, out) { const x = clamp(s / this.len) * (N - 1), i = Math.min(N - 2, Math.floor(x)); return out.copy(this.p[i]).lerp(this.p[i + 1], x - i); }
}
// La coda posata: scende dalla punta e poi galleggia fino alla mosca. f: 0 punta, 1 mosca; slack: quanto è lenta; bow: pancia fatta dalla corrente
export function laid(f, tip, end, slack, bow, out, wave = 0) {
  a.set(end.x - tip.x, 0, end.z - tip.z); const D = a.length() || 0.01; a.divideScalar(D); const x = f * D, k = clamp(slack * 2.6), touch = lerp(D * 0.98, Math.min(D * 0.62, 0.7 + tip.y * 0.75), k), y0 = end.y + 0.006; const y = x < touch ? y0 + (tip.y - y0) * Math.pow(1 - x / touch, lerp(1.05, 2.1, k)) : y0, on = x < touch ? smoothstep(touch * 0.6, touch, x) : 1;
  const side = (Math.sin(f * Math.PI) * bow + Math.sin(x * 1.3) * 0.10 * k + Math.sin(x * 2.9 + 1) * 0.04 * k) * on * Math.min(1, (1 - f) * 4); return out.set(tip.x + a.x * x - a.z * side, y + (typeof wave === 'function' && x >= touch ? wave(tip.x + a.x * x, tip.z + a.z * x) : 0), tip.z + a.z * x + a.x * side);
}
