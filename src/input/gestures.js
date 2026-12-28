// Dalle 25 articolazioni di WebXR ai gesti: pugno, pizzico, mano aperta, dito che indica, palmo verso il viso.
import * as THREE from 'three';
import { clamp } from '../core/noise.js';

export const JOINTS = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip', ...['index', 'middle', 'ring', 'pinky'].flatMap((f) => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((k) => `${f}-finger-${k}`))];
const V = () => new THREE.Vector3();
export function readGesture(J, side) {
  const s = side === 'right' ? 1 : -1, q = J.wrist.q, ax = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(q), fwd = ax(0, 0, -1), back = ax(0, 1, 0), thumb = ax(-s, 0, 0);
  const curl = (f) => { const a = V().copy(J[`${f}-finger-phalanx-proximal`].p).sub(J[`${f}-finger-metacarpal`].p).normalize(), b = V().copy(J[`${f}-finger-tip`].p).sub(J[`${f}-finger-phalanx-intermediate`].p).normalize(); return clamp((1 - a.dot(b)) / 1.5); }, C = { index: curl('index'), middle: curl('middle'), ring: curl('ring'), pinky: curl('pinky') }, rest = (C.middle + C.ring + C.pinky) / 3;
  const pinchD = J['thumb-tip'].p.distanceTo(J['index-finger-tip'].p), palm = V().copy(J['middle-finger-metacarpal'].p).lerp(J['middle-finger-phalanx-proximal'].p, 0.72).addScaledVector(back, -0.022), pinchP = V().copy(J['thumb-tip'].p).lerp(J['index-finger-tip'].p, 0.5), tip = J['index-finger-tip'].p.clone(), pd = V().copy(tip).sub(J['index-finger-phalanx-proximal'].p).normalize();
  return { C, fist: rest > 0.55 && C.index > 0.45, open: rest < 0.22 && C.index < 0.22, point: C.index < 0.24 && rest > 0.5, pinch: pinchD < 0.026, pinchD, palm, pinchP, tip, pointDir: pd, fwd, back, thumb, q: q.clone(), wrist: J.wrist.p.clone(), J };
}
// Canna impugnata: esce dal lato del pollice, inclinata un po' in avanti rispetto al pugno
export function rodFromHand(g, tilt) { const c = Math.cos(tilt), s = Math.sin(tilt), r = g.thumb.clone().multiplyScalar(c).addScaledVector(g.fwd, s).normalize(), u = g.thumb.clone().multiplyScalar(s).addScaledVector(g.fwd, -c).normalize(), Z = r.clone().negate(), X = u.clone().cross(Z).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Z.clone().cross(X), Z)); }
// loose: soglie più larghe per chi ha già il menù aperto, così non sfarfalla
export function palmFacing(back, palm, head, headFwd, loose) { const to = V().copy(head).sub(palm), d = to.length(); to.divideScalar(d); return -back.dot(to) > (loose ? 0.36 : 0.62) && -to.dot(headFwd) > (loose ? 0.62 : 0.80) && d < (loose ? 0.90 : 0.75); }
