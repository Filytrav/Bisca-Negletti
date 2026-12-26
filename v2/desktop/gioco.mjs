// Costruisce il gioco dentro desktop/gioco.
//   node gioco.mjs          online spento, per le prove
//   node gioco.mjs --vero   collegato ai dati veri: solo per l'uscita, col sì di Filippo
//   node gioco.mjs --tutti    la versione per tutti (--negozio: anche senza Blackjack e Sette e mezzo), sempre con l'online spento
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const negozio = process.argv.includes('--negozio')
const tutti = negozio || process.argv.includes('--tutti')
const vero = process.argv.includes('--vero')
if (vero && tutti) throw new Error('La versione per tutti non si collega mai ai nostri dati')
const righe = [...readFileSync(new URL('../../.env', import.meta.url), 'utf8').matchAll(/^(VITE_\w+)=(.*)$/gm)]
const env = Object.fromEntries(righe.map(([, k, v]) => [k, vero ? v.trim().replace(/^(["'])(.*)\1$/, '$2') : '']))
if (negozio) env.VITE_NEGOZIO = '1'
execFileSync(`npx vite build${tutti ? ' --mode tutti' : ''} --outDir desktop/gioco --emptyOutDir`, { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: 'inherit', shell: true, env: { ...process.env, ...env } })
