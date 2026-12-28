// Pontile, lanterne, secchio, barca, baita.
import * as THREE from 'three';
import { makeRng } from '../core/noise.js';
import { DECK_Y, uTime } from '../core/config.js';
import { waveHeight } from './water.js';
import { heightAt } from './terrain.js';
import { CABIN } from './flora.js';
import { paint, place, merge, box, cyl } from './geo.js';
import { BUCKET } from './layout.js';
import { woodTexture, glowTexture } from './textures.js';

let woodT; const wood = () => (woodT ||= woodTexture());
export const woodMat = (o = {}) => new THREE.MeshStandardMaterial({ map: wood(), bumpMap: wood(), bumpScale: 0.7, vertexColors: true, roughness: 0.86, ...o });

// Assegna UV "da falegname": fibra lungo il lato più lungo, con scostamento casuale per tavola.
function plank(w, h, d, r, scale = 1.3) {
  const g = box(w, h, d).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ox = r() * 9, oy = r() * 9;
  const L = w >= d && w >= h ? 0 : d >= h ? 2 : 1;
  for (let i = 0; i < p.count; i++) {
    const P = [p.getX(i), p.getY(i), p.getZ(i)], N = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs);
    const f = N[0] > 0.5 ? 0 : N[1] > 0.5 ? 1 : 2, o = [0, 1, 2].filter((k) => k !== f);
    const a = o.includes(L) ? L : o[0], b = o.find((k) => k !== a);
    u.setXY(i, P[a] / scale + ox, P[b] / scale * 1.6 + oy);
  }
  return g;
}

