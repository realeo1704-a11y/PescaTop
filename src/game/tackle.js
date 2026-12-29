// Tecniche, esche e canne. sink: velocità di affondamento (m/s) – vel: velocità di recupero ideale – deep: profondità di pesca
// tag: famiglia dell'esca (vedi species.js) – q: quanto è efficace nella sua famiglia
export const TECH = {
  galleggiante: { name: 'Galleggiante', desc: 'L\'esca resta sospesa: aspetta che affondi.', hint: 'Tienila ferma: qualche piccolo richiamo aiuta', col: '#ff7a59' },
  spinning: { name: 'Spinning', desc: 'Recupera l\'artificiale: i predatori lo inseguono.', hint: 'Gira la manovella con ritmo, ogni tanto fermati', col: '#ffc65c' },
  superficie: { name: 'A galla', desc: 'Colpetti di canna: l\'esca schizza e il pesce esplode.', hint: 'Dai colpetti con la canna, poi fermati un attimo', col: '#7fe0b4' },
  jigging: { name: 'Jigging', desc: 'Alza e abbassa la canna: il jig danza sul fondo.', hint: 'Alza e abbassa la canna con ritmo', col: '#8fb8ff' },
  fondo: { name: 'Fondo', desc: 'Piombo sul fondale per i pesci più grossi.', hint: 'Lasciala sul fondo e guarda chi arriva', col: '#e0a878' },
  mosca: { name: 'Mosca', desc: 'La coda volteggia in aria e posa un insetto finto.', hint: 'Lasciala scendere con la corrente', col: '#d9a4f0' },
};
export const TECH_IDS = Object.keys(TECH);
// La canna giusta per ogni tecnica. len: metri dalla mano alla punta – butt: manico dietro la mano – fore: dove finisce l'impugnatura
// r: raggio del fusto [base, punta] – bend: prontezza della punta – max: piega massima (m) – reel: tipo di mulinello, size: quanto è grande
const K = (name, note, o) => ({ name, note, cast: 1, turn: 1, butt: 0.30, fore: 0.262, r: [0.0068, 0.0013], bend: 25, max: 1.25, guides: 8, ring: 1, reel: 'fisso', size: 1, ...o });
export const KINDS = {
  galleggiante: K('Canna bolognese', 'Lunga e sottile: accompagna il galleggiante.', { len: 2.75, butt: 0.42, r: [0.0072, 0.0010], bend: 20, max: 1.55, guides: 10, ring: 0.9, size: 0.90, cast: 0.96 }),
  spinning: K('Canna da spinning', 'Scattante: lancia e fa nuotare gli artificiali.', { len: 2.15 }),
  superficie: K('Canna da popping', 'Potente: ogni colpetto fa schizzare l\'esca.', { len: 2.05, butt: 0.40, fore: 0.31, r: [0.0084, 0.0018], bend: 28, max: 1.1, guides: 7, ring: 1.2, size: 1.22, foam: 1, cast: 1.04 }),
  jigging: K('Canna da jigging', 'Corta e robusta, col mulinello a tamburo.', { len: 1.6, butt: 0.40, fore: 0.35, r: [0.0092, 0.0024], bend: 31, max: 0.92, guides: 7, ring: 0.8, reel: 'rotante', foam: 1, cast: 0.86 }),
  fondo: K('Canna da fondo', 'Lunga e spessa: lancia il piombo e regge i giganti.', { len: 2.85, butt: 0.55, fore: 0.30, r: [0.0102, 0.0022], bend: 23, max: 1.4, guides: 6, ring: 1.45, size: 1.34, foam: 1, cast: 1.16 }),
  mosca: K('Canna da mosca', 'Leggerissima: si lancia volteggiando la coda.', { len: 2.5, butt: 0.172, fore: 0.128, r: [0.0050, 0.0008], bend: 17, max: 1.6, guides: 11, ring: 0.52, reel: 'mosca' }),
};
// Perno e raggio della manovella rispetto alla mano
for (const k of Object.values(KINDS)) k.c = k.reel === 'mosca' ? { x: -0.034, y: -0.066, z: 0.112, r: 0.030 } : k.reel === 'rotante' ? { x: -0.070, y: -0.062, z: -0.085, r: 0.050 } : { x: -0.072 * k.size, y: -0.0145 - 0.0905 * k.size, z: -0.1, r: 0.058 * k.size };
const E = (name, tech, tag, note, o = {}) => ({ name, tech, tag, note, q: 1, sink: 0.5, vel: null, deep: 1.6, ...o });
const spin = (lo, hi, sink, run, o) => ({ vel: [lo, hi], sink, run, ...o });
export const BAITS = {
  verme: E('Verme', 'galleggiante', 'W', 'Piace quasi a tutti.'), bigattino: E('Bigattino', 'galleggiante', 'I', 'Piccolo e irresistibile.'), camola: E('Camola del miele', 'galleggiante', 'I', 'Dolce: le trote la adorano.', { q: 1.05 }),
  mais: E('Mais', 'galleggiante', 'P', 'Per scardole e carpe.'), pane: E('Pane', 'galleggiante', 'P', 'Cefali e cavedani a mezz\'acqua.', { deep: 0.9 }), ciliegia: E('Ciliegia', 'galleggiante', 'P', 'D\'estate i cavedani la aspettano.', { q: 0.7, deep: 0.8 }), formaggio: E('Formaggio', 'galleggiante', 'P', 'Il profumo arriva lontano.', { q: 0.85 }),
  gambero: E('Gambero', 'galleggiante', 'C', 'Irresistibile in acqua salata.', { deep: 2.4 }), cozza: E('Cozza', 'galleggiante', 'C', 'Per saraghi, orate e pesci palla.', { deep: 2.8, q: 0.95 }),
  cucchiaino: E('Cucchiaino', 'spinning', 'M', 'Ruota e luccica: recupero medio.', spin(0.55, 1.7, 0.55, 1.3)), ondulante: E('Ondulante', 'spinning', 'M', 'Sbanda come un pesce ferito.', spin(0.5, 1.6, 0.8, 1.8)), spinnerbait: E('Spinnerbait', 'spinning', 'M', 'Due palette che fanno rumore.', spin(0.6, 1.8, 0.6, 1.4, { q: 0.95 })),
  minnow: E('Minnow', 'spinning', 'D', 'Pesciolino che scoda: recupero vivace.', spin(0.8, 2.2, 0.12, 1.6)), crank: E('Crankbait', 'spinning', 'D', 'Panciuto, vibra e scava in profondità.', spin(0.6, 1.9, 0.1, 2.6)), swimbait: E('Swimbait', 'spinning', 'D', 'Grande e snodato, per i giganti.', spin(0.4, 1.4, 0.35, 2.0, { q: 0.95 })),
  silicone: E('Silicone', 'spinning', 'G', 'Lento, a saltelli vicino al fondo.', spin(0.25, 1.0, 0.75, 3)), shad: E('Shad', 'spinning', 'G', 'La coda batte da sola.', spin(0.35, 1.3, 0.7, 2.6, { q: 1.05 })), oro: E('Cucchiaino d\'oro', 'spinning', 'M', 'Attira i predatori da lontano.', spin(0.45, 1.9, 0.5, 1.4, { q: 1.2, lock: 1 })),
  popper: E('Popper', 'superficie', 'T', 'Bocca larga: ogni colpo uno spruzzo.', { sink: 0 }), stick: E('Stickbait', 'superficie', 'T', 'Zigzaga come un pesce in fuga.', { sink: 0 }), rana: E('Ranocchia', 'superficie', 'T', 'Fra le ninfee fa impazzire i bass.', { sink: 0, q: 0.95 }), topo: E('Topolino', 'superficie', 'T', 'Per lucci e trote di notte.', { sink: 0, q: 0.95 }), cicala: E('Cicala', 'superficie', 'T', 'Ronza e vibra nelle sere d\'estate.', { sink: 0, q: 0.9 }), stella: E('Popper Stella', 'superficie', 'T', 'Brilla: qualcuno la nota da lontanissimo.', { sink: 0, q: 1.2, lock: 1 }),
  jig: E('Jig metallico', 'jigging', 'J', 'Affonda veloce e lampeggia.', { sink: 1.9 }), slow: E('Slow jig', 'jigging', 'J', 'Cade di piatto, come una foglia.', { sink: 1.1 }), inchiku: E('Inchiku', 'jigging', 'J', 'Piombo e polpetto giapponese.', { sink: 1.6 }), kabura: E('Kabura', 'jigging', 'J', 'Una testa colorata con le frange.', { sink: 1.5 }), vibro: E('Vibratore', 'jigging', 'J', 'Trema a ogni alzata.', { sink: 1.6, q: 1.02 }), abisso: E('Jig degli abissi', 'jigging', 'J', 'Luminoso: chiama chi vive nel buio.', { sink: 1.8, q: 1.2, lock: 1 }),
  lombrico: E('Lombricone', 'fondo', 'W', 'Barbi e anguille non resistono.', { sink: 1.2 }), arenicola: E('Arenicola', 'fondo', 'W', 'Il verme della sabbia, per il mare.', { sink: 1.2 }), boilie: E('Boilie', 'fondo', 'P', 'La pallina preferita dalle carpe.', { sink: 1.3 }), fragola: E('Boilie alla fragola', 'fondo', 'P', 'Rosa, dolce e profumata.', { sink: 1.3 }), pellet: E('Pellet', 'fondo', 'P', 'Per storioni, siluri e carpe.', { sink: 1.3, q: 0.95 }),
  sardina: E('Sardina', 'fondo', 'F', 'Per cernie, dentici e siluri.', { sink: 1.2 }), calamaro: E('Calamaro', 'fondo', 'F', 'I grandi del mare lo cercano.', { sink: 1.2 }), granchio: E('Granchio', 'fondo', 'C', 'Duro da masticare: solo per mandibole forti.', { sink: 1.3 }), miele: E('Boilie al miele', 'fondo', 'P', 'Qualcosa di dorato la cerca…', { sink: 1.3, q: 1.05, lock: 1 }),
  mosca: E('Mosca secca', 'mosca', 'S', 'Galleggia: guarda il pesce salire.', { sink: 0, deep: 0.02 }), effimera: E('Effimera', 'mosca', 'S', 'Ali alte e trasparenti.', { sink: 0, deep: 0.02, q: 1.04 }), sedge: E('Sedge', 'mosca', 'S', 'Una piccola tenda che scivola.', { sink: 0, deep: 0.02 }), formica: E('Formica', 'mosca', 'S', 'Cade dai rami nei giorni caldi.', { sink: 0, deep: 0.02, q: 0.96 }),
  ninfa: E('Ninfa', 'mosca', 'N', 'Deriva sotto il pelo dell\'acqua.', { sink: 0.2, deep: 0.7 }), chironomo: E('Chironomo', 'mosca', 'N', 'Minuscolo, per i coregoni.', { sink: 0.2, deep: 1.4 }), streamer: E('Streamer', 'mosca', 'Z', 'Un pesciolino di piume: tira la coda a scatti.', { sink: 0.3, deep: 0.9, strip: 1 }), gamberetto: E('Gamberetto', 'mosca', 'C', 'Per le secche tropicali: muovilo a piccoli strappi.', { sink: 0.3, deep: 1.2, q: 0.95, strip: 1 }), reale: E('Mosca reale', 'mosca', 'S', 'La regina del torrente.', { sink: 0, deep: 0.02, q: 1.15, lock: 1 }),
};
export const BAIT_IDS = Object.keys(BAITS); for (const t of TECH_IDS) TECH[t].baits = BAIT_IDS.filter((b) => BAITS[b].tech === t);
// Quanto una specie gradisce un'esca (0 = la ignora, oltre 1 = ne va matta)
export const taste = (S, id) => { const b = BAITS[id]; return Math.max(S.like[id] || 0, (S.like[b.tag] || 0) * b.q); };

