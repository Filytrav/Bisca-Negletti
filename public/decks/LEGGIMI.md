# Aggiungere un mazzo

1. Crea una cartella, ad esempio `public/decks/napoletane/`.
2. Metti dentro 40 immagini con nome `C1.png` ... `C10.png`, `D1.png` ..., `S1.png` ..., `B1.png` ...
   - C = Coppe, D = Denari, S = Spade, B = Bastoni
   - 1-7 = Asso-Sette, 8 = Fante, 9 = Cavallo, 10 = Re
   - Formato consigliato: 500x800 px (proporzione 5:8), PNG, JPG o WebP
3. Facoltativo: `back.png` per il retro.
4. Crea `manifest.json`:

```json
{
  "id": "napoletane",
  "name": "Napoletane",
  "credits": "Autore e licenza delle immagini, con link",
  "back": "back.png",
  "faces": "{suit}{rank}.png"
}
```

5. Aggiungi l'id in `public/decks/index.json`: `{ "decks": ["negletti", "napoletane"] }`
6. Il mazzo compare in Impostazioni → Mazzo.

Usa solo immagini di cui hai i diritti, in pubblico dominio o con licenza libera
(ad esempio i mazzi regionali su Wikimedia Commons), e scrivi la fonte nei `credits`.

## Mazzo francese (Carte bugiarde)

È un mazzo separato da quello italiano. Le 12 figure stanno in `public/decks/francese` con questi nomi:
`J-h.webp`, `Q-h.webp`, `K-h.webp` (cuori), `-d` quadri, `-c` fiori, `-s` picche. Formato 3:4 (432×576).
Per aggiornarle: sostituisci i file e alza `FRENCH_DECK_VERSION` in `src/ui/FrenchCard.tsx`.
Le carte numerate e gli assi non hanno immagini: li disegna il gioco.
