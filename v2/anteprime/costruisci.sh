#!/bin/sh
# Costruisce la pagina delle idee da votare (non è nel gioco) in dist-anteprime/
cd "$(dirname "$0")/.." || exit 1
npx vite build -c vite.anteprime.config.ts || exit 1
cd dist-anteprime || exit 1
grep -v 'rel="manifest"' anteprime.html > index.html; rm anteprime.html
rm -f version.json manifest.webmanifest assets/*cyrillic* assets/*greek* assets/*vietnamese* assets/*arabic* assets/*hebrew*
prendi() { mkdir -p "$(dirname "$1")"; cp "../public/$1" "$1"; }
for f in bot-facile bot-medio don-fiches; do for x in "" -basso -mani; do prendi v2/personaggi/$f$x.webp; done; done
for f in v2/busti/bot-spericolato v2/carte/italiane v2/carte/francese v2/carte/retri decks/negletti/art/D10; do prendi $f.webp; done
for f in ../public/art/tables/*bar*.webp; do prendi art/tables/"$(basename "$f")"; done
find . -type f | wc -l; du -sh .
