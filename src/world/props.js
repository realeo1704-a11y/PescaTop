// Costruzioni e oggetti: pontile, pedana, molo, ponte, cascata, faro, baita, barca, cassetta del pesce.
import * as THREE from 'three';
import { makeRng } from '../core/noise.js';
import { waveHeight, normalTexture } from './water.js';
import { CAB as CABIN, SPOTS } from './spots.js';
import { paint, place, merge, box, cyl } from './geo.js';
import { T, rockMaterial } from './materials.js';
import { patch } from './atmosphere.js';
import { canvasTexture } from './canvas.js';

export { canvasTexture };
let glowT; export const glowTexture = () => (glowT ||= canvasTexture(128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(0.45, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }));

// legno fotografico: ogni tavola usa una sola asse della foto (sono sei per immagine)
let wm; export const woodMat = () => (wm ||= new THREE.MeshStandardMaterial({ map: T.tavole, normalMap: T.tavole_n, normalScale: new THREE.Vector2(0.9, 0.9), vertexColors: true, roughness: 0.88, color: 0xffffff }));
let pm; export const paintedMat = () => (pm ||= new THREE.MeshStandardMaterial({ map: T.legno, vertexColors: true, roughness: 0.6, color: 0xffffff, side: THREE.DoubleSide }));
export function plank(w, h, d, r) {
  const g = box(w, h, d).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, L = w >= d && w >= h ? 0 : d >= h ? 2 : 1, row = Math.floor(r() * 6), ox = r();
  for (let i = 0; i < p.count; i++) { const P = [p.getX(i), p.getY(i), p.getZ(i)], N = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs), D = [w, h, d], f = N[0] > 0.5 ? 0 : N[1] > 0.5 ? 1 : 2, o = [0, 1, 2].filter((k) => k !== f), a = o.includes(L) ? L : o[0], b = o.find((k) => k !== a), t = P[b] / D[b] + 0.5; u.setXY(i, P[a] / 1.5 + ox, (row + 0.16 + t * 0.70 * Math.min(1, D[b] / 0.15)) / 6.06 + 0.012); } return g;
}
const G = (v) => new THREE.Color(v, v, v);
export class Deck { // piattaforma di assi su pali
  constructor(P, o = {}) {
    this.group = new THREE.Group(); const r = makeRng(17), W = P.x1 - P.x0, cx = (P.x0 + P.x1) / 2, parts = [], y = P.y; for (let z = P.z0 - 0.03; z < P.z1;) { const w = 0.135 + r() * 0.03; parts.push(paint(place(plank(W + (r() - 0.5) * 0.09, 0.038, w, r), cx + (r() - 0.5) * 0.03, y - 0.019 + (r() - 0.5) * 0.007, z + w / 2, (r() - 0.5) * 0.012, (r() - 0.5) * 0.012, (r() - 0.5) * 0.006), G(0.80 + r() * 0.42))); z += w + 0.011; }
    for (const x of [P.x0 + 0.28, P.x1 - 0.28]) for (let z = P.z0; z < P.z1; z += 3) parts.push(paint(place(plank(0.11, 0.16, Math.min(3, P.z1 - z), r), x, y - 0.12, z + Math.min(3, P.z1 - z) / 2), G(0.55)));
    this.posts = []; const step = o.step || 2.55, posts = []; for (let z = P.z0 + 0.14, i = 0; z < P.z1; z += step, i++) for (const s of [-1, 1]) { const x = cx + s * (W / 2 + 0.05), top = y + (i === 0 ? 0.62 : 0.52), h = top + (o.deep || 6.5), g = cyl(0.077, 0.084, h, 14), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 1, u.getY(k) * h / 0.9); posts.push(paint(place(g, x, top - h / 2, z, 0, r() * 6, 0), '#fff', (c, X, Y) => c.setScalar(Y > top - 0.012 ? 1.35 : Y < 0.22 ? 0.36 : 0.92))); this.posts.push({ x, z, top, s }); }
    const ropes = []; if (o.rope !== false) for (const s of [-1, 1]) { const Q = this.posts.filter((q) => q.s === s); for (let i = 0; i < Q.length - 1; i++) { const a = new THREE.Vector3(Q[i].x, y + 0.4, Q[i].z), b = new THREE.Vector3(Q[i + 1].x, y + 0.4, Q[i + 1].z), m = a.clone().lerp(b, 0.5); m.y -= 0.2; const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 18, 0.017, 7), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 16, u.getY(k) * 1.5); ropes.push(paint(g, '#d9b98a')); for (const z of [Q[i].z, Q[i + 1].z]) ropes.push(paint(place(new THREE.TorusGeometry(0.092, 0.018, 7, 18), a.x, y + 0.4, z, Math.PI / 2, 0, 0), '#cfae7e')); } }
    const add = (l, m) => { if (!l.length) return; const q = new THREE.Mesh(merge(l), m); q.castShadow = q.receiveShadow = true; this.group.add(q); }; add(parts, woodMat()); add(posts, new THREE.MeshStandardMaterial({ map: T.cort_oak, normalMap: T.cort_oak_n, vertexColors: true, roughness: 0.95 })); add(ropes, new THREE.MeshStandardMaterial({ map: T.corda, vertexColors: true, roughness: 0.95 }));
    this.lanterns = []; const Q = this.posts; (o.lanterns || []).forEach((i) => Q[i] && this.lantern(Q[i].x, Q[i].top, Q[i].z));
  }
  lantern(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); const d = '#2a2725', m = new THREE.Mesh(merge([paint(place(cyl(0.066, 0.075, 0.03, 12), 0, 0.015, 0), d), paint(place(cyl(0.02, 0.085, 0.06, 12), 0, 0.235, 0), d), paint(place(cyl(0.022, 0.022, 0.03, 8), 0, 0.27, 0), d), paint(place(new THREE.TorusGeometry(0.03, 0.005, 6, 18), 0, 0.31, 0), d), ...[0, 1, 2, 3].map((i) => paint(place(cyl(0.005, 0.005, 0.18, 6), Math.cos(i * 1.571 + 0.78) * 0.062, 0.12, Math.sin(i * 1.571 + 0.78) * 0.062), d))]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.4 })); m.castShadow = true;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10).scale(1, 2, 1).translate(0, 0.09, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.4, 1.3), fog: false })), glass = new THREE.Mesh(cyl(0.05, 0.052, 0.17, 16, true).translate(0, 0.12, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.52, 0.18), transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide, fog: false })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(1.0, 0.5, 0.16), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(0.9); halo.position.y = 0.12; g.add(m, fl, glass, halo); this.group.add(g); this.lanterns.push({ fl, halo, glass });
  }
  update(t, night) { this.lanterns.forEach((l, i) => { const f = 0.92 + 0.08 * Math.sin(t * 9 + i * 4) * Math.sin(t * 5.3 + i) + 0.03 * Math.sin(t * 23); l.halo.material.opacity = (0.32 + night * 0.6) * f; l.halo.scale.setScalar(0.9 + night * 0.9); l.fl.scale.set(1, f, 1); }); }
}

