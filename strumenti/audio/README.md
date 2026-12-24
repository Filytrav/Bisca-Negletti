# Suoni e musiche della Bisca

I suoni del gioco si costruiscono da qui, il gioco usa solo il risultato in `src/assets/audio`.

- `effetti.py`: i 61 effetti. Le carte, le fiches e i colpi sono registrazioni vere (`fonti/`), le melodie sono suonate con strumenti campionati.
- `musica.py`: la musica dei bugiardi e le prime proposte delle altre.
- `versioni.py` e `acqua.py`: le versioni tra cui Filippo ha scelto; quelle nel gioco sono elencate in `SCELTE` (`versioni.py --gioco` le rifà).
- `vittoria.py`, `sconfitta.py` e `natale.py`: le versioni di vittoria, sconfitta e Natale; `natale.py --gioco` rifà la musica di Natale.
- `mancanti.py`: proposte per pareggio, palline dell’albero e chi lascia la stanza.
- `base.py` e `frasi.py`: attrezzi comuni.

Per rifarli: `apt install fluidsynth fluid-soundfont-gm ffmpeg`, `pip install numpy scipy soundfile mido pyloudnorm`, poi
`python3 strumenti/audio/effetti.py` e `python3 strumenti/audio/musica.py [nome]`. `effetti.py cartella` salva anche i wav uno per uno.

`suoni.json` dice dove inizia e quanto dura ogni suono dentro `effetti.mp3` e `festa.mp3`: i file vanno rifatti insieme.

## Da dove vengono

| Cosa | Chi | Licenza |
| --- | --- | --- |
| `fonti/wyzowl` | SFX Kit di Wyzowl | CC0 1.0 (libero, nessun obbligo) |
| `fonti/pokerth` | doc_dos, dal gioco PokerTH, 2006-2007 | BSD a 3 clausole (`fonti/pokerth/LICENSE`) |
| strumenti musicali | FluidR3 GM di Frank Wen | MIT |

I crediti che le licenze chiedono sono pubblicati in `public/crediti-audio.txt`.
