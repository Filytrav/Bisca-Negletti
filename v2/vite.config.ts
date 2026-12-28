/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BRAND as NOSTRI } from './src/tema/bar/nomi.ts'
import { BRAND as DI_TUTTI } from './src/tutti/tema/bar/nomi.ts'
import { perTutti, scambio } from './versioni.ts'

// Versione del gioco = numero della cache del service worker (public/sw.js): si alza a ogni deploy.
// Il sito pubblica anche version.json, così le pagine aperte capiscono che ne è uscita una nuova.
const APP_VERSION = Number(/bisca-negletti-v(\d+)/.exec(readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8'))?.[1] ?? 0)

// Nome, descrizione, logo e colore di sfondo arrivano dal tema: riempiono i {{…}} di index.html e il manifest dell'app installata
const manifest = (BRAND: typeof NOSTRI) => ({
  name: BRAND.siteName, short_name: BRAND.shortName, description: BRAND.descrizione, lang: 'it',
  start_url: './', scope: './', display: 'standalone', orientation: 'any', background_color: BRAND.sfondo, theme_color: BRAND.sfondo,
  icons: [['192x192', 'icon-192'], ['512x512', 'icon-512'], ['512x512', 'icon-512', 'maskable']].map(([sizes, f, purpose]) => ({ src: `brand/${f}.png`, sizes, type: 'image/png', purpose })),
})
const nomi = (BRAND: typeof NOSTRI): Plugin => ({
  name: 'nomi-del-tema',
  transformIndexHtml: { order: 'post', handler: (html) => ({
    html: html.replace(/\{\{(\w+)\}\}/g, (_, k: keyof typeof BRAND) => BRAND[k]),
    tags: [{ tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' }],
  }) },
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest(BRAND), null, 2) }) },
})

// VITE_PROVA=1: la pagina di prova nella cartella prova/ del sito (strumenti/sito.mjs), finché all'indirizzo di sempre c'è la 1.
// Stesso indirizzo vuol dire stessa memoria del browser: salvataggi, pagine senza rete e accesso hanno un altro nome, così le due non si toccano.
const accanto = (): Plugin => {
  let fuori = ''
  const cambia = (t: string) => t.replaceAll('bisca-negletti:', 'bisca-prova:')
  return {
    name: 'pagina-di-prova',
    enforce: 'pre',
    apply: 'build',
    configResolved(c) { fuori = resolve(c.root, c.build.outDir) },
    transform(code, id) {
      if (id.includes('/src/') && !id.includes('node_modules')) return cambia(code).replaceAll("'firebaseLocalStorageDb'", "'bisca-prova-niente'")
    },
    transformIndexHtml: { order: 'pre', handler: (html) => cambia(html).replaceAll('{{sito}}', '{{sito}}prova/').replace('<title>{{siteName}}</title>', '<title>{{siteName}} (prova)</title>\n    <meta name="robots" content="noindex" />') },
    closeBundle: { order: 'post', handler() {
      const sw = resolve(fuori, 'sw.js'), app = resolve(fuori, 'manifest.webmanifest')
      writeFileSync(sw, readFileSync(sw, 'utf8').replace(/'bisca-negletti-v/, "'bisca-prova-v"))
      const m = JSON.parse(readFileSync(app, 'utf8'))
      writeFileSync(app, JSON.stringify({ ...m, name: `${m.name} (prova)`, short_name: 'Bisca prova' }, null, 2))
    } },
  }
}

// Seconda serratura della pagina: il browser carica solo roba nostra, di Firebase (che per entrare con Google apre un riquadro suo) e di Discord.
// Solo nella pagina compilata: mentre si sviluppa Vite infila script suoi. Gli indirizzi scritti nelle variabili VITE_ (database, server di Discord) si aggiungono da soli.
const serratura = (env: Record<string, string>): Plugin => ({
  name: 'serratura',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html) => {
    const nostri = [...new Set(Object.values(env).filter((v) => /^https?:\/\//.test(v)).map((v) => new URL(v).origin))]
    const prove = env.VITE_EMULATORI ? [`http://${env.VITE_EMULATORI}:*`, `ws://${env.VITE_EMULATORI}:*`] : []
    const database = ['https://*.firebaseio.com', 'https://*.firebasedatabase.app']
    const scritti = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1].replace(/\r\n/g, '\n')).digest('base64')}'`)
    const regole = {
      'default-src': ["'self'"],
      'script-src': ["'self'", ...scritti, 'https://apis.google.com', ...database, ...prove],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:', 'blob:'],
      'font-src': ["'self'", 'data:'],
      'media-src': ["'self'", 'data:', 'blob:'],
      'worker-src': ["'self'", 'blob:'],
      'connect-src': ["'self'", 'data:', 'blob:', 'https://*.googleapis.com', 'https://discord.com', ...database, ...database.map((d) => d.replace('https', 'wss')), ...nostri, ...prove],
      'frame-src': ["'self'", 'https://*.firebaseapp.com', 'https://accounts.google.com', ...database, ...prove],
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"],
    }
    const content = Object.entries(regole).map(([k, v]) => `${k} ${v.join(' ')}`).join('; ')
    // subito dopo charset, che deve stare tra i primi 1024 caratteri
    return html.replace(/<meta charset=[^>]*>/, (m) => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${content}" />`)
  } },
})

export default defineConfig(({ mode }) => ({
  // percorsi relativi: la stessa cartella funziona su un sito, dentro Discord e nell'app per computer
  base: './',
  resolve: { alias: { '#emoji': fileURLToPath(new URL('./src/emoji', import.meta.url)) } },
  define: { __APP_VERSION__: APP_VERSION },
  ...(mode === 'tutti' ? { worker: { plugins: () => [scambio()] } } : {}),
  // motore 3D e online in file a parte: si scaricano insieme al gioco e, quando esce un aggiornamento, non si riscaricano
  build: { license: { fileName: 'licenze.md' }, chunkSizeWarningLimit: 1500, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'motore', test: /node_modules[\\/](three|@react-three|react-dom|react|scheduler)[\\/]/ }, { name: 'online', test: /node_modules[\\/]@?firebase[\\/]/ }] } } } },
  plugins: [
    ...(process.env.VITE_PROVA === '1' ? [accanto()] : []),
    // runtime JSX nostro: disegna le emoji uguali su tutti i telefoni (src/emoji)
    react({ jsxImportSource: '#emoji' }),
    tailwindcss(),
    ...(mode === 'tutti' ? [scambio(), perTutti(loadEnv(mode, process.cwd(), 'VITE_'), DI_TUTTI), nomi(DI_TUTTI)] : [nomi(NOSTRI)]),
    serratura({ ...loadEnv(mode, process.cwd(), 'VITE_') }),
    { name: 'version-json', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: APP_VERSION }) }) } },
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts', 'src/**/*.test.tsx'], testTimeout: 60000, env: { VITE_FIREBASE_API_KEY: 'prova', VITE_FIREBASE_DATABASE_URL: 'https://prova.invalid', VITE_FIREBASE_PROJECT_ID: 'prova' } },
}))