export class Cooler { // cassetta del pesce: segue chi gioca a ogni spostamento
  constructor() {
    const g = this.group = new THREE.Group(), r = makeRng(5), p = [], W = 0.52, D = 0.34, H = 0.27; for (const [w, h, d, x, y, z] of [[W, H, 0.018, 0, H / 2, D / 2], [W, H, 0.018, 0, H / 2, -D / 2], [0.018, H, D, W / 2, H / 2, 0], [0.018, H, D, -W / 2, H / 2, 0], [W, 0.018, D, 0, 0.009, 0]]) for (let k = 0; k < (h > 0.1 ? 2 : 1); k++) p.push(paint(place(h > 0.1 ? plank(w, h / 2 - 0.004, d, r) : plank(w, h, d, r), x, h > 0.1 ? h / 4 + k * h / 2 : y, z), G(0.95 + r() * 0.3))); const m = new THREE.Mesh(merge(p), woodMat()); m.castShadow = m.receiveShadow = true; g.add(m);
    const s = [], a = '#a8a49b'; for (const x of [-1, 1]) { s.push(paint(place(new THREE.TorusGeometry(0.05, 0.006, 6, 16, Math.PI), x * (W / 2 + 0.012), 0.17, 0, 0, Math.PI / 2, 0), a)); for (const z of [-1, 1]) s.push(paint(place(box(0.02, H + 0.004, 0.02), x * W / 2, H / 2, z * D / 2), a)); } const q = new THREE.Mesh(merge(s), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.8, roughness: 0.4 })); q.castShadow = true; g.add(q);
    const ice = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.026, 0), new THREE.MeshStandardMaterial({ color: '#dff1f6', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.86, flatShading: true }), 90), o = new THREE.Object3D(); for (let i = 0; i < 90; i++) { o.position.set((r() - 0.5) * (W - 0.07), 0.155 + r() * 0.03, (r() - 0.5) * (D - 0.07)); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.setScalar(0.7 + r() * 0.7); o.updateMatrix(); ice.setMatrixAt(i, o.matrix); } g.add(ice);
  }
}

