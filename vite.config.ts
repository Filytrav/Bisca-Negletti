/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Il nome del repo GitHub: GitHub Pages serve il sito su https://<utente>.github.io/<repo>/
const REPO = 'Bisca-Negletti'

export default defineConfig({
  // stesso percorso in dev, preview e GitHub Pages: http://localhost:5173/tavolo-italiano/
  base: `/${REPO}/`,
  plugins: [react(), tailwindcss()],
  test: { environment: 'node', include: ['src/**/*.test.ts', 'src/**/*.test.tsx'], testTimeout: 60000 },
})
