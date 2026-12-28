// Superficie del lago: riflesso da cubemap statica (corretta per parallasse), scintillio del sole,
// cerchi generati da galleggiante e pesci. Niente riflessi in tempo reale: sul visore costerebbero troppo.
import * as THREE from 'three';
import { makeNoise } from '../core/noise.js';
import { SKY_GLSL } from './atmosphere.js';
import { DEPTH_MAP, LAKE, shoreDist } from './terrain.js';
import { uTime } from '../core/config.js';

const WAVES = [ // direzione x,z – numero d'onda – ampiezza – velocità
  [0.8, 0.6, 1.1, 0.016, 1.5], [-0.5, 0.86, 1.9, 0.010, 2.1], [0.95, -0.3, 0.55, 0.018, 1.0],
];
export function waveHeight(x, z, t) {
  let h = 0;
  for (const [dx, dz, k, a, w] of WAVES) h += a * Math.sin((x * dx + z * dz) * k + t * w);
  return h;
}
const WAVE_GLSL = `float waveH(vec2 p, float t){ return ${WAVES.map(([x, z, k, a, w]) =>
  `${a.toFixed(4)}*sin(dot(p,vec2(${x.toFixed(3)},${z.toFixed(3)}))*${k.toFixed(3)}+t*${w.toFixed(3)})`).join('+')}; }`;

