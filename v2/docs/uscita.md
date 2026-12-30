# Uscita: sito e app per Windows

Tutto passa da `uscita.json`, alla radice del repository, e parte solo con un push su `main`.

- `"sito": 1` pubblica la versione 1. `"sito": 2` pubblica la 2 allo stesso indirizzo, con la 1 nascosta in `uno/`.
- `"prova": ["nick", …]`, solo con `"sito": 1`, mette la 2 in `/Bisca-Negletti/prova/` coi dati veri, accanto alla 1. Entrano solo quegli account (nick o uid), e salvataggi, accesso e pagine senza rete hanno un altro nome. Per toglierla si cancella la voce.
- `"windows": true` fa uscire l'app per Windows quando la versione in `v2/desktop/package.json` non è ancora uscita.
- `"demo": true` mette in `/Bisca-Negletti/demo/` la versione per tutti ([due-versioni.md](due-versioni.md)): senza nome, account, dati veri né nomi di persone. Si rifà da sola a ogni pubblicazione, con salvataggi e memoria suoi. Se la sua costruzione non riesce resta fuori lei (avviso nell'azione di GitHub) e il gioco esce lo stesso. Per toglierla: `false`.

## Il giorno dell'uscita

1. `v2/src/core/veterani.ts`: scrivere giorno e ora in `USCITA_V2`. Dopo non si tocca più.
2. `v2/src/tema/bar/crediti.ts`: l'email vera al posto di quella d'esempio (nome e ringraziamenti ci sono già).
3. `uscita.json`: `"sito": 2`, e `"windows": true` se esce anche l'app.
4. Prova: `node strumenti/sito.mjs --sito 2 --prova` (online spento), poi `dist` si apre da un sito locale sotto `/Bisca-Negletti/`.
5. Unire a `main`. Se manca qualcosa dei punti 1 e 2 la pubblicazione si ferma da sola e il sito resta com'era.

Dopo, per ogni aggiornamento: alzare il numero in `v2/public/sw.js` (e la versione in `v2/desktop/package.json` per l'app).

## Tornare indietro

`"sito": 1`, e in `public/sw.js` un numero più alto dell'ultimo della 2: così chi ha la pagina aperta torna da solo alla 1.

## La 1 nascosta

Si apre toccando cinque volte la scritta "v2" in fondo al menu, o dall'avviso dei dispositivi senza grafica 3D. È spenta online, ha salvataggi con un altro nome (`bisca-uno:`) e non tocca quelli della 2. Lo controlla `strumenti/sito.mjs` a ogni costruzione.

## App per Windows

- `npm run windows` (in `v2/desktop`): installatore che si aggiorna da solo dalle uscite di GitHub. `npm run portatile`: file unico, non si aggiorna. `npm run negozio`: pacchetto per il Microsoft Store, solo su Windows. Tutti con l'online spento: quello vero è `node gioco.mjs --vero`, e lo usa solo l'uscita.
- `.github/workflows/windows.yml` installa l'app su un Windows vero, la fa aggiornare e controlla che si riapra. Poi prova il pacchetto dello Store.
- Per lo Store servono i dati dell'account sviluppatore: in `desktop/tutti.cjs`, `appx`: `identityName`, `publisher` e `publisherDisplayName` come li scrive il Partner Center. Il pacchetto non va firmato, lo firma lo Store.
