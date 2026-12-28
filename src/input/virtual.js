// Mani "recitate": traducono comandi semplici (carica, lancia, recupera, apri il palmo, indica…) in gesti veri.
// Le usano telefono, mouse, prove automatiche e video. Col visore le mani sono quelle di chi gioca.
import * as THREE from 'three';
import { EYE, ROD } from '../core/config.js';
import { damp, clamp, lerp, springTo } from '../core/noise.js';

const D = THREE.MathUtils.degToRad, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Eu = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const POSE = { //  x      y      z     alzo   giro
  idle: [0.21, -0.37, -0.52, D(36), D(4)], wind: [0.30, -0.10, -0.12, D(128), D(-5)], follow: [0.17, -0.31, -0.64, D(16), D(2)], wait: [0.21, -0.38, -0.50, D(30), D(4)], strike: [0.22, -0.20, -0.36, D(78), D(2)], fight: [0.18, -0.33, -0.48, D(46), D(2)], land: [0.27, -0.33, -0.40, D(72), D(-3)], show: [0.38, -0.48, -0.34, D(58), D(-26)], rest: [0.50, -1.02, -0.12, D(80), D(-18)],
};
export const PALM = V(0, -0.024, -0.082), TIP = V(-0.021, -0.014, -0.172);
export const basis = (fingers, back) => { const Z = fingers.clone().normalize().negate(), X = back.clone().cross(Z).normalize(), Y = Z.clone().cross(X); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };

const jerk0 = (r) => r.mode === 'wait' && (r.tw > 0.02 || r.pump > 0.02 || r.wasPump);
export class VirtualRig {
  constructor() {
    this.base = { x: 0, y: 0, z: 0, yaw: 0 }; this.head = { pos: V(0, EYE, 0), quat: new THREE.Quaternion() }; this.yaw = 0; this.pitch = -0.1; this.body = 0; this.p = [...POSE.idle]; this.mode = 'idle'; this.t = 0; this.time = 0; this.lean = 0; this.pump = 0; this.reelRate = 0; this.ang = 0.8; this.off = 'rest'; this.power = 1; this.right = 'rod'; this.pv = [0, 0, 0, 0, 0]; this.ov = V(0, 0, 0); this.rv = V(0, 0, 0); this.tw = 0; this.touch = null; this.aimAt = null; this.rq = new THREE.Quaternion(); this.rp = V(0.3, 1.1, -0.3);
    this.out = { base: this.base, pos: V(0, 1, 0), quat: new THREE.Quaternion(), offPos: V(-0.3, 0.95, -0.2), offQuat: new THREE.Quaternion(), offGrab: false, castHeld: false, auto: false, rodHeld: true, tracked: false, mirror: 1, headPos: this.head.pos, headQuat: this.head.quat, headFwd: V(0, 0, -1), L: { pose: 'open', palm: V(0, 0, 0), quat: new THREE.Quaternion(), tip: V(0, 0, 0) }, R: { pose: 'rod', palm: V(0, 0, 0), quat: new THREE.Quaternion(), tip: V(0, 0, 0) }, aim: null, palmMenu: false }; this.target = V(0, 0, 0); this.tq = new THREE.Quaternion();
  }
  place(x, y, z, yaw) { const B = this.base; B.x = x; B.y = y; B.z = z; if (yaw !== null && yaw !== undefined) { B.yaw = yaw; this.yaw = 0; this.body = 0; } this.head.pos.set(x, y + EYE, z); this.snap = true; }
  jump() { this.snap = true; } // dopo uno spostamento le mani non devono "inseguire"
  set(mode) { if (this.mode !== mode) { this.mode = mode; this.t = 0; } }
  charge() { this.set('wind'); this.out.castHeld = true; }
  cast(power = 1) { this.power = power; this.from = [...this.p]; this.pv.fill(0); this.set('swing'); }
  strike() { this.set('strike'); }
  twitch() { this.tw = 1; } // colpetto di polso
  B(x, y, z) { return V(x, y, z).applyAxisAngle(UP, this.base.yaw + this.body).add(this.head.pos); }

