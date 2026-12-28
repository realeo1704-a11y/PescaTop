// Vita attorno all'acqua: anatre, uccelli o gabbiani, pulviscolo di giorno e lucciole di notte.
import * as THREE from 'three';
import { makeRng } from '../core/noise.js';
import { paint, place, merge, cyl } from './geo.js';
import { waveHeight } from './water.js';
import { uTime } from '../core/config.js';
import { patch } from './atmosphere.js';

function duckGeo(male) {
  const S = (a, b) => new THREE.SphereGeometry(1, a, b), p = [], body = S(18, 12), q = body.attributes.position; for (let i = 0; i < q.count; i++) { const z = q.getZ(i); q.setY(i, q.getY(i) * (z > 0.2 ? 1 - (z - 0.2) * 0.35 : 1) + (z > 0.55 ? (z - 0.55) * 0.75 : 0)); } body.computeVertexNormals();
  p.push(paint(place(body, 0, 0.045, 0, 0, 0, 0, 0.105, 0.085, 0.19), male ? '#b9b1a4' : '#8a6440', (c, x, y, z) => { if (z < -0.09 && male) c.set('#5b3323'); if (z > 0.12) c.set(male ? '#26262a' : '#5f4127'); c.multiplyScalar(0.85 + 0.25 * Math.sin(z * 120) * Math.sin(x * 90 + y * 70)); })); for (const s of [-1, 1]) p.push(paint(place(S(12, 8), s * 0.088, 0.075, 0.03, 0.1, 0, 0, 0.028, 0.055, 0.135), male ? '#8c7f70' : '#6d4c30', (c, x, y, z) => c.multiplyScalar(0.8 + 0.3 * Math.sin(z * 160))));
  const head = male ? '#1f5a3c' : '#94704a'; p.push(paint(place(cyl(0.032, 0.05, 0.13, 12), 0, 0.135, -0.135, 0.25, 0, 0), head, (c, x, y) => { if (male && y < 0.105) c.set('#efe9dc'); }), paint(place(S(14, 10), 0, 0.215, -0.16, 0, 0, 0, 0.044, 0.044, 0.055), head), paint(place(S(8, 6), 0, 0.203, -0.225, 0.12, 0, 0, 0.021, 0.0095, 0.04), '#e0a02c')); for (const s of [-1, 1]) p.push(paint(place(S(6, 5), s * 0.036, 0.228, -0.182, 0, 0, 0, 0.0075), '#0b0b0b')); return merge(p);
}
const DUCKS = { lago: [13, -19, 7.5, 7], fiume: [-15, -14, 6, 5] };
export class Wildlife {
  constructor(water, spotId) {
    this.water = water; this.group = new THREE.Group(); this.id = spotId; const r = makeRng(88), sea = spotId === 'mare'; this.ducks = [];
    if (DUCKS[spotId]) { const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); this.ducks = [true, false, false].map((m, i) => { const d = new THREE.Mesh(duckGeo(m), mat); d.scale.setScalar(m ? 1.25 : 1.12); this.group.add(d); return { m: d, lag: i * 0.75, off: (i - 1) * 0.45, next: 0 }; }); }
    const pos = []; for (const s of [-1, 1]) pos.push(0, 0, -0.16, s * 0.55, 0, 0.05, 0, 0, 0.16, s * 0.55, 0, 0.05, s * 0.55, 0, -0.11, s * 1.15, 0, 0.13, 0, 0, -0.16, s * 0.55, 0, -0.11, s * 0.55, 0, 0.05); pos.push(-0.05, 0, -0.1, 0, 0, -0.42, 0.05, 0, -0.1, -0.05, 0, 0.1, 0.05, 0, 0.1, 0, 0, 0.36); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const bm = patch(new THREE.MeshBasicMaterial({ color: sea ? '#b9bcc0' : '#241d22', side: THREE.DoubleSide }), 'birds', (s) => { s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float ph=float(gl_InstanceID)*1.7; float a=abs(position.x); transformed.y+=a*(.10+.55*sin(uTime*7.+ph)*smoothstep(-.4,.5,sin(uTime*.5+ph)))-max(a-.55,0.)*.35*cos(uTime*7.+ph); }`); }); this.birds = new THREE.InstancedMesh(g, bm, 9); this.birds.frustumCulled = false; this.group.add(this.birds); this.o = new THREE.Object3D();
    const n = 110, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = (r() - 0.5) * 18; a[i * 3 + 1] = 0.2 + r() * 3; a[i * 3 + 2] = -r() * 15 + 5; } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(a, 3)); this.uN = { value: 0 };
    this.motes = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uN: this.uN }, vertexShader: `uniform float uTime,uN; varying float vA; void main(){ vec3 p=position; float k=p.x*7.+p.z*3.; p.x+=sin(uTime*.23+k)*.8; p.y+=sin(uTime*.31+k*1.7)*.35; p.z+=cos(uTime*.19+k)*.6; vA=mix(.35+.65*pow(.5+.5*sin(uTime*1.3+k*5.),2.), 2.2*pow(.5+.5*sin(uTime*1.7+k*9.),6.), uN); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(projectionMatrix[1][1]*mix(9.,20.,uN)/-m.z,1.5,16.); }`, fragmentShader: `varying float vA; uniform float uN; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(1.,.80,.52)*.55,vec3(.75,1.,.25),uN)*pow(max(0.,1.-d),1.8)*vA*.8,1.); }` })); this.motes.frustumCulled = false; this.group.add(this.motes);
  }
  setTime(id, rain) { this.uN.value = id === 'notte' ? 1 : 0; this.motes.visible = rain < 0.5 && this.id !== 'mare'; this.birds.visible = id !== 'notte' && rain < 0.5; }
  follow(x, z) { this.motes.position.set(x, 0.5, z); }
  update(dt, t) {
    const D = DUCKS[this.id]; for (const d of this.ducks) { const k = (t - d.lag * 1.6) * 0.045 + 0.6, x = D[0] + Math.cos(k) * D[2] + d.off, z = D[1] + Math.sin(k) * D[3] + d.off * 0.6; d.m.position.set(x, waveHeight(x, z, t) - 0.012, z); d.m.rotation.set(Math.sin(t * 1.3 + d.lag * 3) * 0.03, Math.atan2(Math.sin(k) * D[2], -Math.cos(k) * D[3]), Math.sin(t * 1.7 + d.lag * 5) * 0.04); if (t > d.next) { d.next = t + 2.6; this.water.ripple(x, z, 0.16); } }
    const sea = this.id === 'mare'; for (let i = 0; i < 9; i++) { let x, y, z, dir; if (sea) { const k = t * (0.10 + i * 0.007) + i * 2.1, R = 13 + i * 4; x = Math.sin(k) * R + 14; z = -38 + Math.cos(k) * R; y = 11 + i * 1.6 + Math.sin(t * 0.5 + i) * 1.4; dir = k - Math.PI / 2; } else { const row = Math.ceil(i / 2), s = i % 2 ? 1 : -1, k = ((t * 0.012 + 0.32) % 1) * Math.PI * 2, R = 165; dir = Math.atan2(-Math.cos(k), -Math.sin(k) * 0.8); x = Math.sin(k) * R + Math.cos(dir) * s * row * 3.2 + Math.sin(dir) * row * 3.4; z = -60 - Math.cos(k) * R * 0.8 - Math.sin(dir) * s * row * 3.2 + Math.cos(dir) * row * 3.4; y = 44 + Math.sin(t * 0.4 + i) * 0.8 + row * 0.5; } this.o.position.set(x, y, z); this.o.rotation.set(0, dir, sea ? 0.25 : 0); this.o.scale.setScalar(sea ? 0.75 : 1.7); this.o.updateMatrix(); this.birds.setMatrixAt(i, this.o.matrix); } this.birds.instanceMatrix.needsUpdate = true;
  }
}
