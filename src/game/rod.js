// Canna da pesca: fisica della punta (molla) + modello che si piega + mulinello.
import * as THREE from 'three';
import { ROD, LINE } from '../core/config.js';
import { paint, place, merge, cyl, box } from '../world/geo.js';
import { canvasTexture } from '../world/props.js';
import { makeRng } from '../core/noise.js';

const F = new THREE.Vector3(0, 0, -1), T = new THREE.Vector3(), U = new THREE.Vector3();

// Solo matematica: usata anche dai test senza grafica.
export class RodPhysics {
  constructor() {
    this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion();
    this.dir = new THREE.Vector3(0, 0, -1);
    this.rigid = new THREE.Vector3(); this.prevRigid = null; this.rigidVel = new THREE.Vector3();
    this.off = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.tip = new THREE.Vector3(); this.tipVel = new THREE.Vector3();
  }
  step(dt, pos, quat, pull) { // pull: forza della lenza sulla punta (N)
    this.pos.copy(pos); this.quat.copy(quat); this.dir.copy(F).applyQuaternion(quat);
    this.rigid.copy(this.dir).multiplyScalar(ROD.length).add(pos);
    if (!this.prevRigid) this.prevRigid = this.rigid.clone();
    T.copy(this.rigid).sub(this.prevRigid).divideScalar(dt); this.prevRigid.copy(this.rigid);
    if (T.length() > 60) T.set(0, 0, 0); // teletrasporto del controller
    const acc = U.copy(T).sub(this.rigidVel); this.rigidVel.copy(T);
    // punta come massa su molla, nel riferimento della mano
    const w = 25, c = 2 * 0.32 * w, m = 0.074;
    this.vel.sub(acc); // inerzia
    this.vel.addScaledVector(this.off, -w * w * dt).addScaledVector(this.vel, -Math.min(0.9, c * dt)).addScaledVector(pull, dt / m);
    this.off.addScaledVector(this.vel, dt);
    this.off.addScaledVector(this.dir, -this.off.dot(this.dir));
    this.vel.addScaledVector(this.dir, -this.vel.dot(this.dir));
    const L = this.off.length(), max = 1.25; if (L > max) this.off.multiplyScalar(max / L);
    const old = this.tip.clone(); this.pointAt(1, this.tip);
    this.tipVel.copy(this.tip).sub(old).divideScalar(dt);
  }
  // Punto lungo la canna piegata: s = 0 mano, 1 punta.
  pointAt(s, out) {
    const k = Math.pow(Math.max(0, s), 2.25), o2 = this.off.lengthSq();
    return out.copy(this.dir).multiplyScalar(ROD.length * s - 0.5 * o2 / ROD.length * Math.pow(Math.max(0, s), 3)).addScaledVector(this.off, k).add(this.pos);
  }
}

const GUIDES = [0.24, 0.42, 0.57, 0.69, 0.79, 0.875, 0.945, 1.0];
const SEG = 26, SIDES = 8;

