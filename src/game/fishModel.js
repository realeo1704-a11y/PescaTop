// Modello di pesce costruito dal profilo della specie. Muso verso -Z, lunghezza 1, dorso +Y.
import * as THREE from 'three';
import { SPECIES } from './species.js';
import { canvasTexture } from '../world/props.js';
import { patch } from '../world/atmosphere.js';
import { makeRng, clamp } from '../core/noise.js';
import { paint, merge, place } from '../world/geo.js';

const KEYS = [0, 0.13, 0.30, 0.46, 0.66, 0.82, 0.90];
function curve(vals, u) { // Catmull-Rom sulle sezioni, con muso arrotondato
  if (u < KEYS[1]) { const q = u / KEYS[1]; return vals[0] + (curve(vals, KEYS[1]) - vals[0]) * Math.pow(Math.sin(q * Math.PI / 2), 0.72); }
  let i = 0; while (i < KEYS.length - 2 && u > KEYS[i + 1]) i++;
  const t = clamp((u - KEYS[i]) / (KEYS[i + 1] - KEYS[i])), g = (k) => vals[clamp(k, 0, vals.length - 1)];
  const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), m1 = (c - a) / 2, m2 = (d - b) / 2, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c + (t3 - t2) * m2;
}

function skin(id) { // x: muso→coda, y: dorso→ventre
  const S = SPECIES[id], C = S.col, W = 1024, H = 512;
  const color = canvasTexture(W, H, (c) => {
    const r = makeRng(id.length * 77 + 3), g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, C.back); g.addColorStop(0.2, C.back); g.addColorStop(0.46, C.side); g.addColorStop(0.68, C.belly); g.addColorStop(1, '#fffaf0'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const blob = (x, y, a, b, col, al = 1, rot = 0) => { c.globalAlpha = al; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, 7); c.fill(); c.globalAlpha = 1; };
    if (S.pattern === 'bars') for (let i = 0; i < 7; i++) { const x = 250 + i * 98; for (let k = 0; k < 12; k++) blob(x + Math.sin(k * 0.8 + i) * 7, k * 27, (22 - k * 1.25) * (i % 2 ? 0.8 : 1.1), 20, '#1f2a12', 0.34); }
    if (S.pattern === 'spots') {
      c.globalAlpha = 0.35; const lg = c.createLinearGradient(0, 190, 0, 300); lg.addColorStop(0, 'rgba(226,120,92,0)'); lg.addColorStop(0.5, 'rgba(226,110,84,.9)'); lg.addColorStop(1, 'rgba(226,120,92,0)'); c.fillStyle = lg; c.fillRect(120, 190, W, 110); c.globalAlpha = 1;
      for (let i = 0; i < 150; i++) { const x = 60 + r() * 900, y = r() * 270, s = 4 + r() * 6.5; blob(x, y, s * 1.5, s * 1.5, '#e9cf94', 0.4); blob(x, y, s, s, i % 5 === 0 && y > 130 ? '#b32c18' : '#201508', 0.88); }
    }
    if (S.pattern === 'pike') { for (let i = 0; i < 210; i++) { const x = 150 + r() * 820, y = 60 + r() * 265; blob(x, y, 9 + r() * 14, 4 + r() * 4, '#d6d58a', 0.5, (r() - 0.5) * 0.5); } for (let i = 0; i < 16; i++) blob(180 + i * 52, 120 + r() * 60, 10, 80, '#1f2a10', 0.16, 0.25); }
    if (S.pattern === 'rainbow') { const lg = c.createLinearGradient(0, 165, 0, 300); lg.addColorStop(0, 'rgba(226,96,110,0)'); lg.addColorStop(0.5, 'rgba(224,88,104,.85)'); lg.addColorStop(1, 'rgba(226,96,110,0)'); c.fillStyle = lg; c.fillRect(110, 165, W, 135); for (let i = 0; i < 330; i++) blob(60 + r() * 960, r() * 250, 2.5 + r() * 4, 2.5 + r() * 4, '#171a12', 0.8); }
    if (S.pattern === 'char') { for (let i = 0; i < 260; i++) blob(60 + r() * 950, 20 + r() * 265, 3 + r() * 6, 3 + r() * 5, r() < 0.2 ? '#e2553a' : '#e9dfa8', 0.62); for (let i = 0; i < 40; i++) blob(r() * W, r() * 60, 20 + r() * 26, 5, '#d6cf8e', 0.35, r()); }
    if (S.pattern === 'mackerel') { c.strokeStyle = '#0d2b2e'; for (let i = 0; i < 27; i++) { c.lineWidth = 9 + r() * 6; c.globalAlpha = 0.86; c.beginPath(); const x = 150 + i * 32; c.moveTo(x, 0); for (let k = 0; k < 9; k++) c.lineTo(x + Math.sin(k * 1.1 + i * 2) * 13 - k * 3, k * 22); c.stroke(); } c.globalAlpha = 1; }
    if (S.pattern === 'sarago') { for (let i = 0; i < 8; i++) for (let k = 0; k < 12; k++) blob(250 + i * 78, k * 27, i % 2 ? 6 : 10, 20, '#2a2c2a', 0.30 * (1 - k / 13)); blob(960, 215, 30, 90, '#14140f', 0.9); }
    if (S.pattern === 'orata') { blob(232, 150, 26, 60, '#22262a', 0.72); blob(60, 92, 26, 60, '#f0c23a', 0.95, 0.3); for (let k = 0; k < 16; k++) { c.globalAlpha = 0.16; c.strokeStyle = '#4b5458'; c.lineWidth = 4; c.beginPath(); c.moveTo(250, 60 + k * 17); c.lineTo(1010, 120 + k * 11); c.stroke(); } c.globalAlpha = 1; }
    if (S.pattern === 'grouper') { for (let i = 0; i < 260; i++) blob(r() * W, r() * 420, 8 + r() * 30, 8 + r() * 20, r() < 0.5 ? '#2a1d10' : '#d9c48f', 0.15, r() * 3); for (let i = 0; i < 150; i++) blob(r() * W, r() * 400, 4 + r() * 6, 4 + r() * 5, '#efe2ba', 0.34); }
    if (S.pattern === 'mottle') for (let i = 0; i < 420; i++) blob(r() * W, r() * 390, 6 + r() * 26, 5 + r() * 13, r() < 0.55 ? '#1b1a15' : '#8d8468', 0.17, r() * 3);
    if (S.pattern !== 'mottle') { // squame
      const big = S.pattern === 'scales', mid = S.pattern === 'silver' || S.pattern === 'orata' || S.pattern === 'sarago', s = big ? 34 : mid ? 24 : 15, k = big ? 0.55 : mid ? 0.34 : 0.2;
      for (let row = 0; row * s * 0.5 < H * 0.92; row++) for (let i = 0; i * s < W; i++) {
        const x = 235 + i * s + (row % 2) * s / 2, y = row * s * 0.5; if (x > W) continue;
        c.globalAlpha = k * (1 - y / H * 0.55); c.strokeStyle = S.gold ? '#a34d06' : '#1d160a'; c.lineWidth = s / 14; c.beginPath(); c.arc(x - s * 0.2, y, s * 0.52, -1.1, 1.1); c.stroke();
        c.globalAlpha = k * 0.75; c.strokeStyle = '#fff4cf'; c.lineWidth = s / 11; c.beginPath(); c.arc(x - s * 0.33, y, s * 0.5, -0.8, 0.8); c.stroke();
      }
      c.globalAlpha = 1;
    }
    c.globalAlpha = 0.35; c.strokeStyle = '#20180c'; c.lineWidth = 3; c.beginPath(); c.moveTo(235, 200); c.bezierCurveTo(400, 236, 700, 226, 1010, 238); c.stroke(); // linea laterale
    // testa: sfumatura, opercolo, bocca
    const hg = c.createLinearGradient(0, 0, 250, 0); hg.addColorStop(0, S.col.back); hg.addColorStop(0.7, S.col.side); hg.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.5; c.fillStyle = hg; c.fillRect(0, 0, 250, 300);
    c.globalAlpha = 0.62; c.lineWidth = 7; c.strokeStyle = '#1b140a'; c.beginPath(); c.moveTo(190, 78); c.bezierCurveTo(262, 170, 262, 300, 176, 402); c.stroke();
    c.globalAlpha = 0.3; c.lineWidth = 4; c.beginPath(); c.moveTo(146, 110); c.bezierCurveTo(196, 190, 196, 290, 136, 372); c.stroke();
    c.globalAlpha = 0.8; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 262); c.quadraticCurveTo(id === 'luccio' ? 90 : 46, 268, id === 'luccio' ? 128 : 66, 300); c.stroke(); c.globalAlpha = 1;
  });
  color.wrapS = THREE.ClampToEdgeWrapping;
  return color;
}

