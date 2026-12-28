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

const LONG = new Set(['luccio', 'freccia', 'anguilla', 'squalo', 'testone']);
// Livree descritte a strati: b barre, l righe, d puntini, e macchie, g fasce di colore, h striscia lungo il fianco, m marezzature, s specchi, p placche
function layers(c, L, r, blob, W, H) {
  for (const [k, ...a] of L) {
    if (k === 'b') { const [n, col, al, w, y1] = a; for (let i = 0; i < n; i++) { const x = 255 + (i + 0.5) * 730 / n, q = 0.75 + r() * 0.5; for (let j = 0; j < 14; j++) { const t = j / 13; blob(x + Math.sin(t * 5 + i * 2) * w * 0.4, t * y1, w * q * (1 - t * 0.45), y1 / 15, col, al * (1 - t * 0.45), 0); } } }
    if (k === 'l') { const [n, col, al, w, y0, y1] = a; c.strokeStyle = col; c.globalAlpha = al; c.lineWidth = w; for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * (n > 1 ? i / (n - 1) : 0); c.beginPath(); c.moveTo(215, y * 0.9 + 18); c.bezierCurveTo(430, y - 6, 720, y * 0.96 + 6, 1015, 215 + (y - 215) * 0.45); c.stroke(); } c.globalAlpha = 1; }
    if (k === 'd') { const [n, col, al, s0, s1, y0, y1] = a; for (let i = 0; i < n; i++) { const s = s0 + r() * (s1 - s0); blob(40 + r() * 970, y0 + r() * (y1 - y0), s * 0.9, s * 0.8, col, al, r() * 3); } }
    if (k === 'e') { const [x, y, rx, ry, col, al] = a; for (const q of [1.12, 1]) blob(x, y, rx * q, ry * q, col, q > 1 ? al * 0.35 : al); }
    if (k === 'g') { const [x0, x1, col, al] = a, g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.12, col); g.addColorStop(x1 > 1000 ? 1 : 0.88, col); if (x1 <= 1000) g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = al; c.fillStyle = g; c.fillRect(x0, 0, x1 - x0, H); c.globalAlpha = 1; }
    if (k === 'h') { const [y0, y1, col, al] = a; c.globalAlpha = al; c.fillStyle = col; c.beginPath(); c.moveTo(60, 200 + (y0 - 200) * 0.4); c.bezierCurveTo(300, y0, 700, y0, 1024, 214 + (y0 - 214) * 0.6); c.lineTo(1024, 214 + (y1 - 214) * 0.6); c.bezierCurveTo(700, y1, 300, y1, 60, 200 + (y1 - 200) * 0.4); c.fill(); c.globalAlpha = 1; }
    if (k === 'm') { const [n, A, B, al] = a; for (let i = 0; i < n; i++) { c.globalAlpha = al * (0.5 + r()); c.strokeStyle = r() < 0.55 ? A : B; c.lineWidth = 6 + r() * 12; c.lineCap = 'round'; c.beginPath(); let x = r() * W, y = r() * 400; c.moveTo(x, y); for (let q = 0; q < 3; q++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 44; c.lineTo(x, y); } c.stroke(); } c.globalAlpha = 1; }
    if (k === 's') { const [n, col, edge] = a; for (let i = 0; i < n; i++) { const row = i % 3, x = 270 + (i / n) * 720 + r() * 22, y = [52, 214, 372][row] + (r() - 0.5) * 30, s = 24 + r() * 26; blob(x, y, s, s * 0.92, edge, 0.9); blob(x - 3, y - 2, s * 0.86, s * 0.78, col, 1); blob(x - s * 0.25, y - s * 0.25, s * 0.4, s * 0.3, '#fffbe6', 0.55); } }
    if (k === 'p') { const [n, col, al] = a; for (const y of [10, 205, 400]) for (let i = 0; i < n; i++) { const x = 240 + (i + (y === 205 ? 0.5 : 0)) * 740 / n; c.globalAlpha = al; c.fillStyle = col; c.beginPath(); c.moveTo(x - 24, y); c.lineTo(x, y - 17); c.lineTo(x + 26, y); c.lineTo(x, y + 17); c.fill(); c.globalAlpha = 0.45; c.strokeStyle = '#1c1a12'; c.lineWidth = 3; c.stroke(); } c.globalAlpha = 1; }
  }
}

