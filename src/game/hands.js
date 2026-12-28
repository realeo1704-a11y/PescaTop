// Mani guantate: modello WebXR "generic-hand" con pose calcolate (dita che impugnano, pinzano, si aprono).
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/loaders/GLTFLoader.js';
import { paint, place, merge } from '../world/geo.js';

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
// flessione [base, media, distale] per dito; thumb: [metacarpo, prossimale, distale] + apertura
export const POSES = {
  open: { f: [[0.22, 0.28, 0.2], [0.26, 0.32, 0.22], [0.32, 0.36, 0.25], [0.36, 0.4, 0.28]], t: [0.05, 0.12, 0.12], tz: 0 },
  rod: { f: [[1.0, 1.25, 0.75], [1.22, 1.35, 0.85], [1.28, 1.38, 0.88], [1.3, 1.36, 0.85]], t: [0.24, 0.45, 0.3], tz: 0.25 },
  knob: { f: [[0.95, 0.85, 0.5], [1.12, 1.05, 0.7], [1.25, 1.2, 0.8], [1.3, 1.2, 0.85]], t: [0.32, 0.3, 0.25], tz: 0.3 },
  fish: { f: [[0.5, 0.62, 0.4], [0.55, 0.66, 0.42], [0.6, 0.68, 0.44], [0.62, 0.66, 0.44]], t: [0.1, 0.22, 0.22], tz: 0 },
};

export class Hand {
  constructor(side) { this.side = side; this.group = new THREE.Group(); this.cur = structuredClone(POSES.open); this.ready = false; }
  async load(base64) { // file .glb in base64: alcuni hosting non servono i .glb a tutti i visitatori
    const g = await new GLTFLoader().parseAsync(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer, '');
    const inner = new THREE.Group(); inner.add(g.scene); this.group.add(inner); g.scene.updateMatrixWorld(true);
    let skin; g.scene.traverse((o) => { if (o.isSkinnedMesh) skin = o; });
    skin.material = new THREE.MeshStandardMaterial({ color: '#a8683a', roughness: 0.78 }); skin.frustumCulled = false; skin.castShadow = true;
    const B = {}; g.scene.traverse((o) => { if (o.name) B[o.name] = o; });
    this.arm = B.wrist.parent; const W = (n) => new THREE.Matrix4().copy(this.arm.matrixWorld).invert().multiply(B[n].matrixWorld);
    const wrist = W('wrist'); this.wrist = wrist;
    // porta il polso nell'origine: -Z dita, +Y dorso, +X destra
    const toWrist = new THREE.Matrix4().multiplyMatrices(B.wrist.matrixWorld.clone().invert(), new THREE.Matrix4());
    inner.matrixAutoUpdate = false; inner.matrix.copy(toWrist);
    this.chains = [];
    const chain = (names) => { const c = []; let par = wrist; for (const n of names) { const w = W(n); c.push({ bone: B[n], local: par.clone().invert().multiply(w) }); par = w; } return c; };
    for (const f of FINGERS) this.chains.push(chain(['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((k) => `${f}-${k}`)));
    this.thumb = chain(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']);
    // polsino e manica
    const knit = merge([
      paint(place(new THREE.CylinderGeometry(0.0335, 0.036, 0.034, 20, 1, true), 0, -0.004, 0.018, Math.PI / 2, 0, 0, 1, 1, 0.8), '#6d3f22'),
      paint(place(new THREE.TorusGeometry(0.0355, 0.0055, 8, 22), 0, -0.004, 0.034, 0, 0, 0, 1, 0.82, 1), '#6d3f22'),
    ]);
    const cuff = new THREE.Mesh(knit, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })); cuff.castShadow = true; this.group.add(cuff);
    const pts = []; for (let i = 0; i <= 34; i++) { const t = i / 34; pts.push(new THREE.Vector2(0.038 + t * 0.024 + Math.sin(t * 29) * 0.0018 + (i === 0 ? -0.004 : 0), t * 0.40)); }
    const sl = paint(new THREE.LatheGeometry(pts, 56).rotateX(Math.PI / 2), '#8e2f27', (c, x, y, z) => { // scozzese
      const a = Math.atan2(y, x), u = Math.abs(((a / 6.283 * 7) % 1 + 1) % 1 - 0.5), v = Math.abs(((z * 22) % 1 + 1) % 1 - 0.5); if (u > 0.33) c.multiplyScalar(0.36); if (v > 0.33) c.multiplyScalar(0.42); });
    const sleeve = new THREE.Mesh(sl, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })); sleeve.position.set(0, -0.004, 0.036); sleeve.scale.y = 0.88; sleeve.castShadow = true; this.group.add(sleeve); this.sleeve = sleeve;
    this.ready = true; this.apply();
  }
  setPose(name, dt, tau = 0.07) {
    const P = POSES[name], k = 1 - Math.exp(-dt / tau), C = this.cur, mix = (a, b) => a + (b - a) * k;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) C.f[i][j] = mix(C.f[i][j], P.f[i][j]);
    for (let j = 0; j < 3; j++) C.t[j] = mix(C.t[j], P.t[j]); C.tz = mix(C.tz, P.tz);
    if (this.ready) this.apply();
  }
  apply() {
    const m = new THREE.Matrix4(), r = new THREE.Matrix4(), s = this.side === 'right' ? 1 : -1;
    const run = (chain, curls, pre) => { let par = this.wrist; chain.forEach((c, i) => {
      m.multiplyMatrices(par, c.local); if (i === 0 && pre) m.multiply(pre); if (curls[i]) m.multiply(r.makeRotationX(-curls[i]));
      m.decompose(c.bone.position, c.bone.quaternion, c.bone.scale); par = m.clone(); }); };
    this.chains.forEach((c, i) => run(c, [0, ...this.cur.f[i]]));
    run(this.thumb, this.cur.t, new THREE.Matrix4().makeRotationY(-s * this.cur.tz));
  }
}
