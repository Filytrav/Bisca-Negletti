/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Versione del gioco = numero della cache del service worker (public/sw.js): si alza a ogni deploy.
// Il sito pubblica anche version.json, così le pagine aperte capiscono che ne è uscita una nuova.
const APP_VERSION = Number(/bisca-negletti-v(\d+)/.exec(readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8'))?.[1] ?? 0)

// Il nome del repo GitHub: GitHub Pages serve il sito su https://<utente>.github.io/<repo>/
const REPO = 'Bisca-Negletti'

/**
 * UNO=1: la versione 1 come ricordo, nascosta dentro il sito della 2 (strumenti/sito.mjs).
 * Sta allo stesso indirizzo della 2, quindi usa salvataggi con un altro nome, e niente service worker: ci pensa quello della 2.
 */
const UNO = process.env.UNO === '1'
const ricordo: Plugin = {
  name: 'versione-uno-ricordo',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('/src/') || id.includes('node_modules')) return
    return code
      .replaceAll('bisca-negletti:', 'bisca-uno:')
      .replaceAll("'bisca:", "'bisca-uno-")
      .replaceAll("'firebaseLocalStorageDb'", "'bisca-uno-niente'")
      .replaceAll('Serve configurare Firebase (vedi README)', 'Si gioca online solo nella 2')
      .replace("'serviceWorker' in navigator && import.meta.env.PROD", 'false')
  },
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html
        .replace(/\s*<link rel="manifest"[^>]*>/, '\n    <meta name="robots" content="noindex" />')
        .replace('<div id="splash"', `<script>
      // la prima volta si entra col nick che si ha nella 2
      try {
        if (!localStorage.getItem('bisca-uno:settings')) {
          var s = JSON.parse(localStorage.getItem('bisca-negletti:settings') || '{}').state
          if (s && s.nickname) localStorage.setItem('bisca-uno:settings', JSON.stringify({ state: { nickname: s.nickname }, version: 6 }))
        }
        localStorage.setItem('bisca-uno:epoch', '${/RESET_EPOCH = '([^']+)'/.exec(readFileSync(new URL('./src/resetEpoch.ts', import.meta.url), 'utf8'))![1]}')
      } catch (e) {}
    </script>
    <a id="torna-alla-2" href="../">Torna alla 2</a>
    <style>
      #torna-alla-2 { position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom) + 6px); transform: translateX(-50%); z-index: 20; padding: 8px 16px; border-radius: 99px; background: #0a0a1f; border: 1px solid #3ff0ff; color: #3ff0ff; font: 600 13px system-ui, sans-serif; text-decoration: none; }
      html:not(.in-casa) #torna-alla-2 { display: none; }
    </style>
    <script>
      // solo nel menu: ai tavoli non copre niente
      var casa = function () { document.documentElement.classList.toggle('in-casa', /^#?\\/?$/.test(location.hash)) }
      addEventListener('hashchange', casa); addEventListener('popstate', casa); setInterval(casa, 500); casa()
    </script>
    <div id="splash"`),
  },
  closeBundle: { order: 'post', handler() { for (const f of ['sw.js', 'manifest.webmanifest']) rmSync(resolve(fuori, f), { force: true }) } },
  configResolved(c) { fuori = resolve(c.root, c.build.outDir) },
}
let fuori = ''

export default defineConfig({
  // stesso percorso in dev, preview e GitHub Pages: http://localhost:5173/tavolo-italiano/
  base: UNO ? `/${REPO}/uno/` : `/${REPO}/`,
  resolve: { alias: { '#emoji': fileURLToPath(new URL('./src/emoji', import.meta.url)) } },
  define: { __APP_VERSION__: APP_VERSION },
  plugins: [
    ...(UNO ? [ricordo] : []),
    // runtime JSX nostro: disegna le emoji uguali su tutti i telefoni (src/emoji)
    react({ jsxImportSource: '#emoji' }),
    tailwindcss(),
    { name: 'version-json', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: APP_VERSION }) }) } },
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts', 'src/**/*.test.tsx'], testTimeout: 60000 },
})
