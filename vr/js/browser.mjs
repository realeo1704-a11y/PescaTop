// Il poco di "browser" che serve al gioco: tele per disegnare i menù, immagini, file, salvataggi. Nessuna pagina, nessuna rete.
import fs from 'node:fs'; import path from 'node:path'; import { N, FILES, ROOT } from './nativo.mjs';
import { createCanvas, loadImage, GlobalFonts, ImageData } from './tela/index.js';
const file = (u) => path.join(ROOT, String(u).replace(/^(\.\/|\/)+/, '').split(/[?#]/)[0]), g = globalThis, def = (k, v) => Object.defineProperty(g, k, { value: v, writable: true, configurable: true });
for (const w of [500, 600, 700]) if (!GlobalFonts.registerFromPath(path.join(ROOT, `assets/fonts/inter-${w}.ttf`), 'Inter')) console.log('carattere mancante', w);

class Events { constructor() { this.l = {}; } addEventListener(t, f) { (this.l[t] ||= []).push(f); } removeEventListener(t, f) { this.l[t] = (this.l[t] || []).filter((q) => q !== f); } dispatchEvent(e) { for (const f of [...(this.l[e.type] || [])]) f.call(this, e); const h = this[`on${e.type}`]; if (h) h.call(this, e); return true; } }
// immagine per le texture: decodificata "dritta", senza passare da una tela
class RawImage extends Events { constructor() { super(); this.width = this.height = 0; this.raw = null; } get naturalWidth() { return this.width; } get naturalHeight() { return this.height; } get complete() { return !!this.raw; } set src(u) { this.url = u; fs.promises.readFile(file(u)).then((b) => { const d = N.webpDecode(b); if (!d) throw new Error(`immagine illeggibile: ${u}`); this.width = d.width; this.height = d.height; this.raw = d.data; this.dispatchEvent({ type: 'load' }); }).catch((e) => { console.log(e.message); this.dispatchEvent({ type: 'error', error: e }); }); } get src() { return this.url; } }
// immagine per disegnare sulle tele (fogli di pesci, esche, icone)
def('Image', class { set src(u) { loadImage(fs.readFileSync(file(u))).then((i) => { this.im = i; this.width = i.width; this.height = i.height; this.onload?.(); }, (e) => { console.log(u, e.message); this.onerror?.(e); }); } });
const wrap = (c) => { const get = c.getContext.bind(c); let x = null; c.getContext = (t, o) => { if (t !== '2d') return null; if (!x) { x = get('2d', o); const draw = x.drawImage.bind(x); x.drawImage = (i, ...a) => draw(i.im || i, ...a); } return x; }; c.addEventListener = c.removeEventListener = () => {}; c.style = {}; return c; };
const make = (n) => { n = n.toLowerCase(); if (n === 'canvas') return wrap(createCanvas(300, 150)); if (n === 'img') return new RawImage(); throw new Error(`elemento ${n}`); };
def('document', { createElement: make, createElementNS: (_, n) => make(n), fonts: { load: async () => [] }, addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' }); def('ImageData', ImageData);
def('window', g); def('self', g); def('navigator', { userAgent: 'LaPesca VR', platform: 'Android', language: 'it-IT' }); def('location', { search: '', href: 'app://gioco/', origin: 'app://gioco' }); def('innerWidth', 1280); def('innerHeight', 720); def('devicePixelRatio', 1); def('matchMedia', () => ({ matches: false })); def('requestAnimationFrame', (f) => setTimeout(() => f(performance.now()), 16)); def('cancelAnimationFrame', clearTimeout); def('addEventListener', () => {}); def('removeEventListener', () => {});
def('fetch', async (u) => { const b = await fs.promises.readFile(file(u)); return { ok: true, status: 200, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), blob: async () => b }; });
def('createImageBitmap', (b) => loadImage(b));
// salvataggi: un solo file, scritto a parte e poi rinominato, così non si rovina se l'app si chiude a metà
const SAVE = path.join(FILES, 'salvataggi.json'); let mem = {}; try { mem = JSON.parse(fs.readFileSync(SAVE, 'utf8')); } catch { /* prima volta */ }
const flush = () => { try { fs.writeFileSync(`${SAVE}.tmp`, JSON.stringify(mem)); fs.renameSync(`${SAVE}.tmp`, SAVE); } catch (e) { console.log('salvataggio', e.message); } };
def('localStorage', { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); flush(); }, removeItem: (k) => { delete mem[k]; flush(); } });
// i numeri e le date all'italiana, anche se il motore ha solo l'inglese
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']; Number.prototype.toLocaleString = function () { return String(Math.round(this)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }; Date.prototype.toLocaleDateString = function () { return `${this.getDate()} ${MESI[this.getMonth()]}`; };