export class Bridge { // ponte di pietra ad arco
  constructor(x, z0, z1) {
    this.group = new THREE.Group(); const n = 34, L = Math.abs(z1 - z0), W = 3.4, pos = [], idx = [], top = (t) => 3.0 + Math.sin(t * Math.PI) * 1.5, under = (t) => { const q = (t * 2) % 1, c = Math.abs(q * 2 - 1); return c > 0.90 ? -2.5 : Math.sqrt(1 - (c / 0.90) ** 2) * (2.3 + Math.sin(t * Math.PI) * 1.2) - 0.2; };
    const face = (s) => { const b = pos.length / 3; for (let i = 0; i <= n * 3; i++) { const t = i / (n * 3); pos.push(s * W / 2, top(t) + 0.75, z0 + (z1 - z0) * t, s * W / 2, under(t), z0 + (z1 - z0) * t); } for (let i = 0; i < n * 3; i++) { const a = b + i * 2; s > 0 ? idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }; face(1); face(-1);
    const strip = (fy, x0, x1, fl) => { const b = pos.length / 3; for (let i = 0; i <= n * 3; i++) { const t = i / (n * 3), y = fy(t), z = z0 + (z1 - z0) * t; pos.push(x0, y, z, x1, y, z); } for (let i = 0; i < n * 3; i++) { const a = b + i * 2; fl ? idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }; strip(under, -W / 2, W / 2, 0); strip(top, -W / 2 + 0.35, W / 2 - 0.35, 1); strip((t) => top(t) + 0.75, -W / 2, -W / 2 + 0.35, 1); strip((t) => top(t) + 0.75, W / 2 - 0.35, W / 2, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = rockMaterial(3, [0.92, 0.88, 0.80], 0.55, 'rock-b'); m.side = THREE.DoubleSide; const M = new THREE.Mesh(g, m); this.group.add(M); this.group.position.x = x;
    const r = makeRng(4), st = []; for (let i = 0; i < 150; i++) { const k = i % 75, arch = Math.floor(k / 37.5), q = (k % 37.5) / 37.5 * Math.PI, side = i < 75 ? 1 : -1, zc = z0 + (z1 - z0) * (arch * 0.5 + 0.25), R = L * 0.25 * 0.90, tt = arch * 0.5 + 0.25 + Math.cos(q) * 0.225, ry = 2.3 + Math.sin(tt * Math.PI) * 1.2; st.push(paint(place(box(0.16, 0.42, 0.34), side * (W / 2 + 0.03), Math.sin(q) * (ry + 0.12) - 0.2, zc + Math.cos(q) * (R + 0.15), Math.PI / 2 - q, 0, 0), '#fff')); } const sm = new THREE.Mesh(merge(st), rockMaterial(3, [1.12, 1.06, 0.96], 0.8, 'rock-s')); this.group.add(sm);
  }
}

export class Rorbu { // casette rosse dei pescatori, su palafitte
  constructor(L, spot) {
    this.group = new THREE.Group(); const r = makeRng(9), glow = glowTexture(); this.halos = []; const red = ['#8e2a1e', '#9a3324', '#a8842e'], win = [];
    L.forEach((q, k) => { const y = Math.max(0.5, spot.h(q.x, q.z)) + 0.55, g = new THREE.Group(), p = [], W = 5.4, D = 4.2, H = 2.5; g.position.set(q.x, y, q.z); g.rotation.y = Math.PI + q.ry;
      for (const s of [-1, 1]) { for (let i = 0; i < 26; i++) p.push(paint(place(plank(0.205, H, 0.05, r), -W / 2 + 0.1 + i * 0.208, H / 2, s * D / 2), red[k], (c) => c.multiplyScalar(1.5 + (i * 7 % 5) * 0.09))); for (let i = 0; i < 20; i++) { const z = -D / 2 + 0.1 + i * 0.21, h = H + (1 - Math.abs(z) / (D / 2)) * 1.6; p.push(paint(place(plank(0.05, h, 0.205, r), s * W / 2, h / 2, z), red[k], (c) => c.multiplyScalar(1.5 + (i * 5 % 4) * 0.1))); } }
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p.push(paint(place(plank(W + 0.9, 0.06, 0.52, r), 0, H + 1.68 - i * 0.315, s * (0.2 + i * 0.40), s * 0.66, 0, 0), '#4a4f52')); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push(paint(place(plank(0.16, H + 0.1, 0.16, r), x * W / 2, H / 2, z * D / 2), '#f2eee2', (c) => c.multiplyScalar(1.6))); p.push(paint(place(plank(W + 0.4, 0.14, D + 2.0, r), 0, -0.06, 0.7), '#a08a6a')); for (const x of [-2.4, 0, 2.4]) for (const z of [-1.9, 0.2, 2.4]) p.push(paint(place(plank(0.17, 2.4, 0.17, r), x, -1.25, z), '#7a6a52')); p.push(paint(place(plank(0.95, 1.95, 0.08, r), 0.2, 0.98, D / 2 + 0.03), '#e8e2d0', (c) => c.multiplyScalar(1.4)), paint(place(plank(0.45, 1.1, 0.45, r), 1.5, H + 1.6, -0.5), '#6a5a50'));
      for (const x of [-1.55, 1.75]) { p.push(paint(place(plank(1.04, 1.04, 0.06, r), x, 1.45, D / 2 + 0.03), '#f2eee2', (c) => c.multiplyScalar(1.6))); for (const a of [-0.21, 0.21]) for (const b of [-0.21, 0.21]) win.push(place(new THREE.PlaneGeometry(0.36, 0.36), 0, 0, 0)), win[win.length - 1].applyMatrix4(new THREE.Matrix4().makeTranslation(x + a, 1.45 + b, D / 2 + 0.075)).applyMatrix4(new THREE.Matrix4().makeRotationY(g.rotation.y)).applyMatrix4(new THREE.Matrix4().makeTranslation(q.x, y, q.z)); const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1, 0.52, 0.18), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); h.position.set(x, 1.45, D / 2 + 0.4); h.scale.setScalar(3.6); g.add(h); this.halos.push(h); }
      const m = new THREE.Mesh(merge(p), new THREE.MeshLambertMaterial({ map: T.tavole, vertexColors: true })); m.castShadow = true; g.add(m); this.group.add(g); }); this.wm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.9, 0.35) }); this.group.add(new THREE.Mesh(merge(win), this.wm));
  }
  update(t, night) { this.wm.color.setRGB(0.5 + night * 3, 0.34 + night * 1.5, 0.2 + night * 0.45); this.halos.forEach((h) => { h.material.opacity = 0.08 + night * 0.55; }); }
}

