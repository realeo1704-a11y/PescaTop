// Alberi, canne, rocce, ninfee. Tutto istanziato: poche chiamate di disegno.
import * as THREE from 'three';
import { makeRng, makeNoise, clamp } from '../core/noise.js';
import { shoreDist, heightAt, LAKE, ISLAND, capePoint } from './terrain.js';
import { paint, place, merge, cyl, instanced } from './geo.js';
import { uTime } from '../core/config.js';

const cp = capePoint(11);
export const CABIN = { x: cp.x, z: cp.z, ry: Math.atan2(-cp.x, -cp.z) + 0.25 };

// Oscillazione al vento, proporzionale all'altezza del vertice.
export function sway(mat, amount, flat = false) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec3 ip = vec3(instanceMatrix[3][0], 0., instanceMatrix[3][2]);
        float k = ${flat ? '1.0' : 'position.y*position.y'} * ${amount.toFixed(4)};
        transformed.x += k * (sin(uTime*1.1 + ip.x*.6 + ip.z*.4) + .4*sin(uTime*2.7 + ip.x*2.));
        transformed.z += k * .6 * cos(uTime*.9 + ip.z*.7); }
      #endif`);
  };
  return mat;
}

function pineGeo(layers, seed, n = 14, under = true) {
  const r = makeRng(seed), parts = [paint(place(cyl(0.012, 0.028, 0.36, 5), 0, 0.12, 0), '#4b3626')];
  for (let l = 0; l < layers; l++) {
    const k = l / layers, y = 0.17 + k * 0.72, R = 0.205 * (1 - k * 0.86), H = 0.34 * (1 - k * 0.42);
    const pos = [], phase = r() * 6;
    for (let i = 0; i < n; i++) {
      const p = (j) => { const a = (j % n) / n * Math.PI * 2 + phase, rr = R * ((j % 2) ? 0.62 : 1 + 0.14 * Math.sin(j * 7.3 + seed)); return [Math.cos(a) * rr, y - ((j % 2) ? 0 : 0.035) * (1 - k), Math.sin(a) * rr]; };
      const a = p(i), b = p(i + 1);
      pos.push(0, y + H, 0, ...b, ...a); if (under) pos.push(0, y + 0.05, 0, ...a, ...b);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    parts.push(paint(g, '#ffffff', (c, x, yy, z) => { const d = Math.hypot(x, z) / R; c.setRGB(0.42 + d * 0.5, 0.46 + d * 0.54, 0.40 + d * 0.42); }));
  }
  return merge(parts);
}
function leafyGeo(seed, blobs = 7, detail = 1) {
  const r = makeRng(seed), parts = [paint(place(cyl(0.012, 0.03, 0.5, 5), 0, 0.22, 0), '#8d8074')];
  for (let i = 0; i < blobs; i++) {
    const a = r() * 6.28, d = i ? 0.09 + r() * 0.09 : 0, y = i ? 0.42 + r() * 0.36 : 0.78, s = 0.13 + r() * 0.08 + (detail ? 0 : 0.03);
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
    const N = makeNoise(seed * 10 + i);
    for (let k = 0; k < p.count; k++) { const m = 1 + 0.28 * N.noise(p.getX(k) * 2 + 3, p.getY(k) * 2 + p.getZ(k) * 1.7); p.setXYZ(k, p.getX(k) * m, p.getY(k) * m, p.getZ(k) * m); }
    g.computeVertexNormals();
    parts.push(paint(place(g, Math.cos(a) * d, y, Math.sin(a) * d, 0, 0, 0, s, s * 1.1, s), '#ffffff', (c, x, yy) => { const v = 0.62 + clamp((yy - 0.35) / 0.6) * 0.4; c.setRGB(v, v, v); }));
  }
  return merge(parts);
}

export function buildTrees() {
  const r = makeRng(404), N = makeNoise(12), group = new THREE.Group();
  const lists = [[], [], [], [], []], cols = [[], [], [], [], []]; // 0-2 vicini, 3-4 lontani (semplificati)
  const add = (x, z, h, e, pineOnly = false) => {
    const n = N.fbm(x / 40, z / 40, 3), gold = N.noise(x / 26 + 40, z / 26);
    const leafy = !pineOnly && e < 38 && gold > 0.16 && r() < 0.62;
    const far = Math.hypot(x, z) > 62, k = leafy ? (far ? 4 : 2) : far ? 3 : (r() < 0.5 ? 0 : 1), s = h * (0.75 + r() * 0.5);
    lists[k].push({ x, y: heightAt(x, z, e) - 0.25, z, ry: r() * 6.28, s: leafy ? s * 0.8 : s, sx: s * (leafy ? 0.95 : 0.92 + r() * 0.35), sz: s * (leafy ? 0.95 : 0.92 + r() * 0.35), rz: (r() - 0.5) * 0.05 });
    const c = new THREE.Color();
    if (leafy) c.setHSL(0.075 + r() * 0.055, 0.74, 0.27 + r() * 0.12); else c.setHSL(0.245 + n * 0.06 + r() * 0.05, 0.36 + r() * 0.12, 0.115 + r() * 0.07);
    cols[k].push(c);
  };
  let guard = 0, count = 0;
  while (count < 1750 && guard++ < 60000) {
    const th = r() * Math.PI * 2, e = 5 + Math.pow(r(), 1.7) * 210;
    const x = LAKE.x + Math.sin(th) * (100 + e), z = LAKE.z + Math.cos(th) * (105 + e);
    const ee = shoreDist(x, z);
    if (ee < 4.5) continue;
    if (Math.hypot(x, z - 12) < 13 || (Math.abs(x) < 3.5 && z > 5 && z < 60)) continue;         // radura del pontile
    if (Math.hypot(x - CABIN.x, z - CABIN.z) < 11 || (Math.abs(x - CABIN.x) < 9 && z > CABIN.z && ee < 14)) continue; // radura della baita
    if (N.fbm(x / 30 + 9, z / 30, 3) < -0.16 + r() * 0.12 && ee < 120) continue;
    add(x, z, 8.5 + r() * 6.5, ee); count++;
  }
  for (let i = 0; i < 16; i++) { // isolotto
    const a = r() * 6.28, d = Math.sqrt(r()) * 5.4, x = ISLAND.x + Math.cos(a) * d * 1.2, z = ISLAND.z + Math.sin(a) * d, e = shoreDist(x, z);
    if (e > 1.6) add(x, z, 6 + r() * 4.5, e, true);
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  [pineGeo(5, 3), pineGeo(4, 8), leafyGeo(5), pineGeo(4, 5, 8, false), leafyGeo(9, 4, 0)].forEach((g, k) => { const m = instanced(g, mat, lists[k], cols[k]); m.frustumCulled = false; group.add(m); });
  return group;
}



export function buildRocks() {
  const r = makeRng(21), list = [], cols = [], N = makeNoise(3);
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) { const m = 1 + 0.38 * N.noise(p.getX(k) * 1.6 + 5, p.getY(k) * 1.6 + p.getZ(k) * 1.4 + 2); p.setXYZ(k, p.getX(k) * m, p.getY(k) * m * 0.72, p.getZ(k) * m); }
  g.computeVertexNormals();
  let guard = 0;
  while (list.length < 190 && guard++ < 20000) {
    const th = r() * Math.PI * 2, d = 78 + r() * 50, near = list.length < 46;
    const x = near ? (r() - 0.5) * 60 : LAKE.x + Math.sin(th) * d, z = near ? r() * 24 - 6 : LAKE.z + Math.cos(th) * (d + 5);
    const e = shoreDist(x, z); if (e < -1.7 || e > 2.2 || Math.abs(x) < 2.6 && z > -4) continue;
    const s = 0.16 + Math.pow(r(), 3) * (near ? 0.9 : 1.6);
    list.push({ x, y: heightAt(x, z, e) + s * 0.12, z, s, ry: r() * 6, rx: r() * 0.6 }); cols.push(new THREE.Color().setHSL(0.07, 0.06 + r() * 0.06, 0.24 + r() * 0.17));
  }
  return instanced(g, new THREE.MeshLambertMaterial({ flatShading: true }), list, cols);
}

export function buildReeds() {
  const r = makeRng(66), parts = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, d = r() * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 1.0 + r() * 0.95, w = 0.011 + r() * 0.008, lx = (r() - 0.5) * 0.7, lz = (r() - 0.5) * 0.7, ang = r() * 3.14;
    const pos = [], n = 3, cx = Math.cos(ang) * w, cz = Math.sin(ang) * w;
    const pt = (k, s) => { const t = k / n, ww = 1 - t * 0.92; return [x + lx * t * t * h * 0.5 + cx * s * ww, t * h, z + lz * t * t * h * 0.5 + cz * s * ww]; };
    for (let k = 0; k < n; k++) pos.push(...pt(k, -1), ...pt(k, 1), ...pt(k + 1, 1), ...pt(k, -1), ...pt(k + 1, 1), ...pt(k + 1, -1));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, q) => (q % 3 === 1 ? 0.8 : 0.35)), 3));
    parts.push(paint(g, '#ffffff', (c, X, Y) => { const t = Y / h; c.set('#4c5a2a').lerp(new THREE.Color('#b99a52'), t * 0.9); }));
    if (i < 3) { // tifa
      const s = paint(place(cyl(0.004, 0.005, h * 1.12, 3, true), x, h * 0.56, z), '#7c7440'), b = paint(place(new THREE.CylinderGeometry(0.012, 0.0165, 0.155, 6), x, h * 1.08, z), '#4a2c19');
      [s, b].forEach((q) => { q.deleteAttribute('uv'); parts.push(q); });
    }
  }
  const geo = merge(parts), list = [];
  let guard = 0;
  while (list.length < 460 && guard++ < 40000) {
    let x, z;
    if (list.length < 210) { x = (r() - 0.5) * 64; z = r() * 30 - 14; } else { const th = r() * 6.28, d = 66 + r() * 66; x = LAKE.x + Math.sin(th) * d; z = LAKE.z + Math.cos(th) * d; }
    const e = shoreDist(x, z);
    if (e > 0.5 || e < -4.2) continue;
    if (Math.abs(x) < 3.2 && z > -9) continue;
    if (makeN(x, z) < 0.02) continue;
    list.push({ x, y: -0.12, z, ry: r() * 6, s: 0.8 + r() * 0.5, sy: 0.75 + r() * 0.6 });
  }
  // un ciuffo in acqua, a sinistra del pontile, che incornicia la vista
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 1.7; list.push({ x: -6.4 + Math.cos(a) * d * 1.4, y: -0.12, z: -3.4 + Math.sin(a) * d, ry: r() * 6, s: 0.8 + r() * 0.4, sy: 0.8 + r() * 0.45 }); }
  const m = instanced(geo, sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.045), list);
  m.frustumCulled = false; return m;
}
const RN = makeNoise(90), makeN = (x, z) => RN.noise(x / 6, z / 6);

