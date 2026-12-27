# Idee da votare

Pagina a parte con le idee proposte, animate dentro la scena vera del gioco. Il gioco non importa niente da qui.

- `sh anteprime/costruisci.sh` prepara la pagina in `dist-anteprime/` (si apre con `#n=3` per partire dalla terza).
- `idee.tsx` è l'elenco: nome, a cosa serve, cosa è cambiato e quale scena mostrare. L'ordine non si cambia: i voti sono legati al numero.
- `scene.tsx` ha le scene, `base.tsx` il tavolo e i personaggi, `suoni.ts` le bozze dei suoni.
- I voti stanno nella pagina, documento `voti/filippo`: `{ idee: { "1": { nome, voto: "si"|"forse"|"no", nota } } }`.
- Primo giro (25/12/2026): 34 idee, 27 Sì montati nel gioco (`src/tre/momenti/` e compagni). Le bozze di allora sono nella storia di git; la pagina con quei voti è rimasta.
- Secondo giro: le 7 rimaste fuori, ripensate. Un'idea che passa si riscrive in `src/tre/momenti/` con gli attrezzi di `regia.tsx`.
