/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'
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

export default defineConfig(({ mode }) => ({
  // percorsi relativi: la stessa cartella funziona su un sito, dentro Discord e nell'app per computer
  base: './',
  resolve: { alias: { '#emoji': fileURLToPath(new URL('./src/emoji', import.meta.url)) } },
  define: { __APP_VERSION__: APP_VERSION },
  ...(mode === 'tutti' ? { worker: { plugins: () => [scambio()] } } : {}),
  // motore 3D e online in file a parte: si scaricano insieme al gioco e, quando esce un aggiornamento, non si riscaricano
  build: { license: { fileName: 'licenze.md' }, chunkSizeWarningLimit: 1500, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'motore', test: /node_modules[\\/](three|@react-three|react-dom|react|scheduler)[\\/]/ }, { name: 'online', test: /node_modules[\\/]@?firebase[\\/]/ }] } } } },
  plugins: [
    // runtime JSX nostro: disegna le emoji uguali su tutti i telefoni (src/emoji)
    react({ jsxImportSource: '#emoji' }),
    tailwindcss(),
    ...(mode === 'tutti' ? [scambio(), perTutti(loadEnv(mode, process.cwd(), 'VITE_'), DI_TUTTI), nomi(DI_TUTTI)] : [nomi(NOSTRI)]),
    { name: 'version-json', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: APP_VERSION }) }) } },
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts', 'src/**/*.test.tsx'], testTimeout: 60000, env: { VITE_FIREBASE_API_KEY: 'prova', VITE_FIREBASE_DATABASE_URL: 'https://prova.invalid', VITE_FIREBASE_PROJECT_ID: 'prova' } },
}))
