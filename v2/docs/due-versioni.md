# Due versioni dallo stesso gioco

- **La nostra**, privata: la Bisca dei Negletti, com'è sempre stata. `npm run build`.
- **Quella per tutti**: stesso gioco, nome e insegna suoi, salvataggi e dati online suoi. `npm run tutti`, esce in `dist-tutti`.

Una correzione o una funzione nuova vale per tutte e due: si scrive una volta sola.

## Cosa cambia tra le due

| Cosa | Dove |
| --- | --- |
| nome, frasi col nome, indirizzo del sito | `src/tutti/tema/bar/nomi.ts` |
| novità mostrate nelle Impostazioni | `src/tutti/core/changelog.ts` |
| insegna, icone, dorso (anche nel foglio `retri.webp`), panno, bustina, moneta delle emoji | `public-tutti` (si rifanno con `strumenti/immagini_tutti.py`) |
| app per Windows e pacchetto Store | `desktop/tutti.cjs`, icone in `desktop/tutti` |

Regola: un file in `src/tutti/<percorso>` prende il posto di `src/<percorso>` nella versione per tutti. Così si cambiano anche battute (`tema/bar/frasi.ts`), crediti (`tema/bar/crediti.ts`) o una schermata intera, senza toccare la nostra. Lo fa `versioni.ts`, che alla fine controlla che "Negletti" non sia rimasto in nessun testo: se c'è, si ferma e dice dove. Le immagini non le può leggere: quelle si guardano.

## Blackjack e Sette e mezzo

Nascosti solo nei negozi: con `VITE_NEGOZIO=1` (`npm run negozio` in `desktop`) spariscono da menu, regole, stanze, tornei, sfide, medaglie e classifiche. L'elenco è `NASCOSTI` in `src/core/engine.ts`. I progressi di chi li ha giocati altrove restano.

## Dati

I salvataggi hanno un altro nome (`bar-tutti:`), quindi le due versioni possono stare anche sullo stesso apparecchio. L'online è spento finché la versione per tutti non ha un progetto Firebase suo: le chiavi vanno in `.env.tutti`. Se trova quello nostro, la costruzione si ferma.

## Quando si decide il nome

1. `src/tutti/tema/bar/nomi.ts`: gruppo, locale, frasi, `sito`. `dominio` si sceglie prima del primo account e poi non si cambia.
2. `python3 strumenti/immagini_tutti.py "NOME"`, oppure con un logo vero come secondo argomento. Poi le icone dello Store in `desktop/tutti/appx`.
3. `desktop/tutti.cjs`: `NOME`, `appId`, e i dati del Partner Center. In `.github/workflows/windows.yml` il nome dell'app nella prova dello Store.
4. Rileggere le battute (`frasi.ts`): lo fa Filippo.

Restano da ridisegnare: l'asso e il re di denari del mazzo classico, che hanno una N sulla moneta (`public/decks/*/art/D1.webp` e `D10.webp`). Quel mazzo si riceve solo dal bancone. Se cambiano `retri.webp`, la bustina o le emoji, rilanciare `immagini_tutti.py`.

Ancora da fare per il pubblico: inglese, progetto Firebase, dove si scarica e come si aggiorna l'app fuori dallo Store.
