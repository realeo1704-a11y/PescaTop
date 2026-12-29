# La Pesca

Gioco di pesca in realtà virtuale. Sul Meta Quest è un'app vera e propria; in alternativa si apre dal browser di un visore qualsiasi, senza installare niente. Si gioca a mani nude o con i controller, e anche da telefono e computer con comandi semplificati.

**Gioca qui: https://realeo1704-a11y.github.io/PescaTop/** — aprilo dal browser del visore e premi «Entra in VR».

Versione 0.5: 6 luoghi, 6 tecniche ognuna con la sua canna, 48 esche, 7 serie di canne, 81 pesci e 35 missioni.

## Come si gioca col visore

| Azione | A mani nude | Con i controller |
| --- | --- | --- |
| Impugnare la canna | Stringi il pugno destro. Mano aperta o indice teso: la posi accanto a te | È sempre nella mano destra |
| Lanciare | Porta la canna dietro la spalla e frusta in avanti: parte da sola | Uguale, tenendo il grilletto e lasciandolo nella frustata |
| Lancio a mosca | Canna indietro, pausa, avanti, pausa: a ogni volteggio la coda si allunga. Per posarla ferma la canna in avanti | Uguale, senza grilletto |
| Recupero a mosca | Pizzica la coda con la sinistra davanti all'impugnatura e tirala verso di te, un pezzo alla volta | Uguale, con grip o grilletto |
| Girare il mulinello | Pizzica la manovella con la sinistra e falla girare | Prendila con grip o grilletto e falla girare |
| Ferrare | Alza la canna di scatto quando un pesce abbocca | Uguale |
| Tenere o liberare | Tocca «Tieni» o «Libera» con l'indice, oppure prendi il pesce in mano e lascialo sulla cassetta o altrove | Uguale, col controller sinistro |
| Menù | Guarda il palmo sinistro: compaiono le app, rotonde, appoggiate alla mano. Toccale con l'indice destro | Gira verso di te il palmo sinistro, scegli col raggio destro e il grilletto |
| Spostarsi | Indica un punto col dito e resta fermo un attimo | Levetta sinistra in avanti, punta, lascia |

Quando l'esca è in acqua ti ritrovi sott'acqua, con i pesci tutto attorno a 360 gradi. All'abboccata la vista si restringe in una finestra in alto a sinistra e rivedi la canna. Se il pesce tira smetti di girare; quando riposa recupera. Barra rossa troppo a lungo: il filo si spezza.

Con i controller la levetta destra regola l'inclinazione della canna e quella sinistra ti fa girare. Nelle opzioni del menù si scambia la mano della canna, si spengono musica, suoni e vibrazione e si ingrandisce il menù.

Telefono: un pulsante che cambia funzione, «App» per il menù, trascina per guardarti attorno, doppio tocco sul terreno per spostarti. Computer: mouse o Spazio, `M` menù, `T` tieni, `L` libera.

## App per Meta Quest

`vr/` è l'app nativa per visori: **nessun browser e nessun accesso a Internet**. Il codice del gioco è lo stesso di `src/`, ma gira in un motore JavaScript incorporato che parla direttamente con la scheda grafica (OpenGL ES) e col visore (OpenXR). Si installa da origini sconosciute, con la modalità sviluppatore attiva, e si apre come ogni altra app. Se non parte, mostra una schermata con il motivo.

```
vr/native/      grafica, visore, suoni e avvio, in C++        vr/js/       il poco di «browser» che serve al gioco
vr/android/     attività Android e manifesto                  vr/prove/    partite intere su un computer senza visore
tools/build-vr.sh   costruisce l'APK
```

Regola per gli shader: mai `pow()` con una base che può essere negativa. Sulle schede dei visori il risultato non è un numero, entra nei riflessi e rompe acqua e luci. `SEVERA=1 vr/prove/linux.sh luoghi "lago mare"` lo controlla.

## App per telefono (APK)

`android/` contiene una piccola app che porta il gioco intero dentro di sé e funziona senza internet: un server interno, raggiungibile solo dal dispositivo, consegna i file.

- **Telefono:** il gioco parte dentro l'app.
- **Visori non Meta:** apre il gioco nel browser del visore. Per il Quest c'è l'app nativa qui sopra.

Per costruirla servono gli strumenti ufficiali Android, senza Gradle: vedi l'inizio di `tools/build-apk.sh`. La chiave di firma non è nel repository.

