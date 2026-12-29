// Visore: controller oppure mani nude, riconosciuti da soli e intercambiabili in ogni momento.
import * as THREE from 'three';
import { ROD } from '../core/config.js';
import { damp } from '../core/noise.js';
import { JOINTS, readGesture, rodFromHand, palmFacing } from './gestures.js';
import { PALM, TIP } from './virtual.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), HAND_TILT = THREE.MathUtils.degToRad(34);
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* memoria non disponibile */ } return null; };
export class XRRig {
  constructor(renderer, scene) {
    this.r = renderer; this.rig = new THREE.Group(); scene.add(this.rig); this.base = { x: 0, y: 0, z: 0, yaw: 0 }; this.src = [null, null]; this.tilt = +store('la-pesca-tilt') || ROD.tilt; this.handTilt = +store('la-pesca-tilt-mano') || HAND_TILT; this.leftHanded = store('la-pesca-mancino') === '1';
    this.ctl = [0, 1].map((i) => { const ray = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), hand = renderer.xr.getHand(i); this.rig.add(ray, grip, hand); ray.addEventListener('connected', (e) => { this.src[i] = e.data; }); ray.addEventListener('disconnected', () => { this.src[i] = null; }); return { ray, grip, hand }; });
    const side = () => ({ pose: 'open', palm: V(), quat: new THREE.Quaternion(), tip: V(0, -99, 0), joints: null, seen: false }); this.out = { base: this.base, pos: V(0.25, 1.1, -0.35), quat: new THREE.Quaternion(), offPos: V(-0.25, 1, -0.3), offQuat: new THREE.Quaternion(), offGrab: false, castHeld: false, auto: false, rodHeld: true, tracked: false, mirror: 1, headPos: V(0, 1.6, 0), headQuat: new THREE.Quaternion(), headFwd: V(0, 0, -1), L: side(), R: side(), aim: null, palmMenu: false, ray: null }; this.held = 1; this.openT = 0; this.fistT = 0; this.palmT = 0; this.turned = false; this.stick = false;
  }
  setLeft(v) { this.leftHanded = v; store('la-pesca-mancino', v ? '1' : '0'); }
  index(h) { return this.src.findIndex((s) => s && s.handedness === h); }
  haptic(role, k, ms) { const i = this.index((role === 'right') !== this.leftHanded ? 'right' : 'left'), h = this.src[i]?.gamepad?.hapticActuators?.[0]; try { h?.pulse?.(k, ms); } catch { /* controller senza vibrazione */ } }
  joints(i) { const H = this.ctl[i].hand; if (!H.joints || !H.joints.wrist || H.joints.wrist.visible === false) return null; const o = {}; for (const n of JOINTS) { const j = H.joints[n]; if (!j) return null; o[n] = { p: j.getWorldPosition(V()), q: j.getWorldQuaternion(new THREE.Quaternion()) }; } return o; }

  update(dt, camera, game) {
    const o = this.out, Q = THREE.Quaternion, B = this.base; this.rig.position.set(B.x, B.y, B.z); this.rig.rotation.y = B.yaw; this.rig.updateMatrixWorld(true); camera.getWorldPosition(o.headPos); camera.getWorldQuaternion(o.headQuat); o.headFwd.set(0, 0, -1).applyQuaternion(o.headQuat); o.mirror = this.leftHanded ? -1 : 1; o.aim = null; o.ray = null;
    const iR = this.index(this.leftHanded ? 'left' : 'right'), iL = this.index(this.leftHanded ? 'right' : 'left'), hr = iR >= 0 && this.src[iR].hand, hl = iL >= 0 && this.src[iL].hand; o.tracked = !!(hr || hl); o.auto = !!hr;
    const btn = (s, k) => !!s?.gamepad?.buttons?.[k]?.pressed, ax = (s, k) => s?.gamepad?.axes?.[k] || 0, busy = game.inWater || game.state === 'flying' || game.state === 'landed'; let palm = false; const menu = game.menuOpen;
    /* ----- mano della canna ----- */
    if (hr) {
      const J = this.joints(iR), S = this.leftHanded ? 'left' : 'right'; o.castHeld = false; o.R.joints = J; o.R.seen = !!J; if (J) { const g = this.gR = readGesture(J, S); o.R.tip.copy(g.tip); o.R.palm.copy(g.palm); o.R.quat.copy(g.q);
        // pugno = tieni la canna; mano aperta o indice teso = la posi accanto a te
        if (g.fist) { this.fistT += dt; this.openT = 0; } else if (g.open || g.point) { this.openT += dt; this.fistT = 0; } else { this.openT = Math.max(0, this.openT - dt); } if (this.held && this.openT > 0.35 && (!busy || menu)) this.held = 0; if (!this.held && this.fistT > 0.18 && !menu) this.held = 1; if (menu) this.held = 0;
        if (this.held) { const q = rodFromHand(g, this.handTilt), k = 1 - Math.exp(-dt / 0.028); if (this.fresh) { o.quat.copy(q); o.pos.copy(g.palm); } else { o.quat.slerp(q, k); o.pos.lerp(g.palm, k); } this.fresh = false; } else if (g.point && !menu && game.state === 'idle') o.aim = { o: g.tip.clone(), d: g.pointDir.clone(), dwell: true }; }
    } else if (iR >= 0) {
      const c = this.ctl[iR], s = this.src[iR]; c.grip.getWorldPosition(o.R.palm); this.handQuat(c, !this.leftHanded, o.R.quat); o.R.joints = null; o.R.seen = true; this.held = menu ? 0 : 1; if (this.held) { o.pos.copy(o.R.palm); c.ray.getWorldQuaternion(o.quat); o.quat.multiply(new Q().setFromAxisAngle(V(1, 0, 0), this.tilt)); }
      o.castHeld = btn(s, 0) && !menu; const y = ax(s, 3); if (Math.abs(y) > 0.6 && !menu) { this.tilt = THREE.MathUtils.clamp(this.tilt - y * dt * 0.5, -0.3, 1.2); this.dirty = true; } else if (this.dirty) { this.dirty = false; store('la-pesca-tilt', this.tilt.toFixed(3)); }
      if (menu) { const p = c.ray.getWorldPosition(V()), d = V(0, 0, -1).applyQuaternion(c.ray.getWorldQuaternion(new Q())); o.ray = { o: p, d, press: btn(s, 0) }; o.R.pose = 'point'; o.R.tip.copy(this.wrist(o.R)).add(V(TIP.x * o.mirror, TIP.y, TIP.z).applyQuaternion(o.R.quat)); } else { o.R.pose = 'rod'; o.R.tip.set(0, -99, 0); }
    } else { o.R.seen = false; o.castHeld = false; }
    if (!this.held) { // canna appoggiata al fianco
      const yaw = Math.atan2(-o.headFwd.x, -o.headFwd.z), t = V(0.48 * o.mirror, -0.98, -0.06).applyAxisAngle(UP, yaw).add(o.headPos), q = new Q().setFromEuler(new THREE.Euler(1.40, yaw - 0.3 * o.mirror, 0, 'YXZ')), k = 1 - Math.exp(-dt / 0.14); o.pos.lerp(t, k); o.quat.slerp(q, k); this.fresh = false; } o.rodHeld = !!this.held;
    /* ----- mano della manovella ----- */
    if (hl) {
      const J = this.joints(iL), S = this.leftHanded ? 'right' : 'left'; if (J || !menu) o.L.joints = J; o.L.seen = !!J; if (J) { const g = this.gL = readGesture(J, S); o.L.tip.copy(g.tip); o.L.palm.copy(g.palm); o.L.quat.copy(g.q); const gr = g.pinch || g.fist || (this.grab && !g.point && (g.pinchD < 0.045 || (g.C.middle + g.C.ring) / 2 > 0.45)); this.grab = gr; o.offGrab = gr; const p = g.pinchD < 0.06 && !g.fist ? g.pinchP : g.palm; o.offPos.lerp(p, 1 - Math.exp(-dt / 0.02)); o.offQuat.copy(g.q); palm = palmFacing(g.back, g.palm, o.headPos, o.headFwd, menu) && !g.fist && (menu || !g.pinch); if (g.point && !palm && game.state === 'idle' && !o.aim) o.aim = { o: g.tip.clone(), d: g.pointDir.clone(), dwell: true }; } else o.offGrab = this.grab && (this.lost = (this.lost || 0) + dt) < 0.25; if (J) this.lost = 0; else if (menu && this.lost < 0.9) { palm = true; o.L.seen = !!o.L.joints; }
    } else if (iL >= 0) {
      const c = this.ctl[iL], s = this.src[iL]; c.grip.getWorldPosition(o.offPos); this.handQuat(c, this.leftHanded, o.offQuat); o.L.joints = null; o.L.seen = true; o.L.palm.copy(o.offPos); o.L.quat.copy(o.offQuat); o.offGrab = btn(s, 0) || btn(s, 1); o.L.tip.set(0, -99, 0); const back = V(0, 1, 0).applyQuaternion(o.offQuat); palm = palmFacing(back, o.offPos, o.headPos, o.headFwd, menu) && !o.offGrab; o.L.pose = palm ? 'flat' : game.state === 'held' ? 'fish' : o.offGrab ? 'knob' : 'relax'; if (game.state === 'landed' && !o.offGrab) { o.L.pose = 'point'; o.L.tip.copy(this.wrist(o.L)).add(V(-TIP.x * o.mirror, TIP.y, TIP.z).applyQuaternion(o.L.quat)); }
      const x = ax(s, 2), y = ax(s, 3); if (Math.abs(x) > 0.7 && Math.abs(y) < 0.5 && !this.turned) { this.turned = true; B.yaw -= Math.sign(x) * Math.PI / 6; } else if (Math.abs(x) < 0.3) this.turned = false; if (y < -0.6 && game.state === 'idle') this.stick = true; if (this.stick) { const go = y > -0.3; o.aim = { o: c.ray.getWorldPosition(V()), d: V(0, 0, -1).applyQuaternion(c.ray.getWorldQuaternion(new Q())), dwell: false, confirm: go }; if (go) this.stick = false; }
    } else { o.L.seen = false; o.offGrab = false; }
    this.palmT = damp(this.palmT, palm ? 1 : 0, palm ? 0.09 : 0.22, dt); o.palmMenu = this.palmT > (o.palmMenu ? 0.25 : 0.7); return o;
  }
  place(x, y, z, yaw) { const B = this.base, o = this.out, off = o.headPos.clone().sub(V(B.x, 0, B.z)).setY(0), hy = Math.atan2(-o.headFwd.x, -o.headFwd.z); if (yaw !== null && yaw !== undefined) { const d = yaw - hy; off.applyAxisAngle(UP, d); B.yaw += d; } B.x = x - off.x; B.z = z - off.z; B.y = y; this.fresh = true; }
  wrist(h) { return h.palm.clone().sub(PALM.clone().applyQuaternion(h.quat)); }
  handQuat(c, right, out) { const q = c.grip.getWorldQuaternion(new THREE.Quaternion()), k = right ? 1 : -1, a = (x, y, z) => V(x, y, z).applyQuaternion(q); return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(a(0, 0, k), a(k, 0, 0), a(0, 1, 0))); } // assi della presa WebXR → assi della mano
}
