// Cielo fotografico, luce, foschia e tone mapping. Tutti i materiali leggono gli stessi valori (ATM),
// così ora del giorno, meteo e luogo si cambiano senza ricompilare gli shader.
import * as THREE from 'three';
import { uTime } from '../core/config.js';

export const ATM = {
  uTime, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  tHaze: { value: null }, tCaustic: { value: null },
  uAir: { value: new THREE.Vector4(0.0011, 0, 0.5, 0) },   // densità, foschia bassa, altezza foschia, bagnato
  uUwOff: { value: new THREE.Vector3() }, uUw: { value: new THREE.Vector4(1, 1, 12, 0) }, uUwCol: { value: new THREE.Color(0.05, 0.15, 0.15) }, // sott'acqua: luce, caustiche, visibilità
};

// u: azimut del sole nella foto. el: altezza della luce. Colori in luce lineare.
export const TIMES = {
  alba:     { name: 'Alba', file: 'alba', u: 0.606, el: 11, sun: [1.0, 0.72, 0.46], i: 4.2, sky: [0.62, 0.72, 0.90], ground: [0.30, 0.29, 0.24], hi: 1.9, gain: 1.25, air: [0.0013, 0.42, 0.36], water: 1.0 },
  giorno:   { name: 'Giorno', file: 'giorno', u: 0.600, el: 38, sun: [1.0, 0.93, 0.80], i: 5.6, sky: [0.60, 0.74, 0.96], ground: [0.36, 0.34, 0.26], hi: 2.0, gain: 0.92, air: [0.0007, 0.0, 0.5], water: 1.15 },
  tramonto: { name: 'Tramonto', file: 'tramonto', u: 0.668, el: 9, sun: [1.0, 0.52, 0.24], i: 5.2, sky: [0.74, 0.62, 0.82], ground: [0.36, 0.26, 0.22], hi: 1.9, gain: 1.0, air: [0.00085, 0.10, 0.5], water: 0.9 },
  notte:    { name: 'Notte', file: null, u: 0.5, el: 27, sun: [0.50, 0.64, 1.0], i: 1.05, sky: [0.16, 0.24, 0.46], ground: [0.05, 0.07, 0.09], hi: 1.0, gain: 1.0, air: [0.0011, 0.22, 0.35], water: 0.34 },
};
export const TIME_IDS = Object.keys(TIMES);

const TONE = `vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; return clamp((color*(2.51*color+.03))/(color*(2.43*color+.59)+.14), 0., 1.); }`;
// inversa della curva: serve a riportare la foto in luce lineare, così sullo schermo torna identica
const UNTONE = `vec3 untone(vec3 y){ y=min(y,vec3(.985)); vec3 a=2.43*y-2.51, b=.59*y-.03, c=.14*y; return max((-b-sqrt(max(b*b-4.*a*c,0.)))/(2.*a),0.); }`;

export const HAZE_GLSL = `uniform sampler2D tHaze; uniform vec3 uSun, uSunCol; uniform vec4 uAir;
vec3 haze(vec3 d){ return texture2D(tHaze, vec2(atan(d.x,-d.z)/6.2831853+.5, clamp(asin(clamp(d.y,0.,1.))/1.5707963,.02,.98))).rgb; }
vec3 airFog(vec3 c, vec3 w, float camY){ float d=length(w); vec3 r=w/max(d,1e-4); float f=1.-exp(-pow(d*uAir.x,1.22));
  float y0=max(camY,0.), y1=max(camY+w.y,0.); float m=uAir.y*(1.-exp(-d*.013))*exp(-min(y0,y1)*uAir.z*.35); f=max(f,clamp(m,0.,.92)*(1.-f)+f);
  vec3 h=haze(normalize(vec3(r.x,max(r.y*.5,.015),r.z))); return mix(c,h,f); }`;
export const CAUSTIC_GLSL = `uniform sampler2D tCaustic; uniform vec3 uUwOff; uniform vec4 uUw; uniform float uTime;
float caustic(vec3 p){ vec2 q=p.xz+p.y*vec2(.35,.2); float a=texture2D(tCaustic,q*.21+vec2(.021,.013)*uTime).r, b=texture2D(tCaustic,q*.17-vec2(.017,.024)*uTime+.4).r; return min(a,b)*2.6; }`;

