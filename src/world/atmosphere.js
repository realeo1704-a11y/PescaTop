// Cielo al tramonto, nebbia coerente col cielo e texture del cielo "cotta" una volta sola all'avvio.
import * as THREE from 'three';
import { SUN } from '../core/config.js';

const v3 = (v) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;

// Colore del cielo senza nuvole: lo usano cielo, nebbia e acqua, così l'orizzonte si fonde sempre.
export const SKY_GLSL = /* glsl */`
const vec3 SUN = ${v3(SUN)};
vec3 skyBase(vec3 d){
  float t = clamp(d.y, 0.0, 1.0);
  float s = dot(normalize(d.xz + 1e-5), normalize(SUN.xz)) * .5 + .5;
  vec3 horizon = mix(vec3(.46,.40,.50), vec3(1.25,.60,.27), pow(s, 3.0));
  vec3 mid     = mix(vec3(.26,.34,.50), vec3(.62,.50,.44), pow(s, 2.5));
  vec3 zenith  = vec3(.060,.150,.33);
  vec3 c = mix(horizon, mid, smoothstep(.0, .24, t));
  c = mix(c, zenith, smoothstep(.10, .85, t));
  float m = max(dot(d, SUN), 0.0);
  c += vec3(1.0,.46,.16) * (pow(m, 10.0) * .32 + pow(m, 90.0) * .55);
  return c;
}`;

// Sostituisce la nebbia di Three.js per tutti i materiali: viene calcolata in luce lineare,
// prima del tone mapping, e prende il colore del cielo nella stessa direzione.
export function installFog() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogW = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
    varying vec3 vFogW; uniform vec3 fogColor;
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear; uniform float fogFar;
    #endif
    ${SKY_GLSL}
    vec3 applyFog(vec3 c){
      #ifdef FOG_EXP2
        float d = length(vFogW); vec3 r = vFogW / max(d, 1e-4);
        float f = 1.0 - exp(-pow(d * fogDensity, 1.25));
        r.y = max(r.y * .6, .012);
        return mix(c, skyBase(normalize(r)) * .92, f);
      #else
        return c;
      #endif
    }
  #endif`;
  C.opaque_fragment += '\n#ifdef USE_FOG\n gl_FragColor.rgb = applyFog(gl_FragColor.rgb);\n#endif\n';
  C.fog_fragment = '';
}

const CLOUDS = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
vec3 clouds(vec3 d, vec3 sky){
  float m = max(dot(d, SUN), 0.0);
  // velature alte e sfilacciate
  vec2 p = d.xz / (d.y + .16);
  vec2 q = p * vec2(.55, 1.5) + vec2(4.0, 1.0);
  float w = fbm(q * .9 + fbm(q * 1.7) * .9);
  float hi = smoothstep(.44, .74, w) * smoothstep(.02, .22, d.y);
  vec3 lit = mix(vec3(.95,.52,.42), vec3(1.9,.98,.48), pow(m, 3.0));
  vec3 c = mix(sky, lit, hi * .72);
  // cumuli bassi, con base violacea e bordo illuminato
  float az = atan(d.x, -d.z);
  vec2 b = vec2(az * 3.2, d.y * 11.0);
  float n = fbm(b + vec2(2.0, 0.)) , n2 = fbm(b + vec2(2.0,0.) + vec2(-SUN.x, -.35) * .28);
  float band = smoothstep(.02,.10,d.y) * (1.0 - smoothstep(.16,.42,d.y));
  float cu = smoothstep(.47, .60, n + band * .12 - .06) * band;
  float edge = clamp((n - n2) * 5.0 + .42, 0., 1.);
  vec3 cc = mix(vec3(.36,.29,.40), mix(vec3(1.05,.60,.48), vec3(2.0,1.0,.5), pow(m, 4.0)), edge);
  return mix(c, mix(cc, sky, .22), cu * .88);
}`;

export function buildSky(renderer) {
  const W = 4096, H = 1024;
  const rt = new THREE.WebGLRenderTarget(W, H, {
    type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false,
    wrapS: THREE.RepeatWrapping,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 vUv; ${SKY_GLSL} ${CLOUDS}
      void main(){ float az=(vUv.x-.5)*6.2831853, el=vUv.y*vUv.y*1.5707963;
        vec3 d=vec3(sin(az)*cos(el), sin(el), -cos(az)*cos(el));
        gl_FragColor=vec4(clouds(d, skyBase(d)),1.); }`,
  }));
  const s = new THREE.Scene(); s.add(quad);
  renderer.setRenderTarget(rt);
  renderer.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(null);
  quad.geometry.dispose(); quad.material.dispose();

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { tSky: { value: rt.texture } },
    vertexShader: `varying vec3 vD; void main(){ vD = position;
      vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform sampler2D tSky; ${SKY_GLSL}
      void main(){ vec3 d = normalize(vD);
        float el = asin(clamp(d.y, 0.0, 1.0));
        vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + .5, sqrt(el / 1.5707963));
        // gradienti espliciti: evita la cucitura dietro le spalle
        vec3 c = textureLod(tSky, uv, 0.0).rgb;
        float m = dot(d, SUN);
        c += vec3(10.0,6.0,2.8) * smoothstep(.99982, .99992, m) + vec3(1.5,.75,.28) * pow(max(m,0.), 1400.);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  return dome;
}