export class RodView {
  constructor() {
    this.group = new THREE.Group(); // coordinate mondo
    this.fixed = new THREE.Group(); this.group.add(this.fixed); // manico e mulinello, solidali alla mano
    this.look = ['#5a1a16', '#2c0f12', '#caa04a', '#2a2f36', '#cfa64e']; this.buildHandle(); this.buildReel(); this.buildBlank();
    this.inv = new THREE.Quaternion(); this.lo = new THREE.Vector3(); this.p = new THREE.Vector3();
  }
  buildHandle() {
    const cork = canvasTexture(256, 128, (c, w, h) => {
      const r = makeRng(4); c.fillStyle = '#d3a874'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { c.fillStyle = ['#8a5a34', '#b98a58', '#e6c697', '#6c4326'][Math.floor(r() * 4)]; c.globalAlpha = 0.25 + r() * 0.5; c.beginPath(); c.ellipse(r() * w, r() * h, 0.6 + r() * 3, 0.4 + r() * 1.3, r() * 3, 0, 7); c.fill(); }
    });
    cork.wrapS = cork.wrapT = THREE.RepeatWrapping; cork.repeat.set(1, 2);
    const prof = [[0, 0.3], [0.0135, 0.3], [0.0165, 0.292], [0.0165, 0.262], [0.0135, 0.25], [0.0125, 0.16], [0.0138, 0.05], [0.0145, 0.0], [0.0135, -0.05], [0.0115, -0.062]];
    const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, -y)), 18).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: cork, roughness: 0.85, side: THREE.DoubleSide })); m.castShadow = true; this.fixed.add(m);
    const fore = new THREE.LatheGeometry([[0.011, 0.142], [0.0135, 0.148], [0.0132, 0.2], [0.0105, 0.262], [0.007, 0.272]].map(([x, y]) => new THREE.Vector2(x, y)), 18).rotateX(-Math.PI / 2);
    const m2 = new THREE.Mesh(fore, m.material); m2.castShadow = true; this.fixed.add(m2);
    const seat = merge([
      paint(place(cyl(0.0115, 0.0115, 0.088, 16), 0, 0, -0.103, Math.PI / 2, 0, 0), '#23262b'),
      paint(place(cyl(0.0135, 0.0135, 0.01, 16), 0, 0, -0.064, Math.PI / 2, 0, 0), '#c9a24b'), paint(place(cyl(0.0135, 0.0135, 0.01, 16), 0, 0, -0.141, Math.PI / 2, 0, 0), '#c9a24b'),
      paint(place(cyl(0.017, 0.0165, 0.012, 16), 0, 0, 0.304, Math.PI / 2, 0, 0), '#23262b'),
    ]);
    this.metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.32 });
    const m3 = new THREE.Mesh(seat, this.metal); m3.castShadow = true; this.fixed.add(m3);
  }
  // cambia canna: colori del fusto, delle legature e del mulinello
  dress(look) { this.look = look; this.fixed.remove(this.reel); this.reel.traverse((o) => o.geometry?.dispose()); this.buildReel(); this.tint(); }
  tint() { const col = this.blankGeo.attributes.color, c = new THREE.Color(), e = new THREE.Color(this.look[1]); for (let i = 0; i <= SEG; i++) { c.set(this.look[0]).lerp(e, i / SEG); if (i % 4 === 1 && i > 2) c.set(this.look[2]); for (let j = 0; j < SIDES; j++) col.setXYZ(i * SIDES + j, c.r, c.g, c.b); } col.needsUpdate = true; }
  buildReel() {
    const G = this.reel = new THREE.Group(); this.fixed.add(G); const Y = ROD.reelY, Z = ROD.reelZ, dark = this.look[3], gold = this.look[4], steel = '#aeb4ba';
    const S = (a = 16, b = 12) => new THREE.SphereGeometry(1, a, b);
    const body = merge([
      paint(place(box(0.011, 0.06, 0.016), 0, -0.043, Z), dark), paint(place(box(0.012, 0.007, 0.062), 0, -0.0145, Z), dark),
      paint(place(S(), 0, Y, Z + 0.006, 0, 0, 0, 0.021, 0.028, 0.034), dark),
      paint(place(cyl(0.017, 0.017, 0.044, 18), 0, Y, Z, 0, 0, Math.PI / 2), dark),
      paint(place(cyl(0.0125, 0.0125, 0.048, 18), 0, Y, Z, 0, 0, Math.PI / 2), gold),
    ]);
    const b = new THREE.Mesh(body, this.metal); b.castShadow = true; G.add(b);
    // rotore + archetto (gira attorno all'asse della canna)
    this.rotor = new THREE.Group(); this.rotor.position.set(0, Y + 0.004, Z - 0.036); G.add(this.rotor);
    const rot = merge([
      paint(place(cyl(0.0245, 0.019, 0.02, 22), 0, 0, 0, -Math.PI / 2, 0, 0), dark),
      paint(place(box(0.008, 0.01, 0.036), 0.0265, 0, -0.018), dark), paint(place(box(0.008, 0.01, 0.036), -0.0265, 0, -0.018), dark),
      paint(place(new THREE.TorusGeometry(0.0285, 0.0013, 6, 24, Math.PI), 0, 0, -0.036, -0.55, 0, 0), steel),
    ]);
    this.rotor.add(new THREE.Mesh(rot, this.metal));
    this.spool = new THREE.Mesh(merge([
      paint(place(cyl(0.0175, 0.0175, 0.028, 22), 0, 0, -0.022, Math.PI / 2, 0, 0), '#e8e2c8'),
      paint(place(cyl(0.0225, 0.0225, 0.004, 22), 0, 0, -0.037, Math.PI / 2, 0, 0), gold), paint(place(cyl(0.012, 0.016, 0.01, 18), 0, 0, -0.044, -Math.PI / 2, 0, 0), dark),
    ]), this.metal);
    this.rotor.add(this.spool);
    // manovella (gira attorno a X)
    this.crank = new THREE.Group(); this.crank.position.set(-0.034, Y, Z); G.add(this.crank);
    const R = ROD.crankR;
    this.crank.add(new THREE.Mesh(merge([
      paint(place(cyl(0.0045, 0.0045, 0.026, 10), 0.004, 0, 0, 0, 0, Math.PI / 2), steel), paint(place(cyl(0.0085, 0.0085, 0.008, 14), -0.008, 0, 0, 0, 0, Math.PI / 2), gold),
      paint(place(box(0.004, R + 0.006, 0.0095), -0.012, R / 2, 0), steel), paint(place(cyl(0.003, 0.003, 0.02, 8), -0.02, R, 0, 0, 0, Math.PI / 2), steel),
    ]), this.metal));
    this.knob = new THREE.Mesh(paint(merge([place(cyl(0.0085, 0.007, 0.022, 14), 0, 0, 0, 0, 0, Math.PI / 2), place(S(12, 8), -0.011, 0, 0, 0, 0, 0, 0.005, 0.0085, 0.0085)]), '#3a1f16'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    this.knob.position.set(-0.038, R, 0); this.crank.add(this.knob);
  }
  buildBlank() {
    const g = this.blankGeo = new THREE.BufferGeometry(), n = (SEG + 1) * SIDES;
    this.bp = new Float32Array(n * 3); this.bn = new Float32Array(n * 3); const col = new Float32Array(n * 3), c = new THREE.Color(), idx = [];
    for (let i = 0; i <= SEG; i++) for (let j = 0; j < SIDES; j++) {
      const s = 0.12 + i / SEG * 0.88; c.set('#5a1a16').lerp(new THREE.Color('#2c0f12'), s); if (i % 4 === 1 && i > 2) c.set('#caa04a');
      col.set([c.r, c.g, c.b], (i * SIDES + j) * 3);
      if (i < SEG) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES; idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.bp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.bn, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    this.blank = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.15 })); this.blank.frustumCulled = false; this.blank.castShadow = true; this.group.add(this.blank);
    const gg = merge([paint(new THREE.TorusGeometry(1, 0.16, 7, 18), '#d9dde0'), paint(place(cyl(0.12, 0.12, 0.9, 5), 0, 1.35, 0), '#8a8f94')]);
    this.guides = new THREE.InstancedMesh(gg, this.metal, GUIDES.length); this.guides.frustumCulled = false; this.guides.castShadow = true; this.group.add(this.guides);
    this.guidePts = GUIDES.map(() => new THREE.Vector3());
  }
  update(ph, crankAngle, mirror = 1) {
    this.crank.scale.x = mirror; this.crank.position.x = -0.034 * mirror;
    this.fixed.position.copy(ph.pos); this.fixed.quaternion.copy(ph.quat);
    this.crank.rotation.x = crankAngle; this.knob.rotation.x = -crankAngle; this.rotor.rotation.z = crankAngle * 4.6;
    const X = new THREE.Vector3(1, 0, 0).applyQuaternion(ph.quat), Y = new THREE.Vector3(0, 1, 0).applyQuaternion(ph.quat);
    const p = this.p, q = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(), rt = new THREE.Vector3(), m = new THREE.Matrix4();
    const frame = (s) => { ph.pointAt(s, p); ph.pointAt(s + 0.01, q); d.copy(q).sub(p).normalize(); rt.crossVectors(d, Y).normalize(); up.crossVectors(rt, d); };
    for (let i = 0; i <= SEG; i++) {
      const s = 0.12 + i / SEG * 0.88, r = 0.0068 * (1 - s) + 0.0013 + (i % 4 === 1 && i > 2 ? 0.0006 : 0); frame(s);
      for (let j = 0; j < SIDES; j++) {
        const a = j / SIDES * Math.PI * 2, c = Math.cos(a), b = Math.sin(a), o = (i * SIDES + j) * 3;
        for (let k = 0; k < 3; k++) { const v = rt.getComponent(k) * c + up.getComponent(k) * b; this.bn[o + k] = v; this.bp[o + k] = p.getComponent(k) + v * r; }
      }
    }
    this.blankGeo.attributes.position.needsUpdate = this.blankGeo.attributes.normal.needsUpdate = true;
    GUIDES.forEach((s, i) => {
      frame(s); const R = 0.0125 * (1 - s * 0.78) + 0.0015, drop = R * 1.7 + 0.004 * (1 - s);
      this.guidePts[i].copy(p).addScaledVector(up, -drop);
      m.makeBasis(rt.clone().multiplyScalar(R), up.clone().multiplyScalar(R), d.clone().multiplyScalar(-R)).setPosition(this.guidePts[i]); this.guides.setMatrixAt(i, m);
    });
    this.guides.instanceMatrix.needsUpdate = true;
  }
  spoolPoint(out) { return this.rotor.getWorldPosition(out); }
}

// Lenza: nastro sempre rivolto all'occhio, con spessore minimo in pixel perché resti visibile da lontano.
export class LineView {
  constructor(n = 46) {
    this.n = n; const g = this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 6); this.nxt = new Float32Array(n * 6); const side = new Float32Array(n * 2), idx = [];
    for (let i = 0; i < n; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(this.nxt, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
    this.color = new THREE.Color(0.95, 0.92, 0.82);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { uColor: { value: this.color }, uPx: { value: 1 / 1000 } },
      vertexShader: `attribute vec3 aDir; attribute float aSide; uniform float uPx; varying float vK; void main(){ vec4 v = viewMatrix*vec4(position,1.); vec3 d = mat3(viewMatrix)*aDir;
        vec3 s = normalize(cross(d, v.xyz)); float w = max(.0007, -v.z*uPx/projectionMatrix[1][1]); vK = clamp(.0011/w,.62,1.); v.xyz += s*aSide*w; gl_Position = projectionMatrix*v; }`,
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
