// Controller del visore → rig del gioco.
import * as THREE from 'three';
import { DECK_Y, ROD } from '../core/config.js';

export class XRRig {
  constructor(renderer, scene) {
    this.r = renderer; this.base = new THREE.Group(); this.base.position.set(0, DECK_Y, 0); scene.add(this.base); this.src = [null, null]; this.tilt = ROD.tilt; this.leftHanded = false;
    try { this.tilt = +localStorage.getItem('la-pesca-tilt') || ROD.tilt; } catch { /* niente memoria */ }
    this.ctl = [0, 1].map((i) => { const ray = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i); this.base.add(ray, grip); ray.addEventListener('connected', (e) => { this.src[i] = e.data; }); ray.addEventListener('disconnected', () => { this.src[i] = null; }); return { ray, grip }; });
    this.out = { pos: new THREE.Vector3(0.25, DECK_Y + 1.1, -0.35), quat: new THREE.Quaternion(), offPos: new THREE.Vector3(-0.25, DECK_Y + 1, -0.3), offQuat: new THREE.Quaternion(), offGrab: false, castHeld: false, autoReel: 0, headPos: new THREE.Vector3(0, DECK_Y + 1.6, 0), headQuat: new THREE.Quaternion(), headFwd: new THREE.Vector3(0, 0, -1) };
    this.turned = false; this.swapped = false;
  }
  index(hand) { return this.src.findIndex((s) => s && s.handedness === hand); }
  haptic(role, k, ms) { const i = this.index((role === 'right') !== this.leftHanded ? 'right' : 'left'), h = this.src[i]?.gamepad?.hapticActuators?.[0]; try { h?.pulse?.(k, ms); } catch { /* controller senza vibrazione */ } }
  update(dt, camera) {
    const o = this.out, i = this.index(this.leftHanded ? 'left' : 'right'), j = this.index(this.leftHanded ? 'right' : 'left'), Q = THREE.Quaternion; this.base.updateMatrixWorld(true);
    o.mirror = this.leftHanded ? -1 : 1; // mancini: canna a sinistra, manovella a destra
    camera.getWorldPosition(o.headPos); camera.getWorldQuaternion(o.headQuat); o.headFwd.set(0, 0, -1).applyQuaternion(o.headQuat);
    const btn = (s, k) => !!s?.gamepad?.buttons?.[k]?.pressed, ax = (s, k) => s?.gamepad?.axes?.[k] || 0;
    if (i >= 0) {
      const c = this.ctl[i], s = this.src[i]; c.grip.getWorldPosition(o.pos); c.ray.getWorldQuaternion(o.quat); o.quat.multiply(new Q().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.tilt));
      o.castHeld = btn(s, 0); o.autoReel = btn(s, 4) ? 1 : 0;
      const y = ax(s, 3); if (Math.abs(y) > 0.6) { this.tilt = THREE.MathUtils.clamp(this.tilt - y * dt * 0.5, -0.3, 1.2); this.dirty = true; } else if (this.dirty) { this.dirty = false; try { localStorage.setItem('la-pesca-tilt', this.tilt.toFixed(3)); } catch { /* niente memoria */ } }
      const sw = btn(s, 3); if (sw && !this.swapped) this.leftHanded = !this.leftHanded; this.swapped = sw; // clic sulla levetta: scambia le mani
    }
    if (j >= 0) {
      const c = this.ctl[j], s = this.src[j]; c.grip.getWorldPosition(o.offPos); const q = c.grip.getWorldQuaternion(new Q());
      // assi della presa WebXR → assi della mano (dita -Z, dorso +Y)
      const L = !this.leftHanded, ax3 = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(q), X = ax3(0, 0, L ? -1 : 1), Y = ax3(L ? -1 : 1, 0, 0), Z = ax3(0, 1, 0); o.offQuat.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
      o.offGrab = btn(s, 0) || btn(s, 1);
      const x = ax(s, 2); if (Math.abs(x) > 0.7 && !this.turned) { this.turned = true; this.base.rotation.y -= Math.sign(x) * Math.PI / 6; } else if (Math.abs(x) < 0.3) this.turned = false; // giro a scatti
    }
    return o;
  }
}