export function installAtmosphere() {
  const C = THREE.ShaderChunk;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', TONE);
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogW = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
  // FogExp2 = aria; Fog = acqua (con caustiche)
  C.fog_pars_fragment = `#ifdef USE_FOG
    varying vec3 vFogW; uniform vec3 fogColor;
    #ifdef FOG_EXP2
      uniform float fogDensity; ${HAZE_GLSL}
    #else
      uniform float fogNear, fogFar; uniform vec3 uUwCol; ${CAUSTIC_GLSL}
      vec3 waterFog(vec3 c, vec3 w, float d){ vec3 r=w/max(d,1e-4); vec3 fc=uUwCol*(.55+.75*smoothstep(-.7,.9,r.y))*uUw.x; vec3 k=vec3(1.55,1.,.9); return mix(fc,c,exp(-pow(d/uUw.z,1.25)*k)); }
    #endif
  #endif`;
  C.opaque_fragment += `
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      gl_FragColor.rgb = airFog(gl_FragColor.rgb, vFogW, cameraPosition.y);
    #else
      { vec3 wp = vFogW + cameraPosition - uUwOff; float dp = max(-wp.y, 0.); gl_FragColor.rgb *= uUw.x*exp(-dp*vec3(.13,.05,.045))*(.58 + uUw.y*caustic(wp)*1.25*exp(-dp*.07)); gl_FragColor.rgb = waterFog(gl_FragColor.rgb, vFogW, length(vFogW)); }
    #endif
  #endif`;
  // rete di sicurezza: un colore non valido o fuori scala non deve entrare nei riflessi, da lì si spargerebbe ovunque
  C.opaque_fragment += '\n  { vec3 q = gl_FragColor.rgb; gl_FragColor.rgb = vec3(q.r >= 0. ? min(q.r, 64.) : 0., q.g >= 0. ? min(q.g, 64.) : 0., q.b >= 0. ? min(q.b, 64.) : 0.); }';
  C.fog_fragment = '';
  THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, ATM); };
}
// Modifica un materiale di Three.js mantenendo i valori condivisi.
export function patch(mat, key, fn) { mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, ATM); fn(s); }; mat.customProgramCacheKey = () => key; return mat; }

const NOISE = `float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }`;

