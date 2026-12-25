#!/bin/sh
# Costruisce la pagina delle animazioni da scegliere (non è nel gioco) in dist-anteprime/
cd "$(dirname "$0")/.." || exit 1
npx vite build -c vite.anteprime.config.ts || exit 1
cd dist-anteprime || exit 1
mv anteprime.html index.html
rm -f version.json assets/*cyrillic* assets/*greek* assets/*vietnamese*
for f in bot-facile bot-medio bot-difficile bot-bugiardo bot-spericolato don-fiches; do for x in "" -basso -mani; do mkdir -p v2/personaggi; cp ../public/v2/personaggi/$f$x.webp v2/personaggi/ 2>/dev/null; done; done
mkdir -p v2/carte v2/busti art/tables art/covers art/medals art/trophies pieces
cp ../public/v2/busti/bot-spericolato.webp v2/busti/
for c in scopa briscola navale tombola; do cp ../public/art/covers/$c.webp art/covers/; done
for m in scopa-3 cappotto occhio-falco; do cp ../public/art/medals/$m.webp art/medals/; done
cp ../public/art/trophies/coppa.webp art/trophies/
cp ../public/v2/carte/pop-full.webp ../public/v2/carte/retri.webp ../public/v2/carte/francese.webp v2/carte/
cp ../public/pieces/*.webp pieces/
cp ../public/v2/*.webp v2/ 2>/dev/null
cp ../public/art/tables/*bar*.webp ../public/art/tables/*legno*.webp art/tables/ 2>/dev/null
find . -type f | wc -l; du -sh .
