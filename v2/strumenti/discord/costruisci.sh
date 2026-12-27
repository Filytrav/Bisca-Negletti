#!/bin/sh
# Il gioco con il Discord finto e l'online sugli emulatori, in /tmp/discord/sito. Mai per la pubblicazione.
cd "$(dirname "$0")/../.." || exit 1
VITE_DISCORD_FINTO=1 VITE_DISCORD_SERVER=http://localhost:5190 VITE_DISCORD_CLIENT_ID=123456789012345678 VITE_EMULATORI=127.0.0.1 \
VITE_FIREBASE_API_KEY=finta VITE_FIREBASE_PROJECT_ID=demo-bisca VITE_FIREBASE_DATABASE_URL='http://127.0.0.1:9000/?ns=demo-bisca-default-rtdb' \
npx vite build --outDir /tmp/discord/sito --emptyOutDir | tail -n1
