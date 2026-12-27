import { mergeConfig } from 'vite'
import base from './vite.config'

// Animazioni da far scegliere a Filippo: una pagina a parte che usa la scena vera. Nel gioco non entra niente di quello che c'è qui.
// npx vite build -c vite.anteprime.config.ts   (disegni: strumenti copiati a mano, vedi anteprime/LEGGIMI.md)
export default mergeConfig(base({ command: 'build', mode: 'production' }), {
  publicDir: false,
  build: {
    outDir: 'dist-anteprime',
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: { input: 'anteprime.html', output: { codeSplitting: false, entryFileNames: 'assets/anteprime.js', assetFileNames: 'assets/[name][extname]' } },
  },
})
