# La sala del bar

La stanza non è un disegno: è un modello 3D costruito da `sala.py` con Blender usato da Python (`bpy`). Le luci e le ombre si calcolano qui, una volta sola, e finiscono dentro alle immagini. Il gioco mostra la forma con sopra l'immagine e non deve calcolare niente.

- `sala.py`: mobili, bottiglie, sgabelli, tappeto, luci e punti di vista. Misure uguali a quelle del gioco (x a destra, y in alto, z verso chi gioca).
- `prova.py menu,tavolo 0.5 24`: una foto veloce per guardare prima di calcolare tutto.
- `cuoci.py <pezzo> <lato> <campioni>`: toglie quello che non si vede mai e calcola la luce. Pezzi: `retro` (parete e scaffali), `banco` (metà bancone), `terra` (metà pavimento). Le metà si specchiano nel gioco.
- `impacca.py <cartella> <pezzi>`: forme in `.json`, immagini in `.webp`, più la versione leggera per la qualità bassa.
- `ambiente.py`: quello che si riflette su legno e ottone. `legno.py`: la venatura. `sedia.py`: lo schienale delle poltrone. `poltrona.py`: la poltrona intera di chi nel menu siede ai lati (due immagini: tutta, e solo quello che sta davanti a chi siede).
- `tutto.sh`: tutto in fila, fino ai file in `public/v2/sala`.

Nel gioco: `src/tre/sala.tsx` (stanza e riflessi), `src/tre/legno.tsx` (legno e ottone per tavoli e pezzi). Per un altro tema si cambiano colori e mobili in `sala.py` e si rilancia `tutto.sh`.
