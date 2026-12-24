/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Versione del gioco = numero della cache del service worker (public/sw.js): si alza a ogni deploy.
// Il sito pubblica anche version.json, così le pagine aperte capiscono che ne è uscita una nuova.
const APP_VERSION = Number(/bisca-negletti-v(\d+)/.exec(readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8'))?.[1] ?? 0)

export default defineConfig({
  // percorsi relativi: la stessa cartella funziona su un sito, dentro Discord e nell'app per computer
  base: './',
  resolve: { alias: { '#emoji': fileURLToPath(new URL('./src/emoji', import.meta.url)) } },
  define: { __APP_VERSION__: APP_VERSION },
  // motore 3D e online in file a parte: si scaricano insieme al gioco e, quando esce un aggiornamento, non si riscaricano
  build: { chunkSizeWarningLimit: 1500, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'motore', test: /node_modules[\\/](three|@react-three|react-dom|react|scheduler)[\\/]/ }, { name: 'online', test: /node_modules[\\/]@?firebase[\\/]/ }] } } } },
  plugins: [
    // runtime JSX nostro: disegna le emoji uguali su tutti i telefoni (src/emoji)
    react({ jsxImportSource: '#emoji' }),
    tailwindcss(),
    { name: 'version-json', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: APP_VERSION }) }) } },
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts', 'src/**/*.test.tsx'], testTimeout: 60000, env: { VITE_FIREBASE_API_KEY: 'prova', VITE_FIREBASE_DATABASE_URL: 'https://prova.invalid', VITE_FIREBASE_PROJECT_ID: 'prova' } },
})
