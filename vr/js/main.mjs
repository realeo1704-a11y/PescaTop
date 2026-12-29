// La Pesca come app per visore: niente browser. Accende grafica, visore e suoni, poi fa girare lo stesso gioco.
import { N } from './nativo.mjs'; if (!N.graphics()) throw new Error('la grafica non parte');
import './browser.mjs'; import { GL } from './webgl.mjs'; import { install, setSize, table } from './webxr.mjs'; import * as THREE from 'three'; import { Suono } from './suono.mjs';
import { Game } from '../../src/game/game.js'; import { XRRig } from '../../src/input/xr.js'; import * as save from '../../src/game/save.js';
const t0 = performance.now(), log = (...a) => N.log(`${((performance.now() - t0) / 1000).toFixed(1)}s ${a.join(' ')}`); process.on('uncaughtException', (e) => { N.log(`ERRORE ${e.stack || e}`); process.exit(3); }); process.on('unhandledRejection', (e) => { N.log(`ERRORE ${e?.stack || e}`); process.exit(3); });
const test = globalThis.pescaTest || null, scale = +(process.env.PESCA_SCALE || 1); const bad = N.xrStart(scale, 4); if (bad) { N.log(`ERRORE visore: ${bad}`); process.exit(4); }
// le misure degli occhi arrivano col primo fotogramma: si gira a vuoto finché il visore non è pronto
const nap = (ms) => new Promise((r) => setTimeout(r, ms)); for (;;) { const s = N.xrPoll(); if (s === 2) process.exit(0); if (s === 1) { N.xrBegin(table); N.xrEnd(); if (table[3] > 0) break; } await nap(5); } setSize(table[3], table[4]); install();
const canvas = { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {}, getRootNode() { return document; } }, gl = new GL(canvas); test?.gl?.(gl); gl.makeScreen(...(test?.screen || [64, 64])); canvas.width = table[3] * 2; canvas.height = table[4]; log('occhi', table[3], table[4]);
const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, stencil: true }); renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.info.autoReset = false;
const camera = new THREE.PerspectiveCamera(80, 1, 0.05, 3500), session = await navigator.xr.requestSession('immersive-vr'), idle = () => { /* il visore ha chiesto di non disegnare */ };
// durante il caricamento il visore continua a ricevere fotogrammi: niente schermata bloccata di sistema
let loading = true; const keep = async () => { while (loading) { if (N.xrPoll() === 1 && N.xrBegin(table)) { if (table[1] === 1) { N.BindFramebuffer(36160, table[5]); N.Disable(3089); N.ColorMask(1, 1, 1, 1); N.ClearColor(0.05, 0.13, 0.16, 1); N.Clear(16384); } N.xrEnd(); renderer.state?.reset?.(); } await nap(2); } }; const kept = keep();
const game = new Game(renderer); await game.load((k) => log('carico', Math.round(k * 100), '%')); loading = false; await kept; renderer.resetState();
const xr = new XRRig(renderer, game.above); game.leftHanded = () => xr.leftHanded; game.setLeft = (v) => xr.setLeft(v); game.rig = xr; game.showHud = true; game.haptic = (h, k, ms) => { if (save.load().vib) xr.haptic(h, k, ms); }; game.setHandsVisible(true);
let suono = null; try { suono = new Suono(); suono.start(); const vol = () => { const s = save.load(); suono.volume(s.music, s.sfx); }; vol(); game.onMusic = vol; game.listeners.push((n, d) => suono.play(n, d)); } catch (e) { log('senza suono:', e.message); }
xr.rig.add(camera); await renderer.xr.setSession(session); log('visore collegato');
let last = 0, slow = 1 / 72, seen = 0, lvl = 0, frames = 0, first = true;
renderer.setAnimationLoop((now) => {
  const raw = last ? (now - last) / 1000 : 1 / 72; last = now; const dt = Math.min(0.05, Math.max(0.001, raw)); if (suono) suono.under(game.win.visible ? (1 - game.win.k) * game.win.show : 0);
  slow = slow * 0.99 + Math.min(raw, 0.1) * 0.01; if (++seen > 400 && lvl < 2 && slow > 1 / 60) { game.world.quality(++lvl); seen = 0; slow = 1 / 72; log('qualità', lvl); }
  renderer.xr.updateCamera(camera); const o = xr.update(dt, camera, game); game.ui = o.auto ? 1 : 0; game.update(dt, o); renderer.info.reset(); game.render(camera); if (first) { first = false; const p = game.start; let n = 0; const land = () => { if (++n < 4) setTimeout(land, 60); else game.land(p.x, p.z, p.yaw); }; land(); }
  if (++frames % 720 === 0) { log(frames, 'fotogrammi,', Math.round(1 / slow), 'al secondo,', renderer.info.render.calls, 'disegni'); }
});
Object.assign(globalThis, { game, xr, renderer, THREE, camera, session, N, gl, save, table }); test?.ready?.();
let hidden = false; const loop = async () => { const s = N.xrPoll(); if (s === 2) { log('chiuso'); process.exit(0); } if (s === 1) { if (hidden) { hidden = false; N.audioPause(0); last = 0; } session.step(idle); if (test?.after) await test.after(); setImmediate(loop); } else { if (!hidden) { hidden = true; N.audioPause(1); } setTimeout(loop, 30); } }; setImmediate(loop);
