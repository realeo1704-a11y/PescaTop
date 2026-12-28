// I pesci. w: peso min/max (kg) – len: lunghezza (m) = len·∛peso – pull: forza (N) – sta: resistenza
// lay: quota preferita (0 fondo, 1 superficie) – like: gradimento delle esche – ore: attività per ora del giorno
const B = (top, bot, wid, depth) => ({ top, bot, wid, depth });
const P = { // profili
  persico: B([0.02, 0.34, 0.60, 0.66, 0.50, 0.26, 0.17], [-0.02, -0.26, -0.44, -0.46, -0.34, -0.19, -0.15], [0.03, 0.24, 0.31, 0.30, 0.21, 0.10, 0.05], 0.235),
  trota: B([0.03, 0.28, 0.46, 0.50, 0.42, 0.25, 0.19], [-0.03, -0.27, -0.45, -0.47, -0.35, -0.21, -0.17], [0.03, 0.24, 0.30, 0.30, 0.22, 0.12, 0.06], 0.215),
  carpa: B([0.02, 0.40, 0.74, 0.76, 0.52, 0.28, 0.19], [-0.05, -0.32, -0.46, -0.48, -0.38, -0.22, -0.17], [0.05, 0.34, 0.42, 0.40, 0.27, 0.12, 0.06], 0.27),
  luccio: B([0.02, 0.14, 0.34, 0.44, 0.42, 0.24, 0.17], [-0.04, -0.19, -0.38, -0.44, -0.38, -0.21, -0.15], [0.13, 0.20, 0.31, 0.33, 0.27, 0.12, 0.05], 0.165),
  siluro: B([0.10, 0.36, 0.46, 0.40, 0.28, 0.19, 0.13], [-0.12, -0.36, -0.46, -0.38, -0.25, -0.17, -0.12], [0.36, 0.58, 0.50, 0.34, 0.20, 0.10, 0.04], 0.175),
  scardola: B([0.02, 0.36, 0.72, 0.78, 0.50, 0.24, 0.17], [-0.03, -0.32, -0.64, -0.68, -0.40, -0.20, -0.15], [0.03, 0.20, 0.27, 0.26, 0.17, 0.08, 0.04], 0.27),
  fuso: B([0.05, 0.32, 0.46, 0.48, 0.38, 0.23, 0.17], [-0.06, -0.31, -0.45, -0.46, -0.33, -0.20, -0.15], [0.06, 0.30, 0.36, 0.34, 0.24, 0.12, 0.06], 0.205),
  barbo: B([0.02, 0.28, 0.48, 0.48, 0.34, 0.21, 0.16], [-0.10, -0.32, -0.38, -0.36, -0.28, -0.18, -0.14], [0.06, 0.29, 0.35, 0.32, 0.22, 0.11, 0.05], 0.20),
  orata: B([0.02, 0.48, 0.82, 0.80, 0.48, 0.21, 0.14], [-0.06, -0.38, -0.56, -0.56, -0.36, -0.18, -0.13], [0.04, 0.27, 0.33, 0.31, 0.19, 0.08, 0.04], 0.30),
  spigola: B([0.03, 0.27, 0.44, 0.48, 0.40, 0.25, 0.18], [-0.05, -0.28, -0.42, -0.44, -0.34, -0.21, -0.16], [0.04, 0.25, 0.32, 0.31, 0.22, 0.11, 0.05], 0.215),
  sgombro: B([0.02, 0.26, 0.42, 0.45, 0.32, 0.13, 0.08], [-0.03, -0.27, -0.43, -0.45, -0.31, -0.12, -0.08], [0.03, 0.27, 0.36, 0.36, 0.22, 0.07, 0.03], 0.18),
  cernia: B([0.04, 0.44, 0.68, 0.68, 0.48, 0.30, 0.23], [-0.10, -0.44, -0.60, -0.58, -0.42, -0.27, -0.21], [0.10, 0.38, 0.44, 0.40, 0.26, 0.13, 0.06], 0.28),
};
const col = (back, side, belly, fin, tail) => ({ back, side, belly, fin, tail });
const ORE = { alba: 1, giorno: 1, tramonto: 1, notte: 1 };
const S = (name, body, c, pattern, dorsal, w, len, pull, speed, sta, jump, points, lay, like, ore, note, x = {}) => ({ name, body: P[body], col: c, pattern, dorsal, w, len, pull, speed, sta, jump, points, lay, like, ore: { ...ORE, ...ore }, note, ...x });

