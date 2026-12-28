// I quattro luoghi di pesca. Ogni luogo è una funzione altezza (acqua a quota 0) più le sue regole.
import { makeNoise, smoothstep, lerp, clamp } from '../core/noise.js';

const D = Math.PI / 180, S = Math.sin, C = Math.cos;
const wrap = (a) => Math.atan2(S(a), C(a));

/* ---------------- LAGO ---------------- */
const NL = makeNoise(77), LK = { x: 6, z: -95 }, ISL = { x: -11, z: -86, r: 8.5 }, CAPE = 1.27;
function lakeR(th) {
  const a = 86, b = 106, base = (a * b) / Math.hypot(b * S(th), a * C(th)), w = NL.fbm(S(th) * 1.7 + 5, C(th) * 1.7 + 9, 4) * 34 + NL.noise(S(th) * 9, C(th) * 9 + 3) * 2.2;
  const keep = smoothstep(0.05, 0.4, Math.abs(wrap(th))), cape = 45 * Math.exp(-Math.pow(wrap(th - CAPE) / 0.21, 2)); return base + w * keep * (1 - cape / 60) - cape;
}
const lakeE = (x, z) => { const dx = x - LK.x, dz = z - LK.z, m = Math.hypot(dx, dz) - lakeR(Math.atan2(dx, dz)); const ix = x - ISL.x, iz = z - ISL.z; if (ix * ix + iz * iz > 900) return m; const a = Math.atan2(ix, iz); return Math.max(m, ISL.r * (1 + 0.28 * NL.noise(S(a) * 1.4, C(a) * 1.4 + 20)) - Math.hypot(ix * 0.72, iz)); };
const onLake = (th, e) => { const r = lakeR(th) + e; return { x: LK.x + S(th) * r, z: LK.z + C(th) * r }; };
const bed = (N, x, z, d, amp) => -(d + amp * N.fbm(x / 9, z / 9, 3) * smoothstep(0.4, 2.4, d) + 0.10 * N.noise(x / 1.7, z / 1.7) * smoothstep(0.2, 1, d));

