// Avvio: menu, ciclo di gioco, scelta fra visore, telefono/computer e demo.
import * as THREE from 'three';
import { Game } from './game/game.js';
import { VirtualRig } from './input/virtual.js';
import { FlatInput } from './input/flat.js';
import { XRRig } from './input/xr.js';
import { Director } from './demo/director.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search), capture = Q.has('capture'); // capture: il video viene girato fotogramma per fotogramma

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: capture });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation?.(1);
document.body.prepend(renderer.domElement);
const camera = new THREE.PerspectiveCamera(62, 1, 0.04, 2500);
const size = () => { if (renderer.xr.isPresenting) return; renderer.setPixelRatio(capture ? 1 : Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', size); size();

await new Promise((r) => setTimeout(r, 30)); // lascia comparire il titolo prima del lavoro pesante
const game = new Game(renderer); await game.load();
const virtual = new VirtualRig(), flat = new FlatInput(virtual, game, renderer.domElement, $('act'), $('lake'), $('bar')), xr = new XRRig(renderer, game.scene);
let mode = 'menu', director = new Director(game, virtual, camera), sound = null, last = 0;
Object.assign(globalThis, { game, virtual, xr, camera, renderer, director: () => director, THREE });

function audioOn() {
  if (sound) { sound.x.resume(); return; }
  try { const C = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); sound = new Sound(C); sound.startBeds(C.currentTime + 0.05); game.listeners.push((n, d) => sound.play(n, d)); } catch { /* si gioca senza audio */ }
}
function setMode(m) {
  if (mode === 'demo' && m !== 'demo') director.stop();
  mode = m; game.ui = m === 'xr' ? 0 : matchMedia('(pointer:coarse)').matches ? 1 : 2; $('menu').hidden = m !== 'menu'; $('pad').hidden = m !== 'flat'; $('bar').hidden = true; $('back').hidden = m === 'menu' || m === 'xr'; flat.key = ''; flat.active = m === 'flat';
  game.showHud = m === 'xr' || m === 'demo'; game.setHandsVisible(m !== 'menu');
  for (const h of [game.R, game.Lh]) h.sleeve.scale.z = m === 'xr' ? 0.62 : 1; // nel visore la manica non deve superare il gomito vero
  game.haptic = m === 'xr' ? (h, k, ms) => xr.haptic(h, k, ms) : m === 'flat' && navigator.vibrate ? (h, k, ms) => { if (ms > 40) navigator.vibrate(Math.min(200, ms * k)); } : () => {};
  if (m === 'demo') { game.ui = 0; director.start(); }
  if (m === 'flat') { virtual.yaw = 0; virtual.pitch = -0.1; virtual.off = 'rest'; virtual.set('idle'); }
}

let menuT = 0;
export function tick(dt) {
  if (sound) sound.schedule(sound.x.currentTime + 0.4);
  if (mode === 'xr') { renderer.xr.updateCamera?.(camera); game.update(dt, xr.update(dt, camera)); return; }
  if (mode === 'demo') { if (!director.update(dt)) setMode('menu'); return; }
  game.portrait = mode === 'flat' && innerWidth < innerHeight;
  if (mode === 'flat') { flat.update(dt); game.update(dt, virtual.update(dt, game)); camera.position.copy(virtual.head.pos); camera.quaternion.copy(virtual.head.quat); fov(innerWidth < innerHeight ? 74 : 62); return; }
  menuT += dt; game.update(dt, virtual.update(dt, game)); camera.position.set(Math.sin(menuT * 0.07) * 0.7 - 5.6, 2.35 + Math.sin(menuT * 0.11) * 0.15, 6.9); camera.lookAt(innerWidth < innerHeight ? 0.6 : 2.2, 2.0, -14); fov(innerWidth < innerHeight ? 70 : 56);
}
export function fov(v) { if (Math.abs(camera.fov - v) > 1e-3) { camera.fov = v; camera.updateProjectionMatrix(); } }

$('play').onclick = () => { audioOn(); setMode('flat'); };
$('demo').onclick = () => { audioOn(); setMode('demo'); };
$('back').onclick = () => setMode('menu');
$('vr').onclick = async () => {
  audioOn();
  try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['bounded-floor'] }); xr.base.add(camera); camera.position.set(0, 0, 0); camera.quaternion.identity(); await renderer.xr.setSession(s); setMode('xr'); s.addEventListener('end', () => { game.scene.remove(camera); xr.base.remove(camera); setMode('menu'); size(); }); } catch (e) { $('load').textContent = `Il visore non ha avviato la VR: ${e.message}`; $('load').hidden = false; }
};

setMode('menu'); $('load').hidden = true; $('go').hidden = false;
navigator.xr?.isSessionSupported?.('immersive-vr').then((ok) => { $('vr').hidden = !ok; if (ok) $('play').classList.add('quiet'); }).catch(() => {});

if (capture) { // usato da tools/record-video.mjs
  document.head.insertAdjacentHTML('beforeend', '<style>#menu{display:none!important}</style>');
  globalThis.demo = { start() { setMode('demo'); $('back').hidden = true; }, step: (dt) => { game.time0 = game.time; return director.update(dt); }, render: () => { renderer.render(game.scene, camera); }, Sound };
} else {
  renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; tick(dt); renderer.render(game.scene, camera); });
}
globalThis.ready = true;
