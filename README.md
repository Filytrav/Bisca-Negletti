# La Bisca dei Negletti

Briscola, Scopa e Dama dei Negletti: giochi tradizionali italiani in stile neon,
online con la crew o contro i bot. React + TypeScript + Vite, pubblicato gratis su GitHub Pages,
online e classifiche con Firebase (piano gratuito).

## Cosa c'è

- **Briscola dei Negletti** a 2 o 4 (a coppie) · **Scopa dei Negletti** a 2 o 4, a 11 o 21 · **Dama dei Negletti** (dama italiana)
- **Bot** in tre livelli, in un Web Worker: Zio Lag (facile), Nonna Ping (medio), Il Professore Glitch (difficile:
  simulazioni Monte Carlo per le carte, alpha-beta per la dama)
- **Modalità**: contro i bot, online con stanza e codice, passa il telefono
- **Online**: stanze con codice di 6 caratteri e link, lobby con presenza, posti vuoti riempibili con bot,
  reazioni emoji, un bot prende il posto di chi si disconnette per più di 60 secondi
- **Classifiche**: ELO per gioco, settimanale, crew (codice comune tra amici), testa a testa
- **Profilo**: statistiche, 12 obiettivi sbloccabili, collegamento Google per usare lo stesso profilo su più dispositivi
- **Mazzi**: mazzo "Negletti" disegnato dal codice in due stili (Fumetto e Retrò) + sistema per aggiungere mazzi veri (vedi sotto)
- **Temi**: Neon leggero, Neon pieno, Sera da bar, Chiaro (Impostazioni)
- **PWA** installabile sul telefono, giocabile offline contro i bot

Tutti i nomi (sito, giochi, bot, frasi) sono in `src/core/brand.ts`.

## Avvio in locale

```bash
npm install
npm run dev      # http://localhost:5173/Bisca-Negletti/
npm test         # 27 test sulle regole + simulazioni bot contro bot
npm run build
```

Senza Firebase funziona tutto tranne online e classifiche online.

## Pubblicazione su GitHub Pages

1. Crea il repo `Bisca-Negletti` su GitHub e carica questi file sul branch `main`.
   (Se usi un altro nome cambia `REPO` in `vite.config.ts`.)
2. Settings → Pages → Source: **GitHub Actions**.
3. Ogni push su `main` esegue test, build e deploy. Il sito sarà su `https://filytrav.github.io/Bisca-Negletti/`.

## Attivare online e classifiche (Firebase, gratis)

1. Vai su https://console.firebase.google.com → **Aggiungi progetto** (Analytics non serve).
2. **Build → Authentication → Inizia**: attiva **Anonimo** e **Google**.
   In *Settings → Domini autorizzati* aggiungi `<utente>.github.io`.
3. **Build → Realtime Database → Crea database** (regione europe-west1, modalità bloccata).
   Nella scheda *Regole* incolla il contenuto di `database.rules.json` e pubblica.
4. **Build → Firestore Database → Crea database** (modalità produzione).
   Nella scheda *Regole* incolla `firestore.rules` e pubblica.
5. **Impostazioni progetto → Le tue app → Web (</>)**: registra l'app e copia la configurazione.
6. In locale: copia `.env.example` in `.env.local` e compila i valori.
7. Su GitHub: *Settings → Secrets and variables → Actions → New repository secret*,
   un secret per ogni variabile `VITE_FIREBASE_*` di `.env.example`.
8. Fai un push: il deploy userà i secret e l'online sarà attivo.

La chiave `apiKey` di Firebase per il web non è segreta (finisce comunque nel sito): la protezione la danno
le regole di sicurezza dei passaggi 3 e 4. I secret servono solo a non tenerla nel repo.

Nota: senza un server, un giocatore molto smaliziato potrebbe leggere le carte altrui dal database.
Tra amici va bene; per blindarlo servirebbe una Cloud Function che distribuisce le mani.

## Aggiungere un mazzo (es. Napoletane vere)

Leggi `public/decks/LEGGIMI.md`: in breve, una cartella con 40 immagini (`C1.png` … `B10.png`),
un `manifest.json` e una riga in `public/decks/index.json`. Usa immagini libere da diritti
(ad esempio i mazzi regionali in pubblico dominio su Wikimedia Commons) e indica la fonte nei crediti.

Il logo Negletti è in `public/brand/` ed è usato anche come retro carte (`public/decks/negletti/back.png`).

## Regole implementate

- **Briscola**: 3 carte a testa, briscola sotto il mazzo, forza A-3-R-C-F-7…2, punti 11/10/4/3/2, vince chi supera 60.
- **Scopa**: presa singola obbligatoria se c'è la carta uguale, altrimenti per somma; scopa non valida sull'ultima
  giocata; carte, denari, settebello, primiera (7=21, 6=18, A=16, 5=15, 4=14, 3=13, 2=12, figure=10) e scope.
- **Dama italiana**: casa scura in basso a destra, muove il bianco (ciano), presa obbligatoria, la pedina non mangia
  la dama, precedenze: più pezzi → con la dama → più dame → dama incontrata prima. Patta dopo 40 mosse a testa senza prese.

## Struttura

```
src/
  core/      brand (nomi), carte, rng con seed, impostazioni, statistiche, effetti, mazzi
  games/     briscola · scopa · dama: engine.ts (regole pure), bot.ts, engine.test.ts
  play/      useMatch (controller unico per bot, locale e online), viste di gioco, worker dei bot
  online/    firebase, stanze (Realtime Database), profili e classifiche (Firestore)
  screens/   Home, setup, partita, stanza, classifiche, profilo, impostazioni
  ui/        bottoni, modali, avatar, carte neon
public/      logo, mazzi, manifest PWA, service worker
```
