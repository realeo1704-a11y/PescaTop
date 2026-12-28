// Diario: record per specie e totale del secchio, salvati nel browser.
const KEY = 'la-pesca-v1';
let mem = null, real = null; // real: diario vero, messo da parte durante la demo
export function load() { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(KEY)); } catch { /* memoria non disponibile */ } if (!mem || typeof mem !== 'object' || !mem.best) mem = { best: {}, count: {}, points: 0 }; return mem; }
export function sandbox(on) { // la demo usa un diario vuoto e non tocca i record del giocatore
  if (on && !real) { real = load(); mem = { best: {}, count: {}, points: 0 }; } else if (!on && real) { mem = real; real = null; }
}
export function record(fish) { // restituisce true se è un nuovo primato
  const d = load(), old = d.best[fish.id] || 0, rec = fish.weight > old; if (rec) d.best[fish.id] = fish.weight; d.count[fish.id] = (d.count[fish.id] || 0) + 1; store(); return rec;
}
export function addPoints(p) { load().points += p; store(); }
export const score = (f) => Math.round(f.species.points * (0.6 + f.stars * 0.4));
function store() { if (real) return; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* si gioca lo stesso */ } }