const lago = {
  id: 'lago', name: 'Lago alpino', desc: 'Acqua ferma e profonda. Il posto giusto per cominciare.', time: 'tramonto', sunAz: -29 * D,
  start: { x: 0, z: 0, yaw: 0 }, platforms: [{ x0: -1.13, x1: 1.13, z0: -1.42, z1: 14.4, y: 0.78 }],
  e: lakeE,
  h(x, z, e = lakeE(x, z)) {
    if (e < 0) return Math.min(-0.02, bed(NL, x, z, 7.2 * (1 - Math.exp(e / 10.5)), 0.9));
    if (Math.hypot(x - ISL.x, z - ISL.z) < 25) return e * 0.2 + NL.fbm(x / 5, z / 5, 3) * 0.5 * smoothstep(0, 3, e);
    const az = Math.atan2(x, -z), da = Math.abs(wrap(az + 29 * D)), gap = lerp(0.24, 1, smoothstep(0.06, 0.62, da));
    let h = Math.min(e, 14) * 0.10 + smoothstep(2, 34, e) * (2.4 + 2.2 * NL.fbm(x / 22, z / 22, 3)) + NL.noise(x / 4, z / 4) * 0.16 * smoothstep(0.5, 4, e);
    h += smoothstep(14, 170, e) * (11 + 30 * (NL.fbm(x / 95, z / 95, 4) + 0.3)) * lerp(0.6, 1, gap);
    return h + smoothstep(85, 520, e) * (Math.pow(NL.ridged(x / 430 + 3.1, z / 430 + 1.7, 6), 1.25) * 262 + 6) * gap;
  },
  grid: { nu: 420, nv: 96, closed: true, P(u, v) { const th = u * Math.PI * 2, r0 = lakeR(th); const e = v < 0.3 ? -r0 * Math.pow(1 - v / 0.3, 1.7) * 0.995 : 1100 * Math.pow((v - 0.3) / 0.7, 3.1) + (v - 0.3) * 22; return onLake(th, e); } },
  layers: [0, 1, 2, 5], scale: [0.30, 0.34, 0.12, 0.36], tint: [[0.62, 0.66, 0.62], [0.62, 0.60, 0.52], [1.0, 0.96, 0.92], [0.92, 0.90, 0.86]], snow: [150, 205, 95],
  weights(x, z, h, sl, e) { const n = NL.fbm(x / 14, z / 14, 3), rock = clamp(smoothstep(0.55, 0.95, sl) + smoothstep(38, 84, h + n * 46)), gr = 1 - smoothstep(0.12, 0.62, h + n * 0.5), wood = smoothstep(7, 26, e + n * 22) * (1 - smoothstep(60, 95, h)); return [(1 - wood) * (1 - gr) * (1 - rock), wood * (1 - gr) * (1 - rock), rock * (1 - gr), gr]; },
  trees: { n: 2300, r0: 5, r1: 220, at: (r) => onLake(r() * Math.PI * 2, 5 + Math.pow(r(), 1.6) * 235), ok: (x, z, e) => e > 4 && Math.hypot(x, z - 13) > 13 && !(Math.abs(x) < 4 && z > 5 && z < 60) && Math.hypot(x - CAB.x, z - CAB.z) > 11, mix: (e, n, r) => (e < 40 && n > 0.1 && r < 0.6 ? 'pioppo' : r < 0.42 ? 'abete' : r < 0.78 ? 'pino1' : 'pino2'), h: [9, 17], extra: () => Array.from({ length: 15 }, (_, i) => ({ x: ISL.x + S(i * 2.4) * Math.sqrt(i) * 1.5, z: ISL.z + C(i * 2.4) * Math.sqrt(i) * 1.25, t: i % 3 ? 'abete' : 'pino1', h: 6 + (i * 7 % 5) })) },
  bushes: 60, rocks: { n: 170, layer: 2, tint: [1, 0.97, 0.94] }, reeds: 420, lilies: true, grass: [0.62, 0.72, 0.42],
  water: { deep: [0.010, 0.050, 0.058], body: [0.028, 0.085, 0.072], absorb: [0.62, 0.30, 0.34], wave: 1, probe: [2, -50], rad: 110, flow: [0, 0], size: 250, center: [6, -95], bed: 5, glsl: '' },
  uw: { fog: [0.080, 0.250, 0.235], vis: 13, light: 1.0, weeds: 1, logs: 1, rocks: 1, caustic: 0.9 },
  fish: { persico: 26, trota: 14, carpa: 20, luccio: 14, scardola: 22, siluro: 5, dorata: 1.6 },
  posts: () => [{ name: 'Pontile', x: 0, z: 0, yaw: 0 }, ...[[0.42, 'Riva dei canneti'], [1.02, 'Baia della baita'], [2.35, 'Sotto le vette'], [-2.5, 'Riva del tramonto'], [-0.62, 'Bosco di pioppi']].map(([th, name]) => { const p = onLake(th, 1.6); return { name, ...p, yaw: Math.atan2(-(LK.x - p.x), -(LK.z - p.z)) }; })],
};
const cp = onLake(CAPE, 11); export const CAB = { x: cp.x, z: cp.z, ry: Math.atan2(-cp.x, -cp.z) + 0.25 };

