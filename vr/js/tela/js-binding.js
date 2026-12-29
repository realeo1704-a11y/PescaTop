// La libreria di disegno (Skia) la apre nativo.mjs dal posto giusto dell'app
const { skia } = require('../nativo.mjs');
module.exports = skia();
