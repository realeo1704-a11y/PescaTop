// Missioni: tre attive alla volta. Danno punti e, le più importanti, esche speciali. I punti fanno salire di livello e sbloccano le canne.
import * as save from './save.js';
import { BAITS, RODS, ROD_IDS } from './tackle.js';
import { LEGENDS } from './species.js';

const M = (id, title, n, test, pts, bait) => ({ id, title, n, test, pts, bait }), tech = (t) => (e) => e.tech === t, at = (p) => (e) => e.spot === p, fresh = (e, s) => s.count[e.f.id] === 1;
export const MISSIONS = [
  M('primo', 'Cattura il tuo primo pesce', 1, () => true, 20), M('attesa', 'Prendi 3 pesci col galleggiante', 3, tech('galleggiante'), 30), M('libero', 'Libera 3 pesci', 3, (e) => e.fate === 'release', 40),
  M('predatori', 'Prendi 4 predatori a spinning', 4, tech('spinning'), 60, 'oro'), M('torrente', 'Cattura 3 pesci nel torrente', 3, at('torrente'), 60, 'reale'), M('pazienza', 'Prendi 2 pesci dal fondo sopra i 2 kg', 2, (e) => e.tech === 'fondo' && e.f.weight >= 2, 80, 'miele'),
  M('galla', 'Fai esplodere 3 pesci a galla', 3, tech('superficie'), 70), M('jig', 'Prendi 3 pesci a jigging', 3, tech('jigging'), 70), M('laguna', 'Pesca 3 pesci nella laguna', 3, at('laguna'), 60),
  M('fiordo', 'Pesca 3 pesci nel fiordo', 3, at('fiordo'), 60), M('notturno', 'Cattura un pesce di notte', 1, (e) => e.time === 'notte', 40), M('pioggia', 'Pesca 2 pesci sotto la pioggia', 2, (e) => e.rain > 0.5, 50),
  M('mare', 'Tre pesci di mare diversi', 3, (e, s) => e.spot === 'mare' && fresh(e, s), 70), M('mosca', 'Prendi 3 pesci a mosca', 3, tech('mosca'), 60), M('stella', 'Due pesci oltre i 5 kg a galla', 2, (e) => e.tech === 'superficie' && e.f.weight >= 5, 120, 'stella'),
  M('abisso', 'Tre pesci oltre i 4 kg a jigging', 3, (e) => e.tech === 'jigging' && e.f.weight >= 4, 120, 'abisso'), M('gigante', 'Cattura un pesce oltre i 10 kg', 1, (e) => e.f.weight >= 10, 150), M('stelle', 'Un pesce da tre stelle', 1, (e) => e.f.stars === 3, 120),
  M('arcobaleno', 'Pesca 5 specie della barriera', 5, (e, s) => e.spot === 'laguna' && fresh(e, s), 150), M('vichingo', 'Pesca 5 specie del fiordo', 5, (e, s) => e.spot === 'fiordo' && fresh(e, s), 150), M('minuscolo', 'Prendi un pesce sotto i 100 grammi', 1, (e) => e.f.weight < 0.1, 60),
  M('alba', 'Pesca 3 pesci all\'alba', 3, (e) => e.time === 'alba', 60), M('gufo', 'Pesca 5 pesci di notte', 5, (e) => e.time === 'notte', 120), M('dispensa', 'Metti 6 pesci nella cassetta', 6, (e) => e.fate === 'keep', 60),
  M('cuore', 'Libera un pesce oltre i 10 kg', 1, (e) => e.fate === 'release' && e.f.weight >= 10, 180), M('venti', 'Scopri 20 specie', 20, fresh, 200), M('acrobati', 'Cattura 3 pesci da tre stelle', 3, (e) => e.f.stars === 3, 220),
  M('esploratore', 'Trova pesci in 5 tipi di posto', 5, (e) => e.newPlace, 100), M('volteggio', 'Un pesce a mosca oltre gli 11 metri', 1, (e) => e.tech === 'mosca' && e.dist >= 11, 90), M('primato', 'Batti 3 volte il record assoluto', 3, (e) => e.f.top?.abs, 160),
  M('mostro', 'Cattura un pesce oltre i 30 kg', 1, (e) => e.f.weight >= 30, 260), M('leggenda', 'Trova la Carpa Dorata', 1, (e) => e.f.id === 'dorata', 500), M('quaranta', 'Scopri 40 specie', 40, fresh, 400),
  M('mito', 'Cattura 3 leggende diverse', 3, (e, s) => LEGENDS.includes(e.f.id) && fresh(e, s), 800), M('tutte', 'Scopri tutte le specie', 81, fresh, 2000),
];
export const active = () => { const s = save.load(); return MISSIONS.filter((m) => !s.done.includes(m.id)).slice(0, 3); };
export const unlocked = (b) => !BAITS[b].lock || save.load().unlock.includes(b);
export const missionFor = (b) => MISSIONS.find((m) => m.bait === b);
// Livello del pescatore
const RANK = ['Principiante', 'Apprendista', 'Pescatore', 'Esperto', 'Veterano', 'Maestro', 'Campione', 'Leggenda'], need = (l) => 60 * (l - 1) * (l - 1);
export function level(p = save.load().points) { const l = 1 + Math.floor(Math.sqrt(Math.max(0, p) / 60)); return { l, name: RANK[Math.min(RANK.length - 1, Math.floor((l - 1) / 2) + (l > 1 ? 1 : 0))], k: (p - need(l)) / (need(l + 1) - need(l)), next: need(l + 1) }; }
export const rodOk = (id) => level().l >= RODS[id].lv;
export const rodsAt = (a, b) => ROD_IDS.filter((r) => RODS[r].lv > a && RODS[r].lv <= b);
// evento di fine cattura → missioni completate
export function progress(e) { const s = save.load(), out = []; for (const m of active()) if (m.test(e, s)) { s.mis[m.id] = (s.mis[m.id] || 0) + 1; if (s.mis[m.id] >= m.n) { s.done.push(m.id); s.points += m.pts; if (m.bait && !s.unlock.includes(m.bait)) s.unlock.push(m.bait); out.push(m); } } save.store(); return out; }