function skin(id) { // x: muso→coda, y: dorso→ventre
  const S = SPECIES[id], C = S.col, W = 1024, H = 512, K = S.w[1] < 1.5 ? 0.5 : 0.75; // si disegna a 1024x512 e si salva più piccolo
  const color = canvasTexture(W * K, H * K, (c) => { c.scale(K, K);
    const r = makeRng(id.length * 77 + 3), g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, C.back); g.addColorStop(0.2, C.back); g.addColorStop(0.46, C.side); g.addColorStop(0.68, C.belly); g.addColorStop(1, '#fffaf0'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const blob = (x, y, a, b, col, al = 1, rot = 0) => { c.globalAlpha = al; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, 7); c.fill(); c.globalAlpha = 1; };
    if (Array.isArray(S.pattern)) layers(c, S.pattern, r, blob, W, H);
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
    if (S.pattern !== 'mottle' && S.sc !== 'none') { // squame
      const big = S.pattern === 'scales' || S.sc === 'big', mid = S.sc === 'mid' || S.pattern === 'silver' || S.pattern === 'orata' || S.pattern === 'sarago', s = big ? 34 : mid ? 24 : 15, k = big ? 0.55 : mid ? 0.34 : 0.2;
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
    if (S.shape === 'squalo') { c.globalAlpha = 0.7; c.lineWidth = 6; c.strokeStyle = '#15181a'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(212 + i * 19, 150); c.quadraticCurveTo(224 + i * 19, 205, 208 + i * 19, 262); c.stroke(); } } else {
    c.globalAlpha = 0.62; c.lineWidth = 7; c.strokeStyle = '#1b140a'; c.beginPath(); c.moveTo(190, 78); c.bezierCurveTo(262, 170, 262, 300, 176, 402); c.stroke();
    c.globalAlpha = 0.3; c.lineWidth = 4; c.beginPath(); c.moveTo(146, 110); c.bezierCurveTo(196, 190, 196, 290, 136, 372); c.stroke(); }
    c.globalAlpha = 0.8; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 262); c.quadraticCurveTo(LONG.has(S.shape) ? 90 : 46, 268, LONG.has(S.shape) ? 128 : 66, 300); c.stroke(); c.globalAlpha = 1;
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
  const S = SPECIES[id], D = S.body.depth * 0.88 * (S.fat || 1), NU = 44, NV = 20, pos = [], uv = [], idx = [];
  const top = (u) => curve(S.body.top, u) * D, bot = (u) => curve(S.body.bot, u) * D, wid = (u) => curve(S.body.wid, u) * D;
  for (let i = 0; i <= NU; i++) { const q = i / NU, u = 0.90 * (q < 0.25 ? q * q * 3 + q * 0.25 : q), un = u;
    for (let j = 0; j <= NV; j++) { const a = j / NV * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), t = top(un), b = bot(un), m = (t + b) / 2, h = (t - b) / 2;
      const nose = un === 0 ? 0.55 : 1; pos.push(Math.sign(s) * Math.pow(Math.abs(s), 0.86) * wid(un) * nose, m + c * h * nose, un - 0.45); uv.push(un / 0.9, 1 - Math.abs(j / NV * 2 - (j > NV / 2 ? 2 : 0))); } }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const o = pos.length / 3; pos.push(0, (top(0) + bot(0)) / 2, -0.45); uv.push(0, 0.5); for (let j = 0; j < NV; j++) idx.push(o, j, j + 1);
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); body.setIndex(idx); body.computeVertexNormals();
  { const n = body.attributes.normal; for (let i = 0; i <= NU; i++) { const a = i * (NV + 1), b = a + NV; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }

  const F = [], C = S.col, z = (u) => u - 0.45, P = (u, y, x = 0) => [x, y, z(u)], tT = top(0.9) * 1.05, tB = bot(0.9) * 1.05, H = S.body.depth;
  // coda: [lunghezza, altezza, incavo al centro (1 = tonda)]
  const [TL, TH, TM] = { fork: [0.135, Math.max(0.13, H * 0.62), 0.42], lunate: [0.15, Math.max(0.15, H * 0.72), 0.24], moon: [0.12, Math.max(0.17, H * 0.80), 0.14], round: [0.115, Math.max(0.075, H * 0.34), 1.12], square: [0.115, Math.max(0.10, H * 0.42), 0.88], eel: [0.05, 0.030, 1.3], shark: [0.17, 0.15, 0.26], siluro: [0.075, 0.075, 1] }[id === 'siluro' ? 'siluro' : S.tail || 'fork'], low = S.tail === 'shark' ? 0.52 : 1;
  F.push(fin([P(0.885, tT), P(0.90, 0), P(0.885, tB)], [P(0.90 + TL, TH), P(0.90 + TL * 0.86, TH * 0.72), P(0.90 + TL * TM, 0), P(0.90 + TL * 0.86 * low, -TH * 0.72 * low), P(0.90 + TL * low, -TH * low)], 18, C.tail, S.tail === 'moon' ? 0.02 : 0.05, C.back));
  const dorsal = (u0, u1, hs, n, col = C.fin, sc = 0.08) => { const b = [], t = []; hs.forEach((h, i) => { const u = u0 + (u1 - u0) * i / (hs.length - 1); b.push(P(u, top(u) * 0.95)); t.push(P(u + h * 0.45, top(u) + h)); }); F.push(fin(b, t, n, col, sc, C.back)); };
  if (S.dorsal === 'spiny') { dorsal(0.28, 0.54, [0.03, 0.10, 0.115, 0.10, 0.075, 0.03], 12, '#5d5a2c', 0.34); dorsal(0.565, 0.73, [0.05, 0.085, 0.07, 0.03], 8, '#8c7a34'); }
  if (S.dorsal === 'soft') { dorsal(0.38, 0.54, [0.05, 0.095, 0.075, 0.04], 10, C.side); dorsal(0.745, 0.785, [0.02, 0.035, 0.02], 3, C.fin); }
  if (S.dorsal === 'long') dorsal(0.34, 0.70, [0.04, 0.115, 0.085, 0.07, 0.066, 0.06, 0.03], 18, S.gold ? C.fin : '#6d5122');
  if (S.dorsal === 'rear') dorsal(0.655, 0.80, [0.03, 0.09, 0.085, 0.04], 10, C.fin);
  if (S.dorsal === 'tiny') dorsal(0.25, 0.30, [0.01, 0.05, 0.02], 4, C.fin);
  if (S.dorsal === 'sail') { dorsal(0.27, 0.55, [0.05, 0.15, 0.175, 0.17, 0.15, 0.08], 16, C.fin, 0.12); dorsal(0.745, 0.785, [0.02, 0.035, 0.02], 3, C.fin); }
  if (S.dorsal === 'sea') dorsal(0.27, 0.76, [0.04, 0.095, 0.10, 0.09, 0.08, 0.075, 0.07, 0.03], 22, C.fin, 0.24);
  if (S.dorsal === 'finlets') { dorsal(0.31, 0.44, [0.03, 0.08, 0.05, 0.02], 9, C.fin, 0.25); dorsal(0.58, 0.66, [0.03, 0.05, 0.02], 5, C.fin); for (let q = 0; q < 5; q++) dorsal(0.70 + q * 0.035, 0.715 + q * 0.035, [0.012, 0.02, 0.008], 2, C.fin); }
  if (S.dorsal === 'full') dorsal(S.shape === 'anguilla' ? 0.24 : 0.20, 0.87, S.shape === 'anguilla' ? [0.01, 0.03, 0.034, 0.034, 0.032, 0.03, 0.02] : [0.04, 0.10, 0.095, 0.08, 0.07, 0.06, 0.03], 34, C.fin, 0.10);
  if (S.dorsal === 'cod') { dorsal(0.26, 0.40, [0.04, 0.09, 0.07, 0.03], 8, C.fin); dorsal(0.43, 0.60, [0.04, 0.075, 0.06, 0.03], 9, C.fin); dorsal(0.63, 0.78, [0.03, 0.06, 0.05, 0.02], 8, C.fin); }
  if (S.dorsal === 'shark') { dorsal(0.36, 0.50, [0.02, 0.10, 0.135, 0.03], 9, C.fin, 0.01); dorsal(0.73, 0.78, [0.01, 0.03, 0.01], 4, C.fin, 0.01); }
  if (S.dorsal === 'sailbig') { dorsal(0.20, 0.70, [0.08, 0.24, 0.30, 0.31, 0.28, 0.20, 0.06], 30, C.fin, 0.07); dorsal(0.76, 0.81, [0.02, 0.03, 0.01], 3, C.fin); }
  if (S.dorsal === 'tarpon') { dorsal(0.46, 0.58, [0.03, 0.10, 0.07, 0.03], 8, C.fin); dorsal(0.575, 0.60, [0.02, 0.14, 0.02], 3, C.fin); }
  if (S.dorsal === 'disc') dorsal(0.26, 0.82, [0.02, 0.05, 0.075, 0.09, 0.10, 0.09, 0.05], 24, C.fin, 0.10);
  if (S.dorsal === 'spikes') { dorsal(0.22, 0.56, [0.08, 0.15, 0.16, 0.14, 0.12, 0.08], 13, C.fin, 0.55); dorsal(0.58, 0.76, [0.05, 0.08, 0.07, 0.03], 8, C.fin, 0.12); }
  const anal = S.shape === 'disco' || S.shape === 'piatto' ? [0.42, 0.82, [0.02, 0.07, 0.09, 0.10, 0.09, 0.04], 20] : S.dorsal === 'full' ? [0.44, 0.87, S.shape === 'anguilla' ? [0.01, 0.026, 0.028, 0.026, 0.015] : [0.03, 0.06, 0.055, 0.045, 0.02], 24] : S.dorsal === 'cod' ? [0.50, 0.80, [0.03, 0.06, 0.03, 0.05, 0.05, 0.02], 16] : id === 'siluro' ? [0.46, 0.885, [0.02, 0.05, 0.05, 0.045, 0.04, 0.02], 22] : id === 'luccio' ? [0.67, 0.80, [0.03, 0.08, 0.07, 0.03], 8] : [0.655, 0.76, [0.04, 0.085, 0.06, 0.025], 7];
  { const b = [], t = []; anal[2].forEach((h, i) => { const u = anal[0] + (anal[1] - anal[0]) * i / (anal[2].length - 1); b.push(P(u, bot(u) * 0.95)); t.push(P(u + h * 0.5, bot(u) - h)); }); F.push(fin(b, t, anal[3], C.fin, 0.08, C.belly)); }
  for (const s of [-1, 1]) {
    const q = S.pf || 1, pw = wid(0.235) * 0.93, py = bot(0.235) * 0.42, pg = fin([P(0.225, py + 0.012, s * pw), P(0.235, py - 0.016, s * pw)], [P(0.235 + 0.12 * q, py + 0.012 * q, s * (pw + 0.052 * q)), P(0.235 + 0.13 * q, py - 0.022 * q, s * (pw + 0.055 * q)), P(0.235 + 0.095 * q, py - 0.056 * q, s * (pw + 0.036 * q))], q > 1.4 ? 12 : 8, C.fin, q > 1.4 ? 0.22 : 0.06, C.side);
    { const a = pg.attributes.position, w = new Float32Array(a.count); for (let i = 0; i < a.count; i++) w[i] = s * clamp((a.getZ(i) + 0.215) / (0.13 * q)); pg.setAttribute('aFlap', new THREE.BufferAttribute(w, 1)); } F.push(pg);
    if (S.shape === 'anguilla' && S.tail === 'eel') continue; const vu = S.shape === 'luccio' ? 0.5 : 0.42, vy = bot(vu) * 0.86, vw = wid(vu) * 0.45; F.push(fin([P(vu, vy, s * vw), P(vu + 0.03, vy, s * vw)], [P(vu + 0.055, vy - 0.066, s * (vw + 0.028)), P(vu + 0.1, vy - 0.042, s * (vw + 0.022))], 6, C.fin, 0.06, C.belly));
  }
  if (S.tips) for (const g of F) { const p = g.attributes.position, c = g.attributes.color, T = new THREE.Color(S.tips); for (let i = 0; i < p.count; i++) { const y = Math.abs(p.getY(i)), x = Math.abs(p.getX(i)); if (y > H * 0.88 || x > wid(0.235) + 0.085) c.setXYZ(i, T.r, T.g, T.b); } }
  for (const g of F) if (!g.attributes.aFlap) g.setAttribute('aFlap', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  const fins = merge(F);
  const eu = S.shape === 'luccio' || S.shape === 'freccia' ? 0.155 : S.shape === 'testone' ? 0.10 : id === 'siluro' ? 0.09 : 0.105, er = id === 'siluro' ? 0.0085 : 0.0165, ey = top(eu) * (id === 'siluro' ? 0.42 : 0.40), E = [];
  const ex = wid(eu) * Math.pow(Math.max(0.05, 1 - Math.pow((ey - (top(eu) + bot(eu)) / 2) / ((top(eu) - bot(eu)) / 2), 2)), 0.43) * 0.96;
  for (const s of [-1, 1]) {
    E.push(paint(place(new THREE.SphereGeometry(er, 30, 24), s * (ex - er * 0.45), ey, z(eu)), S.eye || (S.gold ? '#fff3cf' : '#d9a83a'), (c, x) => { if (Math.abs(x) > ex + er * 0.36) c.set('#050505'); }));
  }
  if (S.barbels) for (const s of [-1, 1]) for (let i = 0; i < S.barbels; i++) {
    const long = S.barbels === 3 && i === 0 ? 0.24 : 0.045, w = wid(0.03) * (0.9 - i * 0.25), y0 = bot(0.03) * (i === 0 ? 0.2 : 0.8);
    const cv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * w, y0, z(0.02)), new THREE.Vector3(s * (w + long * 0.5), y0 + long * 0.1, z(0.0 + long * 0.1)), new THREE.Vector3(s * (w + long * 0.62), y0 - long * 0.5, z(long * 0.7)));
    E.push(paint(new THREE.TubeGeometry(cv, 10, 0.0028, 5), C.back));
  }
  if (S.bill) E.push(paint(place(new THREE.ConeGeometry(Math.max(0.0075, D * 0.055), S.bill, 10).toNonIndexed(), 0, (top(0) + bot(0)) / 2 + D * 0.02, z(0.02) - S.bill / 2, -Math.PI / 2, 0, 0), C.back));
  if (id === 'rana') { const cv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, top(0.12), z(0.12)), new THREE.Vector3(0, top(0.12) + 0.16, z(0.08)), new THREE.Vector3(0, top(0.12) + 0.13, z(-0.05))); E.push(paint(new THREE.TubeGeometry(cv, 12, 0.0026, 5).toNonIndexed(), C.back), paint(place(new THREE.SphereGeometry(0.014, 8, 6).toNonIndexed(), 0, top(0.12) + 0.125, z(-0.05)), '#ffe9a8')); }
  E.forEach((g, i) => { if (E.some((q) => !q.index) && g.index) E[i] = g.toNonIndexed(); });
  E.forEach((g) => g.deleteAttribute('uv'));
  return (cache[id] = { body, fins, eyes: merge(E), map: skin(id), mouthY: (top(0) + bot(0)) / 2 });
}

