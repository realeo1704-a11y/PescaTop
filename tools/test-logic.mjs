// Gioca da solo, senza grafica, e verifica le regole: node tools/test-logic.mjs
import './three-hook.mjs';
const { Fishing } = await import('../src/game/fishing.js');
const { VirtualRig } = await import('../src/input/virtual.js');
const { waveHeight } = await import('../src/world/water.js');
const { shoreDist } = await import('../src/world/terrain.js');
const { BUCKET } = await import('../src/world/layout.js');
const { SPECIES, makeFish, drawFish } = await import('../src/game/species.js');
const { seedGame, rand } = await import('../src/core/noise.js');

let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'NO  '} ${m}`); if (!c) fails++; };

// policy: 'bravo' molla quando il pesce tira, 'brutale' recupera sempre, 'fermo' non fa niente
function play({ id, k = 0.5, fps = 72, policy = 'bravo', power = 1, seed = 1, late = false, early = false, end = 'bucket' }) {
  seedGame(seed); const S = SPECIES[id], log = {}, ev = []; const v = new VirtualRig();
  const g = new Fishing({ waveHeight, shoreDist, bucket: BUCKET }, (n, d) => { log[n] = (log[n] || 0) + 1; ev.push([n, d]); });
  g.forced = { wait: 1.5, fish: makeFish(id, S.w[0] + (S.w[1] - S.w[0]) * k), nibbles: 2 };
  const dt = 1 / fps; let t = 0, phase = 0, hooked = 0, maxT = 0, dist = 0, struck = false;
  v.set('idle');
  for (; t < 240; t += dt) {
    if (phase === 0 && t > 0.8) { v.charge(); phase = 1; }
    if (phase === 1 && t > 1.7) { v.cast(power); phase = 2; }
    if (log.plop && !dist) dist = ev.find((e) => e[0] === 'plop')[1].dist;
    if (!struck && early && log.nibble) { v.strike(); struck = true; }
    if (!struck && !early && log.bite && !late && g.fish?.mode === 'bite' && g.fish.t > 0.35) { v.strike(); struck = true; }
    if (g.state === 'fighting') { hooked += dt; maxT = Math.max(maxT, g.tension); v.off = 'crank'; const ten = g.tension / 40;
      v.reelRate = policy === 'brutale' ? 2.6 : policy === 'fermo' ? 0 : ten > 0.62 ? 0 : 1.7; }
    if (g.state === 'landed') { v.set('land'); v.reelRate = 0; v.off = g.stateT > 1 ? 'reach' : 'open'; }
    if (g.state === 'held') { v.off = g.stateT > 1.2 ? (end === 'bucket' ? 'bucket' : 'lake') : 'hold'; if (g.stateT > 2.6) { v.off = 'open'; } }
    g.update(dt, v.update(dt, g)); if (!Number.isFinite(g.rod.tip.x + g.lure.pos.x)) throw new Error('NaN');
    if (log.kept || log.released || log.snap || log.unhook || log.missed || log.early || log.weak || (policy === 'fermo' && hooked > 60)) break;
  }
  return { log, dist, hooked, maxT, t };
}

const f = (r) => `lancio ${r.dist.toFixed(1)} m, lotta ${r.hooked.toFixed(1)} s, tensione max ${(r.maxT / 40 * 100).toFixed(0)}% ${JSON.stringify(r.log)}`;
for (const id of Object.keys(SPECIES)) { const r = play({ id }); ok(r.log.kept === 1, `${id}: preso e messo nel secchio – ${f(r)}`); }
for (const fps of [30, 90, 120]) { const r = play({ id: 'trota', fps }); ok(r.log.kept === 1 && Math.abs(r.dist - play({ id: 'trota', fps: 72 }).dist) < 4, `stesso comportamento a ${fps} fps – ${f(r)}`); }
{ const r = play({ id: 'luccio', k: 0.9, policy: 'brutale' }); ok(r.log.snap === 1, `luccio grosso, recupero brutale: il filo si spezza – ${f(r)}`); }
{ const r = play({ id: 'persico', k: 0.2, policy: 'brutale' }); ok(r.log.kept === 1, `persico piccolo, recupero brutale: si prende lo stesso – ${f(r)}`); }
{ const r = play({ id: 'trota', late: true }); ok(r.log.missed === 1, `nessuna ferrata: abboccata persa – ${f(r)}`); }
{ const r = play({ id: 'trota', early: true }); ok(r.log.early === 1, `ferrata in anticipo: il pesce scappa – ${f(r)}`); }
{ const r = play({ id: 'trota', end: 'lake' }); ok(r.log.released === 1, `pesce liberato in acqua – ${f(r)}`); }
{ const weak = play({ id: 'trota', power: 0 }), full = play({ id: 'trota', power: 1 }); ok(full.dist > weak.dist + 4, `la forza del gesto conta: ${weak.dist.toFixed(1)} m contro ${full.dist.toFixed(1)} m`); }
{ seedGame(3); const n = {}; for (let i = 0; i < 4000; i++) { const q = drawFish(rand, 20); n[q.id] = (n[q.id] || 0) + 1; if (q.weight < SPECIES[q.id].w[0] || q.weight > SPECIES[q.id].w[1]) fails++; } ok(Object.keys(n).length === 6, `tutte le specie escono: ${JSON.stringify(n)}`); }
{ let good = 0; const N = 24; for (let s = 1; s <= N; s++) { seedGame(s); const q = drawFish(rand, 20); const r = play({ id: q.id, k: (q.weight - q.species.w[0]) / (q.species.w[1] - q.species.w[0]), seed: s * 7 }); if (r.log.kept) good++; } ok(good >= N * 0.85, `giocatore bravo: ${good}/${N} pesci portati a riva`); }
process.exit(fails ? 1 : 0);
