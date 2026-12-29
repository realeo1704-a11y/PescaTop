// Avvio: menu, ciclo di gioco, scelta fra visore, telefono/computer e demo.
import * as THREE from 'three';
import { Game } from './game/game.js';
import { VirtualRig } from './input/virtual.js';
import { FlatInput } from './input/flat.js';
import { XRRig } from './input/xr.js';
import { Director } from './demo/director.js';
import { Sound } from './audio.js';
import * as save from './game/save.js';
import { level } from './game/missions.js';
import { SPECIES_IDS, fmtKg } from './game/species.js';

const $ = (id) => document.getElementById(id), QS = new URLSearchParams(location.search), capture = QS.has('capture'); // capture: il video viene girato fotogramma per fotogramma
const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: capture }); renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation?.(1); renderer.xr.setFramebufferScaleFactor?.(0.95); renderer.info.autoReset = false; document.body.prepend(renderer.domElement);
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 3500), size = () => { if (renderer.xr.isPresenting) return; renderer.setPixelRatio(capture ? 1 : Math.min(devicePixelRatio, 1.6) * (globalThis.resK || 1)); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();

await new Promise((r) => setTimeout(r, 30)); // lascia comparire il titolo prima del lavoro pesante
const game = new Game(renderer); await game.load((k) => { $('fill').style.width = `${Math.round(k * 100)}%`; });
const virtual = new VirtualRig(), xr = new XRRig(renderer, game.above), flat = new FlatInput(virtual, game, renderer.domElement, { act: $('act'), lake: $('lake'), bar: $('bar'), menu3d: $('kit') }, camera), director = new Director(game, virtual, camera); let mode = 'boot', sfx0 = 1, sound = null, last = 0; Object.assign(globalThis, { game, virtual, xr, camera, renderer, THREE, director: () => director });
game.leftHanded = () => (mode === 'xr' ? xr.leftHanded : virtual.out.mirror < 0); game.setLeft = (v) => { xr.setLeft(v); virtual.out.mirror = v ? -1 : 1; }; virtual.out.mirror = xr.leftHanded ? -1 : 1; game.onMusic = () => { if (sound) { const s = save.load(); sound.mus.gain.setTargetAtTime(s.music ? 0.42 : 0, sound.x.currentTime, 0.2); sound.sfx.gain.setTargetAtTime(s.sfx ? sfx0 : 0, sound.x.currentTime, 0.05); } };

function audioOn() { if (sound) { sound.x.resume(); return; } try { const C = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); sound = new Sound(C); sfx0 = sound.sfx.gain.value; sound.startBeds(C.currentTime + 0.05); game.onMusic(); game.listeners.push((n, d) => sound.play(n, d)); } catch { /* si gioca senza audio */ } }
function profile() { const s = save.load(), L = level(s.points), n = Object.keys(s.count).length, b = $('me'); b.hidden = !s.points; $('ring').textContent = L.l; $('ring').style.setProperty('--k', Math.round(L.k * 100)); b.querySelector('b').textContent = L.name; b.querySelector('span').textContent = `${n} specie su ${SPECIES_IDS.length}${save.tops().tutti[0] ? `, record ${fmtKg(save.tops().tutti[0].w)}` : ''}`; }
function setMode(m) {
  if (mode === 'demo' && m !== 'demo') director.stop(); mode = m; const touch = matchMedia('(pointer:coarse)').matches; game.ui = m === 'xr' ? 0 : touch ? 2 : 3; $('menu').hidden = m !== 'menu'; $('pad').hidden = $('kit').hidden = m !== 'flat'; $('bar').hidden = true; $('back').hidden = m === 'menu' || m === 'xr'; if (m === 'menu') profile(); flat.key = ''; flat.active = m === 'flat'; game.rig = m === 'xr' ? xr : virtual; game.showHud = m === 'xr' || m === 'demo'; game.noChoice = m === 'flat'; game.menuAnchor = m === 'flat'; game.forceMenu = false; game.setHandsVisible(m !== 'menu'); game.haptic = m === 'xr' ? (h, k, ms) => { if (save.load().vib) xr.haptic(h, k, ms); } : m === 'flat' && navigator.vibrate ? (h, k, ms) => { if (ms > 40 && save.load().vib) navigator.vibrate(Math.min(200, ms * k)); } : () => {}; if (m !== 'xr') { game.winFit = null; }
  if (m === 'demo') { game.ui = 1; director.start(); } if (m === 'flat' || m === 'menu') { virtual.off = 'rest'; virtual.right = 'rod'; virtual.set('idle'); const s = game.start; game.land(s.x, s.z, s.yaw); virtual.pitch = -0.1; }
}
let menuT = 0, pace = 1 / 60; const fov = (v) => { if (Math.abs(camera.fov - v) > 1e-3) { camera.fov = v; camera.updateProjectionMatrix(); } };
function fitWindow() { const v = camera.fov * Math.PI / 180, h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect), tall = camera.aspect < 1, w = tall ? h * 0.27 : Math.min(0.30, h * 0.19), hh = tall ? w * 0.95 : w * 0.70; game.winFit = { az: -h / 2 + w + (tall ? 0.035 : 0.07), el: v / 2 - hh - (tall ? 0.24 : 0.06), w, h: hh }; }
let slow = 1 / 72, seen = 0, lvl = 0, res = 1, fine = 0; // qualità automatica: nel visore toglie dettagli, altrove abbassa la risoluzione
function adapt(raw) { slow = slow * 0.97 + raw * 0.03; if (++seen < 90) return; const top = Math.min(devicePixelRatio, 1.6), low = Math.min(0.7, top); if (slow > 1 / 50 && res > low / top) { res = Math.max(low / top, res * 0.86); fine++; } else if (slow < 1 / 58 && res < 1 && fine < 3) res = Math.min(1, res * 1.08); else return; seen = 0; globalThis.resK = res; renderer.setPixelRatio(top * res); if (res < 0.75 && !lvl) { lvl = 1; game.world.quality(1); } }
export function tick(dt, raw = dt) {
  if (sound) { sound.schedule(sound.x.currentTime + 0.4); sound.under(game.win.visible ? (1 - game.win.k) * game.win.show : 0); } game.portrait = mode === 'flat' && innerWidth < innerHeight;
  if (mode === 'xr') { slow = slow * 0.99 + raw * 0.01; if (++seen > 400 && lvl < 2 && slow > 1 / 64) { game.world.quality(++lvl); seen = 0; slow = 1 / 72; } renderer.xr.updateCamera?.(camera); const o = xr.update(dt, camera, game); game.ui = o.auto ? 1 : 0; game.update(dt, o); return; }
  if (mode === 'demo') { if (!director.update(dt)) setMode('menu'); return; }
  if (mode === 'flat') { adapt(raw); flat.update(dt); fov(innerWidth < innerHeight ? 74 : 62); fitWindow(); game.view = { fov: camera.fov, aspect: camera.aspect }; game.update(dt, virtual.update(dt, game)); camera.position.copy(virtual.head.pos); camera.quaternion.copy(virtual.head.quat); return; }
  menuT += dt; game.update(dt, virtual.update(dt, game)); const s = game.start, S = game.world.id, a = { lago: [-5.6, 2.4, 6.9, 2.2, 2.0, -14], fiume: [-6, 2.2, 3.4, 9, 1.8, -14], torrente: [-3, 1.9, 1.2, 8, 2.2, -6], mare: [-9, 2.6, 4, 8, 2.6, -22], laguna: [-8, 2.3, 5.5, 7, 2.2, -20], fiordo: [-7, 2.2, 1.5, 6, 4.5, -30] }[S]; camera.position.set(s.x + a[0] + Math.sin(menuT * 0.07) * 0.7, a[1] + Math.sin(menuT * 0.11) * 0.15, (s.z < -4 ? 0 : s.z) + a[2]); camera.lookAt(s.x + a[3], a[4], (s.z < -4 ? 0 : s.z) + a[5]); fov(innerWidth < innerHeight ? 70 : 56);
}
const draw = () => { renderer.info.reset(); game.render(camera); };
$('play').onclick = () => { audioOn(); setMode('flat'); }; $('demo').onclick = () => { audioOn(); setMode('demo'); }; $('back').onclick = () => setMode('menu');
$('vr').onclick = async () => { audioOn(); try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'bounded-floor'] }); xr.rig.add(camera); camera.position.set(0, 0, 0); camera.quaternion.identity(); await renderer.xr.setSession(s); setMode('xr'); const p = game.start; let n = 0; const wait = setInterval(() => { if (++n > 3) { clearInterval(wait); game.land(p.x, p.z, p.yaw); } }, 120); s.addEventListener('end', () => { xr.rig.remove(camera); setMode('menu'); size(); }); } catch (e) { $('load').firstChild.textContent = `Il visore non ha avviato la VR: ${e.message}`; $('load').hidden = false; } };

setMode('menu'); $('load').hidden = true; $('go').hidden = false; navigator.xr?.isSessionSupported?.('immersive-vr').then((ok) => { $('vr').hidden = !ok; if (ok) $('play').classList.remove('main'); }).catch(() => {});
if (capture) { // usato da tools/record-video.mjs
  document.head.insertAdjacentHTML('beforeend', '<style>#menu{display:none!important}</style>'); globalThis.demo = { start() { setMode('demo'); $('back').hidden = true; }, step: (dt) => director.update(dt), render: draw, Sound };
} else renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); const raw = (now - last) / 1000; last = now; pace += (dt - pace) * 0.2; tick(Math.abs(dt - pace) < 0.004 ? pace : dt, Math.min(raw, 0.1)); draw(); }); // passo quasi costante: niente tremolii quando un fotogramma arriva appena in ritardo
Object.assign(globalThis, { tick, draw, setMode, ready: true });