export class Aurora { // tende di luce sopra il fiordo, solo di notte e col cielo sereno
  constructor() {
    this.u = { uTime: { value: 0 }, uK: { value: 0 } }; const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 vD; uniform float uTime,uK; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 d=normalize(vD); if(d.y<.02||uK<.01) discard; vec2 q=d.xz/(d.y+.16); vec3 c=vec3(0.); float t=uTime;
        float j=h(gl_FragCoord.xy*.37); for(int i=0;i<14;i++){ float z=(float(i)+j)/14.; vec2 p=q*(1.+z*.55); vec2 w=vec2(n(p*.55+vec2(t*.030,0.)),n(p*.55+vec2(7.,t*.024)))*2.4; float a=n(vec2(p.x*.32+w.x*.5,p.y*1.05+w.y)+vec2(t*.02,-t*.013)); float r=pow(max(0.,1.-abs(a-.52)*4.4),5.)+.6*pow(max(0.,1.-abs(a-.28)*5.),5.); float s=.45+.55*n(vec2(p.x*7.+w.y*3.,p.y*2.5)+t*.10); vec3 k=mix(vec3(.10,.95,.50),vec3(.42,.20,.95),smoothstep(.25,1.,z)); k=mix(k,vec3(.95,.25,.55),smoothstep(.8,1.,z)*.45); c+=k*r*s*exp(-z*1.7)*smoothstep(0.,.12,z+.05); }
        c*=.42*uK*smoothstep(.05,.34,d.y)*(.7+.3*sin(t*.35+d.x*3.)); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); this.group = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); this.group.frustumCulled = false; this.group.renderOrder = -9;
  }
  update(t, night) { this.u.uTime.value = t; this.u.uK.value = night > 0.9 && !this.rain ? 1 : 0; this.group.visible = this.u.uK.value > 0; }
}