  update(dt, game) {
    this.t += dt; this.time += dt; const o = this.out, p = this.p, T = this.time, st = game.state, F = game.fish, yaw = this.base.yaw + this.body, mr = o.mirror; o.rodHeld = this.right === 'rod';
    if (this.mode === 'swing') { const dur = lerp(1.15, 0.36, this.power), k = clamp(this.t / dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; for (let i = 0; i < 5; i++) p[i] = lerp(this.from[i], POSE.follow[i], e); if (k > 0.56) o.castHeld = false; if (k >= 1 && this.t > dur + 0.5) this.set('wait'); }
    else { let q = [...(this.right !== 'rod' ? POSE.rest : POSE[this.mode] || POSE.idle)]; const tau = this.right !== 'rod' ? 0.2 : { wind: 0.13, strike: 0.045, fight: 0.22, land: 0.35, show: 0.4 }[this.mode] ?? (jerk0(this) ? 0.075 : 0.28); this.tw = this.tw > 0.01 ? this.tw - dt * 5.5 : 0; const jerk = this.mode === 'wait' && this.right === 'rod'; if (jerk) { q[3] += this.pump * D(26) + this.tw * D(17); q[1] += this.pump * 0.09 + this.tw * 0.03; } if (this.mode === 'fight') { q[3] += this.pump * D(24); q[1] += this.pump * 0.07; q[4] += this.lean * D(26); q[0] += -this.lean * 0.07; } { const w = 2.15 / tau, e = Math.exp(-w * dt), v = this.pv; for (let i = 0; i < 5; i++) { const d = p[i] - q[i], k = v[i] + w * d; p[i] = q[i] + (d + k * dt) * e; v[i] = (v[i] - w * k * dt) * e; } } if (this.mode === 'strike' && this.t > 0.42) this.set(st === 'fighting' ? 'fight' : 'wait'); }
    this.head.pos.set(this.base.x + Math.sin(T * 0.6) * 0.008, this.base.y + EYE + Math.sin(T * 1.25) * 0.005, this.base.z + Math.sin(T * 0.45) * 0.006); this.head.quat.copy(Eu(this.pitch + Math.sin(T * 0.9) * 0.003, this.base.yaw + this.yaw + Math.sin(T * 0.5) * 0.004, 0)); o.headFwd.set(0, 0, -1).applyQuaternion(this.head.quat);
    const ten = game.tension / 40, sh = st === 'fighting' || F?.mode === 'bite' ? ten * 0.012 : 0;
    o.pos.set(p[0] * mr + Math.sin(T * 0.8) * 0.004, p[1] + Math.sin(T * 1.25 + 0.4) * 0.006, p[2]).add(V(Math.sin(T * 31) * sh, Math.sin(T * 27 + 1) * sh, 0)).applyAxisAngle(UP, yaw).add(this.head.pos); o.quat.copy(Eu(p[3] + Math.sin(T * 0.7) * 0.006 + Math.sin(T * 29) * sh * 0.8, yaw + p[4] * mr, 0));
    // mano sinistra
    let tau = 0.12, grab = false, pose = 'open'; const target = this.target, tq = this.tq, Q = (x, y, z) => Eu(0, yaw, 0).multiply(Eu(x, y * mr, z * mr)), ctr = V(ROD.crankX * mr, ROD.reelY, ROD.reelZ).applyQuaternion(o.quat).add(o.pos); if (this.reelRate > 0.02) this.ang -= this.reelRate * 2 * Math.PI * dt; let fast = false;
    if (this.off === 'crank' && o.rodHeld) { target.set(0, Math.cos(this.ang) * ROD.crankR, Math.sin(this.ang) * ROD.crankR).applyQuaternion(o.quat).add(ctr); tq.copy(Q(-0.2, -0.6, 0.3)); tau = 0.09; pose = 'knob'; grab = o.offPos.distanceTo(target) < 0.05 || this.wasCrank; }
    else if (this.off === 'reach' && st === 'held') { target.copy(o.offPos); grab = true; pose = 'fish'; } else if (this.off === 'reach' && F) { target.copy(F.pos); target.y -= F.length * 0.42; tq.copy(Q(0.35, -0.55, Math.PI * 0.72)); tau = 0.16; grab = o.offPos.distanceTo(target) < 0.09; }
    else if (this.off === 'hold') { target.copy(this.B(-0.05 * mr, -0.27, -0.56)); target.y += Math.sin(T * 1.1) * 0.006; tq.copy(Q(0.12, Math.sin(T * 0.55) * 0.10, Math.PI + Math.sin(T * 0.8) * 0.05)); tau = 0.3; grab = true; pose = 'fish'; }
    else if (this.off === 'palm') { target.copy(this.B(-0.075 * mr, -0.200 + Math.sin(T * 0.9) * 0.002, -0.355 + Math.sin(T * 0.7) * 0.002)); const back = target.clone().sub(this.head.pos).normalize(), up = V(0.20 * mr, 1, -0.1).applyAxisAngle(UP, yaw); tq.copy(basis(up.addScaledVector(back, -up.dot(back)), back)); tau = 0.16; pose = 'flat'; }
    else if (this.off === 'drop') { target.copy(game.env.cooler); target.y += 0.42; tq.copy(Q(0.1, 0.35, Math.PI)); tau = 0.22; grab = o.offPos.distanceTo(target) > 0.10; pose = 'fish'; }
    else if (this.off === 'touch' && this.touchL) { const d = this.touchL.n.clone().negate().add(V(0.35 * mr, 0.10, 0).applyAxisAngle(UP, yaw)).normalize(), tip = this.touchL.p.clone().addScaledVector(this.touchL.n, this.touchL.d ?? 0.05); tq.copy(basis(d, V(-0.25 * mr, 1, 0.35).applyAxisAngle(UP, yaw))); target.copy(tip).sub(V(-TIP.x * mr, TIP.y, TIP.z).applyQuaternion(tq)).add(PALM.clone().applyQuaternion(tq)); tau = 0.07; pose = 'point'; }
    else if (this.off === 'open') { target.copy(o.offPos); tau = 0.3; } else { target.copy(this.B(-0.27 * mr, -0.52, -0.34)); tq.copy(Q(-0.35, -0.35, 0.5)); tau = 0.25; pose = 'relax'; }
    this.wasCrank = this.off === 'crank' && grab; if (this.snap) { o.offPos.copy(target); o.offQuat.copy(tq); this.ov.set(0, 0, 0); } else if (this.wasCrank && game.crank.on) { o.offPos.copy(target); this.ov.set(0, 0, 0); } else springTo(o.offPos, this.ov, target, 2.15 / tau, dt); o.offQuat.slerp(tq, 1 - Math.exp(-dt / (tau * 1.2))); o.offGrab = grab; o.L.pose = pose; o.L.palm.copy(o.offPos); o.L.quat.copy(o.offQuat); o.palmMenu = this.off === 'palm' && o.offPos.distanceTo(target) < 0.05;
    // mano destra libera: tocca il menù o indica dove andare
    if (!o.rodHeld) {
      const R = o.R, back = V(0.25 * mr, 1, 0.35).applyAxisAngle(UP, yaw); let tip, dir; if (this.right === 'touch' && this.touch) { dir = this.touch.n.clone().multiplyScalar(-0.75).add(V(-0.42 * mr, 0.62, 0).applyAxisAngle(UP, yaw)).normalize(); tip = this.touch.p.clone().addScaledVector(this.touch.n, this.touch.d ?? 0.05); R.pose = 'point'; } else if (this.right === 'aim' && this.aimAt) { tip = this.B(0.16 * mr, -0.24, -0.62); dir = this.aimAt.clone().sub(tip).normalize(); dir.y += 0.10; dir.normalize(); R.pose = 'point'; } else { tip = this.B(0.22 * mr, -0.40, -0.52); dir = V(-0.2 * mr, -0.2, -1).applyAxisAngle(UP, yaw).normalize(); R.pose = 'relax'; }
      const q = basis(dir, back), k = this.snap ? 1 : 1 - Math.exp(-dt / (this.right === 'touch' ? 0.055 : 0.12)); this.rq.slerp(q, k); if (this.snap) { this.rp.copy(tip); this.rv.set(0, 0, 0); } else springTo(this.rp, this.rv, tip, 2.15 / (this.right === 'touch' ? 0.055 : 0.13), dt); R.quat.copy(this.rq); R.tip.copy(this.rp); const wr = this.rp.clone().sub(V(TIP.x * mr, TIP.y, TIP.z).applyQuaternion(this.rq)); R.palm.copy(PALM).applyQuaternion(this.rq).add(wr);
    } else { this.rp.copy(o.pos); this.rv.set(0, 0, 0); this.rq.copy(o.quat); o.R.pose = 'rod'; o.R.tip.set(0, -99, 0); }
    if (this.off === 'touch') o.L.tip.copy(o.L.palm).sub(PALM.clone().applyQuaternion(o.L.quat)).add(V(-TIP.x * mr, TIP.y, TIP.z).applyQuaternion(o.L.quat)); else o.L.tip.set(0, -99, 0); o.aim = this.right === 'aim' && this.aimAt && o.R.tip.y > -50 ? { o: o.R.tip.clone(), d: this.aimAt.clone().sub(o.R.tip).normalize().setY(-0.02).normalize(), dwell: true } : null; this.snap = false; return o;
  }
}
