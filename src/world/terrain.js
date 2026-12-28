// Lago, rive, montagne, isolotto. Tutto generato da una funzione altezza.
import * as THREE from 'three';
import { makeNoise, smoothstep, lerp, clamp } from '../core/noise.js';
import { SUN_AZ } from '../core/config.js';

const N = makeNoise(77);
export const LAKE = { x: 6, z: -95 };
export const ISLAND = { x: -11, z: -86, r: 8.5 };
const CAPE = 1.27; // promontorio della baita (angolo visto dal centro del lago)

function shoreR(th) { // th: 0 = verso +Z (la riva del pontile)
  const a = 86, b = 106;
  const base = (a * b) / Math.hypot(b * Math.sin(th), a * Math.cos(th));
  const w = N.fbm(Math.sin(th) * 1.7 + 5, Math.cos(th) * 1.7 + 9, 4) * 34;
  const keep = smoothstep(0.05, 0.4, Math.abs(Math.atan2(Math.sin(th), Math.cos(th))));
  const cape = 45 * Math.exp(-Math.pow(Math.atan2(Math.sin(th - CAPE), Math.cos(th - CAPE)) / 0.21, 2));
  return base + w * keep * (1 - cape / 60) - cape;
}
export function capePoint(e) { const r = shoreR(CAPE) + e; return { x: LAKE.x + Math.sin(CAPE) * r, z: LAKE.z + Math.cos(CAPE) * r }; }
// Distanza (circa) dalla riva: negativa in acqua, positiva a terra.
export function shoreDist(x, z) {
  const dx = x - LAKE.x, dz = z - LAKE.z;
  const main = Math.hypot(dx, dz) - shoreR(Math.atan2(dx, dz));
  const ix = x - ISLAND.x, iz = z - ISLAND.z, ia = Math.atan2(ix, iz);
  const isl = ISLAND.r * (1 + 0.28 * N.noise(Math.sin(ia) * 1.4, Math.cos(ia) * 1.4 + 20)) - Math.hypot(ix * 0.72, iz);
  return Math.max(main, isl);
}
export function heightAt(x, z, e = shoreDist(x, z)) {
  if (e < 0) return Math.max(-5, e * 0.2);
  const d = Math.hypot(x - ISLAND.x, z - ISLAND.z);
  if (d < 25) return e * 0.17 + N.fbm(x / 5, z / 5, 3) * 0.5 * smoothstep(0, 3, e);
  const az = Math.atan2(x, -z);
  const da = Math.abs(Math.atan2(Math.sin(az - SUN_AZ), Math.cos(az - SUN_AZ)));
  const gap = lerp(0.2, 1, smoothstep(0.06, 0.62, da)); // valle da cui filtra il sole
  let h = Math.min(e, 14) * 0.09 + smoothstep(2, 34, e) * (2.4 + 2.2 * N.fbm(x / 22, z / 22, 3));
  h += smoothstep(14, 170, e) * (11 + 30 * (N.fbm(x / 95, z / 95, 4) + 0.3)) * lerp(0.6, 1, gap);
  h += smoothstep(85, 500, e) * (Math.pow(N.ridged(x / 430 + 3.1, z / 430 + 1.7, 5), 1.25) * 250 + 6) * gap;
  return h;
}

export function buildTerrain() {
  const A = 312, B = 62;
  const pos = [], col = [], idx = [];
  const c = new THREE.Color(), t = new THREE.Color();
  const S = (h) => new THREE.Color(h);
  const sand = S('#8d7a5c'), grass = S('#5f7038'), grass2 = S('#7d7a3a'), forest = S('#31482c'),
    rock = S('#756b66'), rock2 = S('#8d7f74'), snow = S('#e9e6ec');
  for (let j = 0; j <= B; j++) {
    const u = j / B, e = -9 + 1010 * Math.pow(u, 2.35) + u * 9;
    for (let i = 0; i <= A; i++) {
      const th = (i / A) * Math.PI * 2;
      const ee = e + (j > 6 ? N.noise((i % A) * 0.9, j * 1.7) * u * 10 : 0);
      const r = shoreR(th) + ee;
      const x = LAKE.x + Math.sin(th) * r, z = LAKE.z + Math.cos(th) * r;
      const h = heightAt(x, z, ee);
      pos.push(x, h, z);
      const n = N.fbm(x / 14, z / 14, 3), n2 = N.fbm(x / 70 + 7, z / 70, 3);
      c.copy(sand).lerp(t.copy(grass).lerp(grass2, clamp(n * 1.4 + 0.45)), smoothstep(0.15, 0.75, h + n * 0.5));
      c.lerp(forest, smoothstep(10, 45, ee + n * 14) * 0.9);
      c.lerp(t.copy(rock).lerp(rock2, clamp(n2 + 0.5)), smoothstep(58, 104, h + n2 * 60));
      c.lerp(snow, smoothstep(112, 150, h + n2 * 50 + n * 34));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) {
    const a = j * (A + 1) + i, b = a + 1, d = a + A + 1, f = d + 1;
    if ((i + j) & 1) idx.push(a, b, d, b, f, d); else idx.push(a, b, f, a, f, d);
  }
  return finish(pos, col, idx);
}

export function buildIsland() {
  const pos = [], col = [], idx = [];
  const A = 40, B = 9, sand = new THREE.Color('#93805f'), grass = new THREE.Color('#5c6b34'), c = new THREE.Color();
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
    const th = i / A * Math.PI * 2, r = (1 - j / B) * 14.5;
    const x = ISLAND.x + Math.sin(th) * r / 0.72, z = ISLAND.z + Math.cos(th) * r, h = heightAt(x, z);
    pos.push(x, h, z); c.copy(sand).lerp(grass, smoothstep(0.12, 0.5, h)); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) {
    const a = j * (A + 1) + i, b = a + 1, d = a + A + 1, f = d + 1;
    idx.push(a, b, d, b, f, d);
  }
  return finish(pos, col, idx);
}

function finish(pos, col, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
}

// Mappa della profondità per l'acqua (R: 0 = riva, 1 = profondo).
export const DEPTH_MAP = { x0: -140, z0: -230, size: 260 };
export function buildDepthTexture() {
  const n = 256, d = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = DEPTH_MAP.x0 + (i + 0.5) / n * DEPTH_MAP.size, z = DEPTH_MAP.z0 + (j + 0.5) / n * DEPTH_MAP.size;
    d[j * n + i] = clamp(-shoreDist(x, z) / 16) * 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
