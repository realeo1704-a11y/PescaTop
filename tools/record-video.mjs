// Gira il video della demo fotogramma per fotogramma, senza scheda grafica.
//   node tools/record-video.mjs video 0 900 pezzo0.mp4   (fotogrammi da 0 a 899)
//   node tools/record-video.mjs audio audio.wav
//   node tools/record-video.mjs info                     (numero di fotogrammi)
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), FPS = +(process.env.FPS || 60), [mode, ...arg] = process.argv.slice(2), W = +(process.env.W || 1920), H = Math.round(W * 9 / 16), STEP = +(process.env.STEP || 1); // STEP > 1: anteprima veloce, un fotogramma ogni STEP
const root = fileURLToPath(new URL('..', import.meta.url)), T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: mode === 'video' ? { width: W, height: H } : { width: 320, height: 180 } });
p.setDefaultTimeout(300000); p.on('pageerror', (e) => { console.error('ERRORE', e.message); process.exit(1); });
await p.goto(`http://localhost:${srv.address().port}/index.html?capture`); await p.waitForFunction('globalThis.ready', null, { timeout: 180000 });
// in modalità video il numero di fotogrammi si può passare con TOTAL, così non serve una prima passata a vuoto
const total = mode === 'video' && process.env.TOTAL ? +process.env.TOTAL : await p.evaluate((FPS) => {
  game.world.lazy = true;
  globalThis.evs = []; game.listeners.push((n, d, t) => evs.push([director().t, n, d])); demo.start(); let n = 0, k0 = 0; while (demo.step(1 / FPS)) { n++; const w = game.win, k = w.visible ? (1 - w.k) * w.show : 0; if (Math.abs(k - k0) > 0.02) { evs.push([director().t, '@sotto', k]); k0 = k; } } const count = evs.length; globalThis.evAll = evs.slice(0, count); return n;
}, FPS);
if (mode === 'info') console.log(total);
if (mode === 'audio') {
  const wav = await p.evaluate(async ({ dur }) => {
    const sr = 48000, x = new OfflineAudioContext(2, Math.ceil(dur * sr), sr), s = new demo.Sound(x); s.startBeds(0);
    // si programmano le note a blocchi di 2 secondi: tutte insieme rallenterebbero molto il calcolo
    let e = 0; const chunk = (a) => { s.schedule(Math.min(dur, a + 2.2)); while (e < evAll.length && evAll[e][0] < a + 2.1) { const [t, n, d] = evAll[e++]; if (n === '@sotto') s.under(d, t); else s.play(n, d, t); } }; chunk(0); for (let a = 2; a < dur - 1; a += 2) x.suspend(a).then(() => { chunk(a); x.resume(); });
    s.master.gain.setValueAtTime(0, 0); s.master.gain.linearRampToValueAtTime(0.9, 1.2); s.master.gain.setValueAtTime(0.9, dur - 2.2); s.master.gain.linearRampToValueAtTime(0, dur - 0.05);
    const buf = await x.startRendering(), n = buf.length, out = new DataView(new ArrayBuffer(44 + n * 4)), str = (o, v) => [...v].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0))); str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, sr, true); out.setUint32(28, sr * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 4, true);
    const l = buf.getChannelData(0), r = buf.getChannelData(1); let pk = 0; for (let i = 0; i < n; i++) { pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i])); out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, l[i])) * 32767, true); out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i])) * 32767, true); }
    globalThis.peak = pk; let bin = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(bin);
  }, { dur: total / FPS });
  fs.writeFileSync(arg[0], Buffer.from(wav, 'base64')); console.log(`audio ${(total / FPS).toFixed(1)} s, picco ${await p.evaluate(() => peak.toFixed(2))}`);
}
if (mode === 'video') {
  const from = +arg[0], to = Math.min(total, +arg[1]), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', arg[2]], { stdio: ['pipe', 'inherit', 'inherit'] });
  if (!process.env.TOTAL) { await p.reload({ timeout: 180000 }); await p.waitForFunction('globalThis.ready', null, { timeout: 180000 }); }
  await p.evaluate(({ from, W, H, total, FPS }) => {
    game.world.lazy = true; demo.start(); for (let i = 0; i < from; i++) demo.step(1 / FPS); game.world.lazy = false; if (game.world.due) { game.world.reflect(); game.afterWorld(); } const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), k = W / 1920, F = 'Inter';
    globalThis.shoot = (i, every) => { // immagine del gioco + titoli
      for (let q = 0; q < every; q++) demo.step(1 / FPS); demo.render(); x.globalAlpha = 1; x.drawImage(renderer.domElement, 0, 0, W, H); const d = director(), t = i / FPS;
      const text = (s, px, y, size, w, a) => { x.globalAlpha = a; x.font = `${w} ${size * k}px ${F}`; x.letterSpacing = size > 90 ? `${-size * 0.03 * k}px` : '0px'; x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,18,28,.5)'; x.shadowBlur = 26 * k; x.fillText(s, px * k, y * k); x.shadowBlur = 0; };
      if (d.title > 0) { text('La Pesca', 118, 290, 168, 700, d.title); text('Versione 0.3', 126, 366, 44, 500, d.title); }
      const cp = d.cap; if (cp && d.t < cp.t1 + 0.4) { const a = Math.max(0, Math.min(1, (d.t - cp.t0) * 3, (cp.t1 + 0.4 - d.t) * 3)); x.letterSpacing = '0px'; x.font = `600 ${36 * k}px ${F}`; const w = x.measureText(cp.text).width / k + 92; x.save(); x.globalAlpha = a; x.beginPath(); x.roundRect((960 - w / 2) * k, 950 * k, w * k, 82 * k, 41 * k); x.save(); x.clip(); x.filter = `blur(${20 * k}px) saturate(1.5)`; x.drawImage(renderer.domElement, 0, 0, W, H); x.filter = 'none'; x.fillStyle = 'rgba(82,92,100,.50)'; x.fillRect(0, 900 * k, W, 180 * k); x.restore(); x.strokeStyle = 'rgba(255,255,255,.38)'; x.lineWidth = 1.6 * k; x.stroke(); x.restore(); x.textAlign = 'center'; x.globalAlpha = a; x.fillStyle = '#fff'; x.fillText(cp.text, 960 * k, 1004 * k); x.textAlign = 'left'; }
      if (d.end > 0) { x.save(); x.globalAlpha = d.end; x.filter = `blur(${26 * k}px)`; x.drawImage(renderer.domElement, -40 * k, -30 * k, W + 80 * k, H + 60 * k); x.filter = 'none'; x.fillStyle = 'rgba(20,34,44,.42)'; x.fillRect(0, 0, W, H); x.restore(); x.textAlign = 'center'; text('La Pesca', 960, 540, 168, 700, d.end); text('Dimmi cosa vuoi cambiare ancora', 960, 626, 44, 500, d.end); x.textAlign = 'left'; }
      const black = Math.max(0, 1 - t / 0.7, 1 - (total / FPS - t) / 0.8); if (black > 0) { x.globalAlpha = black; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); } return c.toDataURL('image/jpeg', 0.94).slice(23);
    };
  }, { from, W, H, total, FPS });
  let t0 = Date.now(); for (let i = from; i < to; i += STEP) { if (i === from + STEP) t0 = Date.now(); // il primo compila gli shader: non conta
     const j = Buffer.from(await p.evaluate(([n, k]) => shoot(n, k), [i, STEP]), 'base64'); if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once('drain', r)); if ((i - from) % 120 === 119 || process.env.VERBOSE) console.log(`${i + 1 - from}/${to - from}  ${((Date.now() - t0) / (i - from)).toFixed(0)} ms per fotogramma`); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(`pezzo ${arg[2]} pronto: ${to - from} fotogrammi`);
}
await b.close(); srv.close();
