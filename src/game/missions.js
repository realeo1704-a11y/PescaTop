// Missioni: tre attive alla volta. Danno punti e, le più importanti, esche speciali.
import * as save from './save.js';
import { BAITS } from './tackle.js';

const M = (id, title, n, test, pts, bait) => ({ id, title, n, test, pts, bait });
export const MISSIONS = [
  M('primo', 'Cattura il tuo primo pesce', 1, () => true, 20), M('attesa', 'Prendi 3 pesci col galleggiante', 3, (e) => e.tech === 'galleggiante', 30), M('libero', 'Libera 3 pesci', 3, (e) => e.fate === 'release', 40),
  M('predatori', 'Prendi 4 predatori a spinning', 4, (e) => e.tech === 'spinning', 60, 'oro'), M('torrente', 'Cattura 3 trote o temoli nel torrente', 3, (e) => e.spot === 'torrente', 60, 'reale'), M('pazienza', 'Prendi 2 pesci dal fondo sopra i 2 kg', 2, (e) => e.tech === 'fondo' && e.f.weight >= 2, 80, 'miele'),
  M('notturno', 'Cattura un pesce di notte', 1, (e) => e.time === 'notte', 40), M('pioggia', 'Pesca 2 pesci sotto la pioggia', 2, (e) => e.rain > 0.5, 50), M('mare', 'Tre pesci di mare diversi', 3, (e, s) => e.spot === 'mare' && s.count[e.f.id] === 1, 70), M('mosca', 'Prendi 3 pesci a mosca', 3, (e) => e.tech === 'mosca', 60),
  M('gigante', 'Cattura un pesce oltre i 10 kg', 1, (e) => e.f.weight >= 10, 150), M('stelle', 'Un pesce da tre stelle', 1, (e) => e.f.stars === 3, 120), M('leggenda', 'Trova la Carpa Dorata', 1, (e) => e.f.id === 'dorata', 500), M('bestiario', 'Scopri 12 specie', 12, (e, s) => s.count[e.f.id] === 1, 300),
];
export const active = () => { const s = save.load(); return MISSIONS.filter((m) => !s.done.includes(m.id)).slice(0, 3); };
export const unlocked = (b) => !BAITS[b].lock || save.load().unlock.includes(b);
export const missionFor = (b) => MISSIONS.find((m) => m.bait === b);
// evento di fine cattura → missioni completate
export function progress(e) { const s = save.load(), out = []; for (const m of active()) if (m.test(e, s)) { s.mis[m.id] = (s.mis[m.id] || 0) + 1; if (s.mis[m.id] >= m.n) { s.done.push(m.id); s.points += m.pts; if (m.bait && !s.unlock.includes(m.bait)) s.unlock.push(m.bait); out.push(m); } } save.store(); return out; }