## Tecniche, esche, luoghi

- **Galleggiante** (verme, mais, pane, gambero, ciliegia…): l'esca va tenuta ferma.
- **Spinning** (cucchiaino, minnow, silicone, swimbait…): l'esca va mossa, ognuna ha la sua velocità.
- **A galla** (popper, ranocchia, cicala…): un colpetto di canna, uno spruzzo, poi una pausa.
- **Jigging** (jig, inchiku, kabura…): si alza e si abbassa la canna, il jig danza vicino al fondo.
- **Fondo** (lombricone, boilie, sardina, granchio…): per i pesci grossi, serve pazienza.
- **Mosca** (mosca secca, sedge, ninfa, streamer…): alla deriva con la corrente; lo streamer va tirato a scatti. Con le mosche secche si resta fuori dall'acqua a guardare il pesce che sale.

Ogni tecnica ha la sua canna, che cambia da sola con l'esca: bolognese, da spinning, da popping, da jigging (col mulinello a tamburo), da fondo e da mosca.

## Trovare i pesci

I pesci non sono dappertutto. Ogni postazione ha punti diversi (canneti, buche, scalini del fondale, scogli, correnti, ombra, largo) e se ne riempie circa un terzo, secondo luogo, ora e pioggia. Chi pesca sempre nello stesso posto lo svuota.

Per trovarli: guarda l'acqua (salti, cerchi, bolle, gabbiani in mare), leggi il consiglio nell'app Mappa, che ricorda anche i lanci già fatti, e spostati. Quando cambiano l'ora o il tempo i pesci si spostano.

## Record

L'app Record tiene la classifica dei cinque pesci più grossi, di sempre e per ogni luogo, con esca e data.

Lago alpino, fiume, torrente, mare, laguna tropicale e fiordo hanno pesci diversi, varie postazioni e una leggenda ciascuno. Ogni specie ha esche preferite, quota e ore di attività; alba, giorno, tramonto, notte e pioggia cambiano chi è in caccia. Di notte, sul fiordo, c'è l'aurora boreale.

Pesci e missioni danno punti: i punti fanno salire di livello e sbloccano le canne, alcune missioni sbloccano esche speciali.

## Provarlo

Per la VR il browser richiede un indirizzo `https://`, quindi la cartella va pubblicata su un qualsiasi hosting statico. Qui si usa GitHub Pages: Settings → Pages → Deploy from a branch → `main`, cartella `/ (root)`. Non c'è niente da compilare. Sul proprio computer: `npm start`, poi `http://localhost:8080`.

## Com'è fatto

Three.js e WebXR, senza passaggi di build. Terreni, pesci, esche e suoni sono generati dal codice; cieli, materiali e alberi vengono da raccolte libere (vedi `assets/CREDITI.md`).

```
src/game/fishing.js     regole: lancio, tecniche, abboccata, combattimento, scelta
src/game/school.js      comportamento dei pesci sott'acqua
src/game/species.js     i pesci e i loro valori      src/game/tackle.js   tecniche, esche e canne
src/game/fly.js         la coda di topo, una corda fisica con peso e inerzia
src/world/scatter.js     dove stanno le rocce, lontano dalle postazioni
src/game/zones.js       dove stanno i pesci, secondo luogo, ora e meteo
src/game/missions.js    missioni, premi e livelli
src/world/spots.js      i sei luoghi: forma del terreno, piante, acqua, pesci
src/world/underwater.js il mondo sommerso            src/ui/window.js     la finestra che si restringe
src/input/gestures.js   dai movimenti della mano ai gesti
src/world/reef.js       coralli, laminarie e banchi di pesciolini
src/ui/glass.js         il vetro animato di tutti i pannelli
src/ui/menu.js          menù sul palmo
src/demo/director.js    la partita dimostrativa
```

Prove:

```
npm test                                      # regole del gioco, circa un secondo
npm i --no-save iwer playwright
node tools/test-xr.mjs mani                   # partita completa a mani nude su un Quest 3 emulato
node tools/test-xr.mjs controller             # la stessa coi controller
node tools/test-xr.mjs mosca                  # pesca a mosca a mani nude
node tools/record-video.mjs video 0 300 prova.mp4
```

## Licenze di terzi

Three.js (MIT, `vendor/three/LICENSE`). Per tutto il resto vedi `assets/CREDITI.md` e, per l'app da visore, `vr/LICENZE.md`.
