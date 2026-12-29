// Mesh del terreno (emerso e fondale insieme) e mappa vista dall'alto usata dall'acqua.
import * as THREE from 'three';
import { groundMaterial } from './materials.js';

export class Ground {
  constructor(spot) {
    const g = spot.grid, nu = g.nu, nv = g.nv, w = nu + 1, h = nv + 1, pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3), wt = new Float32Array(w * h * 4), es = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = g.P(i / nu, j / nv), k = j * w + i, e = spot.e(p.x, p.z); es[k] = e; pos[k * 3] = p.x; pos[k * 3 + 1] = spot.h(p.x, p.z, e); pos[k * 3 + 2] = p.z; }
    const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), at = (i, j, o) => { if (g.closed) i = (i + nu) % nu; else i = Math.max(0, Math.min(nu, i)); j = Math.max(0, Math.min(nv, j)); const k = (j * w + i) * 3; return o.set(pos[k], pos[k + 1], pos[k + 2]); }, t = new THREE.Vector3();
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; at(i + 1, j, A).sub(at(i - 1, j, t)); at(i, j + 1, B).sub(at(i, j - 1, t)); N.crossVectors(B, A); if (N.y < 0) N.negate(); if (N.lengthSq() < 1e-12) N.set(0, 1, 0); N.normalize(); nor.set([N.x, N.y, N.z], k * 3); const sl = Math.sqrt(1 - N.y * N.y) / Math.max(0.05, N.y), q = spot.weights(pos[k * 3], pos[k * 3 + 2], pos[k * 3 + 1], sl, es[k]); const s = q[0] + q[1] + q[2] + q[3] || 1; wt.set(q.map((v) => v / s), k * 4); }
    // verso dei triangoli: dipende dal luogo, si controlla su una cella
    at(Math.floor(nu / 2) + 1, Math.floor(nv * 0.7), A).sub(at(Math.floor(nu / 2), Math.floor(nv * 0.7), t)); at(Math.floor(nu / 2), Math.floor(nv * 0.7) + 1, B).sub(t); const flip = N.crossVectors(A, B).y < 0;
    this.group = new THREE.Group(); this.under = new THREE.Group(); const cfg = { layers: spot.layers, scale: spot.scale, tint: spot.tint, snow: spot.snow }, m = this.mat = groundMaterial(cfg), mu = this.matU = groundMaterial({ ...cfg, snow: null }, true); const K = 14, step = Math.ceil(nu / K);
    for (let c = 0; c < nu; c += step) { // spicchi, così il visore disegna solo quelli in vista
      const i1 = Math.min(nu, c + step), cw = i1 - c + 1, P = new Float32Array(cw * h * 3), Q = new Float32Array(cw * h * 3), W = new Float32Array(cw * h * 4), idx = [], idU = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < cw; i++) { const s = j * w + c + i, d = j * cw + i; P.set(pos.subarray(s * 3, s * 3 + 3), d * 3); Q.set(nor.subarray(s * 3, s * 3 + 3), d * 3); W.set(wt.subarray(s * 4, s * 4 + 4), d * 4); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < cw - 1; i++) { const a = j * cw + i, b = a + 1, d = a + cw, f = d + 1, q = flip ? [a, d, b, b, d, f] : [a, b, d, b, f, d]; const lo = Math.min(P[a * 3 + 1], P[b * 3 + 1], P[d * 3 + 1], P[f * 3 + 1]), hi = Math.max(P[a * 3 + 1], P[b * 3 + 1], P[d * 3 + 1], P[f * 3 + 1]); if (hi > -0.9) idx.push(...q); if (lo < 0.6) idU.push(...q); }
      const mk = (ix, mat, grp, shadow) => { if (!ix.length) return; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); G.setAttribute('aW', new THREE.BufferAttribute(W, 4)); G.setIndex(ix); G.computeBoundingSphere(); const M = new THREE.Mesh(G, mat); M.receiveShadow = shadow; grp.add(M); };
      mk(idx, m, this.group, true); mk(idU, mu, this.under, false);
    }
  }
  // Con la VR accesa three.js userebbe gli occhi del visore al posto della camera dall'alto: per questo la si spegne un attimo.
  // Foto dall'alto: colore medio del fondale + profondità (radice, per avere precisione a riva).
  bakeMap(renderer, spot) {
    const W = spot.water, n = 1024, rt = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.LinearFilter, generateMipmaps: false }), cam = new THREE.OrthographicCamera(-W.size / 2, W.size / 2, W.size / 2, -W.size / 2, 1, 900); cam.position.set(W.center[0], 400, W.center[1]); cam.up.set(0, 0, -1); cam.lookAt(W.center[0], 0, W.center[1]); cam.updateMatrixWorld();
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uC: { value: spot.tint.map((c, i) => new THREE.Vector3(...c)) } }, vertexShader: 'attribute vec4 aW; varying vec4 vW; varying float vY; void main(){ vW=aW; vY=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec4 vW; varying float vY; void main(){ gl_FragColor=vec4(vW.xyz, sqrt(clamp(-vY/14.,0.,1.))); }' });
    const s = new THREE.Scene(); const list = [this.group, this.under], par = list.map((g) => g.parent); list.forEach((g) => s.add(g)); s.overrideMaterial = mat; const old = renderer.getRenderTarget(), cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); const xr = renderer.xr.enabled; renderer.xr.enabled = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(s, cam); renderer.setRenderTarget(old); renderer.xr.enabled = xr; renderer.setClearColor(cc, ca); list.forEach((g, i) => { if (par[i]) par[i].add(g); else s.remove(g); }); mat.dispose(); this.map = rt; return rt.texture;
  }
  dispose() { [...this.group.children, ...this.under.children].forEach((m) => m.geometry.dispose()); this.mat.dispose(); this.matU.dispose(); this.map?.dispose(); }
}
