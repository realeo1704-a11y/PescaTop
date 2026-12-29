// Canna da pesca: fisica della punta (molla) + modello che si piega + mulinello.
import * as THREE from 'three';
import { KINDS } from './tackle.js';
import { paint, place, merge, cyl, box } from '../world/geo.js';
import { canvasTexture } from '../world/props.js';
import { makeRng } from '../core/noise.js';

const F = new THREE.Vector3(0, 0, -1), T = new THREE.Vector3(), U = new THREE.Vector3();

const corkTexture = () => { const t = canvasTexture(256, 128, (c, w, h) => { const r = makeRng(4); c.fillStyle = '#d3a874'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = ['#8a5a34', '#b98a58', '#e6c697', '#6c4326'][Math.floor(r() * 4)]; c.globalAlpha = 0.25 + r() * 0.5; c.beginPath(); c.ellipse(r() * w, r() * h, 0.6 + r() * 3, 0.4 + r() * 1.3, r() * 3, 0, 7); c.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2); return t; };

// Solo matematica: usata anche dai test senza grafica.
export class RodPhysics {
  // k: la punta di una canna lunga corre di più. Serve a giudicare i gesti allo stesso modo con ogni canna
  set kind(v) { if (v === this.kd) return; this.kd = v; this.k = 2.15 / v.len; this.prevRigid = null; this.off?.set(0, 0, 0); this.vel?.set(0, 0, 0); }
  get kind() { return this.kd; }
  constructor() {
    this.kind = KINDS.spinning;
    this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion();
    this.dir = new THREE.Vector3(0, 0, -1);
    this.rigid = new THREE.Vector3(); this.prevRigid = null; this.rigidVel = new THREE.Vector3();
    this.off = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.tip = new THREE.Vector3(); this.tipVel = new THREE.Vector3();
  }
  step(dt, pos, quat, pull) { // pull: forza della lenza sulla punta (N)
    this.pos.copy(pos); this.quat.copy(quat); this.dir.copy(F).applyQuaternion(quat);
    this.rigid.copy(this.dir).multiplyScalar(this.kd.len).add(pos);
    if (!this.prevRigid) this.prevRigid = this.rigid.clone();
    T.copy(this.rigid).sub(this.prevRigid).divideScalar(dt); this.prevRigid.copy(this.rigid);
    if (T.length() > 60) T.set(0, 0, 0); // teletrasporto del controller
    const acc = U.copy(T).sub(this.rigidVel); this.rigidVel.copy(T);
    // punta come massa su molla, nel riferimento della mano
    const w = this.kd.bend, c = 2 * 0.32 * w, m = 0.074;
    this.vel.sub(acc); // inerzia
    this.vel.addScaledVector(this.off, -w * w * dt).addScaledVector(this.vel, -Math.min(0.9, c * dt)).addScaledVector(pull, dt / m);
    this.off.addScaledVector(this.vel, dt);
    this.off.addScaledVector(this.dir, -this.off.dot(this.dir));
    this.vel.addScaledVector(this.dir, -this.vel.dot(this.dir));
    const L = this.off.length(), max = this.kd.max; if (L > max) this.off.multiplyScalar(max / L);
    const old = this.tip.clone(); this.pointAt(1, this.tip);
    this.tipVel.copy(this.tip).sub(old).divideScalar(dt);
  }
  // Punto lungo la canna piegata: s = 0 mano, 1 punta.
  pointAt(s, out) {
    const k = Math.pow(Math.max(0, s), 2.25), o2 = this.off.lengthSq();
    return out.copy(this.dir).multiplyScalar(this.kd.len * s - 0.5 * o2 / this.kd.len * Math.pow(Math.max(0, s), 3)).addScaledVector(this.off, k).add(this.pos);
  }
}

const SEG = 26, SIDES = 8;

export class RodView {
  constructor() {
    this.group = new THREE.Group(); // coordinate mondo
    this.fixed = new THREE.Group(); this.group.add(this.fixed); // manico e mulinello, solidali alla mano
    this.metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.32 }); this.buildBlank(); this.dress(['#5a1a16', '#2c0f12', '#caa04a', '#2a2f36', '#cfa64e'], KINDS.spinning);
    this.inv = new THREE.Quaternion(); this.lo = new THREE.Vector3(); this.p = new THREE.Vector3();
  }
  // cambia canna: look = colori della serie, kind = tipo (spinning, mosca, fondo…)
  dress(look, kind = this.kind) {
    this.look = look; this.kind = kind; for (const c of [...this.fixed.children]) { this.fixed.remove(c); c.traverse((o) => o.geometry?.dispose()); }
    this.buildHandle(); this.buildReel(); this.tint(); this.guides.count = kind.guides; const g0 = (kind.fore + 0.16) / kind.len;
    this.at = Array.from({ length: kind.guides }, (_, i) => 1 - (1 - g0) * Math.pow(1 - i / (kind.guides - 1), 1.35)); this.guidePts = this.at.map(() => new THREE.Vector3());
  }
  tint() { const col = this.blankGeo.attributes.color, c = new THREE.Color(), e = new THREE.Color(this.look[1]); for (let i = 0; i <= SEG; i++) { c.set(this.look[0]).lerp(e, i / SEG); if (i % 4 === 1 && i > 2) c.set(this.look[2]); for (let j = 0; j < SIDES; j++) col.setXYZ(i * SIDES + j, c.r, c.g, c.b); } col.needsUpdate = true; }
  buildHandle() {
    const K = this.kind, fly = K.reel === 'mosca', B = K.butt, f = K.fore, mesh = (g, m) => { const q = new THREE.Mesh(g, m); q.castShadow = true; this.fixed.add(q); return q; }, lathe = (P) => new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, -y)), 18).rotateX(-Math.PI / 2);
    this.mats ||= { cork: new THREE.MeshStandardMaterial({ map: corkTexture(), roughness: 0.85, side: THREE.DoubleSide }), foam: new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.96, side: THREE.DoubleSide }) }; const grip = K.foam ? this.mats.foam : this.mats.cork, [dark, gold] = ['#23262b', this.look[4]];
    if (fly) { // impugnatura di sughero sagomata, davanti al mulinello
      mesh(lathe([[0.0085, 0.052], [0.0125, 0.048], [0.0142, 0.030], [0.0122, -0.010], [0.0118, -0.045], [0.0132, -0.085], [0.0120, -0.112], [0.0068, -f], [0.004, -f - 0.004]]), grip);
      mesh(merge([paint(place(cyl(0.0098, 0.0098, 0.112, 18), 0, 0, 0.106, Math.PI / 2, 0, 0), '#6a3f22', (c, x, y, z) => c.multiplyScalar(0.8 + 0.35 * Math.sin(z * 190 + Math.sin(x * 400)))), ...[0.056, 0.092, 0.152].map((z) => paint(place(cyl(0.0112, 0.0112, 0.007, 18), 0, 0, z, Math.PI / 2, 0, 0), gold)), paint(place(cyl(0.0125, 0.0115, 0.012, 18), 0, 0, B - 0.004, Math.PI / 2, 0, 0), dark)]), this.metal); return;
    }
    const rear = [[0, B], [0.0135, B], [0.0165, B - 0.008], [0.0165, B - 0.038], [0.0135, B - 0.05]]; if (B > 0.38) rear.push([0.0104, B - 0.075], [0.0104, 0.20]); mesh(lathe([...rear, [0.0125, 0.16], [0.0138, 0.05], [0.0145, 0.0], [0.0135, -0.05], [0.0115, -0.062]]), grip);
    const z = (q) => 0.142 + (f - 0.132) * q; mesh(new THREE.LatheGeometry([[0.011, z(0)], [0.0135, z(0.05)], [0.0132, z(0.45)], [0.0105, z(0.92)], [0.007, z(1)]].map(([x, y]) => new THREE.Vector2(x, y)), 18).rotateX(-Math.PI / 2), grip);
    mesh(merge([paint(place(cyl(0.0115, 0.0115, 0.088, 16), 0, 0, -0.103, Math.PI / 2, 0, 0), dark), paint(place(cyl(0.0135, 0.0135, 0.01, 16), 0, 0, -0.064, Math.PI / 2, 0, 0), gold), paint(place(cyl(0.0135, 0.0135, 0.01, 16), 0, 0, -0.141, Math.PI / 2, 0, 0), gold), paint(place(cyl(0.017, 0.0165, 0.012, 16), 0, 0, B + 0.004, Math.PI / 2, 0, 0), dark)]), this.metal);
  }
  buildReel() {
    const G = this.reel = new THREE.Group(), k = this.kind, dark = this.look[3], gold = this.look[4], steel = '#aeb4ba', S = (a = 16, b = 12) => new THREE.SphereGeometry(1, a, b), add = (p, g) => { const m = new THREE.Mesh(g, this.metal); m.castShadow = true; p.add(m); return m; }; this.fixed.add(G);
    this.rotor = new THREE.Group(); this.crank = new THREE.Group(); this.drum = null; G.add(this.rotor, this.crank); const X = Math.PI / 2, line = '#e8e2c8';
    const knob = (r, l, x, y) => { this.knob = new THREE.Mesh(paint(merge([place(cyl(r, r * 0.82, l, 14), 0, 0, 0, 0, 0, X), place(S(12, 8), -l / 2, 0, 0, 0, 0, 0, r * 0.6, r, r)]), '#3a1f16'), this.knobMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })); this.knob.position.set(x, y, 0); this.crank.add(this.knob); };
    if (k.reel === 'mosca') { // bobina larga e forata: la manovella sta sul bordo della bobina
      const { y: Y, z: Z, r } = k.c; this.cx = -0.012; this.crank.position.set(this.cx, Y, Z); this.rotor.position.set(0, Y + 0.02, Z - 0.03); const holes = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; holes.push(paint(place(cyl(i % 2 ? 0.0052 : 0.0068, i % 2 ? 0.0052 : 0.0068, 0.0052, 12), 0, Math.cos(a) * (i % 2 ? 0.018 : 0.029), Math.sin(a) * (i % 2 ? 0.018 : 0.029), 0, 0, X), '#0c0d0f')); }
      add(G, merge([paint(place(box(0.010, 0.013, 0.058), 0, -0.0165, Z), dark), paint(place(new THREE.TorusGeometry(0.0415, 0.0026, 10, 44), 0.0125, Y, Z, 0, X, 0), gold), paint(place(cyl(0.041, 0.041, 0.003, 40), 0.0135, Y, Z, 0, 0, X), dark), paint(place(cyl(0.012, 0.012, 0.010, 20), 0.018, Y, Z, 0, 0, X), gold), ...[0.2, 2.3, 4.4].map((a) => paint(place(cyl(0.002, 0.002, 0.026, 8), 0, Y + Math.cos(a) * 0.041, Z + Math.sin(a) * 0.041, 0, 0, X), gold))]));
      add(this.crank, merge([paint(place(cyl(0.0385, 0.0385, 0.0035, 40), 0, 0, 0, 0, 0, X), dark), paint(place(cyl(0.031, 0.031, 0.022, 36), 0.012, 0, 0, 0, 0, X), '#d9ea4a'), paint(place(new THREE.TorusGeometry(0.0385, 0.0018, 8, 44), -0.001, 0, 0, 0, X, 0), gold), paint(place(cyl(0.007, 0.007, 0.007, 16), -0.004, 0, 0, 0, 0, X), gold), ...holes])); knob(0.0062, 0.018, -0.013, r);
    } else if (k.reel === 'rotante') { // tamburo di traverso, fra due spalle di metallo
      const { y: Y, z: Z, r } = k.c; this.cx = -0.040; this.crank.position.set(this.cx, Y, Z); this.rotor.position.set(0, Y + 0.02, Z - 0.03); const side = (x) => [paint(place(cyl(0.034, 0.034, 0.010, 34), x, Y, Z, 0, 0, X), dark), paint(place(new THREE.TorusGeometry(0.034, 0.0022, 8, 40), x, Y, Z, 0, X, 0), gold)];
      add(G, merge([paint(place(box(0.013, 0.010, 0.070), 0, -0.0165, Z), dark), ...side(-0.031), ...side(0.031), ...[0.5, 1.9, 3.6, 5.2].map((a) => paint(place(cyl(0.0026, 0.0026, 0.062, 8), 0, Y + Math.cos(a) * 0.031, Z + Math.sin(a) * 0.031, 0, 0, X), steel)), paint(place(cyl(0.013, 0.015, 0.012, 20), 0.040, Y, Z, 0, 0, X), gold)]));
      this.drum = new THREE.Group(); this.drum.position.set(0, Y, Z); G.add(this.drum); add(this.drum, merge([paint(place(cyl(0.0235, 0.0235, 0.050, 28), 0, 0, 0, 0, 0, X), '#7ac4d8', (c, x) => c.multiplyScalar(0.82 + 0.25 * Math.sin(x * 900))), paint(place(cyl(0.028, 0.028, 0.003, 28), 0.0245, 0, 0, 0, 0, X), gold), paint(place(cyl(0.028, 0.028, 0.003, 28), -0.0245, 0, 0, 0, 0, X), gold)]));
      const star = []; for (let i = 0; i < 5; i++) star.push(paint(place(box(0.0035, 0.020, 0.005), 0.0015, Math.cos(i * 1.2566) * 0.010, Math.sin(i * 1.2566) * 0.010, i * 1.2566, 0, 0), gold)); add(this.crank, merge([...star, paint(place(cyl(0.006, 0.006, 0.020, 14), 0, 0, 0, 0, 0, X), steel), paint(place(box(0.0045, r + 0.026, 0.012), -0.009, r / 2 - 0.006, 0), steel), paint(place(cyl(0.0035, 0.0035, 0.018, 8), -0.018, r, 0, 0, 0, X), steel)])); knob(0.0115, 0.028, -0.034, r);
    } else {
      const s = k.size, Z = k.c.z, Y = -0.105; G.scale.setScalar(s); G.position.set(0, -0.0145 * (1 - s), Z * (1 - s)); this.cx = -0.034; this.crank.position.set(this.cx, Y, Z);
      add(G, merge([paint(place(box(0.011, 0.06, 0.016), 0, -0.043, Z), dark), paint(place(box(0.012, 0.007, 0.062), 0, -0.0145, Z), dark), paint(place(S(), 0, Y, Z + 0.006, 0, 0, 0, 0.021, 0.028, 0.034), dark), paint(place(cyl(0.017, 0.017, 0.044, 18), 0, Y, Z, 0, 0, X), dark), paint(place(cyl(0.0125, 0.0125, 0.048, 18), 0, Y, Z, 0, 0, X), gold)]));
      this.rotor.position.set(0, Y + 0.004, Z - 0.036); // rotore e archetto girano attorno all'asse della canna
      add(this.rotor, merge([paint(place(cyl(0.0245, 0.019, 0.02, 22), 0, 0, 0, -X, 0, 0), dark), paint(place(box(0.008, 0.01, 0.036), 0.0265, 0, -0.018), dark), paint(place(box(0.008, 0.01, 0.036), -0.0265, 0, -0.018), dark), paint(place(new THREE.TorusGeometry(0.0285, 0.0013, 6, 24, Math.PI), 0, 0, -0.036, -0.55, 0, 0), steel)]));
      add(this.rotor, merge([paint(place(cyl(0.0175, 0.0175, 0.028, 22), 0, 0, -0.022, X, 0, 0), line), paint(place(cyl(0.0225, 0.0225, 0.004, 22), 0, 0, -0.037, X, 0, 0), gold), paint(place(cyl(0.012, 0.016, 0.01, 18), 0, 0, -0.044, -X, 0, 0), dark)]));
      const R = 0.058; add(this.crank, merge([paint(place(cyl(0.0045, 0.0045, 0.026, 10), 0.004, 0, 0, 0, 0, X), steel), paint(place(cyl(0.0085, 0.0085, 0.008, 14), -0.008, 0, 0, 0, 0, X), gold), paint(place(box(0.004, R + 0.006, 0.0095), -0.012, R / 2, 0), steel), paint(place(cyl(0.003, 0.003, 0.02, 8), -0.02, R, 0, 0, 0, X), steel)])); knob(0.0085, 0.022, -0.038, R);
    }
  }
  buildBlank() {
    const g = this.blankGeo = new THREE.BufferGeometry(), n = (SEG + 1) * SIDES;
    this.bp = new Float32Array(n * 3); this.bn = new Float32Array(n * 3); const idx = [];
    for (let i = 0; i < SEG; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES; idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
    g.setAttribute('position', new THREE.BufferAttribute(this.bp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.bn, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(idx);
    this.blank = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.15 })); this.blank.frustumCulled = false; this.blank.castShadow = true; this.group.add(this.blank);
    const gg = merge([paint(new THREE.TorusGeometry(1, 0.16, 7, 18), '#d9dde0'), paint(place(cyl(0.12, 0.12, 0.9, 5), 0, 1.35, 0), '#8a8f94')]);
    this.guides = new THREE.InstancedMesh(gg, this.metal, 12); this.guides.frustumCulled = false; this.guides.castShadow = true; this.group.add(this.guides);
  }
  update(ph, crankAngle, mirror = 1) {
    this.crank.scale.x = mirror; this.crank.position.x = this.cx * mirror; const K = this.kind, s0 = (K.fore - 0.006) / K.len, [r0, r1] = K.r;
    this.fixed.position.copy(ph.pos); this.fixed.quaternion.copy(ph.quat);
    this.crank.rotation.x = crankAngle; this.knob.rotation.x = -crankAngle; if (this.drum) this.drum.rotation.x = crankAngle * 3.1; else this.rotor.rotation.z = crankAngle * 4.6;
    const Y = new THREE.Vector3(0, 1, 0).applyQuaternion(ph.quat);
    const p = this.p, q = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(), rt = new THREE.Vector3(), m = new THREE.Matrix4();
    const frame = (s) => { ph.pointAt(s, p); ph.pointAt(s + 0.01, q); d.copy(q).sub(p).normalize(); rt.crossVectors(d, Y).normalize(); up.crossVectors(rt, d); };
    for (let i = 0; i <= SEG; i++) {
      const s = s0 + i / SEG * (1 - s0), r = r0 * (1 - s) + r1 + (i % 4 === 1 && i > 2 ? 0.0006 : 0); frame(s);
      for (let j = 0; j < SIDES; j++) {
        const a = j / SIDES * Math.PI * 2, c = Math.cos(a), b = Math.sin(a), o = (i * SIDES + j) * 3;
        for (let k = 0; k < 3; k++) { const v = rt.getComponent(k) * c + up.getComponent(k) * b; this.bn[o + k] = v; this.bp[o + k] = p.getComponent(k) + v * r; }
      }
    }
    this.blankGeo.attributes.position.needsUpdate = this.blankGeo.attributes.normal.needsUpdate = true;
    this.at.forEach((s, i) => {
      frame(s); const R = (0.0125 * (1 - s * 0.78) + 0.0015) * K.ring, drop = R * 1.7 + 0.004 * (1 - s);
      this.guidePts[i].copy(p).addScaledVector(up, -drop);
      m.makeBasis(rt.clone().multiplyScalar(R), up.clone().multiplyScalar(R), d.clone().multiplyScalar(-R)).setPosition(this.guidePts[i]); this.guides.setMatrixAt(i, m);
    });
    this.guides.instanceMatrix.needsUpdate = true;
  }
  spoolPoint(out) { return this.rotor.getWorldPosition(out); }
}

