// Pioggia: scie istanziate attorno alla testa, mosse nello shader.
import * as THREE from 'three';
import { uTime } from '../core/config.js';
import { makeRng } from '../core/noise.js';

export class Rain {
  constructor() {
    const n = 2600, r = makeRng(9), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([(r() - 0.5) * 22, r() * 9, (r() - 0.5) * 22, 0.7 + r() * 0.6], i * 4); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; this.u = { uTime, uK: { value: 0 }, uC: { value: new THREE.Vector3() }, uL: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec4 aP; uniform float uTime; uniform vec3 uC; varying float vA; void main(){ vec3 p=aP.xyz; p.y=mod(p.y-uTime*8.5*aP.w,9.); p.x+=p.y*.10; p.xz=mod(p.xz-uC.xz+11.,22.)-11.+uC.xz; p.y+=uC.y-.2; vec3 v=p-cameraPosition; vec3 s=normalize(cross(vec3(.1,1.,0.),v)); float d=length(v); p+=s*position.x*max(.0016,d*.00085)+vec3(.1,1.,0.)*position.y*.24*aP.w; vA=smoothstep(11.,6.,d)*smoothstep(.35,1.1,d); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `varying float vA; uniform float uK,uL; void main(){ gl_FragColor=vec4(vec3(.78,.84,.90)*uL,vA*uK*.55); }` })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8;
  }
  set(k, light) { this.u.uK.value = k; this.u.uL.value = light; this.mesh.visible = k > 0.02; }
  follow(x, z) { this.u.uC.value.set(x, 0, z); }
  update() {}
}
