/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

// Versione del gioco = numero della cache del service worker (public/sw.js): si alza a ogni deploy.
// Il sito pubblica anche version.json, così le pagine aperte capiscono che ne è uscita una nuova.
const APP_VERSION = Number(/bisca-negletti-v(\d+)/.exec(readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8'))?.[1] ?? 0)

// Il nome del repo GitHub: GitHub Pages serve il sito su https://<utente>.github.io/<repo>/
const REPO = 'Bisca-Negletti'

export default defineConfig({
  // stesso percorso in dev, preview e GitHub Pages: http://localhost:5173/tavolo-italiano/
  base: `/${REPO}/`,
  define: { __APP_VERSION__: APP_VERSION },
  plugins: [
    react(),
    tailwindcss(),
    { name: 'version-json', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: APP_VERSION }) }) } },
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts', 'src/**/*.test.tsx'], testTimeout: 60000 },
})
