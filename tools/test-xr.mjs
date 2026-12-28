// Prova il percorso VR vero con un Quest 3 emulato (IWER): sessione, controller, lancio, ferrata, manovella, presa.
// Variabile LEFT=1: stessa partita da mancino.
// Serve: npm i --no-save iwer playwright   poi: node tools/test-xr.mjs [cartella-screenshot]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const req = createRequire(process.env.XR_DEPS ? path.join(process.env.XR_DEPS, 'x.js') : import.meta.url), { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url)), out = process.argv[2]; const T = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(0);
const iwer = fs.readFileSync(path.join(path.dirname(req.resolve('iwer/package.json')), 'build/iwer.min.js'), 'utf8');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } });
let errs = 0; p.on('pageerror', (e) => { errs++; console.log('ERRORE', e.message, (e.stack || '').slice(0, 400)); });
await p.addInitScript(`${iwer}; { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0,1.64,0.12); globalThis.quest = d; }`);
await p.goto(`http://localhost:${srv.address().port}/index.html`); await p.waitForFunction('globalThis.ready', null, { timeout: 25000 });
await p.waitForFunction("!document.getElementById('vr').hidden", null, { timeout: 15000, polling: 100 }); await p.evaluate(() => document.getElementById('vr').click()); await p.waitForFunction('renderer.xr.isPresenting', null, { timeout: 15000, polling: 100 });

await p.evaluate(async (left) => {
  xr.leftHanded = left; virtual.out.mirror = left ? -1 : 1; const RH = left ? 'left' : 'right', LH = left ? 'right' : 'left';
  const V = virtual, q = new THREE.Quaternion(), un = new THREE.Quaternion(), D = 0.78, set = (c, pos, quat) => { c.position.set(pos.x, pos.y - D, pos.z); c.quaternion.set(quat.x, quat.y, quat.z, quat.w); }; const R = quest.controllers[RH], L = quest.controllers[LH];
  globalThis.log = []; const h = []; game.haptic = (a, k, ms) => h.push([a, k, ms]); globalThis.haptics = h; game.listeners.push((n) => { if (n !== 'click' && n !== 'ripple' && n !== 'drag') log.push(n); });
  // scarto fra raggio e impugnatura, misurato una volta
  const id = new THREE.Quaternion(); set(R, new THREE.Vector3(0.2, 2, -0.4), id); set(L, new THREE.Vector3(-0.2, 2, -0.4), id); await new Promise((r) => setTimeout(r, 900)); const gp = (i) => xr.ctl[i].grip.getWorldPosition(new THREE.Vector3()).sub(new THREE.Vector3(i === xr.index(RH) ? 0.2 : -0.2, 2, -0.4)); const oR = gp(xr.index(RH)), oL = gp(xr.index(LH));
  const { makeFish } = await import('/src/game/species.js'); game.logic.forced = { wait: 0.5, from: 2.5, fish: makeFish('persico', 0.9), nibbles: 1 };
  V.p = [...V.p]; V.set('idle'); let last = performance.now(), t = 0, ph = 0; globalThis.realRender = renderer.render.bind(renderer); globalThis.shots = { on: true }; renderer.render = (...a) => { if (shots.on) realRender(...a); }; shots.on = false;
  const loop = () => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; const g = game, st = g.state;
    if (ph === 0 && t > 1) { V.charge(); ph = 1; } if (ph === 1 && t > 2) { V.cast(0.3); ph = 2; } if (g.fish?.mode === 'bite' && g.fish.t > 0.3 && V.mode !== 'strike' && st === 'waiting') V.strike();
    if (st === 'fighting') { V.off = 'crank'; V.reelRate = g.tension / 40 > 0.6 ? 0 : 1.6; if (V.mode !== 'strike') V.set('fight'); } if (st === 'landed') { V.set('land'); V.reelRate = 0; V.off = g.stateT > 1 ? 'reach' : 'rest'; } if (st === 'held') { V.set('show'); V.off = globalThis.finish ? (g.stateT > globalThis.finish + 1.2 ? 'open' : 'bucket') : 'hold'; }
    const o = V.update(dt, g); un.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -xr.tilt); q.copy(o.quat).multiply(un); set(R, o.pos.clone().sub(oR.clone().applyQuaternion(q)), q); R.updateButtonValue('trigger', o.castHeld ? 1 : 0);
    // mano sinistra: assi mano → assi presa WebXR → raggio
    const k = left ? 1 : -1, X = new THREE.Vector3(0, k, 0).applyQuaternion(o.offQuat), Y = new THREE.Vector3(0, 0, 1).applyQuaternion(o.offQuat), Z = new THREE.Vector3(k, 0, 0).applyQuaternion(o.offQuat), G = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); const i = xr.index(LH); if (i < 0) { requestAnimationFrame(loop); return; }
    globalThis.rel ||= (() => { const a = xr.ctl[i].ray.getWorldQuaternion(new THREE.Quaternion()), c = xr.ctl[i].grip.getWorldQuaternion(new THREE.Quaternion()); return c.invert().multiply(a); })(); q.copy(G).multiply(rel); set(L, o.offPos.clone().sub(oL.clone().applyQuaternion(q)), q); L.updateButtonValue('squeeze', o.offGrab ? 1 : 0);
    globalThis.maxStep = Math.max(globalThis.maxStep || 0, now - (globalThis.prevNow || now)); globalThis.prevNow = now; requestAnimationFrame(loop); }; loop();
}, !!process.env.LEFT);
const shot = async (n) => { if (!out) return; await p.evaluate(() => { shots.on = true; }); await p.waitForTimeout(700); await p.screenshot({ path: path.join(out, `xr-${process.env.LEFT ? 'mancino-' : ''}${n}.png`) }); await p.evaluate(() => { shots.on = false; }); };
const step = async (fn, n, ms = 25000) => { const ok = await p.waitForFunction(fn, null, { timeout: ms, polling: 50 }).then(() => true).catch(() => false); console.log(ok ? 'ok  ' : 'NO  ', n); if (!ok) errs++; return ok; };
await step("log.includes('cast')", 'lancio col controller destro'); await step("log.includes('plop')", 'esca in acqua'); await step("log.includes('strike')", 'ferrata alzando il controller');
await step('game.crank.on && game.state === "fighting"', 'la mano sinistra afferra la manovella'); await shot('lotta'); await step("log.includes('landed')", 'pesce portato al pontile girando la manovella', 45000); await step("log.includes('grab')", 'pesce preso con la mano sinistra'); await p.waitForTimeout(600); await shot('pesce');
await p.evaluate(() => { globalThis.finish = game.stateT; }); await step("log.includes('kept')", 'pesce nel secchio'); const r = await p.evaluate(() => ({ log, haptics: haptics.length, draw: (shots.on = true, renderer.info.render.calls), tris: renderer.info.render.triangles })); console.log(JSON.stringify(r)); if (!r.haptics) errs++;
await b.close(); srv.close(); process.exit(errs ? 1 : 0);