function normalTexture() {
  const n = 512, N = makeNoise(5), h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++)
    h[j * n + i] = N.fbm(i / n * 8, j / n * 8, 5, 8) + 0.35 * Math.abs(N.noise(i / n * 14, j / n * 14, 14));
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const g = (a, b) => h[((b + n) % n) * n + ((a + n) % n)];
    const o = (j * n + i) * 4;
    d[o] = 127.5 + (g(i + 1, j) - g(i - 1, j)) * 1500 ; d[o + 1] = 127.5 + (g(i, j + 1) - g(i, j - 1)) * 1500;
    d[o + 2] = 127.5 + h[j * n + i] * 120; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(new Uint8Array(new Uint8ClampedArray(d)), n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// Distanza della riva dal punto in cui è ripresa la cubemap, per ogni direzione:
// così baita, isolotto e alberi si specchiano al posto giusto.
const PROBE = { x: LAKE.x - 4, z: LAKE.z + 45 };
function shoreTexture() {
  const n = 512, d = new Uint8Array(n * 4), raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * Math.PI * 2 - Math.PI; let r = 4;
    while (r < 200 && shoreDist(PROBE.x + Math.sin(a) * r, PROBE.z - Math.cos(a) * r) < 3) r += 0.5;
    raw[i] = r;
  }
  for (let i = 0; i < n; i++) { // sfumatura: un salto netto si vedrebbe come una riga verticale nel riflesso
    let s = 0, w = 0; for (let k = -16; k <= 16; k++) { const g = Math.exp(-k * k / 90); s += raw[(i + k + n) % n] * g; w += g; }
    d[i * 4] = s / w / 200 * 255; d[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, 1); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

export const MAX_RIPPLES = 10;

export class Water {
  constructor(depthTex) {
    this.ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0));
    this.next = 0;
    this.uniforms = {
      uTime, tNormal: { value: normalTexture() }, tDepth: { value: depthTex },
      tEnv: { value: null }, tShore: { value: shoreTexture() }, uProbe: { value: new THREE.Vector3() }, uRipples: { value: this.ripples },
    };
    const R = 74, A = 144, pos = [], idx = [];
    for (let j = 0; j <= R; j++) for (let i = 0; i < A; i++) {
      const r = 0.05 + 330 * Math.pow(j / R, 3.1), a = i / A * Math.PI * 2;
      pos.push(Math.sin(a) * r, 0, Math.cos(a) * r);
    }
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) {
      const a = j * A + i, b = j * A + (i + 1) % A, c = a + A, d = b + A; idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `uniform float uTime; varying vec3 vP; ${WAVE_GLSL}
        void main(){ vec4 w = modelMatrix*vec4(position,1.); w.y += waveH(w.xz,uTime) * smoothstep(90.,20.,length(position.xz)); vP=w.xyz;
        gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float;
        uniform float uTime; uniform sampler2D tNormal, tDepth, tShore; uniform samplerCube tEnv; uniform vec3 uProbe;
        uniform vec4 uRipples[${MAX_RIPPLES}]; varying vec3 vP;
        ${SKY_GLSL}
        void main(){
          vec3 V = vP - cameraPosition; float dist = length(V); V /= dist;
          vec2 p = vP.xz; float t = uTime;
          vec2 n1 = texture2D(tNormal, p*.034 + vec2(.006,.004)*t).xy*2.-1.;
          vec2 n2 = texture2D(tNormal, p*.121 + vec2(-.013,.009)*t).xy*2.-1.;
          vec2 n3 = texture2D(tNormal, p*.43 + vec2(.021,-.030)*t).xy*2.-1.;
          float calm = texture2D(tNormal, p*.0045 + vec2(.0012,.0007)*t).z;      // chiazze di calma e brezza
          float breeze = smoothstep(.40,.66,calm);
          float far = 1.0/(1.0 + dist*.016);
          vec2 g = (n1*.050 + n2*.052*(.45+.55*breeze) + n3*.040*(.25+.75*breeze)) * mix(.55,1.,far);
          // cerchi
          float foam = 0.0;
          for(int i=0;i<${MAX_RIPPLES};i++){ vec4 r=uRipples[i]; float age=t-r.z;
            if(age<0. || age>5.) continue;
            vec2 q=p-r.xy; float d=length(q); float front=age*1.15;
            float env=exp(-pow((d-front*.72)/(.16+age*.36),2.))*exp(-age*.95)*smoothstep(0.,.08,age);
            g += (q/max(d,.02))*cos((d-front)*17.)*env*r.w*.42;
            foam += exp(-pow((d-front*.55)/(.05+age*.08),2.))*exp(-age*3.2)*r.w*.5;
          }
          vec3 N = normalize(vec3(-g.x,1.,-g.y));
          vec3 R = reflect(V,N); R.y = abs(R.y)+.004; R = normalize(R);
          // la cubemap è ripresa da un punto solo: si corregge cercando dove il raggio incontra la riva
          vec3 o = vP-uProbe, Rc = R; float b=dot(o,R), oo=dot(o,o), rad=104.;
          for(int i=0;i<3;i++){ float h=b*b-oo+rad*rad; Rc = h>0. ? o+R*max(-b+sqrt(h),.1) : o+R*20.;
            rad = mix(rad, texture2D(tShore, vec2(atan(Rc.x,-Rc.z)/6.2831853+.5,.5)).r*200., i==0?1.:.6); }
          vec3 refl = textureCube(tEnv, Rc).rgb;
          float cosT = max(dot(-V,N),0.);
          float F = .025 + .975*pow(1.-cosT,5.);
          F = mix(F, max(F,.16), .6);
          float depth = texture2D(tDepth, (p-vec2(${DEPTH_MAP.x0}.,${DEPTH_MAP.z0}.))/${DEPTH_MAP.size}.).r;
          vec3 deep = vec3(.006,.040,.050), shallow = vec3(.075,.105,.062);
          vec3 body = mix(shallow, deep, smoothstep(0.,.34,depth));
          body += vec3(.030,.065,.050)*pow(max(dot(V,SUN)*.5+.5,0.),3.)*(.5+.5*n1.x);
          vec3 col = mix(body, refl, F);
          // scintillio
          vec3 Ns = normalize(vec3(-(g.x+n3.x*.05*far), 1., -(g.y+n3.y*.05*far)));
          float s = max(dot(reflect(V,Ns),SUN),0.);
          col += vec3(1.,.55,.24)*(pow(s,900.)*16. + pow(s,120.)*.75);
          float edge = smoothstep(.055,.0,depth + n2.x*.02);
          col = mix(col, vec3(.62,.55,.48), clamp(edge*.35 + foam,0.,.75));
          float f = 1.0 - exp(-pow(dist*.00135,1.25)); vec3 r=V; r.y=.012;
          col = mix(col, skyBase(normalize(r))*.92, f);
          gl_FragColor = vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.position.set(0, 0, 0);
    this.mesh.renderOrder = -5;
  }

  ripple(x, z, amp = 1) {
    this.ripples[this.next].set(x, z, uTime.value, amp);
    this.next = (this.next + 1) % MAX_RIPPLES;
  }

  // Fotografa cielo e rive una volta sola: serve all'acqua e come luce ambiente.
  capture(renderer, scene, hide) {
    const rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cam = new THREE.CubeCamera(0.5, 2000, rt);
    this.uniforms.uProbe.value.set(PROBE.x, 0.0, PROBE.z);
    cam.position.set(PROBE.x, 0.25, PROBE.z);
    const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); this.mesh.visible = false;
    cam.update(renderer, scene);
    hide.forEach((o, i) => { o.visible = vis[i]; }); this.mesh.visible = true;
    this.uniforms.tEnv.value = rt.texture;
    return rt.texture;
  }
}
