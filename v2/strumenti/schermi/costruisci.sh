#!/bin/sh
# Copia di prova con la sonda, in /tmp/schermi/sito, servita sulla porta 5183. Il codice vero torna com'era.
cd "$(dirname "$0")/../.." || exit 1
trap 'cp /tmp/schermi/main.vero.tsx src/main.tsx; rm -f src/sonda.tsx' EXIT
mkdir -p /tmp/schermi && cp src/main.tsx /tmp/schermi/main.vero.tsx && cp strumenti/schermi/sonda.tsx src/sonda.tsx
sed -i "s#^import App from './App'#import App from './App'\nimport './sonda'#" src/main.tsx
npx vite build --outDir /tmp/schermi/sito --emptyOutDir | tail -n1
curl -s -o /dev/null localhost:5183 || (cd /tmp/schermi/sito && setsid nohup python3 -m http.server 5183 >/dev/null 2>&1 &)