export class Pier {
  constructor(envGlow) {
    this.group = new THREE.Group();
    const r = makeRng(17), parts = [], z0 = -1.45, z1 = 14.5, W = 2.3;
    const tone = (v = 1) => new THREE.Color().setHSL(0.075 + r() * 0.02, 0.20 + r() * 0.13, (0.40 + r() * 0.17) * v);
    for (let z = z0; z < z1;) {
      const w = 0.125 + r() * 0.03;
      parts.push(paint(place(plank(W + (r() - 0.5) * 0.09, 0.036, w, r), (r() - 0.5) * 0.03, DECK_Y - 0.018 + (r() - 0.5) * 0.006, z + w / 2, (r() - 0.5) * 0.012, (r() - 0.5) * 0.012, (r() - 0.5) * 0.006), tone()));
      z += w + 0.011;
    }
    for (const x of [-0.85, 0.85]) parts.push(paint(place(plank(0.11, 0.16, z1 - z0, r), x, DECK_Y - 0.12, (z0 + z1) / 2), tone(0.7)));
    this.posts = [];
    const post = (x, z, top, rad = 0.082) => {
      const h = top + 2.6, g = cyl(rad * 0.93, rad, h, 12); const u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * h / 1.3 + z, u.getX(i) * 1.1);
      parts.push(paint(place(g, x, top - h / 2, z, 0, r() * 6, 0), tone(0.8), (c, X, Y) => { if (Y < 0.24) c.multiplyScalar(0.42); }));
      this.posts.push({ x, z, top });
    };
    const zs = [-1.28, 1.25, 3.8, 6.4, 9, 11.6];
    zs.forEach((z, i) => { for (const s of [-1, 1]) post(s * (W / 2 + 0.05), z, DECK_Y + (i === 0 ? (s < 0 ? 0.66 : 0.62) : 0.52)); });
    // corda fra i pali (non davanti: lì si pesca)
    for (const s of [-1, 1]) for (let i = 0; i < zs.length - 1; i++) {
      const a = new THREE.Vector3(s * (W / 2 + 0.05), DECK_Y + 0.4, zs[i]), b = a.clone().setZ(zs[i + 1]), m = a.clone().lerp(b, 0.5); m.y -= 0.2;
      parts.push(paint(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 16, 0.016, 6), '#b79b6c'));
      for (const z of [zs[i], zs[i + 1]]) parts.push(paint(place(new THREE.TorusGeometry(0.09, 0.017, 6, 14), a.x, DECK_Y + 0.4, z, Math.PI / 2, 0, 0), '#a78a5c'));
    }
    const mesh = new THREE.Mesh(merge(parts), woodMat()); mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);

    // lanterna sul palo di sinistra
    this.lanterns = [];
    this.lantern(-(W / 2 + 0.05), DECK_Y + 0.66, -1.28, envGlow);
    this.lantern((W / 2 + 0.05), DECK_Y + 0.52, 3.8, envGlow);
    this.group.add(this.tackle(r));
  }

  lantern(x, y, z, glow) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const metal = merge([
      paint(place(cyl(0.066, 0.075, 0.03, 8), 0, 0.015, 0), '#2d2a28'), paint(place(cyl(0.02, 0.085, 0.06, 8), 0, 0.235, 0), '#2d2a28'),
      paint(place(cyl(0.022, 0.022, 0.03, 8), 0, 0.27, 0), '#2d2a28'), paint(place(new THREE.TorusGeometry(0.03, 0.005, 6, 14), 0, 0.31, 0), '#2d2a28'),
      ...[0, 1, 2, 3].map((i) => paint(place(cyl(0.005, 0.005, 0.18, 5), Math.cos(i * 1.571 + 0.78) * 0.062, 0.12, Math.sin(i * 1.571 + 0.78) * 0.062), '#2d2a28')),
    ]);
    const m = new THREE.Mesh(metal, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.45 })); m.castShadow = true; g.add(m);
    const glass = new THREE.Mesh(cyl(0.05, 0.052, 0.17, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.55, 0.5) })); glass.position.y = 0.12; g.add(glass);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1.0, 0.5, 0.16), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    halo.scale.setScalar(0.95); halo.position.y = 0.12; g.add(halo);
    this.group.add(g); this.lanterns.push({ glass, halo });
  }

  tackle(r) { // cassetta e sgabello
    const p = [], c = (v) => new THREE.Color(v), g = new THREE.Group();
    const T = (geo, col) => p.push(paint(geo, c(col)));
    T(place(plank(0.4, 0.17, 0.23, r), 0.82, DECK_Y + 0.085, 0.28, 0, 0.35, 0), '#2f6a63');
    T(place(plank(0.42, 0.035, 0.25, r), 0.82, DECK_Y + 0.185, 0.28, 0, 0.35, 0), '#28564f');
    T(place(cyl(0.012, 0.012, 0.17, 6), 0.82, DECK_Y + 0.235, 0.28, 0, 0.35, Math.PI / 2), '#c8a24a');
    for (const s of [-1, 1]) T(place(box(0.03, 0.05, 0.012), 0.82 + s * 0.1 - 0.04, DECK_Y + 0.165, 0.28 - 0.122 - s * 0.035, 0, 0.35, 0), '#d2ab50');
    T(place(cyl(0.17, 0.16, 0.035, 20), -0.72, DECK_Y + 0.43, 1.7), '#8a5d3a');
    for (let i = 0; i < 3; i++) { const a = i * 2.094; T(place(cyl(0.016, 0.02, 0.44, 7), -0.72 + Math.cos(a) * 0.13, DECK_Y + 0.21, 1.7 + Math.sin(a) * 0.13, Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16), '#6f4a2e'); }
    const m = new THREE.Mesh(merge(p), woodMat({ roughness: 0.62 })); m.castShadow = m.receiveShadow = true; g.add(m);
    return g;
  }

  update(t) {
    this.lanterns.forEach((l, i) => {
      const f = 0.92 + 0.08 * Math.sin(t * 9 + i * 4) * Math.sin(t * 5.3 + i) + 0.03 * Math.sin(t * 23);
      l.halo.material.opacity = 0.55 * f; l.glass.material.color.setRGB(3.2 * f, 1.55 * f, 0.5 * f);
    });
  }
}