/* ---------------- fasce con due rive (fiume, torrente) ---------------- */
const xs = (u, near, far) => { const t = u * 2 - 1; return near * t + far * Math.pow(Math.abs(t), 4) * Math.sign(t); };
function band(nu, nv, near, far, zb, zf, reach) { // righe: riva lontana, acqua, riva vicina
  return { nu, nv, closed: false, P(u, v) { const x = xs(u, near, far), b = zb(x), f = zf(x); if (v < 0.36) return { x, z: f - reach * Math.pow(1 - v / 0.36, 3) - (1 - v / 0.36) * 14 }; if (v < 0.62) { const t = (v - 0.36) / 0.26; return { x, z: lerp(f, b, t) }; } const t = (v - 0.62) / 0.38; return { x, z: b + reach * Math.pow(t, 3) + t * 14 }; } };
}
/* ---------------- FIUME ---------------- */
const NF = makeNoise(31), fzb = (x) => 0.7 + 1.5 * S(x / 21) + 0.8 * S(x / 9 + 2) - 0.9 * Math.exp(-x * x / 40), fzf = (x) => -27 - 3.2 * S(x / 34 + 0.5) - 1.2 * S(x / 11);
const fE = (x, z) => Math.max(z - fzb(x), fzf(x) - z);
const fiume = {
  id: 'fiume', name: 'Fiume', desc: 'Corrente lenta e buche profonde sotto il ponte.', time: 'giorno', sunAz: -52 * D,
  start: { x: 0, z: 0.1, yaw: 0 }, platforms: [{ x0: -1.7, x1: 1.7, z0: -1.5, z1: 2.4, y: 0.46 }], e: fE,
  h(x, z, e = fE(x, z)) {
    if (e < 0) return Math.min(-0.02, bed(NF, x, z, 3.7 * (1 - Math.exp(e / 3.6)), 0.7));
    const far = fzf(x) - z > 0, n = NF.fbm(x / 18, z / 18, 3); let h = far ? smoothstep(0, 5, e) * 1.7 + e * 0.05 : smoothstep(0, 3, e) * 0.45 + e * 0.035; h += NF.noise(x / 3.5, z / 3.5) * 0.12 * smoothstep(0.4, 3, e) + n * 0.8 * smoothstep(3, 14, e);
    h += smoothstep(20, 190, e) * (far ? 34 : 22) * (0.7 + NF.fbm(x / 110, z / 110, 4)); return h + smoothstep(190, 640, e) * (Math.pow(NF.ridged(x / 520 + 1, z / 520, 5), 1.3) * 190) * (far ? 1 : 0.6);
  },
  grid: band(300, 110, 115, 640, fzb, fzf, 780),
  layers: [0, 1, 3, 5], scale: [0.28, 0.34, 0.14, 0.40], tint: [[0.58, 0.68, 0.55], [0.72, 0.70, 0.58], [0.86, 0.86, 0.84], [1.08, 1.04, 0.98]], snow: [185, 230, 50],
  weights(x, z, h, sl, e) { const n = NF.fbm(x / 10, z / 10, 3), rock = clamp(smoothstep(0.6, 1.0, sl) + smoothstep(120, 170, h + n * 30)), far = fzf(x) - z > 0, gr = 1 - smoothstep(far ? 0.06 : 0.16, far ? 0.4 : 0.52, h + n * 0.35), wood = smoothstep(12, 34, e + n * 26); return [(1 - wood) * (1 - gr) * (1 - rock), wood * (1 - gr) * (1 - rock), rock * (1 - gr), gr]; },
  trees: { n: 2200, at: (r) => { const x = (r() - 0.5) * 2 * (30 + 330 * r()), far = r() < 0.62, e = 2.5 + Math.pow(r(), 1.8) * 230; return { x, z: far ? fzf(x) - e : fzb(x) + e + 3 }; }, ok: (x, z, e) => e > 2.2 && !(Math.abs(x) < 13 && z > 0 && z < 17) && !(Math.abs(x - 46) < 6 && e < 26), mix: (e, n, r) => (n > 0.12 ? (r < 0.6 ? 'quercia' : 'frassino') : n > -0.12 ? (r < 0.5 ? 'frassino' : r < 0.8 ? 'quercia' : 'pioppoV') : r < 0.5 ? 'pioppoV' : 'frassino'), h: [8, 16], extra: () => [] },
  bushes: 150, rocks: { n: 150, layer: 3, tint: [0.92, 0.92, 0.90] }, reeds: 300, lilies: false, grass: [0.62, 0.86, 0.36],
  water: { deep: [0.014, 0.036, 0.026], body: [0.040, 0.066, 0.040], absorb: [0.95, 0.52, 0.80], wave: 0.55, probe: [0, -13], rad: 60, flow: [-0.42, 0.02], size: 170, center: [0, -13], bed: 5, glsl: '' },
  uw: { fog: [0.150, 0.260, 0.125], vis: 10, light: 0.62, weeds: 0.85, logs: 1, rocks: 1.4, caustic: 1.1 },
  fish: { cavedano: 28, barbo: 22, persico: 14, carpa: 14, luccio: 12, scardola: 14, siluro: 9 },
  posts: () => [{ name: 'Pedana', x: 0, z: 0.1, yaw: 0 }, ...[[-26, 0, 'Ansa'], [24, 0, 'Vista ponte'], [-9, 1, 'Riva del bosco'], [33, 1, 'Buca del ponte']].map(([x, far, name]) => ({ name, x, z: far ? fzf(x) - 1.4 : fzb(x) + 1.3, yaw: far ? Math.PI : 0 }))],
};
/* ---------------- TORRENTE ---------------- */
const NT = makeNoise(52), tzb = (x) => 0.9 + 0.9 * S(x / 8) + 0.5 * S(x / 3.7 + 1) - 0.4 * Math.exp(-x * x / 12) , tzf = (x) => -10.6 - 1.3 * S(x / 9 + 1) - 0.6 * S(x / 4.1), CLIFF = 23;
const tC = (x, z) => x - (CLIFF + 1.6 * NT.noise(z / 5, 3) + 0.10 * Math.pow(z + 5, 2) * (Math.abs(z + 5) < 6 ? 0.25 : 0.12)), tE = (x, z) => Math.max(z - tzb(x), tzf(x) - z, Math.min(6, tC(x, z)));
const torrente = {
  id: 'torrente', name: 'Torrente', desc: 'Acqua gelida e limpida sotto la cascata: regno delle trote.', time: 'alba', sunAz: -64 * D,
  start: { x: 0, z: 1.75, yaw: 0.0 }, platforms: [], e: tE, cast: 0.62, keen: 2.2,
  h(x, z, e = tE(x, z)) {
    if (e < 0) { const pool = 1 + 1.1 * Math.exp(-Math.pow((x - 15) / 9, 2)), rap = smoothstep(-13, -20, x); return Math.min(-0.03, bed(NT, x, z, lerp(1.9, 0.75, rap) * pool * (1 - Math.exp(e / 2.0)), 0.5)); }
    const c = tC(x, z), far = tzf(x) - z > 0, en = Math.max(z - tzb(x), tzf(x) - z), n = NT.fbm(x / 7, z / 7, 4); let h = far ? smoothstep(0, 2.4, en) * 1.3 + en * 0.42 : smoothstep(0, 1.6, en) * 0.30 + Math.min(en, 5) * 0.05 + Math.max(0, en - 5) * 0.34; if (en < 0) h = 0;
    h += n * 1.2 * smoothstep(1, 7, en); const wall = smoothstep(-0.2, 1.5, c); const ch = 1 - Math.exp(-Math.pow((z + 5) / 1.9, 2)) * 0.12; h = Math.max(h, wall * (7.4 * ch + n * 1.3 + Math.max(0, c) * 0.28)); if (en > 0 && c > 0) h = Math.max(h, 7.2 + en * 0.45 + c * 0.2 + n);
    h += smoothstep(18, 150, en) * 46 * (0.8 + NT.fbm(x / 80, z / 80, 4)); return h + smoothstep(110, 520, en) * Math.pow(NT.ridged(x / 360 + 2, z / 360 + 5, 6), 1.2) * 165;
  },
  grid: band(330, 112, 62, 520, tzb, tzf, 720),
  layers: [0, 1, 2, 5], scale: [0.34, 0.36, 0.17, 0.50], tint: [[0.50, 0.60, 0.50], [0.56, 0.55, 0.46], [0.84, 0.90, 0.84], [0.95, 0.98, 1.0]], snow: [165, 205, 50],
  weights(x, z, h, sl, e) { const n = NT.fbm(x / 6, z / 6, 3), rock = clamp(smoothstep(0.62, 1.05, sl) + smoothstep(110, 160, h + n * 30)), gr = 1 - smoothstep(0.14, 0.5, h + n * 0.4), wood = smoothstep(2, 9, e + n * 12); return [(1 - wood) * (1 - gr) * (1 - rock), wood * (1 - gr) * (1 - rock), rock * (1 - gr), gr]; },
  trees: { n: 2300, at: (r) => { const x = (r() - 0.5) * 2 * (24 + 260 * r()), far = r() < 0.6, e = 2.6 + Math.pow(r(), 1.7) * 210; return { x, z: far ? tzf(x) - e : tzb(x) + e + 1.5 }; }, ok: (x, z, e) => e > 2.4 && !(Math.abs(x) < 5.5 && z > 0 && z < 10) && !(tC(x, z) > -1.5 && tC(x, z) < 3), mix: (e, n, r) => (n > 0.24 && r < 0.5 ? 'pioppoV' : r < 0.55 ? 'abete' : r < 0.82 ? 'pino1' : 'pino2'), h: [9, 19], extra: () => [] },
  bushes: 90, rocks: { n: 330, layer: 2, tint: [0.88, 0.94, 0.88], inWater: 0.45, big: 1.5 }, reeds: 0, lilies: false, grass: [0.50, 0.70, 0.36],
  water: { deep: [0.010, 0.060, 0.058], body: [0.045, 0.125, 0.105], absorb: [0.52, 0.18, 0.20], wave: 0.75, probe: [0, -5], rad: 26, flow: [-1.05, 0.06], size: 84, center: [-4, -5], bed: 5,
    glsl: `float spotFoam(vec2 p, float d, float n1, float n2){ float rap=smoothstep(-11.,-19.,p.x); float fall=exp(-pow(length((p-vec2(${(CLIFF - 1.6).toFixed(1)},-5.))/vec2(3.6,3.0)),2.)); float streak=smoothstep(.50,.78,n1*.6+n2*.5+rap*.22+fall*.6); return clamp(streak*(rap*.75+fall*1.5+.05)+fall*.6,0.,.95); }` },
  fall: { x: CLIFF + 0.35, z: -5, w: 3.4, h: 6.6 },
  uw: { fog: [0.095, 0.290, 0.270], vis: 11.5, light: 0.66, weeds: 0.15, logs: 0.6, rocks: 2.4, caustic: 1.3, bubbles: 1 },
  fish: { trota: 40, temolo: 24, salmerino: 20, iridea: 16 },
  posts: () => [{ name: 'Riva di ghiaia', x: 0, z: 1.75, yaw: 0 }, { name: 'Sotto la cascata', x: 13, z: tzb(13) + 1.0, yaw: -0.7 }, { name: 'Le rapide', x: -14, z: tzb(-14) + 1.0, yaw: 0.35 }, { name: 'Riva opposta', x: 4, z: tzf(4) - 0.75, yaw: Math.PI }],
};
/* ---------------- MARE ---------------- */
const NM = makeNoise(12), mzs = (x) => 9.5 + 5 * NM.noise(x / 38, 2) + 1.2 * NM.noise(x / 9, 7) - 62 * smoothstep(44, 78, -x) - 80 * smoothstep(52, 92, x), mE = (x, z) => z - mzs(x);
const headland = (x) => Math.max(smoothstep(40, 72, -x), smoothstep(46, 84, x));
const mare = {
  id: 'mare', name: 'Mare', desc: 'Il molo, il faro e l\'acqua turchese.', time: 'giorno', sunAz: 34 * D,
  start: { x: 0, z: -7.0, yaw: 0 }, platforms: [{ x0: -1.6, x1: 1.6, z0: -8.6, z1: 13, y: 1.0 }], e: mE,
  h(x, z, e = mE(x, z)) {
    if (e < 0) { let d = 12 * (1 - Math.exp(e / 60)) + smoothstep(0, 6, -e) * 0.7; const is = NM.fbm(x / 190 + 9, z / 190, 4) * 95 - 34 + smoothstep(-330, -520, z) * 14; let h = bed(NM, x, z, d, 1.1); if (z < -260) h = Math.max(h, Math.min(is, 70) * smoothstep(-260, -420, z)); return h > -0.02 && z > -260 ? -0.02 : h; }
    const k = headland(x), n = NM.fbm(x / 16, z / 16, 4); let h = smoothstep(0, 2, e) * 0.12 + e * 0.055 + n * 0.9 * smoothstep(10, 26, e); h = lerp(h, smoothstep(0, 5.5, e) * (15 + n * 9) + e * 0.12, k); return h + smoothstep(40, 260, e) * (30 + 60 * NM.fbm(x / 120, z / 120, 4)) + smoothstep(200, 650, e) * 90 * NM.ridged(x / 400, z / 400, 5);
  },
  grid: { nu: 300, nv: 120, closed: false, P(u, v) { const x = xs(u, 130, 760), s = mzs(x); if (v < 0.6) { const t = 1 - v / 0.6; return { x, z: s - 980 * Math.pow(t, 3.2) - t * 46 }; } const t = (v - 0.6) / 0.4; return { x, z: s + 720 * Math.pow(t, 3) + t * 26 }; } },
  layers: [0, 1, 3, 4], scale: [0.28, 0.34, 0.10, 0.26], tint: [[0.70, 0.66, 0.50], [0.95, 0.85, 0.68], [1.22, 1.10, 0.95], [1.12, 1.08, 1.0]], snow: [9000, 9001, 0],
  weights(x, z, h, sl, e) { const n = NM.fbm(x / 9, z / 9, 3), rock = e < 0 ? smoothstep(0.32, 0.6, n + headland(x) * 0.5) : clamp(smoothstep(0.5, 0.9, sl) + headland(x) * (1 - smoothstep(8, 16, e)) * 0.9), veg = e < 0 ? 0 : smoothstep(13, 24, e + n * 18), sand = 1 - Math.max(rock, veg); return [veg * (1 - rock) * 0.75, veg * (1 - rock) * 0.25, rock, Math.max(0, sand)]; },
  trees: { n: 700, at: (r) => { const x = (r() - 0.5) * 2 * (20 + 380 * r()); return { x, z: mzs(x) + 16 + Math.pow(r(), 1.5) * 240 }; }, ok: (x, z, e) => e > 15 && Math.hypot(x - 86, z + 50) > 14, mix: (e, n, r) => (r < 0.7 ? 'pino2' : 'quercia'), h: [6, 12], extra: () => [] },
  bushes: 170, rocks: { n: 260, layer: 3, tint: [1.12, 1.02, 0.90], inWater: 0.3, big: 1.7 }, reeds: 0, lilies: false, grass: [0.78, 0.76, 0.42],
  water: { deep: [0.003, 0.034, 0.070], body: [0.010, 0.100, 0.125], absorb: [0.42, 0.085, 0.075], wave: 3.4, probe: [0, -60], rad: 900, flow: [0.05, 0.22], size: 220, center: [0, -60], bed: 4,
    glsl: `float spotFoam(vec2 p, float d, float n1, float n2){ float sh=1.-smoothstep(.0,.17,d); float w=sin(d*46.-uTime*1.15+n1*5.); return clamp(sh*smoothstep(.55,.98,w)*smoothstep(.42,.66,n2)*.85+(1.-smoothstep(.0,.035,d))*.75*smoothstep(.3,.6,n2+n1*.3),0.,.92); }` },
  uw: { fog: [0.022, 0.235, 0.350], vis: 19, light: 0.54, weeds: 0.8, logs: 0, rocks: 1.6, caustic: 1.25, posidonia: 1 },
  fish: { orata: 28, spigola: 22, sgombro: 24, sarago: 20, dentice: 8, cernia: 5 },
  posts: () => [{ name: 'Molo', x: 0, z: -7, yaw: 0 }, { name: 'Spiaggia', x: -17, z: mzs(-17) + 1.2, yaw: 0.1 }, { name: 'Scogli del faro', x: 36, z: mzs(36) + 1.2, yaw: -0.4 }],
};

export const SPOTS = { lago, fiume, torrente, mare }; export const SPOT_IDS = Object.keys(SPOTS);

// Quota su cui si cammina: pontile/molo, altrimenti terreno.
export function groundAt(s, x, z) { for (const p of s.platforms) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p.y; return s.h(x, z); }
export function walkable(s, x, z) { const g = groundAt(s, x, z); if (g < 0.03 || g > 30) return false; if (s.platforms.some((p) => x > p.x0 + 0.15 && x < p.x1 - 0.15 && z > p.z0 + 0.25 && z < p.z1)) return true; const q = 0.5; return Math.abs(s.h(x + q, z) - s.h(x - q, z)) < 1.2 && Math.abs(s.h(x, z + q) - s.h(x, z - q)) < 1.2 && Math.hypot(x, z) < 420; }
