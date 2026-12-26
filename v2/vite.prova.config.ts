import { mergeConfig } from 'vite'
import base from './vite.config'

// Pagina di prova privata: codice in un file solo e nomi fissi, così a ogni aggiornamento si ricaricano pochi file.
// npx vite build -c vite.prova.config.ts
export default mergeConfig(base({ command: 'build', mode: 'production' }), {
  build: {
    outDir: 'dist-prova',
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false, entryFileNames: 'assets/gioco.js', assetFileNames: 'assets/[name][extname]' } },
  },
  worker: { rolldownOptions: { output: { entryFileNames: 'assets/[name].js' } } },
})
