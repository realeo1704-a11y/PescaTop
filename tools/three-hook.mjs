// Permette a Node di risolvere "three" con la copia inclusa nel progetto.
import { registerHooks } from 'node:module';
const url = new URL('../vendor/three/three.module.js', import.meta.url).href;
registerHooks({ resolve: (s, c, next) => (s === 'three' ? { url, shortCircuit: true } : next(s, c)) });