export class Waterfall {
  constructor(f, water) {
    this.f = f; this.water = water; const g = this.group = new THREE.Group(); g.position.set(f.x, 0, f.z); const n = 28, m = 14, pos = [], uv = [], idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, s = i / m * 2 - 1, y = f.h * (1 - t * t * 0.96 - t * 0.04) , out = -0.4 - 1.5 * Math.sqrt(t) - Math.cos(s * 1.4) * 0.35; pos.push(out + 1.0, y + 0.25 * (1 - t), s * f.w * 0.5 * (0.72 + 0.34 * t)); uv.push(i / m, t); } for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + 1, c = a + m + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const G2 = new THREE.BufferGeometry(); G2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G2.setIndex(idx); G2.computeVertexNormals();
    this.mat = patch(new THREE.MeshLambertMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }), 'fall', (s) => { s.uniforms.tN = { value: normalTexture() }; s.vertexShader = 'varying vec2 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF=uv;'); s.fragmentShader = 'varying vec2 vF; uniform sampler2D tN; uniform float uTimeF;\n' + s.fragmentShader.replace('#include <map_fragment>', `{ float t=uTimeF; float a=texture2D(tN,vec2(vF.x*1.3,vF.y*.55-t*.62)).z, b=texture2D(tN,vec2(vF.x*3.7+.3,vF.y*.9-t*.95)).z, c=texture2D(tN,vec2(vF.x*8.,vF.y*.7-t*1.2)).z; float k=smoothstep(.34,.68,a*.45+b*.4+c*.3+vF.y*.10); float ed=smoothstep(0.,.16,vF.x)*smoothstep(1.,.84,vF.x); ed*=smoothstep(.0,.25,ed+a-.35); diffuseColor=vec4(mix(vec3(.30,.44,.46),vec3(1.05,1.10,1.12),k),(.50+.50*k)*ed); }`); s.uniforms.uTimeF = s.uniforms.uTime; }); g.add(new THREE.Mesh(G2, this.mat));
    this.mist = []; const sm = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(0.85, 0.9, 0.95), transparent: true, depthWrite: false, fog: false }); for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(sm.clone()); g.add(s); this.mist.push(s); } this.next = 0;
  }
  update(t, light) { this.mist.forEach((s, i) => { const k = (t * (0.22 + (i % 5) * 0.03) + i / 16) % 1; s.position.set(-1.4 - k * 2.2 - (i % 3) * 0.3, 0.2 + k * (0.9 + (i % 4) * 0.35), Math.sin(i * 2.4) * (1.5 + k)); s.scale.setScalar(1.0 + k * 2.6); s.material.opacity = 0.30 * light * Math.sin(Math.PI * k); }); if (t > this.next || t < this.next - 1) { this.next = t + 0.45; this.water.ripple(this.f.x - 1.9 + Math.sin(t * 5) * 0.5, this.f.z + Math.sin(t * 7.7) * 1.2, 0.8); } }
}

