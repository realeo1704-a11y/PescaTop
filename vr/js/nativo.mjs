// Il pezzo nativo (vr/native) e la libreria che disegna i menù. Percorsi e impostazioni arrivano dall'app.
const open = (p) => { const m = { exports: {} }; process.dlopen(m, p); return m.exports; };
export const FILES = process.env.PESCA_FILES || '.', ROOT = process.env.PESCA_ROOT || `${FILES}/gioco`;
export const N = open(process.env.PESCA_NODE || `${process.env.PESCA_LIBS}/libpesca.so`);
export const skia = () => open(process.env.PESCA_SKIA || `${process.env.PESCA_LIBS}/libskia.so`);