export { BUCKET };
export function buildBucket() {
  const g = new THREE.Group(), r = makeRng(5), p = []; g.position.set(BUCKET.x, DECK_Y, BUCKET.z);
  const n = 16, H = BUCKET.h, R0 = 0.155, R1 = BUCKET.r;
  for (let i = 0; i < n; i++) { // doghe
    const a = i / n * Math.PI * 2, q = plank(0.074, H, 0.017, r, 0.6), tilt = Math.atan2(R1 - R0, H), P = q.attributes.position;
    for (let k = 0; k < P.count; k++) P.setX(k, P.getX(k) * (0.82 + (P.getY(k) / H + 0.5) * 0.24));
    q.computeVertexNormals(); place(q, 0, 0, 0, tilt, 0, 0); place(q, 0, H / 2, (R0 + R1) / 2); place(q, 0, 0, 0, 0, a, 0);
    p.push(paint(q, new THREE.Color().setHSL(0.075 + r() * 0.015, 0.42, 0.38 + r() * 0.12)));
  }
  p.push(paint(place(cyl(R0, R0, 0.015, 20), 0, 0.02, 0), '#5a4028'));
  const wm = new THREE.Mesh(merge(p), woodMat()); wm.castShadow = wm.receiveShadow = true; g.add(wm);
  const m = [];
  for (const y of [0.07, 0.235]) { const rr = R0 + (R1 - R0) * (y / H) + 0.011; m.push(paint(cyl(rr + 0.003, rr, 0.026, 32, true).translate(0, y, 0), '#8f8a80')); }
  const arc = new THREE.TorusGeometry(R1 + 0.012, 0.006, 6, 24, Math.PI); m.push(paint(place(arc, 0, H - 0.03, 0, -1.1, 0.5, 0), '#8f8a80'));
  const mm = new THREE.Mesh(merge(m), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide })); mm.castShadow = true; g.add(mm);
  const w = new THREE.Mesh(new THREE.CircleGeometry(0.183, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#16343a', roughness: 0.06, metalness: 0.2 })); w.position.y = 0.235; g.add(w);
  return g;
}

export class Boat {
  constructor() {
    const g = this.group = new THREE.Group(), r = makeRng(3), p = [];
    const L = 3.5, n = 18, m = 10; // scafo: sezioni a U
    const pt = (i, j, off) => {
      const u = i / n * 2 - 1, taper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u < 0 ? 2.4 : 4.2)), 0.62), w = (0.60 - off) * taper + 0.012, a = (j / m - 0.5) * Math.PI;
      const sheer = 0.40 + 0.13 * u * u + (u < 0 ? 0.08 * u * u : 0), keel = -0.12 + 0.20 * Math.pow(Math.abs(u), 4) + off;
      const s = Math.sin(a), c = Math.cos(a);
      return [Math.sign(s) * Math.pow(Math.abs(s), 0.72) * w, sheer + (keel - sheer) * Math.pow(c, 0.62), u * L / 2 * (1 - off * 0.35)];
    };
    const shell = (off, flip, col, stripe) => {
      const pos = [], uv = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]; if (flip) q.reverse();
        for (const [a, b] of q) { pos.push(...pt(a, b, off)); uv.push(a / n * 1.6, b / m * 3.6); }
      }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.computeVertexNormals();
      p.push(paint(b, col, stripe));
    };
    shell(0, true, '#e7dfce', (c, x, y) => { if (y > 0.31) c.set('#a8392c'); else if (y < 0.06) c.set('#33505c'); });
    shell(0.03, false, '#9a6b43');
    for (let i = 0; i < n; i++) for (const j of [0, m]) { // bordo
      const a = new THREE.Vector3(...pt(i, j, 0.012)), b = new THREE.Vector3(...pt(i + 1, j, 0.012));
      p.push(paint(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.024, 6), '#7a4d2c'));
    }
    for (const [z, w] of [[-0.75, 0.92], [0.25, 1.1], [1.2, 0.98]]) p.push(paint(place(plank(w, 0.03, 0.24, r), 0, 0.25, z), '#a87a4e'));
    for (const s of [-1, 1]) { // remi
      p.push(paint(place(cyl(0.018, 0.018, 1.9, 8), s * 0.22, 0.40, 0.2, Math.PI / 2 - 0.03, s * 0.1, 0), '#c39a66'));
      p.push(paint(place(box(0.11, 0.02, 0.42), s * 0.13, 0.43, -0.9, 0, s * 0.1, 0), '#c39a66'));
    }
    const mesh = new THREE.Mesh(merge(p), woodMat({ side: THREE.DoubleSide, roughness: 0.7 })); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
    this.base = new THREE.Vector3(3.15, -0.02, -0.8); g.rotation.order = 'YXZ'; g.position.copy(this.base);
    this.rope = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#b79b6c', roughness: 0.9 }));
    this.holder = new THREE.Group(); this.holder.add(g, this.rope); this.update(0);
  }
  update(t) {
    const b = this.base, g = this.group;
    g.position.y = b.y + waveHeight(b.x, b.z, t) * 1.2;
    g.rotation.set(Math.sin(t * 0.8) * 0.014, 0.34 + Math.sin(t * 0.31) * 0.03, Math.sin(t * 1.05 + 1) * 0.03);
    if (!this.lastRope || t - this.lastRope > 0.05 || t < this.lastRope) {
      this.lastRope = t; g.updateMatrixWorld();
      const a = new THREE.Vector3(0, 0.6, -1.68).applyMatrix4(g.matrix), e = new THREE.Vector3(1.22, DECK_Y + 0.28, -1.28), m = a.clone().lerp(e, 0.5); m.y = Math.min(a.y, e.y) - 0.28;
      this.rope.geometry.dispose(); this.rope.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, e), 14, 0.014, 5);
    }
  }
}

