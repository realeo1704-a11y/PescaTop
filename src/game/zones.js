// Dove stanno i pesci: non dappertutto. Attorno a ogni postazione ci sono punti diversi (canneti, buche, scalini, scogli…);
// quali sono pieni dipende da luogo, ora, meteo e da quanto ci hai già pescato. Il resto dell'acqua è quasi vuoto.
import { makeRng, clamp, smoothstep, rand } from '../core/noise.js';

// ore: quanto rende il posto a seconda dell'ora e con la pioggia. sign: come si tradisce in superficie
const P = (name, where, alba, giorno, tramonto, notte, pioggia, sign, ids) => ({ name, where, ore: { alba, giorno, tramonto, notte }, pioggia, sign, ids: new Set(ids.split(' ')) });
export const PLACES = {
  canne: P('Canneto', 'fra le canne', 1.30, 0.55, 1.25, 0.85, 0.9, 'cerchi', 'persico scardola sole tinca bass luccio carassio imperatore alborella amur breme'),
  buca: P('Buca profonda', 'nelle buche profonde', 0.70, 1.30, 0.70, 0.80, 0.8, 'bolle', 'carpa specchi siluro lucioperca anguilla storione barbo coregone marmorata huchen breme merluzzo halibut molva groenlandia rana cernia eglefino dorata rombo'),
  scalino: P('Scalino', 'dove il fondale scende di colpo', 1.00, 0.90, 1.20, 0.80, 1.0, 'salto', 'persico lucioperca trota coregone aspio luccio orata dentice carbonaro trotamare bass iridea spigola permit eglefino'),
  riva: P('Sotto riva', 'vicino a riva, dove è basso', 1.10, 0.30, 0.95, 1.35, 1.25, 'cerchi', 'alborella cavedano cefalo mormora triglia bonefish scazzone vairone anguilla spigola trotamare carpa ciclottero permit rombo'),
  ombra: P('All\'ombra', 'all\'ombra di pontili e ponti', 0.55, 1.45, 0.60, 0.35, 0.7, 'cerchi', 'persico bass cavedano occhiata lutiano temolo amur aguglia sanpietro scardola barracudone'),
  corrente: P('Corrente', 'dove l\'acqua corre', 1.15, 0.80, 1.00, 0.60, 1.5, 'salto', 'trota barbo cavedano aspio iridea salmerino temolo marmorata regina salmone vairone huchen storione'),
  scogli: P('Scogli', 'fra gli scogli', 0.95, 1.15, 1.00, 1.10, 0.9, 'cerchi', 'sarago scorfano murena cernia dentice farfalla chirurgo angelo picasso palla leone pappagallo corallina lutiano sebaste lupo ciclottero orata sanpietro'),
  largo: P('Al largo', 'al largo, sotto i gabbiani', 1.30, 0.80, 1.20, 0.50, 1.05, 'salto', 'sgombro tonno lampuga ricciola barracuda spada wahoo carango tarpon vela pinnanera barracudone aringa carbonaro salmone aguglia coregone dorata'),
};
const ALLOW = { lago: ['canne', 'buca', 'scalino', 'riva', 'ombra'], fiume: ['canne', 'buca', 'corrente', 'riva', 'ombra'], torrente: ['corrente', 'buca', 'riva'], mare: ['scogli', 'largo', 'riva', 'scalino', 'ombra'], laguna: ['scogli', 'largo', 'riva', 'scalino', 'ombra'], fiordo: ['buca', 'largo', 'scogli', 'scalino', 'riva'] };
const FULL = 0.34, NEAR = 17; // quanti punti sono pieni; fin dove si vedono i pesci dal punto in cui cade l'esca
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const cache = {};
export function spotZones(S) { // punti possibili, sempre gli stessi per ogni luogo
  if (cache[S.id]) return cache[S.id]; const r = makeRng(hash(S.id) ^ 77), L = [], posts = S.posts(), per = posts.length < 4 ? 5 : 4;
  posts.forEach((p, k) => {
    const C = []; for (let q = -1.05; q <= 1.06; q += 0.15) for (let d = 5.5; d <= 16.6; d += 1.1) { const at = (m) => [p.x - Math.sin(p.yaw + q) * m, p.z - Math.cos(p.yaw + q) * m], [x, z] = at(d), h = S.h(x, z); if (h > -0.62 || [0.45, 0.7].some((m) => S.h(...at(d * m)) > -0.15)) continue; const s = Math.hypot(S.h(x + 1, z) - S.h(x - 1, z), S.h(x, z + 1) - S.h(x, z - 1)) / 2; C.push({ x, z, d, q, deep: -h, slope: s, rock: S.weights(x, z, h, s, S.e(x, z))[2] }); } if (!C.length) return;
    const deepest = Math.max(...C.map((c) => c.deep)), score = { buca: (c) => c.deep / deepest, canne: (c) => 1.2 - Math.abs(c.deep - 1.1) * 0.6 + Math.abs(c.q) * 0.4, riva: (c) => 1.1 - Math.abs(c.deep - 0.95) * 0.7 - c.d * 0.02, scalino: (c) => c.slope * 1.6 + 0.3, ombra: (c) => (k === 0 && S.platforms.length ? 1.6 : 0) - c.d * 0.12, corrente: (c) => 0.8 + (S.fall ? smoothstep(16, 4, Math.hypot(c.x - S.fall.x + 3, c.z - S.fall.z)) : 0) - Math.abs(c.d - 8) * 0.04, scogli: (c) => c.rock * 0.9 + 0.3, largo: (c) => c.d / 17 + c.deep / deepest * 0.3 };
    let types = ALLOW[S.id].slice(); if (k || !S.platforms.length) types = types.filter((t) => t !== 'ombra'); for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; } if (k === 0 && types.includes('ombra')) types = ['ombra', ...types.filter((t) => t !== 'ombra')];
    let n = 0; for (const t of types) { if (n >= per) break; let best = null, bs = -9; for (const c of C) { if (L.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 5.6)) continue; const v = score[t](c) + r() * 0.18; if (v > bs) { bs = v; best = c; } } if (best && !((t === 'canne' || t === 'riva') && best.deep > 3)) { L.push({ id: L.length, type: t, x: best.x, z: best.z, r: S.cast ? 2.5 : 3.6, deep: best.deep, post: k }); n++; } }
  }); return (cache[S.id] = L);
}
export class Zones {
  constructor(spot, seed = 1) { this.spot = spot; this.seed = seed; this.list = spotZones(spot).map((z) => ({ ...z, a: 0, tired: 0 })); this.time = 'giorno'; this.rain = 0; this.roll(); }
  // I pesci si spostano: ogni tanto, quando cambia l'ora o il tempo. home: un punto pieno davanti alla prima postazione
  roll(time = this.time, rain = this.rain, seed = this.seed, home = false) {
    this.time = time; this.rain = rain; this.seed = seed; const r = makeRng((hash(`${this.spot.id} ${time} ${rain > 0.5}`) + seed * 7919) >>> 0), L = this.list; L.forEach((z) => { const p = PLACES[z.type]; z.tired = 0; z.v = (0.45 + 0.75 * r()) * p.ore[time] * (rain > 0.5 ? p.pioggia : 1); });
    if (home) { const near = L.filter((z) => z.post === 0).sort((p, q) => q.v - p.v)[0]; if (near) near.v = 9; } const n = Math.max(2, Math.round(L.length * FULL)), best = [...L].sort((p, q) => q.v - p.v); best.forEach((z, i) => { z.base = i < n ? 1 - 0.5 * i / n : 0; z.a = z.base; });
  }
  caught(x, z) { const q = this.at(x, z); if (q) { q.tired = Math.min(1, q.tired + 0.28); q.a = q.base * (1 - q.tired); } return q; }
  rest(dt) { for (const z of this.list) if (z.tired > 0) { z.tired = Math.max(0, z.tired - dt / 420); z.a = z.base * (1 - z.tired); } }
  // 0 = deserto, 1 = pieno di pesci
  density(x, z) { let m = 0; for (const q of this.list) m = Math.max(m, q.a * smoothstep(q.r * 2.2, q.r * 0.6, Math.hypot(q.x - x, q.z - z))); return m; }
  at(x, z, d = 9) { let b = null, m = d; for (const q of this.list) { const l = Math.hypot(q.x - x, q.z - z); if (l < m && q.base > 0) { m = l; b = q; } } return b; }
  near(x, z, d = NEAR) { return this.list.filter((q) => q.a > 0.10 && Math.hypot(q.x - x, q.z - z) < d).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z)); }
  // i due tipi di posto migliori adesso, per i suggerimenti
  tips() { const m = {}; for (const q of this.list) m[q.type] ??= PLACES[q.type].ore[this.time] * (this.rain > 0.5 ? PLACES[q.type].pioggia : 1); return Object.entries(m).sort((p, q) => q[1] - p[1]).slice(0, 2).map(([t]) => t); }
  random(q) { const g = rand(0, 6.283), l = q.r * Math.sqrt(rand()); return [q.x + Math.sin(g) * l, q.z + Math.cos(g) * l]; }
}
// Quanto una specie frequenta un tipo di posto
export const fond = (id, type) => (PLACES[type].ids.has(id) ? 2.6 : 0.45);
export const placesOf = (id, spot) => ALLOW[spot].filter((t) => PLACES[t].ids.has(id));
