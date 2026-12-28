# Le carte

- `negletti/`: le illustrazioni del mazzo di partenza, italiane, più dorsi e jolly.
- `francese/`: le francesi dello stesso mazzo. Se si cambiano i file, alzare `FRENCH_DECK_VERSION` in `src/ui/FrenchCard.tsx`.

Sul tavolo si usano i fogli già pronti in `public/v2/carte`: dopo ogni cambio qui, `node strumenti/atlanti.mjs`.

## Aggiungere un mazzo

1. In `strumenti/mazzi/<nome>/` i pezzi ritagliati, sfondo trasparente: per ogni seme italiano (C, D, S, B) `C1`, `C8`, `C9`, `C10`,
   per ogni seme francese (h, d, c, s) `J-h`, `Q-h`, `K-h`, più `jolly`. Il simbolo dei semi francesi (`h.webp`…) è facoltativo:
   se manca lo disegna il codice. Tutto in .webp. Le carte coi numeri si compongono da sole ripetendo il seme.
2. I colori dello sfondo e delle cornici in `STILI`, dentro `strumenti/mazzi/componi.mjs`, poi `node strumenti/mazzi/componi.mjs <nome>`.
3. Una riga in `src/core/mazzi.ts`: compare da solo nell'Armadio, scheda Carte.

Usare solo immagini di cui si hanno i diritti.