// Pinna: ventaglio di raggi fra una curva alla base e una alla punta.
function fin(base, tip, n, col, scallop = 0.08, back = null) {
  const pos = [], c1 = new THREE.Color(col), c2 = new THREE.Color(back || col), cols = [], M = 2;
  const at = (L, t) => { const f = t * (L.length - 1), i = Math.min(L.length - 2, Math.floor(f)), k = f - i; return L[i].map((v, q) => v + (L[i + 1][q] - v) * k); };
  for (let i = 0; i < n; i++) for (let h = 0; h < 2; h++) {
    const t0 = (i + h * 0.5) / n, t1 = (i + h * 0.5 + 0.5) / n, sc = (h ? [1, 1 - scallop] : [1 - scallop, 1]);
    const a = at(base, t0), b = at(base, t1), d0 = at(tip, t0), d1 = at(tip, t1), mix = (p, q, k) => p.map((v, j) => v + (q[j] - v) * k), d = mix(a, d0, sc[0]), e = mix(b, d1, sc[1]);
    for (let m = 0; m < M; m++) {
      const A = mix(a, d, m / M), B = mix(b, e, m / M), D = mix(a, d, (m + 1) / M), E = mix(b, e, (m + 1) / M); pos.push(...A, ...B, ...E, ...A, ...E, ...D);
      const ca = (ray, k) => { const c = c2.clone().lerp(c1, 0.35 + k * 0.65).multiplyScalar(ray ? 0.5 : 1.08); return [c.r, c.g, c.b]; };
      const r0 = h === 1, r1 = h === 0, k0 = m / M, k1 = (m + 1) / M; cols.push(...ca(r0, k0), ...ca(r1, k0), ...ca(r1, k1), ...ca(r0, k0), ...ca(r1, k1), ...ca(r0, k1));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
}

const cache = {};
function assets(id) {
  if (cache[id]) return cache[id];
  const S = SPECIES[id], D = S.body.depth * 0.88, NU = 44, NV = 20, pos = [], uv = [], idx = [];
  const top = (u) => curve(S.body.top, u) * D, bot = (u) => curve(S.body.bot, u) * D, wid = (u) => curve(S.body.wid, u) * D;
  for (let i = 0; i <= NU; i++) { const q = i / NU, u = 0.90 * (q < 0.25 ? q * q * 3 + q * 0.25 : q), un = u;
    for (let j = 0; j <= NV; j++) { const a = j / NV * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), t = top(un), b = bot(un), m = (t + b) / 2, h = (t - b) / 2;
      const nose = un === 0 ? 0.55 : 1; pos.push(Math.sign(s) * Math.pow(Math.abs(s), 0.86) * wid(un) * nose, m + c * h * nose, un - 0.45); uv.push(un / 0.9, 1 - Math.abs(j / NV * 2 - (j > NV / 2 ? 2 : 0))); } }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const o = pos.length / 3; pos.push(0, (top(0) + bot(0)) / 2, -0.45); uv.push(0, 0.5); for (let j = 0; j < NV; j++) idx.push(o, j, j + 1);
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); body.setIndex(idx); body.computeVertexNormals();
  { const n = body.attributes.normal; for (let i = 0; i <= NU; i++) { const a = i * (NV + 1), b = a + NV; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }

  const F = [], C = S.col, z = (u) => u - 0.45, P = (u, y, x = 0) => [x, y, z(u)], tT = top(0.9) * 1.05, tB = bot(0.9) * 1.05, H = S.body.depth;
  const TL = id === 'siluro' ? 0.075 : 0.135, TH = id === 'siluro' ? 0.075 : Math.max(0.13, H * 0.62);
  F.push(fin([P(0.885, tT), P(0.90, 0), P(0.885, tB)], [P(0.90 + TL, TH), P(0.90 + TL * 0.86, TH * 0.72), P(0.90 + TL * (id === 'siluro' ? 1 : 0.42), 0), P(0.90 + TL * 0.86, -TH * 0.72), P(0.90 + TL, -TH)], 18, C.tail, 0.05, C.back));
  const dorsal = (u0, u1, hs, n, col = C.fin, sc = 0.08) => { const b = [], t = []; hs.forEach((h, i) => { const u = u0 + (u1 - u0) * i / (hs.length - 1); b.push(P(u, top(u) * 0.95)); t.push(P(u + h * 0.45, top(u) + h)); }); F.push(fin(b, t, n, col, sc, C.back)); };
  if (S.dorsal === 'spiny') { dorsal(0.28, 0.54, [0.03, 0.10, 0.115, 0.10, 0.075, 0.03], 12, '#5d5a2c', 0.34); dorsal(0.565, 0.73, [0.05, 0.085, 0.07, 0.03], 8, '#8c7a34'); }
  if (S.dorsal === 'soft') { dorsal(0.38, 0.54, [0.05, 0.095, 0.075, 0.04], 10, C.side); dorsal(0.745, 0.785, [0.02, 0.035, 0.02], 3, C.fin); }
  if (S.dorsal === 'long') dorsal(0.34, 0.70, [0.04, 0.115, 0.085, 0.07, 0.066, 0.06, 0.03], 18, S.gold ? C.fin : '#6d5122');
  if (S.dorsal === 'rear') dorsal(0.655, 0.80, [0.03, 0.09, 0.085, 0.04], 10, C.fin);
  if (S.dorsal === 'tiny') dorsal(0.25, 0.30, [0.01, 0.05, 0.02], 4, C.fin);
  if (S.dorsal === 'sail') { dorsal(0.27, 0.55, [0.05, 0.15, 0.175, 0.17, 0.15, 0.08], 16, C.fin, 0.12); dorsal(0.745, 0.785, [0.02, 0.035, 0.02], 3, C.fin); }
  if (S.dorsal === 'sea') dorsal(0.27, 0.76, [0.04, 0.095, 0.10, 0.09, 0.08, 0.075, 0.07, 0.03], 22, C.fin, 0.24);
  if (S.dorsal === 'finlets') { dorsal(0.31, 0.44, [0.03, 0.08, 0.05, 0.02], 9, C.fin, 0.25); dorsal(0.58, 0.66, [0.03, 0.05, 0.02], 5, C.fin); for (let q = 0; q < 5; q++) dorsal(0.70 + q * 0.035, 0.715 + q * 0.035, [0.012, 0.02, 0.008], 2, C.fin); }
  const anal = id === 'siluro' ? [0.46, 0.885, [0.02, 0.05, 0.05, 0.045, 0.04, 0.02], 22] : id === 'luccio' ? [0.67, 0.80, [0.03, 0.08, 0.07, 0.03], 8] : [0.655, 0.76, [0.04, 0.085, 0.06, 0.025], 7];
  { const b = [], t = []; anal[2].forEach((h, i) => { const u = anal[0] + (anal[1] - anal[0]) * i / (anal[2].length - 1); b.push(P(u, bot(u) * 0.95)); t.push(P(u + h * 0.5, bot(u) - h)); }); F.push(fin(b, t, anal[3], C.fin, 0.08, C.belly)); }
  for (const s of [-1, 1]) {
    const pw = wid(0.235) * 0.93, py = bot(0.235) * 0.42; F.push(fin([P(0.225, py + 0.012, s * pw), P(0.235, py - 0.016, s * pw)], [P(0.355, py + 0.012, s * (pw + 0.052)), P(0.365, py - 0.022, s * (pw + 0.055)), P(0.33, py - 0.056, s * (pw + 0.036))], 8, C.fin, 0.06, C.side));
    const vu = id === 'luccio' ? 0.5 : 0.42, vy = bot(vu) * 0.86, vw = wid(vu) * 0.45; F.push(fin([P(vu, vy, s * vw), P(vu + 0.03, vy, s * vw)], [P(vu + 0.055, vy - 0.066, s * (vw + 0.028)), P(vu + 0.1, vy - 0.042, s * (vw + 0.022))], 6, C.fin, 0.06, C.belly));
  }
  const fins = merge(F);
  const eu = id === 'luccio' ? 0.155 : id === 'siluro' ? 0.09 : 0.105, er = id === 'siluro' ? 0.0085 : 0.0165, ey = top(eu) * (id === 'siluro' ? 0.42 : 0.40), E = [];
  const ex = wid(eu) * Math.pow(Math.max(0.05, 1 - Math.pow((ey - (top(eu) + bot(eu)) / 2) / ((top(eu) - bot(eu)) / 2), 2)), 0.43) * 0.96;
  for (const s of [-1, 1]) {
    E.push(paint(place(new THREE.SphereGeometry(er, 30, 24), s * (ex - er * 0.45), ey, z(eu)), S.gold ? '#fff3cf' : '#d9a83a', (c, x) => { if (Math.abs(x) > ex + er * 0.36) c.set('#050505'); }));
  }
  if (S.barbels) for (const s of [-1, 1]) for (let i = 0; i < S.barbels; i++) {
    const long = S.barbels === 3 && i === 0 ? 0.24 : 0.045, w = wid(0.03) * (0.9 - i * 0.25), y0 = bot(0.03) * (i === 0 ? 0.2 : 0.8);
    const cv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * w, y0, z(0.02)), new THREE.Vector3(s * (w + long * 0.5), y0 + long * 0.1, z(0.0 + long * 0.1)), new THREE.Vector3(s * (w + long * 0.62), y0 - long * 0.5, z(long * 0.7)));
    E.push(paint(new THREE.TubeGeometry(cv, 10, 0.0028, 5), C.back));
  }
  E.forEach((g) => g.deleteAttribute('uv'));
  return (cache[id] = { body, fins, eyes: merge(E), map: skin(id), mouthY: (top(0) + bot(0)) / 2 });
}

