// Pesci del lago. w: peso min/max (kg) – len: lunghezza (m) = len * peso^(1/3) – pull: forza (N) – sta: resistenza
export const SPECIES = {
  persico: {
    name: 'Pesce persico', freq: 34, w: [0.15, 1.4], len: 0.40, pull: 13, speed: 1.7, sta: 26, jump: 0.15, points: 10,
    note: 'Goloso e curioso: abbocca subito.',
    body: { top: [0.02, 0.34, 0.60, 0.66, 0.50, 0.26, 0.17], bot: [-0.02, -0.26, -0.44, -0.46, -0.34, -0.19, -0.15], wid: [0.03, 0.24, 0.31, 0.30, 0.21, 0.10, 0.05], depth: 0.235 },
    col: { back: '#3f4d22', side: '#a69a3e', belly: '#efe6c4', fin: '#d9541e', tail: '#c9502a' }, pattern: 'bars', dorsal: 'spiny',
  },
  trota: {
    name: 'Trota fario', freq: 26, w: [0.4, 3.8], len: 0.46, pull: 21, speed: 2.5, sta: 48, jump: 0.75, points: 25,
    note: 'Salta fuori dall\'acqua: tieni il filo teso.',
    body: { top: [0.03, 0.28, 0.46, 0.50, 0.42, 0.25, 0.19], bot: [-0.03, -0.27, -0.45, -0.47, -0.35, -0.21, -0.17], wid: [0.03, 0.24, 0.30, 0.30, 0.22, 0.12, 0.06], depth: 0.215 },
    col: { back: '#4c4a22', side: '#c49a45', belly: '#f6e7b8', fin: '#a9793a', tail: '#7d6a34' }, pattern: 'spots', dorsal: 'soft',
  },
  carpa: {
    name: 'Carpa', freq: 20, w: [1.5, 12], len: 0.37, pull: 27, speed: 1.5, sta: 105, jump: 0.08, points: 40,
    note: 'Lenta ma testarda. Pazienza.',
    body: { top: [0.02, 0.40, 0.74, 0.76, 0.52, 0.28, 0.19], bot: [-0.05, -0.32, -0.46, -0.48, -0.38, -0.22, -0.17], wid: [0.05, 0.34, 0.42, 0.40, 0.27, 0.12, 0.06], depth: 0.27 },
    col: { back: '#4b3a17', side: '#a87a2c', belly: '#ecd9a0', fin: '#8a4d24', tail: '#8f4a20' }, pattern: 'scales', dorsal: 'long', barbels: 2,
  },
  luccio: {
    name: 'Luccio', freq: 13, w: [1.5, 13], len: 0.52, pull: 33, speed: 3.0, sta: 100, jump: 0.35, points: 60,
    note: 'Il predatore del lago: scatti violentissimi.',
    body: { top: [0.02, 0.14, 0.34, 0.44, 0.42, 0.24, 0.17], bot: [-0.04, -0.19, -0.38, -0.44, -0.38, -0.21, -0.15], wid: [0.13, 0.20, 0.31, 0.33, 0.27, 0.12, 0.05], depth: 0.165 },
    col: { back: '#2f3d1c', side: '#6f7c33', belly: '#efe8c6', fin: '#a8662c', tail: '#8d5a2a' }, pattern: 'pike', dorsal: 'rear',
  },
  siluro: {
    name: 'Siluro', freq: 6, w: [6, 38], len: 0.47, pull: 40, speed: 1.6, sta: 190, jump: 0, points: 120,
    note: 'Un gigante. Lascialo sfogare.',
    body: { top: [0.10, 0.36, 0.46, 0.40, 0.28, 0.19, 0.13], bot: [-0.12, -0.36, -0.46, -0.38, -0.25, -0.17, -0.12], wid: [0.36, 0.58, 0.50, 0.34, 0.20, 0.10, 0.04], depth: 0.175 },
    col: { back: '#2b2a24', side: '#5a5444', belly: '#cfc6ae', fin: '#3c3830', tail: '#3a362e' }, pattern: 'mottle', dorsal: 'tiny', barbels: 3,
  },
  dorata: {
    name: 'Carpa Dorata', freq: 1.5, w: [3, 9], len: 0.38, pull: 34, speed: 2.4, sta: 120, jump: 0.5, points: 300,
    note: 'La leggenda del lago!',
    body: { top: [0.02, 0.40, 0.72, 0.74, 0.52, 0.28, 0.19], bot: [-0.05, -0.32, -0.46, -0.48, -0.38, -0.22, -0.17], wid: [0.05, 0.34, 0.41, 0.39, 0.27, 0.12, 0.06], depth: 0.265 },
    col: { back: '#d9750f', side: '#ffb52e', belly: '#fff0c0', fin: '#ff8a2a', tail: '#ff9a3c' }, pattern: 'scales', dorsal: 'long', barbels: 2, gold: true,
  },
};
export const SPECIES_IDS = Object.keys(SPECIES);

export function drawFish(rand, dist) { // lontano dal pontile abboccano pesci più grossi
  const far = Math.min(1, Math.max(0, (dist - 8) / 22));
  const list = SPECIES_IDS.map((id) => { const s = SPECIES[id]; const big = s.points >= 40; return [id, s.freq * (big ? 0.45 + far * 1.5 : 1.25 - far * 0.6)]; });
  let r = rand() * list.reduce((a, b) => a + b[1], 0), id = list[0][0];
  for (const [k, f] of list) { r -= f; if (r <= 0) { id = k; break; } }
  const [a, b] = SPECIES[id].w, t = Math.pow(rand(), 2.3 - far * 0.9);
  return makeFish(id, a + (b - a) * t);
}
export function makeFish(id, weight) {
  const s = SPECIES[id]; const k = (weight - s.w[0]) / (s.w[1] - s.w[0]);
  return { id, species: s, weight, length: s.len * Math.cbrt(weight), pull: s.pull * (0.72 + 0.5 * k), stamina: s.sta * (0.55 + 0.75 * k), stars: k > 0.72 ? 3 : k > 0.34 ? 2 : 1 };
}
export const fmtKg = (w) => (w < 1 ? `${Math.round(w * 1000)} g` : `${w.toFixed(w < 10 ? 2 : 1).replace('.', ',')} kg`);
export const fmtCm = (l) => `${Math.round(l * 100)} cm`;
