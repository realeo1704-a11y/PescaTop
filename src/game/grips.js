// Dove sta il polso quando la mano impugna canna, manovella o pesce.
import * as THREE from 'three';
import { ROD } from '../core/config.js';

const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), V = new THREE.Vector3();
// Costruisce l'orientamento della mano da: direzione delle dita e dorso.
function orient(group, fingers, back) {
  Z.copy(fingers).normalize().negate(); X.crossVectors(back, Z).normalize(); Y.crossVectors(Z, X);
  group.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}
const place = (group, point, local) => group.position.copy(point).sub(V.copy(local).applyQuaternion(group.quaternion));

const PALM = new THREE.Vector3(0.0, -0.040, -0.088), PINCH = new THREE.Vector3(0.0, -0.05, -0.098);
export function gripRod(group, pos, quat, mirror = 1) {
  const f = new THREE.Vector3(-0.42 * mirror, -0.86, -0.16).applyQuaternion(quat), b = new THREE.Vector3(0.88 * mirror, -0.40, 0.10).applyQuaternion(quat);
  orient(group, f, b);
  place(group, new THREE.Vector3(0, 0, -0.045).applyQuaternion(quat).add(pos), PALM);
}
export function gripKnob(group, rodView, mirror = 1) {
  const k = rodView.knob.getWorldPosition(new THREE.Vector3()), q = rodView.fixed.quaternion;
  const f = new THREE.Vector3(0.50 * mirror, -0.10, -0.86).applyQuaternion(q), b = new THREE.Vector3(-0.35 * mirror, 0.90, -0.25).applyQuaternion(q);
  orient(group, f, b); place(group, k, PINCH);
}
export function crankCenter(pos, quat, out) { return out.set(ROD.crankX, ROD.reelY, ROD.reelZ).applyQuaternion(quat).add(pos); }