export const SPECIES = {
  persico: S('Pesce persico', 'persico', col('#3f4d22', '#a69a3e', '#efe6c4', '#d9541e', '#c9502a'), 'bars', 'spiny', [0.15, 1.4], 0.40, 13, 1.7, 26, 0.12, 10, 0.45, { verme: 1, cucchiaino: 0.9, silicone: 1, minnow: 0.6, lombrico: 0.6, oro: 1.1 }, { giorno: 1.2 }, 'Goloso e curioso, vive in branco.'),
  scardola: S('Scardola', 'scardola', col('#4a5a34', '#c9b45c', '#f3ead0', '#d8401c', '#cf4a22'), 'scales', 'soft', [0.1, 1.2], 0.36, 10, 1.5, 20, 0.1, 8, 0.75, { mais: 1, pane: 1.1, verme: 0.7, mosca: 0.6 }, { giorno: 1.3, notte: 0.3 }, 'Pinne rosse, ama il pane a galla.'),
  carpa: S('Carpa', 'carpa', col('#4b3a17', '#a87a2c', '#ecd9a0', '#8a4d24', '#8f4a20'), 'scales', 'long', [1.5, 12], 0.37, 27, 1.5, 100, 0.08, 40, 0.12, { boilie: 1.1, mais: 0.9, pane: 0.6, lombrico: 0.7, miele: 1.3 }, { notte: 1.4, tramonto: 1.2 }, 'Lenta ma testarda. Aspettala sul fondo.', { barbels: 2 }),
  luccio: S('Luccio', 'luccio', col('#2f3d1c', '#6f7c33', '#efe8c6', '#a8662c', '#8d5a2a'), 'pike', 'rear', [1.5, 13], 0.52, 33, 3.0, 95, 0.35, 60, 0.4, { minnow: 1.1, silicone: 0.9, cucchiaino: 0.8, oro: 1.3 }, { alba: 1.4, notte: 0.4 }, 'Il predatore del lago: scatti violentissimi.'),
  siluro: S('Siluro', 'siluro', col('#2b2a24', '#5a5444', '#cfc6ae', '#3c3830', '#3a362e'), 'mottle', 'tiny', [6, 38], 0.47, 40, 1.6, 180, 0, 120, 0.05, { lombrico: 1.1, sardina: 1.1, silicone: 0.5, boilie: 0.3, miele: 0.5 }, { notte: 2.4, giorno: 0.4 }, 'Un gigante notturno. Lascialo sfogare.', { barbels: 3 }),
  dorata: S('Carpa Dorata', 'carpa', col('#d9750f', '#ffb52e', '#fff0c0', '#ff8a2a', '#ff9a3c'), 'scales', 'long', [3, 9], 0.38, 34, 2.4, 115, 0.5, 300, 0.3, { miele: 1.4, mais: 0.7, boilie: 0.6, pane: 0.5 }, { tramonto: 1.6 }, 'La leggenda del lago!', { barbels: 2, gold: true }),
  cavedano: S('Cavedano', 'fuso', col('#4d5340', '#b9b48e', '#f4efdf', '#c98a5a', '#7e7456'), 'silver', 'soft', [0.2, 3.2], 0.42, 17, 2.1, 40, 0.3, 18, 0.7, { pane: 1, mais: 0.7, cucchiaino: 0.9, mosca: 1, verme: 0.7, oro: 1 }, { giorno: 1.2 }, 'Furbo e sospettoso: niente strattoni.'),
  barbo: S('Barbo', 'barbo', col('#5d4f2c', '#b0924c', '#f0e4c2', '#c4703a', '#b56a35'), 'fine', 'soft', [0.5, 5], 0.43, 27, 1.9, 75, 0.05, 35, 0.04, { lombrico: 1.1, boilie: 0.6, mais: 0.7, sardina: 0.4, miele: 0.8 }, { notte: 1.4 }, 'Lottatore di corrente, sempre sul fondo.', { barbels: 2 }),
  trota: S('Trota fario', 'trota', col('#4c4a22', '#c49a45', '#f6e7b8', '#a9793a', '#7d6a34'), 'spots', 'soft', [0.4, 3.8], 0.46, 21, 2.5, 46, 0.75, 25, 0.5, { cucchiaino: 1.1, mosca: 1, ninfa: 1, minnow: 0.7, verme: 0.7, oro: 1.3, reale: 1.3 }, { alba: 1.5, notte: 0.6 }, 'Salta fuori dall\'acqua: tieni il filo teso.', { rain: 1.5 }),
  iridea: S('Trota iridea', 'trota', col('#4a5a44', '#a9b0a0', '#f3f1ea', '#8c7f6a', '#6f6f58'), 'rainbow', 'soft', [0.4, 5], 0.45, 23, 2.6, 50, 0.85, 28, 0.55, { cucchiaino: 1, minnow: 0.9, mosca: 0.8, mais: 0.6, ninfa: 0.8, oro: 1.2, reale: 1.1 }, { alba: 1.2 }, 'Fascia rosa e salti spettacolari.', { rain: 1.4 }),
  temolo: S('Temolo', 'fuso', col('#4a5560', '#9aa3a0', '#efece0', '#7a5a86', '#6b5f7a'), 'fine', 'sail', [0.2, 1.8], 0.45, 15, 2.0, 34, 0.35, 32, 0.4, { ninfa: 1.2, mosca: 1.1, verme: 0.4, reale: 1.4 }, { giorno: 1.3, notte: 0.2 }, 'La "bandiera" sul dorso è inconfondibile.'),
  salmerino: S('Salmerino', 'trota', col('#33463a', '#5f7a5c', '#e07a34', '#d9622a', '#a8502a'), 'char', 'soft', [0.2, 2.6], 0.45, 18, 2.2, 40, 0.4, 36, 0.3, { cucchiaino: 0.9, ninfa: 0.9, silicone: 0.8, verme: 0.7, oro: 1.1, reale: 1 }, { alba: 1.3 }, 'Ventre arancio, solo in acque gelide.'),
  orata: S('Orata', 'orata', col('#5b6468', '#c3c9c8', '#f7f5ee', '#8d9396', '#7b8286'), 'orata', 'sea', [0.3, 4.5], 0.40, 26, 2.0, 62, 0.05, 40, 0.1, { gambero: 1.1, sardina: 0.7, lombrico: 0.6, mais: 0.4 }, { tramonto: 1.4 }, 'Riconoscila dalla fascia d\'oro fra gli occhi.'),
  spigola: S('Spigola', 'spigola', col('#4f5b60', '#bcc4c4', '#f8f6f0', '#8f979a', '#747d80'), 'silver', 'spiny', [0.4, 6.5], 0.47, 27, 2.6, 62, 0.4, 45, 0.6, { minnow: 1.1, silicone: 1, gambero: 0.8, sardina: 0.6, cucchiaino: 0.5, oro: 1 }, { alba: 1.5, notte: 1.2 }, 'Caccia nella schiuma all\'alba.', { rain: 1.3 }),
  sgombro: S('Sgombro', 'sgombro', col('#1f5a5c', '#a9c2c0', '#f7f6f0', '#5d7270', '#4b6664'), 'mackerel', 'finlets', [0.2, 1.3], 0.43, 18, 3.3, 34, 0.1, 15, 0.8, { cucchiaino: 1.1, minnow: 0.8, silicone: 0.8, gambero: 0.6, oro: 1.1 }, { giorno: 1.4, notte: 0.4 }, 'Velocissimo, in branchi compatti.'),
  sarago: S('Sarago', 'orata', col('#6b6f6c', '#c9cbc4', '#f6f4ec', '#6a6a66', '#55564f'), 'sarago', 'sea', [0.2, 2], 0.37, 20, 1.8, 42, 0, 22, 0.25, { gambero: 1, sardina: 0.6, lombrico: 0.8, pane: 0.7 }, {}, 'Fra gli scogli, con la macchia sulla coda.'),
  dentice: S('Dentice', 'orata', col('#4f5f86', '#b9a7b0', '#f5ece6', '#b06a5c', '#a05f58'), 'fine', 'sea', [1, 9], 0.41, 36, 2.6, 105, 0.05, 90, 0.35, { minnow: 0.9, silicone: 0.8, sardina: 1, gambero: 0.3, oro: 1.1 }, { alba: 1.4 }, 'Un cacciatore dai riflessi blu e rosa.'),
  cernia: S('Cernia', 'cernia', col('#3f2f1f', '#7a5c38', '#cbb382', '#5a452c', '#523f28'), 'grouper', 'sea', [3, 24], 0.39, 41, 1.6, 165, 0, 140, 0.03, { sardina: 1.2, silicone: 0.5, gambero: 0.3 }, { notte: 1.3 }, 'Si intana fra le rocce: non darle filo.'),
};
export const SPECIES_IDS = Object.keys(SPECIES);

export function makeFish(id, weight) {
  const s = SPECIES[id], k = (weight - s.w[0]) / (s.w[1] - s.w[0]); return { id, species: s, weight, length: s.len * Math.cbrt(weight), pull: s.pull * (0.72 + 0.5 * k), stamina: s.sta * (0.55 + 0.75 * k), stars: k > 0.72 ? 3 : k > 0.34 ? 2 : 1 };
}
// Un pesce plausibile per luogo, ora e meteo
export function drawFish(rand, table, time, rain) {
  const L = Object.entries(table).map(([id, f]) => [id, f * SPECIES[id].ore[time] * (rain > 0.5 ? SPECIES[id].rain || 0.9 : 1)]); let r = rand() * L.reduce((a, b) => a + b[1], 0), id = L[0][0]; for (const [k, f] of L) { r -= f; if (r <= 0) { id = k; break; } } const [a, b] = SPECIES[id].w; return makeFish(id, a + (b - a) * Math.pow(rand(), 2.1));
}
export const fmtKg = (w) => (w < 1 ? `${Math.round(w * 1000)} g` : `${w.toFixed(w < 10 ? 2 : 1).replace('.', ',')} kg`);
export const fmtCm = (l) => `${Math.round(l * 100)} cm`;