// Lenza: nastro sempre rivolto all'occhio, con spessore minimo in pixel perché resti visibile da lontano.
export class LineView {
  constructor(n = 46, w = 0.0007, px = 1) { // w: mezza larghezza in metri, px: larghezza minima sullo schermo
    this.n = n; const g = this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 6); this.nxt = new Float32Array(n * 6); const side = new Float32Array(n * 2), idx = [];
    for (let i = 0; i < n; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(this.nxt, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
    this.color = new THREE.Color(0.95, 0.92, 0.82);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { uColor: { value: this.color }, uPx: { value: px / 1000 }, uW: { value: w } },
      vertexShader: `attribute vec3 aDir; attribute float aSide; uniform float uPx, uW; varying float vK; void main(){ vec4 v = viewMatrix*vec4(position,1.); vec3 d = mat3(viewMatrix)*aDir;
        vec3 s = normalize(cross(d, v.xyz)); float w = max(uW, -v.z*uPx/projectionMatrix[1][1]); vK = clamp(uW*1.57/w,.62,1.); v.xyz += s*aSide*w; gl_Position = projectionMatrix*v; }`,
      fragmentShader: `uniform vec3 uColor; varying float vK; void main(){ gl_FragColor = vec4(uColor, vK);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.pts = Array.from({ length: n }, () => new THREE.Vector3());
  }
  // guide della canna + curva libera fino all'esca, con pancia proporzionale al filo lento
  // curva qualunque: lista di punti già pronti
  curve(fn, col) { for (let i = 0; i < this.n; i++) fn(i / (this.n - 1), this.pts[i]); this.flush(); if (col) this.color.setRGB(...col); }
  update(spool, guides, tip, end, sag, tension) {
    const P = this.pts, g = guides.length + 1; P[0].copy(spool); guides.forEach((v, i) => P[i + 1].copy(v));
    const m = this.n - g; const dx = Math.hypot(end.x - tip.x, end.z - tip.z);
    for (let i = 0; i < m; i++) {
      const t = (i + 1) / m, p = P[g + i]; p.copy(guides[guides.length - 1]).lerp(end, t);
      p.y -= sag * 4 * t * (1 - t); const floor = 0.012; if (p.y < floor && dx > 1.2 && end.y < 0.6) p.y = floor;
    }
    this.flush(); const k = Math.min(1, Math.max(0, (tension - 0.55) / 0.4)); this.color.setRGB(0.95 + k * 1.2, 0.92 - k * 0.72, 0.82 - k * 0.72);
  }
  flush() {
    const P = this.pts;
    for (let i = 0; i < this.n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(this.n - 1, i + 1)], p = P[i];
      for (let k = 0; k < 2; k++) { const o = (i * 2 + k) * 3; this.pos[o] = p.x; this.pos[o + 1] = p.y; this.pos[o + 2] = p.z; this.nxt[o] = b.x - a.x; this.nxt[o + 1] = b.y - a.y; this.nxt[o + 2] = b.z - a.z; }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.aDir.needsUpdate = true;
  }
}
