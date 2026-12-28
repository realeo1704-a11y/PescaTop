# La Pesca

Gioco di pesca in realtà virtuale. Si apre dal browser del visore (Meta Quest, Pico e simili): niente PC, niente installazione. Si gioca a mani nude o con i controller, e anche da telefono e computer con comandi semplificati.

Versione 0.2: quattro luoghi, quattro tecniche, quindici esche, diciotto pesci.

## Come si gioca col visore

| Azione | A mani nude | Con i controller |
| --- | --- | --- |
| Impugnare la canna | Stringi il pugno destro. Mano aperta o indice teso: la posi accanto a te | È sempre nella mano destra |
| Lanciare | Porta la canna dietro la spalla e frusta in avanti: parte da sola | Uguale, tenendo il grilletto e lasciandolo nella frustata |
| Girare il mulinello | Pizzica la manovella con la sinistra e falla girare | Prendila con grip o grilletto e falla girare |
| Ferrare | Alza la canna di scatto quando un pesce abbocca | Uguale |
| Tenere o liberare | Tocca «Tieni» o «Libera» con l'indice, oppure prendi il pesce in mano e lascialo sulla cassetta o altrove | Uguale, col controller sinistro |
| Menù | Guarda il palmo sinistro, tocca le voci con l'indice destro | Gira verso di te il palmo sinistro, scegli col raggio destro e il grilletto |
| Spostarsi | Indica un punto col dito e resta fermo un attimo | Levetta sinistra in avanti, punta, lascia |

Quando l'esca è in acqua ti ritrovi sott'acqua, con i pesci tutto attorno a 360 gradi. All'abboccata la vista si restringe in una finestra in alto a sinistra e rivedi la canna. Se il pesce tira smetti di girare; quando riposa recupera. Barra rossa troppo a lungo: il filo si spezza.

Con i controller la levetta destra regola l'inclinazione della canna e quella sinistra ti fa girare. Nelle opzioni del menù si scambia la mano della canna.

Telefono: un pulsante che cambia funzione, «Attrezzatura» per il menù, trascina per guardarti attorno, doppio tocco sul terreno per spostarti. Computer: mouse o Spazio, `M` menù, `T` tieni, `L` libera.

## App Android (APK)

`android/` contiene una piccola app che porta il gioco intero dentro di sé e funziona senza internet: un server interno, raggiungibile solo dal dispositivo, consegna i file.

- **Telefono:** il gioco parte dentro l'app.
- **Quest:** l'app apre il gioco nel browser del visore, dove si preme «Entra in VR». Va installata come app da origini sconosciute (modalità sviluppatore).

Per costruirla servono gli strumenti ufficiali Android, senza Gradle: vedi l'inizio di `tools/build-apk.sh`. La chiave di firma non è nel repository.

## Tecniche, esche, luoghi

- **Galleggiante** (verme, mais, pane, gambero): l'esca va tenuta ferma.
- **Spinning** (cucchiaino, minnow, silicone): l'esca va mossa, ognuna ha la sua velocità.
- **Fondo** (lombricone, boilie, sardina): per i pesci grossi, serve pazienza.
- **Mosca** (mosca secca, ninfa): alla deriva, per trote e temoli.

Ogni specie ha esche preferite, quota e ore di attività. Lago alpino, fiume, torrente e mare hanno pesci diversi e varie postazioni. Alba, giorno, tramonto, notte e pioggia cambiano chi è in caccia. Le missioni danno punti e tre esche speciali.

## Provarlo

Per la VR il browser richiede un indirizzo `https://`, quindi la cartella va pubblicata su un qualsiasi hosting statico (GitHub Pages, Netlify, Cloudflare Pages…). Non c'è niente da compilare. Sul proprio computer: `npm start`, poi `http://localhost:8080`.

## Com'è fatto

Three.js e WebXR, senza passaggi di build. Terreni, pesci, esche e suoni sono generati dal codice; cieli, materiali e alberi vengono da raccolte libere (vedi `assets/CREDITI.md`).

```
src/game/fishing.js     regole: lancio, tecniche, abboccata, combattimento, scelta
src/game/school.js      comportamento dei pesci sott'acqua
src/game/species.js     i pesci e i loro valori      src/game/tackle.js   tecniche ed esche
src/game/missions.js    missioni e premi
src/world/spots.js      i quattro luoghi: forma del terreno, piante, acqua, pesci
src/world/underwater.js il mondo sommerso            src/ui/window.js     la finestra che si restringe
src/input/gestures.js   dai movimenti della mano ai gesti
src/ui/menu.js          menù sul palmo
src/demo/director.js    la partita dimostrativa
```

Prove:

```
npm test                                      # regole del gioco, circa un secondo
npm i --no-save iwer playwright
node tools/test-xr.mjs mani                   # partita completa a mani nude su un Quest 3 emulato
node tools/test-xr.mjs controller             # la stessa coi controller
node tools/record-video.mjs video 0 300 prova.mp4
```

## Licenze di terzi

Three.js (MIT, `vendor/three/LICENSE`). Per tutto il resto vedi `assets/CREDITI.md`.
