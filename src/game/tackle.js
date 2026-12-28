// Tecniche ed esche. sink: velocità di affondamento (m/s) – vel: velocità di recupero ideale – deep: profondità di pesca
export const TECH = {
  galleggiante: { name: 'Galleggiante', short: 'Attesa', desc: 'L\'esca resta sospesa. Aspetta che il galleggiante affondi.', baits: ['verme', 'mais', 'pane', 'gambero'], hint: 'Tienila ferma: qualche piccolo richiamo aiuta' },
  spinning: { name: 'Spinning', short: 'Movimento', desc: 'Recupera l\'artificiale: i predatori lo inseguono.', baits: ['cucchiaino', 'minnow', 'silicone', 'oro'], hint: 'Gira la manovella con ritmo, ogni tanto fermati' },
  fondo: { name: 'Fondo', short: 'Pazienza', desc: 'Piombo sul fondale per i pesci più grossi.', baits: ['lombrico', 'boilie', 'sardina', 'miele'], hint: 'Lasciala sul fondo e guarda chi arriva' },
  mosca: { name: 'Mosca', short: 'Leggerezza', desc: 'Un insetto finto alla deriva: trote e temoli impazziscono.', baits: ['mosca', 'ninfa', 'reale'], hint: 'Lasciala scendere con la corrente' },
};
export const TECH_IDS = Object.keys(TECH);
const E = (name, tech, note, o) => ({ name, tech, note, sink: 0.5, vel: null, deep: 1.6, ...o });
export const BAITS = {
  verme: E('Verme', 'galleggiante', 'Piace quasi a tutti.', {}), mais: E('Mais', 'galleggiante', 'Per scardole e carpe.', {}), pane: E('Pane', 'galleggiante', 'Scardole e cavedani a mezz\'acqua.', { deep: 0.9 }), gambero: E('Gambero', 'galleggiante', 'Irresistibile al mare.', { deep: 2.4 }),
  cucchiaino: E('Cucchiaino', 'spinning', 'Ruota e luccica: recupero medio.', { vel: [0.55, 1.7], sink: 0.55, run: 1.3 }), minnow: E('Minnow', 'spinning', 'Pesciolino che scoda: recupero vivace.', { vel: [0.8, 2.2], sink: 0.12, run: 1.6 }), silicone: E('Silicone', 'spinning', 'Lento, a saltelli vicino al fondo.', { vel: [0.25, 1.0], sink: 0.75, run: 3 }), oro: E('Cucchiaino d\'oro', 'spinning', 'Ricompensa: attira i predatori da lontano.', { vel: [0.45, 1.9], sink: 0.5, run: 1.4, lock: 'predatori' }),
  lombrico: E('Lombricone', 'fondo', 'Barbi e siluri non resistono.', { sink: 1.2 }), boilie: E('Boilie', 'fondo', 'La pallina preferita dalle carpe.', { sink: 1.3 }), sardina: E('Sardina', 'fondo', 'Per cernie, dentici e siluri.', { sink: 1.2 }), miele: E('Boilie al miele', 'fondo', 'Ricompensa: qualcosa di dorato la cerca…', { sink: 1.3, lock: 'pazienza' }),
  mosca: E('Mosca secca', 'mosca', 'Galleggia: guarda il pesce salire.', { sink: 0, deep: 0.02 }), ninfa: E('Ninfa', 'mosca', 'Deriva sotto il pelo dell\'acqua.', { sink: 0.2, deep: 0.7 }), reale: E('Mosca reale', 'mosca', 'Ricompensa: la regina del torrente.', { sink: 0, deep: 0.02, lock: 'torrente' }),
};
export const BAIT_IDS = Object.keys(BAITS);
