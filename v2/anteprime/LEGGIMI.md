# Idee da votare

Pagina a parte con le idee proposte, animate dentro la scena vera del gioco. Il gioco non importa niente da qui.

- `sh anteprime/costruisci.sh` prepara la pagina in `dist-anteprime/` (si apre con `#n=3` per partire dalla terza).
- `idee.tsx` è l'elenco: nome, gruppo, testo e quale scena mostrare. L'ordine non si cambia: i voti sono legati al numero.
- Le scene: `scene.tsx` (1-9), `giochi.tsx` (10-22), `locale.tsx` (23-34). Suoni in `suoni.ts`, bozze fatte dal codice.
- I voti di Filippo stanno nella pagina, documento `voti/filippo`: `{ idee: { "1": { nome, voto: "si"|"forse"|"no", nota } } }`.
- Dopo i voti: i Sì si montano nel gioco e si tolgono da qui.