export function buildLilies() {
  const r = makeRng(8), g = new THREE.Group(), pads = [], cols = [];
  const pad = new THREE.CircleGeometry(1, 18, 0.22, Math.PI * 2 - 0.44).rotateX(-Math.PI / 2);
  { const p = pad.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.05 * Math.pow(Math.hypot(p.getX(i), p.getZ(i)), 6)); pad.computeVertexNormals(); }
  const petals = [];
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 8 - ring; i++) {
    const a = (i + ring * 0.5) / (8 - ring) * 6.283, tilt = 0.35 + ring * 0.42, L = 1 - ring * 0.2;
    const q = new THREE.SphereGeometry(1, 6, 4); place(q, 0, 0, L * 0.5, 0, 0, 0, 0.19, 0.05, 0.5 * L); place(q, 0, 0, 0, -tilt, 0, 0); place(q, 0, 0, 0, 0, a, 0);
    petals.push(paint(q, '#f3b8c6', (c, x, y, z) => c.lerp(new THREE.Color('#fff4f2'), clamp(1.2 - Math.hypot(x, z)))));
  }
  petals.push(paint(place(new THREE.SphereGeometry(0.16, 8, 6), 0, 0.14, 0), '#f0b429'));
  const flowers = [];
  const spots = [[-4.6, -4.2, 2.3, 20], [-8.4, -5.4, 2.8, 22], [6.6, 0.4, 2.2, 16], [8.6, -2.8, 2.4, 14]];
  for (const [cx, cz, R, n] of spots) for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * R, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d * 0.7, s = 0.13 + r() * 0.15;
    if (shoreDist(x, z) > -0.5 || pads.some((o) => Math.hypot(o.x - x, o.z - z) < (o.s + s) * 0.86)) continue;
    pads.push({ x, y: 0.012, z, ry: r() * 6, s }); cols.push(new THREE.Color().setHSL(0.24 + r() * 0.07, 0.42, 0.22 + r() * 0.1));
    if (r() < 0.2) flowers.push({ x: x + s * 0.3, y: 0.05, z, ry: r() * 6, s: 0.085 + r() * 0.03 });
  }
  g.add(instanced(pad, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), pads, cols));
  g.add(instanced(merge(petals), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5b2a30', emissiveIntensity: 0.35 }), flowers));
  return g;
}
