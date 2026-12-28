// Texture disegnate a codice.
import * as THREE from 'three';
import { makeRng, makeNoise } from '../core/noise.js';

export function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Venature del legno: scala di grigi chiara, da moltiplicare per il colore dei vertici. u = lungo la fibra.
export function woodTexture() {
  const N = makeNoise(31), r = makeRng(9);
  const draw = (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const knots = Array.from({ length: 5 }, () => [r() * w, r() * h, 7 + r() * 12]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let yy = y;
      for (const [kx, ky, kr] of knots) { const dx = (x - kx) / 3.2, dy = y - ky, d = dx * dx + dy * dy; yy += dy * 1.6 * Math.exp(-d / (kr * kr * 2.2)); }
      const g = N.fbm(x / w * 4, yy / h * 26, 4, 0) + N.noise(x / w * 9, yy / h * 90) * 0.35;
      const ring = Math.abs(Math.sin(yy / h * 40 + N.fbm(x / w * 3, yy / h * 5, 3) * 5));
      let v = 206 + g * 58 - Math.pow(1 - ring, 6) * 46;
      for (const [kx, ky, kr] of knots) { const d = Math.hypot((x - kx) / 1.6, y - ky); v -= 105 * Math.exp(-(d * d) / (kr * kr * 0.3)); }
      const o = (y * w + x) * 4; img.data[o] = v; img.data[o + 1] = v * 0.985; img.data[o + 2] = v * 0.965; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.globalAlpha = 0.35; ctx.strokeStyle = '#2a211a';
    for (let i = 0; i < 16; i++) { const y = r() * h, x = r() * w; ctx.lineWidth = 0.6 + r(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 + r() * 190, y + (r() - 0.5) * 5); ctx.stroke(); }
  };
  const t = canvasTexture(512, 256, draw);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function glowTexture() {
  return canvasTexture(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)');
    g.addColorStop(0.45, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}
