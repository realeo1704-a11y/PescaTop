// Mani "recitate": traducono comandi semplici (carica, lancia, ferra, recupera…) in gesti veri.
// Le usano telefono, mouse e video dimostrativo; col visore non servono, perché le mani sono quelle del giocatore.
import * as THREE from 'three';
import { DECK_Y, EYE, ROD } from '../core/config.js';
import { damp, clamp, lerp, smoothstep } from '../core/noise.js';
import { BUCKET } from '../world/layout.js';

const D = THREE.MathUtils.degToRad;
//            x      y      z     alzo   giro
const POSE = {
  idle:   [ 0.21, -0.37, -0.52,  D(36),  D(4)],
  wind:   [ 0.30, -0.10, -0.12, D(128),  D(-5)],
  follow: [ 0.17, -0.31, -0.64,  D(16),  D(2)],
  wait:   [ 0.20, -0.36, -0.52,  D(27),  D(5)],
  strike: [ 0.22, -0.20, -0.36,  D(78),  D(2)],
  fight:  [ 0.18, -0.33, -0.48,  D(46),  D(2)],
  land:   [ 0.27, -0.33, -0.40,  D(72),  D(-3)],
  show:   [ 0.38, -0.48, -0.34,  D(58),  D(-26)],
};

export class VirtualRig {
  constructor() {
    this.head = { pos: new THREE.Vector3(0, DECK_Y + EYE, 0.12), quat: new THREE.Quaternion() };
    this.yaw = 0; this.pitch = -0.1; this.body = 0; // sguardo e busto
    this.p = [...POSE.idle]; this.mode = 'idle'; this.t = 0; this.time = 0;
    this.lean = 0; this.pump = 0; this.reelRate = 0; this.ang = 0.8; this.off = 'rest'; this.offBlend = 0; this.power = 1;
    this.out = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), offPos: new THREE.Vector3(-0.3, DECK_Y + 0.95, -0.2), offQuat: new THREE.Quaternion(), offGrab: false, castHeld: false, autoReel: 0, headPos: this.head.pos, headQuat: this.head.quat, headFwd: new THREE.Vector3(0, 0, -1) };
    this.offTarget = new THREE.Vector3(); this.offQ = new THREE.Quaternion();
  }
  set(mode) { if (this.mode !== mode) { this.mode = mode; this.t = 0; } }
  charge() { this.set('wind'); this.out.castHeld = true; }
  cast(power = 1) { this.power = power; this.from = [...this.p]; this.set('swing'); }
  strike() { this.set('strike'); }

  update(dt, game) {
    this.t += dt; this.time += dt; const o = this.out, p = this.p, T = this.time;
    const st = game.state, F = game.fish;
    if (this.mode === 'swing') {
      const dur = lerp(1.15, 0.36, this.power), k = clamp(this.t / dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // accelera e frena
      for (let i = 0; i < 5; i++) p[i] = lerp(this.from[i], POSE.follow[i], e); if (k > 0.56) o.castHeld = false; if (k >= 1 && this.t > dur + 0.5) this.set('wait');
    } else {
      let q = POSE[this.mode] || POSE.idle, tau = { wind: 0.13, strike: 0.045, fight: 0.22, land: 0.35, show: 0.4 }[this.mode] ?? 0.28; q = [...q];
      if (this.mode === 'fight') { q[3] += this.pump * D(24); q[1] += this.pump * 0.07; q[4] += this.lean * D(26); q[0] += -this.lean * 0.07; }
      for (let i = 0; i < 5; i++) p[i] = damp(p[i], q[i], tau, dt);
      if (this.mode === 'strike' && this.t > 0.42) this.set(st === 'fighting' ? 'fight' : 'wait');
    }
    // testa: respiro leggero
    this.head.pos.set(Math.sin(T * 0.6) * 0.008, DECK_Y + EYE + Math.sin(T * 1.25) * 0.005, 0.12 + Math.sin(T * 0.45) * 0.006);
    this.head.quat.setFromEuler(new THREE.Euler(this.pitch + Math.sin(T * 0.9) * 0.003, this.yaw + Math.sin(T * 0.5) * 0.004, 0, 'YXZ'));
    o.headFwd.set(0, 0, -1).applyQuaternion(this.head.quat);
    // mano destra
    const ten = game.tension / 40, sh = st === 'fighting' ? ten * 0.012 : 0;
    o.pos.set(p[0] + Math.sin(T * 0.8) * 0.004, p[1] + Math.sin(T * 1.25 + 0.4) * 0.006, p[2]).add(new THREE.Vector3(Math.sin(T * 31) * sh, Math.sin(T * 27 + 1) * sh, 0)).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.body).add(this.head.pos);
    o.quat.setFromEuler(new THREE.Euler(p[3] + Math.sin(T * 0.7) * 0.006 + Math.sin(T * 29) * sh * 0.8, this.body + p[4], 0, 'YXZ'));
    // mano sinistra
    const B = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.body).add(this.head.pos);
    const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
    let tau = 0.12, grab = false; const target = this.offTarget, tq = this.offQ;
    const ctr = new THREE.Vector3(ROD.crankX * (o.mirror || 1), ROD.reelY, ROD.reelZ).applyQuaternion(o.quat).add(o.pos);
    if (this.reelRate > 0.02) this.ang -= this.reelRate * 2 * Math.PI * dt;
    if (this.off === 'crank') { target.set(0, Math.cos(this.ang) * ROD.crankR, Math.sin(this.ang) * ROD.crankR).applyQuaternion(o.quat).add(ctr); tq.copy(E(-0.2, -0.6, 0.3)); tau = 0.09; grab = o.offPos.distanceTo(target) < 0.05 || this.wasCrank; }
    else if (this.off === 'reach' && st === 'held') { target.copy(o.offPos); grab = true; } // appena preso: non mollarlo
    else if (this.off === 'reach' && F) { target.copy(F.pos); target.y -= F.length * 0.42; tq.copy(E(0.35, -0.55, Math.PI * 0.72)); tau = 0.16; grab = o.offPos.distanceTo(target) < 0.09; }
    else if (this.off === 'hold') { target.copy(B(-0.05, -0.27, -0.56)); target.y += Math.sin(T * 1.1) * 0.006; tq.copy(E(0.12, 0.0 + Math.sin(T * 0.55) * 0.10, Math.PI + Math.sin(T * 0.8) * 0.05)); tau = 0.3; grab = true; }
    else if (this.off === 'bucket') { target.set(BUCKET.x + 0.02, DECK_Y + 0.66, BUCKET.z + 0.02); tq.copy(E(0.1, 0.35, Math.PI)); tau = 0.24; grab = true; }
    else if (this.off === 'lake') { target.copy(B(-0.22, -0.36, -0.86)); tq.copy(E(-0.2, 0.2, Math.PI)); tau = 0.22; grab = true; }
    else if (this.off === 'open') { target.copy(o.offPos); tau = 0.3; }
    else { target.copy(B(-0.27, -0.62, -0.30)); tq.copy(E(-0.35, -0.35, 0.5)); tau = 0.25; }
    this.wasCrank = this.off === 'crank' && grab;
    if (this.wasCrank && game.crank.on) o.offPos.copy(target); else o.offPos.lerp(target, 1 - Math.exp(-dt / tau));
    o.offQuat.slerp(tq, 1 - Math.exp(-dt / (tau * 1.2))); o.offGrab = grab;
    return o;
  }
}
