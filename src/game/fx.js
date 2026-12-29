// Spruzzi: gocce istanziate + nebbiolina.
import * as THREE from 'three';
import { rand, clamp } from '../core/noise.js';

const N = 320, M = 26, UP = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3();
export class Fx {
  constructor(glow, water) {
    this.water = water; this.group = new THREE.Group(); this.o = new THREE.Object3D();
    this.d = Array.from({ length: N }, () => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), life: 0, s: 0 })); this.i = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.92, 0.78), transparent: true, opacity: 0.85 }), N);
    this.mesh.frustumCulled = false; this.group.add(this.mesh);
    this.mist = Array.from({ length: M }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1, 0.88, 0.8), transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; this.group.add(s); return { s, v: new THREE.Vector3(), life: 0, max: 1, size: 1 }; }); this.mi = 0;
  }
  drop(p, v, s, life = 2) { const d = this.d[this.i]; this.i = (this.i + 1) % N; d.p.copy(p); d.v.copy(v); d.s = s; d.life = life; }
  splash(pos, size) {
    const n = Math.round(14 + size * 60), v = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), r = rand(0.2, 1), up = rand(0.8, 2.0 + size * 2.4); v.set(Math.cos(a) * r * (0.5 + size * 1.3), up, Math.sin(a) * r * (0.5 + size * 1.3)); p.set(pos.x + Math.cos(a) * size * 0.16, 0.02, pos.z + Math.sin(a) * size * 0.16); this.drop(p, v, rand(0.004, 0.011 + size * 0.009)); }
    for (let i = 0; i < 1 + size * 5; i++) { const m = this.mist[this.mi]; this.mi = (this.mi + 1) % M; m.s.position.set(pos.x + rand(-0.2, 0.2) * size, 0.12 + rand(0, 0.2) * size, pos.z + rand(-0.2, 0.2) * size); m.v.set(rand(-0.3, 0.3), rand(0.5, 1.4) * size, rand(-0.3, 0.3)); m.life = m.max = rand(0.45, 0.85); m.size = 0.35 + size * 0.75; m.s.visible = true; }
    this.water.ripple(pos.x, pos.z, Math.min(1.6, 0.45 + size)); if (size > 0.5) this.pending = { x: pos.x, z: pos.z, t: 0.28, a: size * 0.7 };
  }
  // Coriandoli dorati per i record
  party(pos) {
    if (!this.paper) { this.paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.016, 0.026), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 110); this.paper.frustumCulled = false; this.group.add(this.paper); this.pp = Array.from({ length: 110 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), a: 0, w: 0, s: 0 })); }
    const C = ['#ffd34a', '#ffb01e', '#fff0b0', '#ff6a4a', '#4ac8ff', '#ffffff'].map((c) => new THREE.Color(c)); this.pp.forEach((q, i) => { const a = rand(0, 6.283), r = rand(0.3, 1.5); q.p.copy(pos); q.v.set(Math.cos(a) * r, rand(1.6, 3.6), Math.sin(a) * r); q.a = rand(0, 6); q.w = rand(4, 11); q.s = rand(0.7, 1.3); this.paper.setColorAt(i, C[i % C.length]); }); this.paper.instanceColor.needsUpdate = true; this.pt = 0; this.paper.visible = true;
  }
  drip(pos) { this.drop(pos, new THREE.Vector3(rand(-0.15, 0.15), rand(-0.2, 0.1), rand(-0.15, 0.15)), rand(0.003, 0.007)); }
  update(dt) {
    if (this.paper?.visible) { this.pt += dt; const o = this.o, k = clamp((4.2 - this.pt) / 0.8); this.pp.forEach((q, i) => { q.v.multiplyScalar(1 - 1.9 * dt); q.v.y -= 2.1 * dt; q.p.addScaledVector(q.v, dt); q.p.x += Math.sin(this.pt * q.w * 0.5 + q.a) * 0.18 * dt; o.position.copy(q.p); o.rotation.set(q.a + this.pt * q.w, q.a * 2 + this.pt * q.w * 0.6, 0); o.scale.setScalar(q.s * k); o.updateMatrix(); this.paper.setMatrixAt(i, o.matrix); }); this.paper.instanceMatrix.needsUpdate = true; o.rotation.set(0, 0, 0); this.paper.visible = this.pt < 4.2; }
    if (this.pending && (this.pending.t -= dt) < 0) { this.water.ripple(this.pending.x, this.pending.z, this.pending.a); this.pending = null; }
    const o = this.o;
    this.d.forEach((d, i) => {
      if (d.life > 0) { d.life -= dt; d.v.y -= 9.81 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < 0) d.life = 0; }
      const on = d.life > 0; o.position.copy(d.p); const st = 1 + Math.min(2.2, d.v.length() * 0.28); if (on) o.quaternion.setFromUnitVectors(UP, T.copy(d.v).normalize());
      o.scale.set(d.s, d.s * st, d.s).multiplyScalar(on ? 1 : 0); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const m of this.mist) if (m.life > 0) { m.life -= dt; const k = 1 - m.life / m.max; m.v.y -= 1.6 * dt; m.s.position.addScaledVector(m.v, dt); m.s.scale.setScalar(m.size * (0.4 + k)); m.s.material.opacity = 0.34 * Math.sin(Math.PI * Math.min(1, k * 1.2 + 0.08)) * (1 - k); if (m.life <= 0) m.s.visible = false; }
  }
}