export class Sky {
  constructor(renderer) {
    this.r = renderer; this.photos = {};
    this.rt = new THREE.WebGLRenderTarget(4096, 1024, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping });
    this.low = new THREE.WebGLRenderTarget(128, 32, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
    this.u = { tPhoto: { value: blank }, uRot: { value: 0 }, uGain: { value: 1 }, uNight: { value: 0 }, uRain: { value: 0 }, uSunD: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector4(1, 1, 1, 1) } }; this.blank = blank;
    const V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
    this.bakeMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: V, fragmentShader: `varying vec2 vUv; uniform sampler2D tPhoto; uniform float uRot,uGain,uNight,uRain; uniform vec3 uSunD; uniform vec4 uTint; ${UNTONE} ${NOISE}
      void main(){ float az=(vUv.x-.5)*6.2831853, el=vUv.y*1.5707963; vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)); vec3 c;
        float m=max(dot(d,uSunD),0.); vec2 pl=d.xz/(d.y+.14);
        if(uNight<.5){ c=untone(textureLod(tPhoto, vec2(fract(vUv.x+uRot), vUv.y), 0.).rgb)*uGain; float lm=dot(c,vec3(.25,.6,.15)); c=max(mix(vec3(lm),c,mix(uTint.w,1.,smoothstep(.6,1.5,lm))),0.)*mix(uTint.rgb,vec3(1.),smoothstep(.9,2.5,lm)); }
        else { float t=pow(clamp(d.y,0.,1.),.55); c=mix(vec3(.052,.080,.135),vec3(.0065,.011,.030),t);
          vec3 q=normalize(vec3(.35,.45,-.6)); float bd=dot(d,q)*3.1, band=exp(-bd*bd); float mw=fbm(pl*2.2+4.)*.7+fbm(pl*6.)*.5; c+=band*mw*mw*vec3(.050,.052,.072)*smoothstep(.02,.35,d.y);
          for(int k=0;k<2;k++){ float S=k==0?150.:320.; vec2 g=vec2(az*cos(el)*S/2.,el*S/2.); vec2 id=floor(g); float r=h21(id+float(k)*17.); vec2 o=vec2(h21(id+3.1),h21(id+7.7))*.6+.2; float s=smoothstep(k==0?.17:.22,.0,length(fract(g)-o)); float b=pow(max(0.,r-(k==0?.95:.92))/(k==0?.05:.08),3.)*(k==0?3.2:.9); c+=s*b*mix(vec3(1.,.82,.62),vec3(.72,.84,1.2),h21(id+9.))*smoothstep(.0,.25,d.y)*(1.+band*1.5); }
          c+=vec3(.42,.52,.72)*(pow(m,900.)*.9+pow(m,60.)*.12+pow(m,6.)*.035); float disc=smoothstep(.99985,.99990,m); float cr=fbm((d.xy-uSunD.xy)*160.); c=mix(c,vec3(3.1,3.2,3.1)*(.55+.6*cr),disc);
          float cl=smoothstep(.52,.80,fbm(pl*.8+2.))*smoothstep(.02,.2,d.y); c=mix(c,vec3(.035,.046,.070)*(1.+5.*pow(m,8.)),cl*.65); }
        if(uRain>0.){ float n=fbm(pl*.55+1.), n2=fbm(pl*1.7+n*1.5); float L=dot(c,vec3(.3,.5,.2)); vec3 g=mix(vec3(.34,.38,.43),vec3(.80,.84,.88),clamp(n*.75+n2*.45-.15,0.,1.))*mix(.95,.55,smoothstep(0.,.8,d.y)); g*=mix(1.,.09,uNight); g+=c*.10; c=mix(c,g,uRain*.93); }
        gl_FragColor=vec4(min(c,vec3(40.)),1.); }` });
    this.lowMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture } }, vertexShader: V, fragmentShader: `varying vec2 vUv; uniform sampler2D t; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-3;i<=3;i++) for(int j=-1;j<=2;j++){ float k=exp(-float(i*i)*.16-float(j*j)*.3); c+=min(textureLod(t, vec2(vUv.x+float(i)*.012, clamp(vUv.y+float(j)*.02,.012,.98)),5.).rgb,vec3(.95))*k; w+=k; } c/=w; c.g=min(c.g,mix(c.r,c.b,.42)*1.02+.02); c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.80); gl_FragColor=vec4(c,1.); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bakeMat); this.s = new THREE.Scene(); this.s.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tSky: { value: this.rt.texture }, uDisc: { value: new THREE.Vector4() } },
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `varying vec3 vD; uniform sampler2D tSky; void main(){ vec3 d=normalize(vD); vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+.5, clamp(asin(clamp(d.y,0.,1.))/1.5707963,.0005,.9995));
        gl_FragColor=vec4(textureLod(tSky,uv,0.).rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; ATM.tHaze.value = this.low.texture;
  }
  async load(file) {
    const t = await new THREE.TextureLoader().loadAsync(`assets/sky/${file}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.photos[file] = t;
  }
  // sunAz: dove deve stare il sole nel mondo (rad, 0 = -Z, positivo a destra)
  set(timeId, sunAz, rain, tint) {
    const T = TIMES[timeId], el = THREE.MathUtils.degToRad(T.el), S = ATM.uSun.value.set(Math.sin(sunAz) * Math.cos(el), Math.sin(el), -Math.cos(sunAz) * Math.cos(el));
    const p = T.file ? this.photos[T.file] : this.blank, U = this.u; U.tPhoto.value = p; U.uRot.value = T.u - 0.5 - sunAz / (2 * Math.PI); U.uGain.value = T.gain; U.uNight.value = T.file ? 0 : 1; U.uRain.value = rain; U.uTint.value.set(...(tint && timeId === 'giorno' ? tint : [1, 1, 1, 1])); U.uSunD.value.copy(S);
    ATM.uSunCol.value.setRGB(...T.sun).multiplyScalar(T.i * (1 - rain * 0.82)); ATM.uAir.value.set(T.air[0] * (1 + rain * 1.6), Math.max(T.air[1], rain * 0.35), T.air[2], rain);
    const r = this.r, old = r.getRenderTarget(), xr = r.xr.enabled; r.xr.enabled = false; this.quad.material = this.bakeMat; r.setRenderTarget(this.rt); r.render(this.s, this.cam); this.quad.material = this.lowMat; r.setRenderTarget(this.low); r.render(this.s, this.cam); r.setRenderTarget(old); r.xr.enabled = xr; return T;
  }
}

// Trama delle caustiche (luce che danza sul fondale), calcolata una volta.
export function bakeCaustics(renderer) {
  const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 vUv;
    vec2 h2(vec2 p, float n){ p=mod(p,n); return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
    float cell(vec2 p, float n){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=g+h2(i+g,n)-f; float d=dot(o,o); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return sqrt(b)-sqrt(a); }
    void main(){ vec2 u=vUv; vec2 w=vec2(sin(u.y*18.85+sin(u.x*12.57)),cos(u.x*18.85+cos(u.y*12.57)))*.018; float e=cell((u+w)*5.,5.), e2=cell((u-w)*9.+.5,9.); float c=pow(1.-smoothstep(0.,.42,e),3.)*.85+pow(1.-smoothstep(0.,.40,e2),3.)*.35; gl_FragColor=vec4(vec3(c),1.); }` }));
  const s = new THREE.Scene(); s.add(q); const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.setRenderTarget(old); q.geometry.dispose(); q.material.dispose(); ATM.tCaustic.value = rt.texture;
}
