// Diario: record, punti, missioni, esche speciali e scelte, salvati nel browser. I record della prima versione restano validi.
const KEY = 'la-pesca-v1'; let mem = null, real = null; // real: diario vero, messo da parte durante la demo
const base = () => ({ best: {}, count: {}, kept: {}, free: {}, points: 0, spot: 'lago', bait: 'verme', time: null, rain: 0, mis: {}, done: [], unlock: [], music: 1, sfx: 1, vib: 1, rod: 'classica', big: 0 });
export function load() { if (mem) return mem; let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* memoria non disponibile */ } mem = Object.assign(base(), d && typeof d === 'object' && d.best ? d : {}); return mem; }
export function sandbox(on) { if (on && !real) { real = load(); mem = base(); } else if (!on && real) { mem = real; real = null; } }
export function store() { if (real) return; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* si gioca lo stesso */ } }
export function record(f) { const d = load(), rec = f.weight > (d.best[f.id] || 0); if (rec) d.best[f.id] = f.weight; d.count[f.id] = (d.count[f.id] || 0) + 1; store(); return rec; }
export const score = (f) => Math.round(f.species.points * (0.6 + f.stars * 0.4));
export function settle(f, fate, pts) { const d = load(); d[fate === 'keep' ? 'kept' : 'free'][f.id] = (d[fate === 'keep' ? 'kept' : 'free'][f.id] || 0) + 1; d.points += pts; store(); }
export const set = (k, v) => { load()[k] = v; store(); };
