// Piccoli attrezzi per costruire e fondere geometrie colorate per vertice.
import * as THREE from 'three';

export function paint(g, color, fn) {
  g = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3), t = new THREE.Color();
  for (let i = 0; i < n; i++) {
    t.copy(c); if (fn) fn(t, g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i));
    a[i * 3] = t.r; a[i * 3 + 1] = t.g; a[i * 3 + 2] = t.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export function place(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)));
}
export function merge(list) {
  const names = ['position', 'normal', 'uv', 'color', 'aFlap'].filter((n) => list.every((g) => g.attributes[n]));
  const out = new THREE.BufferGeometry();
  list = list.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const n of names) {
    const size = list[0].attributes[n].itemSize;
    const arr = new Float32Array(list.reduce((s, g) => s + g.attributes[n].count * size, 0));
    let o = 0; for (const g of list) { arr.set(g.attributes[n].array, o); o += g.attributes[n].count * size; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, size));
  }
  return out;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, s = 10, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);

export function instanced(geo, mat, list, colors) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((t, i) => {
    o.position.set(t.x, t.y, t.z); o.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0, 'YXZ');
    o.scale.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    if (colors) m.setColorAt(i, colors[i]);
  });
  m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
  return m;
}