export class Lighthouse {
  constructor(x, z, spot) { const y = spot.h(x, z) - 0.6, g = this.group = new THREE.Group(); g.position.set(x, y, z); const p = [], P = (geo, c) => p.push(paint(geo, c)); const pr = [[2.7, 0], [2.6, 0.5], [2.15, 0.6], [1.45, 13.5], [1.9, 13.9], [1.9, 14.3], [0, 14.3]].map(([a, b]) => new THREE.Vector2(a, b)); const tw = new THREE.LatheGeometry(pr, 28); p.push(paint(tw.toNonIndexed(), '#efe9dd', (c, X, Y) => { if ((Y > 4.2 && Y < 7) || (Y > 9.6 && Y < 12.2)) c.set('#a8372b'); if (Y < 0.55) c.set('#8b857a'); })); P(place(cyl(1.0, 1.0, 1.7, 16), 0, 15.1, 0), '#26343a'); P(place(cyl(0.1, 1.35, 1.0, 16), 0, 16.4, 0), '#8f2f26'); for (let i = 0; i < 16; i++) P(place(cyl(0.025, 0.025, 0.9, 5), Math.cos(i / 16 * 6.283) * 1.8, 14.75, Math.sin(i / 16 * 6.283) * 1.8), '#30302f'); P(place(new THREE.TorusGeometry(1.8, 0.03, 5, 32), 0, 15.2, 0, Math.PI / 2, 0, 0), '#30302f'); P(place(box(1.0, 2.0, 0.3), 0, 1.6, 2.25), '#3f5a63'); p.forEach((q, i) => { p[i] = q.index ? q.toNonIndexed() : q; }); g.add(new THREE.Mesh(merge(p), new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.beam = new THREE.Group(); this.beam.position.y = 15.1; const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying float d; varying vec3 n,v; void main(){ d=uv.y; vec4 m=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-m.xyz; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying float d; varying vec3 n,v; uniform float k; void main(){ float f=dot(normalize(n),normalize(v)); gl_FragColor=vec4(vec3(1.,.86,.6)*k*f*f*pow(clamp(d,0.,1.),2.2)*.7,1.); }' }); for (const s of [0, Math.PI]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 7, 90, 20, 1, true).translate(0, -45, 0).rotateX(-Math.PI / 2).rotateY(s), bm); this.beam.add(c); } this.bm = bm; const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(2.4, 1.8, 0.9), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); h.scale.setScalar(7); h.position.y = 15.1; this.halo = h; g.add(this.beam, h); }
  update(t, night) { this.beam.rotation.y = t * 0.55; this.bm.uniforms.k.value = 0.05 + night * 0.95; this.halo.material.opacity = 0.15 + night * 0.85; }
}

export class Boat {
  constructor() {
    const g = this.group = new THREE.Group(), r = makeRng(3), p = [];
    const L = 3.5, n = 18, m = 10; // scafo: sezioni a U
    const pt = (i, j, off) => {
      const u = i / n * 2 - 1, taper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u < 0 ? 2.4 : 4.2)), 0.62), w = (0.60 - off) * taper + 0.012, a = (j / m - 0.5) * Math.PI;
      const sheer = 0.40 + 0.13 * u * u + (u < 0 ? 0.08 * u * u : 0), keel = -0.12 + 0.20 * Math.pow(Math.abs(u), 4) + off;
      const s = Math.sin(a), c = Math.cos(a);
      return [Math.sign(s) * Math.pow(Math.abs(s), 0.72) * w, sheer + (keel - sheer) * Math.pow(c, 0.62), u * L / 2 * (1 - off * 0.35)];
    };
    const shell = (off, flip, col, stripe) => {
      const pos = [], uv = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]; if (flip) q.reverse();
        for (const [a, b] of q) { pos.push(...pt(a, b, off)); uv.push(a / n * 1.6, b / m * 3.6); }
      }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.computeVertexNormals();
      p.push(paint(b, col, stripe));
    };
    shell(0, true, '#e7dfce', (c, x, y) => { if (y > 0.31) c.set('#a8392c'); else if (y < 0.06) c.set('#33505c'); });
    shell(0.03, false, '#9a6b43');
    for (let i = 0; i < n; i++) for (const j of [0, m]) { // bordo
      const a = new THREE.Vector3(...pt(i, j, 0.012)), b = new THREE.Vector3(...pt(i + 1, j, 0.012));
      p.push(paint(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.024, 6), '#7a4d2c'));
    }
    for (const [z, w] of [[-0.75, 0.92], [0.25, 1.1], [1.2, 0.98]]) p.push(paint(place(plank(w, 0.03, 0.24, r), 0, 0.25, z), '#a87a4e'));
    for (const s of [-1, 1]) { // remi
      p.push(paint(place(cyl(0.018, 0.018, 1.9, 8), s * 0.22, 0.40, 0.2, Math.PI / 2 - 0.03, s * 0.1, 0), '#c39a66'));
      p.push(paint(place(box(0.11, 0.02, 0.42), s * 0.13, 0.43, -0.9, 0, s * 0.1, 0), '#c39a66'));
    }
    const mesh = new THREE.Mesh(merge(p), paintedMat()); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
    this.base = new THREE.Vector3(3.15, -0.02, -0.8); g.rotation.order = 'YXZ'; g.position.copy(this.base);
    this.rope = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#b79b6c', roughness: 0.9 }));
    this.holder = new THREE.Group(); this.holder.add(g, this.rope); this.update(0);
  }
  update(t) {
    const b = this.base, g = this.group;
    g.position.y = b.y + waveHeight(b.x, b.z, t) * 1.2;
    g.rotation.set(Math.sin(t * 0.8) * 0.014, 0.34 + Math.sin(t * 0.31) * 0.03, Math.sin(t * 1.05 + 1) * 0.03);
    if (!this.lastRope || t - this.lastRope > 0.05 || t < this.lastRope) {
      this.lastRope = t; g.updateMatrixWorld();
      const a = new THREE.Vector3(0, 0.6, -1.68).applyMatrix4(g.matrix), e = new THREE.Vector3(1.22, 1.06, -1.28), m = a.clone().lerp(e, 0.5); m.y = Math.min(a.y, e.y) - 0.28;
      this.rope.geometry.dispose(); this.rope.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, e), 14, 0.014, 5);
    }
  }
}

