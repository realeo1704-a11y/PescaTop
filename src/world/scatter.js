// Dove si possono mettere rocce, alberi e cespugli. Nessuna dipendenza dalla grafica: si prova da riga di comando.
import { makeRng } from '../core/noise.js';
import { groundAt } from './spots.js';

// Ogni postazione deve avere spazio attorno e la strada libera davanti. s: raggio dell'oggetto; top: quanto sporge sopra l'acqua
export function roomy(spot, x, z, s, top = 9, free = 1.9) {
  for (const p of (spot.postList ||= spot.posts())) { const dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < free + s * 1.3) return false; const f = -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw), l = Math.abs(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)); if (f > 0 && f < 13 && top > 0.35 && l < 1.8 + f * 0.42 + s * 1.2) return false; } return true;
}
// Rocce: [vicine a, vicine b, lontane]
export function rockList(spot) {
  const r = makeRng(21), C = spot.rocks, L = [[], [], []]; let guard = 0, n = 0;
  while (n < C.n && guard++ < 40000) { const near = n < C.n * 0.6, x = spot.start.x + (r() - 0.5) * (near ? 74 : 260), z = spot.start.z + (r() - 0.62) * (near ? 74 : 240), e = spot.e(x, z); const wet = r() < (C.inWater || 0.12); if (wet ? (e > -0.2 || e < -9 || spot.h(x, z, e) < -1.5) : (e < -1.2 || e > 3.4)) continue; if (Math.hypot(x - spot.start.x, z - spot.start.z) < 1.7 || spot.platforms.some((p) => x > p.x0 - 1.0 && x < p.x1 + 1.0 && z > p.z0 - 1.5 && z < p.z1)) continue; if (Math.abs(x - spot.start.x) < 2.6 && z < spot.start.z && z > spot.start.z - 9) continue;
    const s = (0.14 + Math.pow(r(), 3.2) * 1.15) * (C.big || 1) * (wet ? 1.25 : 1), y = groundAt(spot, x, z) + s * (wet ? 0.35 : 0.14), q = { x, y, z, s, sy: s * (0.75 + r() * 0.5), ry: r() * 6, rx: (r() - 0.5) * 0.5 }; if (!roomy(spot, x, z, s, y + q.sy * 0.85, s < 0.3 ? 0.7 : 1.9)) continue; L[Math.hypot(x - spot.start.x, z - spot.start.z) < 26 ? n % 2 : 2].push(q); n++; }
  return L;
}