// Canne: lancio, forza (carico di rottura) e velocità del mulinello rispetto alla prima. Si sbloccano salendo di livello.
export const RODS = {
  classica: { name: 'Classica', note: 'Equilibrata', lv: 1, cast: 1, power: 1, reel: 1, look: ['#5a1a16', '#2c0f12', '#caa04a', '#2a2f36', '#cfa64e'] },
  piuma: { name: 'Piuma', note: 'Leggera e veloce', lv: 2, cast: 1.08, power: 0.88, reel: 1.2, look: ['#e8eef0', '#7ab8c4', '#e86a4a', '#dfe6e8', '#e86a4a'] },
  lancia: { name: 'Lancia', note: 'Lanci lunghissimi', lv: 3, cast: 1.35, power: 0.98, reel: 1.05, look: ['#12465a', '#0c2430', '#ffb03a', '#14323e', '#ffb03a'] },
  fulmine: { name: 'Fulmine', note: 'Mulinello rapido', lv: 4, cast: 1.05, power: 1.05, reel: 1.5, look: ['#f0c21c', '#1a1a1a', '#1a1a1a', '#1c1c1e', '#ffd23a'] },
  oceano: { name: 'Oceano', note: 'Per i giganti', lv: 6, cast: 1.12, power: 1.35, reel: 1.1, look: ['#0a2f7a', '#081838', '#dfe6ee', '#102a5c', '#cfd8e2'] },
  aurora: { name: 'Aurora', note: 'Colori del Nord', lv: 8, cast: 1.2, power: 1.45, reel: 1.2, look: ['#2fd0a0', '#5a2ab0', '#e8fff6', '#2a2050', '#4fe0b0'] },
  oro: { name: 'Canna d\'oro', note: 'Da leggenda', lv: 12, cast: 1.35, power: 1.6, reel: 1.4, look: ['#ffcf4a', '#b8780c', '#fff4cf', '#5a3a08', '#ffd96a'] },
};
export const ROD_IDS = Object.keys(RODS);
