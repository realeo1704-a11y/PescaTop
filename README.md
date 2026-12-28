# La Pesca

Gioco di pesca in realtà virtuale. Si apre dal browser del visore (Meta Quest, Pico e simili): niente PC, niente installazione. Funziona anche da telefono e computer, con comandi semplificati.

Versione 0.1: un pontile, un lago al tramonto, sei pesci.

## Come si gioca col visore

| Azione | Gesto |
| --- | --- |
| Lanciare | Tieni il grilletto destro, porta la canna dietro la spalla, frusta in avanti e lascia il grilletto |
| Ferrare | Quando il galleggiante affonda, alza la canna di scatto |
| Recuperare | Con la mano sinistra afferra la manovella (grip o grilletto) e girala davvero; in alternativa tieni premuto A |
| Combattere | Se il pesce tira smetti di girare; quando riposa recupera. Barra rossa per quasi un secondo = filo spezzato |
| Prendere il pesce | Afferralo con la sinistra, poi lascialo sul secchio (punti) o in acqua (libero) |
| Regolare la canna | Levetta destra su/giù cambia l'inclinazione; clic sulla levetta scambia le mani |
| Girarsi | Levetta sinistra a destra/sinistra |

Telefono: un solo pulsante che cambia funzione; trascina per guardarti attorno. Computer: mouse o Spazio, `S` = secchio, `L` = lago.

## I pesci

Pesce persico, trota fario, carpa, luccio, siluro e la rarissima carpa dorata. Ognuno ha forza, resistenza e carattere diversi; lanciando lontano abboccano più spesso quelli grossi. I record restano salvati nel browser e compaiono sul diario di legno a sinistra.

## Provarlo

Per la VR il browser richiede un indirizzo `https://`, quindi la cartella va pubblicata su un qualsiasi hosting statico (GitHub Pages, Netlify, Cloudflare Pages…). Non c'è niente da compilare.

Sul proprio computer:

```
npm start        # http://localhost:8080
```

## Com'è fatto

Three.js e WebXR, senza passaggi di build. Scenario, pesci e suoni sono generati dal codice; di esterno ci sono solo le mani e il carattere.

```
src/game/fishing.js    regole: lancio, abboccata, combattimento, cattura
src/game/species.js    i pesci e i loro valori: il posto giusto per bilanciare il gioco
src/world/             lago, cielo, montagne, pontile, animali
src/input/             visore, telefono/computer, mani recitate della demo
src/demo/director.js   la partita dimostrativa (pulsante "Guarda la demo")
src/audio.js           suoni e musica sintetizzati
```

Prove:

```
npm test                                            # regole del gioco, meno di un secondo
npm i --no-save iwer playwright && node tools/test-xr.mjs   # partita completa su un Quest 3 emulato
node tools/record-video.mjs video 0 300 prova.mp4   # gira il video della demo
```

## Licenze di terzi

Three.js (MIT), modelli delle mani da WebXR Input Profiles (MIT), carattere Fredoka (OFL). I testi sono in `vendor/three/LICENSE`, `assets/hands/LICENSE.md` e `assets/fonts/LICENSE-Fredoka.txt`.