export class Cabin {
  constructor() { const glow = glowTexture(), spot = SPOTS.lago;
    const g = this.group = new THREE.Group(), r = makeRng(2), p = [];
    const y = spot.h(CABIN.x, CABIN.z); g.position.set(CABIN.x, y + 0.2, CABIN.z); g.rotation.y = CABIN.ry;
    const W = 8.4, D = 6, H = 3.1;
    for (let i = 0; i < 11; i++) { // tronchi
      const yy = 0.15 + i * 0.29;
      for (const s of [-1, 1]) {
        p.push(paint(place(cyl(0.155, 0.155, W + 0.6, 7), 0, yy, s * D / 2, 0, 0, Math.PI / 2), new THREE.Color().setHSL(0.065, 0.42, 0.21 + r() * 0.06)));
        p.push(paint(place(cyl(0.155, 0.155, D + 0.6, 7), s * W / 2, yy + 0.14, 0, Math.PI / 2, 0, 0), new THREE.Color().setHSL(0.065, 0.42, 0.21 + r() * 0.06)));
      }
    }
    const roof = (s) => { for (let i = 0; i < 9; i++) p.push(paint(place(box(W + 1.8, 0.1, 0.62), 0, H + 2.42 - i * 0.29, s * (0.2 + i * 0.5), s * 0.52, 0, 0), new THREE.Color().setHSL(0.02, 0.30, 0.20 + r() * 0.05))); };
    roof(1); roof(-1);
    for (const s of [-1, 1]) { const gable = new THREE.BufferGeometry(); gable.setAttribute('position', new THREE.Float32BufferAttribute([s * W / 2, H, -D / 2, s * W / 2, H, D / 2, s * W / 2, H + 2.3, 0], 3)); gable.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); gable.computeVertexNormals(); p.push(paint(gable, '#6b4a30')); }
    p.push(paint(place(box(0.95, 3.6, 0.95), 2.5, H + 1.7, -1.2), '#7d736c'), paint(place(box(1.15, 0.2, 1.15), 2.5, H + 3.5, -1.2), '#5e5650'));
    p.push(paint(place(box(W + 1, 0.22, 2.4), 0, 0.05, D / 2 + 1.2), '#80603f'), paint(place(box(1.15, 2.2, 0.12), 0, 1.25, D / 2 + 0.16), '#3f2a1b'));
    for (const x of [-4.4, -1.5, 1.5, 4.4]) p.push(paint(place(cyl(0.1, 0.1, 2.8, 6), x, 1.5, D / 2 + 2.2), '#6b4a30'));
    p.push(paint(place(box(W + 1.6, 0.12, 2.9), 0, 3.0, D / 2 + 1.35, 0.2, 0, 0), '#56352a'));
    g.add(new THREE.Mesh(merge(p), new THREE.MeshLambertMaterial({ map: T.tavole, vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(2.0, 1.9, 1.8) })));
    const win = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.7, 0.55) });
    const panes = []; for (const x of [-2.6, 2.6]) for (const a of [-0.36, 0.36]) for (const b of [-0.34, 0.34]) panes.push(place(new THREE.PlaneGeometry(0.62, 0.58), x + a, 1.75 + b, D / 2 + 0.18));
    g.add(new THREE.Mesh(merge(panes), win));
    for (const x of [-2.6, 2.6]) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1, 0.48, 0.14), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5, fog: false })); h.scale.setScalar(5.5); h.position.set(x, 1.75, D / 2 + 0.6); g.add(h); }
    // fumo dal camino
    this.smoke = []; const sm = new THREE.SpriteMaterial({ map: glow, color: '#d9c7c4', transparent: true, depthWrite: false, opacity: 0.2, fog: false });
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(sm.clone()); g.add(s); this.smoke.push(s); }
  }
  update(t) {
    this.smoke.forEach((s, i) => { const k = ((t * 0.045 + i / this.smoke.length) % 1); s.position.set(2.5 + k * k * 7 + Math.sin(t * 0.4 + i) * 0.5 * k, 6.8 + k * 11, -1.2); s.scale.setScalar(1.3 + k * 6.5); s.material.opacity = 0.30 * Math.sin(Math.PI * Math.min(1, k * 1.05)) * (1 - k * 0.5); });
  }
}