export class FishModel {
  constructor(id, under = false) {
    const A = assets(id), S = SPECIES[id]; this.id = id; this.group = new THREE.Group(); this.mouth = new THREE.Vector3(0, A.mouthY, -0.45);
    this.u = { uPh: { value: 0 }, uAmp: { value: 0.02 }, uBend: { value: 0 } };
    const wig = (m, k) => patch(m, `fish${k}`, (s) => { Object.assign(s.uniforms, this.u);
      s.vertexShader = 'uniform float uPh, uAmp, uBend;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { float k = position.z + .45; float a = uAmp*(.12 + k*k*1.25); transformed.x += a*sin(uPh - k*4.6) + uBend*(k*k - .22); }`); });
    const mats = [
      wig(new THREE.MeshStandardMaterial({ map: A.map, bumpMap: A.map, bumpScale: 1.1, roughness: S.gold ? 0.22 : 0.34, metalness: S.gold ? 0.55 : 0.12, envMapIntensity: under ? 0.5 : 1.6 }), 0),
      wig(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide, emissive: S.col.fin, emissiveIntensity: 0.10 }), 1),
      wig(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, envMapIntensity: 1.6 }), 2),
    ];
    this.meshes = [A.body, A.fins, A.eyes].map((g, i) => { const m = new THREE.Mesh(g, mats[i]); m.castShadow = true; m.frustumCulled = false; this.group.add(m); return m; });
  }
  setSize(len) { this.group.scale.setScalar(len); }
  wiggle(phase, amp, bend = 0) { this.u.uPh.value = phase; this.u.uAmp.value = amp; this.u.uBend.value = bend; }
}
const models = {};
export const fishModel = (id) => (models[id] ||= new FishModel(id));