// libera la memoria delle specie che non vivono nel luogo in cui si è arrivati
export function dropAssets(keep) { for (const id in cache) if (!keep.has(id)) { const a = cache[id]; a.body.dispose(); a.fins.dispose(); a.eyes.dispose(); a.map.dispose(); delete cache[id]; } }

const SWIM = `{ float k = position.z + .45; float q = k*k; float w = uWave; float yaw = uHead*sin(uPh + .9)*max(0., .30-k);
          float a = uAmp*(uStiff > .5 ? pow(max(k-.30,0.),1.6)*3.2 : .07 + .10*k + q*1.12);
          transformed.x += a*sin(uPh - k*w) + yaw + uBend*(q - .22) + uTwist*(k-.4)*position.y*.6;
          #ifdef FLAP
            float f = abs(aFlap); float s = sign(aFlap); float ang = uFlap*(.55 + .45*sin(uPh*.5 + 1.2)) + uBrake*.8; transformed.x += s*f*ang*.10; transformed.z -= f*f*ang*.05; transformed.y += f*f*sin(uPh*.5)*uFlap*.045;
            transformed.x += (1.-step(.001,f))*sin(uPh*1.3 - k*9. + position.y*14.)*uAmp*.05*smoothstep(.0,.12,abs(position.y));
          #endif
        }`;
