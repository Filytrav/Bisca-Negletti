# Rifare il gioco con un altro tema

Per la versione per tutti, che è lo stesso bar con un altro nome, vedi `docs/due-versioni.md`. Qui si parla di un tema diverso.

Tutto quello che rende questo gioco "la Bisca dei Negletti, Sera da bar" sta in due posti: la cartella `src/tema/bar` (nomi, frasi, colori, personaggi, stanza) e le immagini in `public`. Regole, bot, online, animazioni e suoni non si toccano.

## 1. La cartella del tema

1. Copia `src/tema/bar` in `src/tema/<nuovo>`.
2. Cambia `bar` con `<nuovo>` in tre righe: `src/tema/index.ts`, la terza riga di `src/index.css` (`@import "./tema/bar/colori.css"`) e l'import di `BRAND` in `vite.config.ts`.
3. Riempi i file. La forma di ogni pezzo è scritta in `src/tema/tipi.ts`: se manca qualcosa, `npx tsc -b` lo dice.

| File | Cosa contiene |
| --- | --- |
| `giochi.ts` | nomi dei 15 giochi, dei bot e di chi tiene il banco |
| `nomi.ts` | nome del gruppo e del locale, frasi di vittoria e sconfitta, testo dell'anteprima dei link, indirizzo del sito |
| `frasi.ts` | cosa dicono i bot, i caratteri, i dialoghi tra loro, le parole del conto alla rovescia |
| `personaggi.ts` | dove hanno viso, occhi e mani i personaggi animati, come si muovono, come esultano e come perdono |
| `aspetto.ts` | colori degli effetti, dei posti, di fiches e pedine; la stanza (`SALA`: luci, muro, legno, ottone) e i tavoli |
| `crediti.ts` | autore, casella di posta e lista “Grazie a” |
| `colori.css` | colori e caratteri di pulsanti, pannelli e testi |

Titolo della pagina, schermata di caricamento, nome dell'app installata e finestra per Windows prendono il nome da `nomi.ts`. Per Windows si cambiano a mano anche `productName`, `appId` e `artifactName` in `desktop/package.json`, e `desktop/icona.png` (copia di `public/brand/icon-512.png`).

## 2. I colori hanno un significato

Usare sempre questi nomi, mai un colore scritto a mano nei giochi.

- `mio`: chi gioca, quello che va bene a me. `suo`: l'avversario. `terzo`: il terzo posto o il terzo tasto.
- `oro`: punti, premi, scelte attive. `filo`: bordi e finiture.
- `fondo-950 … fondo-700`: dal più scuro al più chiaro.

`mio` e `suo` si devono distinguere anche da chi vede male i colori: uno più chiaro dell'altro, non solo di tinta diversa.

## 3. La stanza

Le forme (bancone, bottiglie, sgabelli, targhe coi semi, insegna) sono in `src/tre/bisca.tsx`, i colori in `SALA`. Per un locale diverso (nave, saloon, spazio) si riscrive `Bisca` in quel file lasciando le stesse funzioni esportate: il resto del gioco non se ne accorge. Il bancone con il barista è in `src/tre/bancone.tsx`, il gatto in `src/tre/gatto.tsx`.

## 4. Le immagini

Servono `python3` con `pillow`, `numpy` e `scipy`. Gli originali sono quelli della versione 1, nella cartella `public` alla radice: gli script partono sempre da lì, quindi si possono rilanciare quante volte si vuole.

| Cosa | Come |
| --- | --- |
| medaglie, coppe, cornici, adesivi, avatar, dorsi, tavoli, navi | `python3 strumenti/ricolora_tutto.py` (le tinte sono in `MAPPE` dentro `ricolora.py`) |
| copertine dei 15 giochi | `python3 strumenti/copertine.py`, oppure immagini nuove 880x660 in `public/art/covers/<gioco>.webp` |
| logo, icone, insegna, dorso | `python3 strumenti/logo.py <logo di partenza> public` |
| mazzo del tema | `python3 strumenti/mazzo_bar.py`, poi `node strumenti/atlanti.mjs` |
| personaggi animati | `strumenti/personaggi.py`, poi `strumenti/bordi.py` (toglie i pezzetti di foglio e il filo chiaro) e `strumenti/occhi.py` (nove disegni a foglio: vedi le note in cima ai file) |
| la sala: mobili, luci, tappeto, poltrona, venature | `strumenti/sala/tutto.sh` (vedi `strumenti/sala/LEGGIMI.md`) |
| tavoli | `public/art/tables/<nome>.webp` e `<nome>-wide.webp`, poi una voce in `TAVOLI` di `aspetto.ts` |

## 5. Cosa controllare alla fine

- `npx tsc -b`, `npx vitest run`, `npx vite build`.
- Schermata principale, una partita a carte, una con le fiches e una con le pedine, sul telefono e sul computer.
- Il nome vecchio non deve restare da nessuna parte: `grep -rn "Negletti" src index.html`. Restano solo il nome interno dei salvataggi (`bisca-negletti:…`) e del mazzo (`negletti`), che non si vedono e non vanno cambiati in una copia già in uso.
- Il brusio di sottofondo si rifà con `python3 strumenti/brusio.py` (parte dalla registrazione vera in `strumenti/fonti`: si cambia quella, o i numeri in cima al file).
- Gli altri suoni sono in `src/assets/audio`; crediti in `public/crediti-audio.txt`.
