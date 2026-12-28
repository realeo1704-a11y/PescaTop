// Texture fotografiche (Poly Haven / ambientCG, CC0) e materiale del terreno a strati.
import * as THREE from 'three';
import { patch } from './atmosphere.js';

export const LAYERS = ['erba', 'bosco', 'roccia', 'scoglio', 'sabbia', 'ghiaia'];
const SIZE = 1024, tex = {};
export const ground = { tAlb: { value: null }, tNor: { value: null }, mean: [] };

async function img(name) { const b = await (await fetch(`assets/tex/${name}.webp`)).blob(); return createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
async function arrayTexture(names, srgb) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const x = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(SIZE * SIZE * 4 * names.length);
  const imgs = await Promise.all(names.map(img)); imgs.forEach((im, i) => { x.drawImage(im, 0, 0, SIZE, SIZE); const d = x.getImageData(0, 0, SIZE, SIZE).data; data.set(d, i * SIZE * SIZE * 4); if (srgb) { let r = 0, g = 0, b = 0; for (let k = 0; k < d.length; k += 256) { r += (d[k] / 255) ** 2.2; g += (d[k + 1] / 255) ** 2.2; b += (d[k + 2] / 255) ** 2.2; } const n = d.length / 256; ground.mean[i] = new THREE.Vector3(r / n, g / n, b / n); } im.close?.(); });
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, names.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; return t;
}
export async function loadMaterials() {
  const L = new THREE.TextureLoader(), get = async (n, srgb = true, rep = true) => { const t = await L.loadAsync(`assets/tex/${n}.webp`); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; tex[n] = t; };
  const list = [['tavole'], ['tavole_n', false], ['legno'], ['corda'], ['ciuffo', true, false], ...['pine', 'oak', 'birch'].flatMap((b) => [[`cort_${b}`], [`cort_${b}_n`, false]]), ...['pine', 'oak', 'ash', 'aspen'].map((b) => [`foglia_${b}`, true, false])];
  const [a, n] = await Promise.all([arrayTexture(LAYERS, true), arrayTexture(LAYERS.map((l) => `${l}_n`), false), ...list.map((q) => get(...q))]); ground.tAlb.value = a; ground.tNor.value = n; return tex;
}
export const T = tex;

const PARS = `uniform mediump sampler2DArray tAlb, tNor; uniform vec4 uLay, uScl; uniform vec3 uTint[4]; uniform vec4 uSnow; varying vec4 vW; varying vec3 vWp, vWn;
vec4 gW; vec3 gN;
vec3 lay(float l, vec2 u, float far){ vec3 a=texture(tAlb,vec3(u,l)).rgb, b=texture(tAlb,vec3(u*.137+.31,l)).rgb; return mix(a,b*1.02,far); }
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float vno(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }`;
// Quattro strati per luogo; la roccia (strato 2) è proiettata dal lato giusto sui pendii.
const ALB = `{ float dc=length(vWp-cameraPosition); float far=smoothstep(7.,46.,dc); vec3 n=normalize(vWn), an=abs(n); vec2 uS = an.x>an.z ? vWp.zy : vWp.xy; vec2 uR = mix(vWp.xz, uS, step(.62, 1.-an.y+.24)); 
  float br=vno(vWp.xz*.9)*.5+vno(vWp.xz*.23)*.5; vec4 w=vW; w=pow(max(w+(br-.5)*.55*step(.02,w)*step(w,vec4(.98)),0.),vec4(3.)); w/=dot(w,vec4(1.))+1e-4; gW=w; vec3 c=vec3(0.), nn=vec3(0.);
  if(w.x>.02){ c+=w.x*lay(uLay.x,vWp.xz*uScl.x,far)*uTint[0]; if(far<.95) nn+=w.x*(texture(tNor,vec3(vWp.xz*uScl.x,uLay.x)).xyz*2.-1.); }
  if(w.y>.02){ c+=w.y*lay(uLay.y,vWp.xz*uScl.y,far)*uTint[1]; if(far<.95) nn+=w.y*(texture(tNor,vec3(vWp.xz*uScl.y,uLay.y)).xyz*2.-1.); }
  if(w.z>.02){ c+=w.z*lay(uLay.z,uR*uScl.z*3.,far)*uTint[2]; nn+=w.z*(texture(tNor,vec3(uR*uScl.z*mix(3.,.41,step(.5,far)),uLay.z)).xyz*2.-1.)*1.3; }
  if(w.w>.02){ c+=w.w*lay(uLay.w,vWp.xz*uScl.w,far)*uTint[3]; if(far<.95) nn+=w.w*(texture(tNor,vec3(vWp.xz*uScl.w,uLay.w)).xyz*2.-1.); }
  float mac=vno(vWp.xz*.045)*.6+vno(vWp.xz*.011)*.6; c*=.72+mac*.52; 
  float sn=smoothstep(uSnow.x,uSnow.y,vWp.y+vno(vWp.xz*.05)*uSnow.z)*smoothstep(.58,.84,n.y+nn.y*.10); c=mix(c,vec3(.56,.60,.68),sn); nn*=1.-sn*.7;
  #ifdef UWBED
  #else
  float wet=1.-smoothstep(.02,.24,vWp.y); c*=mix(1.,.50,wet); c*=1.-uAir.w*.30;
  #endif
  diffuseColor.rgb=c; vec3 t=normalize(vec3(1.,0.,0.)-n*n.x), b=cross(t,n); gN=normalize(n+(t*nn.x+b*nn.y)*(1.-far)*1.15); }`;

