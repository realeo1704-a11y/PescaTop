// Primo passo dell'app: qualunque errore, anche durante il caricamento, finisce nel registro e nella schermata che lo racconta.
const die = (e) => { console.log(`ERRORE ${e?.stack || e}`); setTimeout(() => { try { const m = { exports: {} }; process.dlopen(m, `${process.env.PESCA_LIBS}/libpesca.so`); m.exports.quit(3); } catch (q) { console.log(`${q}`); process.exit(3); } }, 150); };
process.on('uncaughtException', die); process.on('unhandledRejection', die); console.log('motore', process.version, process.arch); import('./app.mjs').catch(die);