export class FishModel {
  constructor(id, under = false) {
    const A = assets(id), S = SPECIES[id]; this.id = id; this.group = new THREE.Group(); this.mouth = new THREE.Vector3(0, A.mouthY, -0.45); const eel = S.shape === 'anguilla';
    this.u = { uPh: { value: 0 }, uAmp: { value: 0.02 }, uBend: { value: 0 }, uWave: { value: (S.wave || 1) * 4.6 }, uHead: { value: eel ? 0.02 : 0.05 }, uStiff: { value: S.stiff ? 1 : 0 }, uFlap: { value: 0.5 }, uBrake: { value: 0 }, uTwist: { value: 0 } }; this.k = eel ? 1.7 : S.shape === 'piatto' ? 0.8 : 1;
    const wig = (m, k) => patch(m, `fish${k}`, (s) => { Object.assign(s.uniforms, this.u);
      s.vertexShader = `uniform float uPh, uAmp, uBend, uWave, uHead, uStiff, uFlap, uBrake, uTwist;\n${k === 1 ? '#define FLAP\nattribute float aFlap;\n' : ''}` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n ${SWIM}`); });
    const metal = S.gold ? 0.55 : S.shine ? 0.42 : S.shape === 'spigola' || S.shape === 'sgombro' || S.shape === 'tonno' ? 0.28 : 0.12;
    const mats = [
      wig(new THREE.MeshStandardMaterial({ map: A.map, bumpMap: A.map, bumpScale: 1.1, roughness: S.gold ? 0.22 : S.shine ? 0.24 : S.shape === 'squalo' ? 0.55 : 0.34, metalness: metal, envMapIntensity: under ? 0.5 : 1.6 }), 0),
      wig(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide, emissive: S.col.fin, emissiveIntensity: S.legend ? 0.22 : 0.10 }), 1),
      wig(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, envMapIntensity: 1.6 }), 2),
    ];
    this.meshes = [A.body, A.fins, A.eyes].map((g, i) => { const m = new THREE.Mesh(g, mats[i]); m.castShadow = true; m.frustumCulled = false; this.group.add(m); return m; }); this.map = A.map;
  }
  setSize(len) { this.group.scale.setScalar(len); }
  // flap: quanto remano le pinne pettorali; brake: aperte per frenare
  wiggle(phase, amp, bend = 0, flap = 0.5, brake = 0) { const u = this.u; u.uPh.value = phase; u.uAmp.value = amp * this.k; u.uBend.value = bend; u.uFlap.value = flap; u.uBrake.value = brake; u.uHead.value = Math.min(0.09, amp * 0.55); u.uTwist.value = bend * 0.5; }
  dispose() { this.meshes.forEach((m) => m.material.dispose()); }
}
const models = {};
export const fishModel = (id) => (models[id] ||= new FishModel(id));
