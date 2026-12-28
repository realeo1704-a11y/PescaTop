// Numeri casuali ripetibili e rumore procedurale.

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generatore condiviso dal gioco: si può fissare il seme per avere partite identiche (video, test).
let shared = makeRng((Date.now() ^ 0x9e3779b9) >>> 0);
export const seedGame = (s) => { shared = makeRng(s); };
export const rand = (a = 0, b = 1) => a + (b - a) * shared();
export const pick = (arr) => arr[Math.floor(shared() * arr.length)];

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Avvicinamento esponenziale, indipendente dal frame rate.
export const damp = (a, b, tau, dt) => b + (a - b) * Math.exp(-dt / Math.max(1e-5, tau));

// Molla smorzata: parte e si ferma con dolcezza, senza scatti. z < 1: rimbalza appena
export class Spring {
  constructor(x = 0, w = 12, z = 1) { this.x = x; this.v = 0; this.w = w; this.z = z; }
  to(t, dt, w = this.w) {
    if (this.z >= 1) { const d = this.x - t, k = this.v + w * d, e = Math.exp(-w * dt); this.x = t + (d + k * dt) * e; this.v = (this.v - w * k * dt) * e; } else { const n = Math.max(1, Math.ceil(dt * 200)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (w * w * (t - this.x) - 2 * this.z * w * this.v) * h; this.x += this.v * h; } }
    return this.x;
  }
  set(x) { this.x = x; this.v = 0; return x; }
}
// La stessa molla per punti nello spazio
export function springTo(p, v, t, w, dt) { const e = Math.exp(-w * dt); for (const a of ['x', 'y', 'z']) { const d = p[a] - t[a], k = v[a] + w * d; p[a] = t[a] + (d + k * dt) * e; v[a] = (v[a] - w * k * dt) * e; } return p; }

export function makeNoise(seed) {
  const rng = makeRng(seed);
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const G = Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * Math.PI * 2), Math.sin(i / 16 * Math.PI * 2)]);
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  // period: se indicato il rumore è ripetibile (texture affiancabili).
  function noise(x, y, period = 0) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const w = (v) => (period ? ((v % period) + period) % period : v) & 255;
    const g = (ix, iy, dx, dy) => { const v = G[perm[perm[w(ix)] + w(iy)] & 15]; return v[0] * dx + v[1] * dy; };
    const u = f(xf), v = f(yf);
    const a = g(xi, yi, xf, yf), b = g(xi + 1, yi, xf - 1, yf);
    const c = g(xi, yi + 1, xf, yf - 1), d = g(xi + 1, yi + 1, xf - 1, yf - 1);
    return (a + (b - a) * u + ((c + (d - c) * u) - (a + (b - a) * u)) * v) * 1.5;
  }
  function fbm(x, y, oct = 4, period = 0) {
    let s = 0, a = 0.5, fr = 1;
    for (let i = 0; i < oct; i++) { s += a * noise(x * fr, y * fr, period ? period * fr : 0); a *= 0.5; fr *= 2; }
    return s;
  }
  function ridged(x, y, oct = 5) {
    let s = 0, a = 0.5, fr = 1, w = 1;
    for (let i = 0; i < oct; i++) {
      let n = 1 - Math.abs(noise(x * fr, y * fr)); n = n * n * w; w = clamp(n * 1.6);
      s += n * a; a *= 0.5; fr *= 2.03;
    }
    return s;
  }
  return { noise, fbm, ridged };
}
