// Costruisce il gioco dentro desktop/gioco.
//   node gioco.mjs          online spento, per le prove
//   node gioco.mjs --vero   collegato ai dati veri: solo per l'uscita, col sì di Filippo
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const vero = process.argv.includes('--vero')
const righe = [...readFileSync(new URL('../../.env', import.meta.url), 'utf8').matchAll(/^(VITE_\w+)=(.*)$/gm)]
const env = Object.fromEntries(righe.map(([, k, v]) => [k, vero ? v.trim().replace(/^(["'])(.*)\1$/, '$2') : '']))
execFileSync('npx vite build --outDir desktop/gioco --emptyOutDir', { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: 'inherit', shell: true, env: { ...process.env, ...env } })
