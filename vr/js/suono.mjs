// Gli stessi eventi di audio.js, ma coi suoni già pronti (vr/tools/suoni.mjs) e il mixer nativo.
import fs from 'node:fs'; import path from 'node:path'; import { N, ROOT } from './nativo.mjs';
const FX = 0, AMB = 1, MUS = 2, DEEP = 3, near = (L, v) => L.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)), SIZES = [0.15, 0.4, 0.8, 1.3];
export class Suono {
  constructor() { this.id = {}; const dir = path.join(ROOT, 'suoni'); for (const f of fs.readdirSync(dir)) { const i = N.audioLoad(fs.readFileSync(path.join(dir, f))); if (i < 0) console.log('suono illeggibile', f); else this.id[f.replace(/\.\w+$/, '')] = i; } this.k = 0; }
  start() { this.ok = N.audioStart(); N.audioPlay(this.id.ambiente, 1, 0, 1, AMB, 1); N.audioPlay(this.id.musica, 1, 0, 1, MUS, 1); N.audioPlay(this.id.profondo, 1, 0, 1, DEEP, 1); }
  volume(mus, sfx) { N.audioBus(MUS, mus ? 1 : 0); N.audioBus(FX, sfx ? 1 : 0); N.audioBus(AMB, sfx ? 1 : 0); this.sfx = sfx; this.under(this.k, true); }
  under(k, force) { if (!force && Math.abs(k - this.k) < 0.01) return; this.k = k; N.audioMuffle(20000 * Math.pow(0.016, k)); N.audioBus(DEEP, this.sfx === 0 ? 0 : k); }
  play(name, d = {}) {
    let n = name, g = 1; const S = d.size ?? 0.5, far = d.far ?? (name === 'plop' ? 0.7 : 1); if (name === 'splash') n = `splash-${near(SIZES, S)}`; else if (name === 'rise') n = `rise-${near([0.15, 0.4, 0.8], S)}`; else if (name === 'click') n = `click-${(d.load || 0) > 0.5 ? 1 : 0}`; else if (name === 'swish') { n = `swish-${d.fwd ? 'a' : 'd'}`; g = d.good ? 1 : 0.5; } else if (name === 'cast' && d.fly) return; else if (name === 'unhook' || name === 'early') n = 'missed'; else if (name === 'sky') n = 'arrive'; if (name === 'plop' || name === 'rise') g *= far; const i = this.id[n]; if (i === undefined) return; N.audioPlay(i, g, d.pan || 0, 0.97 + Math.random() * 0.06, FX, 0); }
}
