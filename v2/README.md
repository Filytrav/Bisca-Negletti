# La Bisca dei Negletti, versione 2

Stesso gioco della versione 1 (cartella principale del repository), con la grafica rifatta in 2.5D (Three.js con React Three Fiber).

- `src/tre`: la scena. Una tela sola sempre accesa (`scena.tsx`), la sala (`bisca.tsx`), carte, dadi, fiches, personaggi, effetti. Le schermate mettono i loro oggetti con `<InScena>` e chiedono l'inquadratura con `<Inquadra>`.
- `src/games`, `src/core`, `src/online`: regole, bot, statistiche e online, uguali alla versione 1.
- `src/tema`: nomi, frasi, personaggi, colori e stanza del tema "Sera da bar". Per farne un altro: `docs/altro-tema.md`.
- `strumenti`: gli script che costruiscono immagini, mazzi e personaggi.
- `desktop`: app per Windows (Electron). `cd desktop && npm install && npm run windows`, il file esce in `desktop/uscita`.
- `src/discord` e `functions`: Attività di Discord, vedi `docs/discord.md`.
- `npx vite build -c vite.prova.config.ts`: pagina di prova con il codice in un file solo.

Qui non c'è il `.env` con Firebase: senza, l'online è spento e i dati veri non si toccano. Per provare l'online: emulatori di Firebase e `VITE_EMULATORI=127.0.0.1`.