export function groundMaterial(cfg, under = false) {
  const m = new THREE.MeshLambertMaterial({ fog: true }); if (under) m.defines = { UWBED: 1 };
  const u = { tAlb: ground.tAlb, tNor: ground.tNor, uLay: { value: new THREE.Vector4(...cfg.layers) }, uScl: { value: new THREE.Vector4(...(cfg.scale || [0.32, 0.35, 0.16, 0.42])) }, uTint: { value: (cfg.tint || [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]]).map((c) => new THREE.Vector3(...c)) }, uSnow: { value: new THREE.Vector4(...(cfg.snow || [9000, 9001, 0]), 0) } };
  return patch(m, under ? 'ground-uw' : 'ground', (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec4 aW; varying vec4 vW; varying vec3 vWp, vWn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=aW; vWp=position; vWn=normal;');
    let f = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + (under ? 'uniform vec4 uAir;\n' : '') + PARS);
    if (under) f = f.replaceAll('cameraPosition', '(cameraPosition-uUwOff)');
    s.fragmentShader = f.replace('#include <map_fragment>', ALB).replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(gN,0.)).xyz);');
  });
}

// Rocce e massi: stesse texture, proiettate su tre assi nello spazio dell'oggetto.
export function rockMaterial(layer = 2, tint = [1, 1, 1], scale = 0.45, key = 'rock') {
  return patch(new THREE.MeshLambertMaterial(), key, (s) => {
    Object.assign(s.uniforms, { tAlb: ground.tAlb, tNor: ground.tNor, uL: { value: layer }, uS: { value: scale }, uT: { value: new THREE.Vector3(...tint) } });
    s.vertexShader = 'varying vec3 vWp, vWn;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 M = modelMatrix;
      #ifdef USE_INSTANCING
        M = modelMatrix*instanceMatrix;
      #endif
        vWp=(M*vec4(position,1.)).xyz; vWn=normalize(mat3(M)*normal); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nuniform mediump sampler2DArray tAlb, tNor; uniform float uL,uS; uniform vec3 uT; varying vec3 vWp,vWn; vec3 gN;')
      .replace('#include <map_fragment>', `{ vec3 n=normalize(vWn); vec3 w=pow(abs(n),vec3(6.)); w/=w.x+w.y+w.z; vec3 c=vec3(0.), q=vec3(0.);
        if(w.x>.05){ c+=w.x*texture(tAlb,vec3(vWp.zy*uS,uL)).rgb; vec3 k=texture(tNor,vec3(vWp.zy*uS,uL)).xyz*2.-1.; q+=w.x*vec3(0.,k.y,k.x); }
        if(w.y>.05){ c+=w.y*texture(tAlb,vec3(vWp.xz*uS,uL)).rgb; vec3 k=texture(tNor,vec3(vWp.xz*uS,uL)).xyz*2.-1.; q+=w.y*vec3(k.x,0.,k.y); }
        if(w.z>.05){ c+=w.z*texture(tAlb,vec3(vWp.xy*uS,uL)).rgb; vec3 k=texture(tNor,vec3(vWp.xy*uS,uL)).xyz*2.-1.; q+=w.z*vec3(k.x,k.y,0.); }
        float wet=1.-smoothstep(.0,.16,vWp.y); diffuseColor.rgb*=c*uT*mix(1.,.45,wet); gN=normalize(n+q*1.2); }`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);');
  });
}
