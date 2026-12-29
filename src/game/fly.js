// Pesca a mosca: l'esca non pesa nulla, a volare è la coda di topo. Si volteggia avanti e indietro, ogni volta si aspetta
// che la coda si stenda, e alla fine la si posa. Solo matematica: la stessa curva serve alle regole e al disegno.
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), c = V();
export class FlyLine {
  constructor() { this.fw = new THREE.Vector3(0, 0, -1); this.from = V(); this.end = V(); this.reset(); }
  // dir: verso in cui si sta stendendo (+1 avanti, -1 dietro); u: quanto è stesa (1 = tutta); len: metri di coda in aria
  reset() { this.dir = 1; this.u = 1; this.dur = 0.5; this.len = 3.2; this.out = 0.8; this.vp = 0; this.n = 0; this.good = true; this.fresh = true; this.drop = false; this.v = -1; this.mix = 1; this.w = 0; } // w: secondi dall'ultimo ribaltamento
  begin(fw, len, out, from) { this.reset(); this.fw.copy(fw); this.len = len; this.out = out; this.from.copy(from); this.mix = 0; }
  // sp: velocità in avanti della punta; back: quanto la canna è inclinata all'indietro. Restituisce 'avanti' | 'dietro' quando la coda si ribalta
  step(dt, sp, back, fw, max) {
    this.fw.lerp(fw, 1 - Math.exp(-dt / 0.3)).setY(0).normalize(); this.u += dt / this.dur; this.w += dt; this.out = damp(this.out, this.len, 0.18, dt); this.mix = Math.min(1, this.mix + dt / 0.35);
    if (this.fresh) { if (back > 0.08) { this.fresh = false; this.dir = -1; this.u = 0; this.w = 0; this.vp = 0; } else return null; }
    const s = -sp * this.dir; this.vp = Math.max(this.vp * (1 - 1.2 * dt), s); if (this.vp < 3.4 || s > this.vp * 0.6) return null;
    // lo stop della canna: la coda si ribalta. Se si era stesa bene si allunga, altrimenti perde slancio
    this.good = this.w > this.dur * 0.85 && this.w < this.dur + 1.3; this.w = 0; this.len = this.good ? Math.min(max, this.len + 1.7) : Math.max(2.8, this.len - 0.3); this.dir = -this.dir; this.u = this.u > 0.8 ? 0 : clamp(1 - this.u, 0, 0.6); this.vp = 0; this.dur = clamp(this.len / 12.5, 0.36, 0.95); this.n += this.good ? 1 : 0; return this.dir > 0 ? 'avanti' : 'dietro';
  }
  get waited() { return (this.u - 1) * this.dur; } // secondi da quando la coda è tutta stesa
  // posa sull'acqua: end = dove cade la mosca
  lay(end) { this.end.copy(end); this.v = 0; }
  settle(dt, tip) { this.u += dt / this.dur; this.mix = 1; if (this.u > 0.5) this.v += dt / 0.85; this.out = damp(this.out, tip.distanceTo(this.end) + 0.08, 0.16, dt); return this.v >= 1; }
  // punto della coda a s metri dalla punta della canna, in aria
  air(s, tip, out) {
    const L = this.out, u = clamp(this.u), xl = L * (1 - Math.pow(1 - u, 1.5)), h = 0.95 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.94 + 0.02)), 0.6) * Math.min(1, L / 4), r = h * 0.42 + 1e-3, q = s - xl, al = xl - Math.hypot(q, r) + r * (u < 1 ? 1 : 0), X = this.dir * al, over = Math.max(0, this.waited);
    out.copy(tip).addScaledVector(this.fw, X); out.y += h * smoothstep(-1.4, 1.4, q / r) - (X > 0 ? 0.045 * X : 0.085 * X) - Math.min(1.44, over * over) * 1.7 * Math.pow(s / L, 1.5); return out;
  }
  point(s, tip, out, wave) {
    this.air(s, tip, out); if (this.v >= 0) out.lerp(laid(s / this.out, tip, this.end, 0.5, 0, b, wave), smoothstep(0, 1, clamp(this.v)));
    if (this.mix < 1) out.lerp(c.copy(tip).lerp(this.from, s / this.out), 1 - smoothstep(0, 1, this.mix)); return out;
  }
}
// La coda posata: scende dalla punta e poi galleggia fino alla mosca. f: 0 punta, 1 mosca; slack: quanto è lenta; bow: pancia fatta dalla corrente
export function laid(f, tip, end, slack, bow, out, wave = 0) {
  a.set(end.x - tip.x, 0, end.z - tip.z); const D = a.length() || 0.01; a.divideScalar(D); const x = f * D, k = clamp(slack * 2.6), touch = lerp(D * 0.98, Math.min(D * 0.62, 0.7 + tip.y * 0.75), k), y0 = end.y + 0.006; const y = x < touch ? y0 + (tip.y - y0) * Math.pow(1 - x / touch, lerp(1.05, 2.1, k)) : y0, on = x < touch ? smoothstep(touch * 0.6, touch, x) : 1;
  const side = (Math.sin(f * Math.PI) * bow + Math.sin(x * 1.3) * 0.10 * k + Math.sin(x * 2.9 + 1) * 0.04 * k) * on * Math.min(1, (1 - f) * 4); return out.set(tip.x + a.x * x - a.z * side, y + (typeof wave === 'function' && x >= touch ? wave(tip.x + a.x * x, tip.z + a.z * x) : 0), tip.z + a.z * x + a.x * side);
}