export class Cabin {
  constructor(glow) {
    const g = this.group = new THREE.Group(), r = makeRng(2), p = [];
    const y = heightAt(CABIN.x, CABIN.z); g.position.set(CABIN.x, y + 0.2, CABIN.z); g.rotation.y = CABIN.ry;
    const W = 8.4, D = 6, H = 3.1;
    for (let i = 0; i < 11; i++) { // tronchi
      const yy = 0.15 + i * 0.29;
      for (const s of [-1, 1]) {
        p.push(paint(place(cyl(0.155, 0.155, W + 0.6, 7), 0, yy, s * D / 2, 0, 0, Math.PI / 2), new THREE.Color().setHSL(0.065, 0.42, 0.21 + r() * 0.06)));
        p.push(paint(place(cyl(0.155, 0.155, D + 0.6, 7), s * W / 2, yy + 0.14, 0, Math.PI / 2, 0, 0), new THREE.Color().setHSL(0.065, 0.42, 0.21 + r() * 0.06)));
      }
    }
    const roof = (s) => { for (let i = 0; i < 9; i++) p.push(paint(place(box(W + 1.8, 0.1, 0.62), 0, H + 2.42 - i * 0.29, s * (0.2 + i * 0.5), s * 0.52, 0, 0), new THREE.Color().setHSL(0.02, 0.30, 0.20 + r() * 0.05))); };
    roof(1); roof(-1);
    for (const s of [-1, 1]) { const gable = new THREE.BufferGeometry(); gable.setAttribute('position', new THREE.Float32BufferAttribute([s * W / 2, H, -D / 2, s * W / 2, H, D / 2, s * W / 2, H + 2.3, 0], 3)); gable.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); gable.computeVertexNormals(); p.push(paint(gable, '#6b4a30')); }
    p.push(paint(place(box(0.95, 3.6, 0.95), 2.5, H + 1.7, -1.2), '#7d736c'), paint(place(box(1.15, 0.2, 1.15), 2.5, H + 3.5, -1.2), '#5e5650'));
    p.push(paint(place(box(W + 1, 0.22, 2.4), 0, 0.05, D / 2 + 1.2), '#80603f'), paint(place(box(1.15, 2.2, 0.12), 0, 1.25, D / 2 + 0.16), '#3f2a1b'));
    for (const x of [-4.4, -1.5, 1.5, 4.4]) p.push(paint(place(cyl(0.1, 0.1, 2.8, 6), x, 1.5, D / 2 + 2.2), '#6b4a30'));
    p.push(paint(place(box(W + 1.6, 0.12, 2.9), 0, 3.0, D / 2 + 1.35, 0.2, 0, 0), '#56352a'));
    g.add(new THREE.Mesh(merge(p), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    const win = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.7, 0.55) });
    const panes = []; for (const x of [-2.6, 2.6]) for (const a of [-0.36, 0.36]) for (const b of [-0.34, 0.34]) panes.push(place(new THREE.PlaneGeometry(0.62, 0.58), x + a, 1.75 + b, D / 2 + 0.18));
    g.add(new THREE.Mesh(merge(panes), win));
    for (const x of [-2.6, 2.6]) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1, 0.48, 0.14), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5, fog: false })); h.scale.setScalar(5.5); h.position.set(x, 1.75, D / 2 + 0.6); g.add(h); }
    // fumo dal camino
    this.smoke = []; const sm = new THREE.SpriteMaterial({ map: glow, color: '#d9c7c4', transparent: true, depthWrite: false, opacity: 0.2, fog: false });
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(sm.clone()); g.add(s); this.smoke.push(s); }
  }
  update(t) {
    this.smoke.forEach((s, i) => { const k = ((t * 0.045 + i / this.smoke.length) % 1); s.position.set(2.5 + k * k * 7 + Math.sin(t * 0.4 + i) * 0.5 * k, 6.8 + k * 11, -1.2); s.scale.setScalar(1.3 + k * 6.5); s.material.opacity = 0.30 * Math.sin(Math.PI * Math.min(1, k * 1.05)) * (1 - k * 0.5); });
  }
}
