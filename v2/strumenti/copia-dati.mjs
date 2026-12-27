// Copia di sicurezza dei dati online (profili ed eventi), in sola lettura: non scrive niente nel database.
//   node strumenti/copia-dati.mjs <file .env> <cartella>
// Entra come un visitatore qualsiasi del sito e alla fine cancella il proprio accesso temporaneo.
// Non prende le password (le tiene Google, nessuno le può leggere) né le stanze, che durano una sera.
// Il file contiene nomi e statistiche dei giocatori: non va mai messo nel repo, che è pubblico.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [fileEnv, cartella] = process.argv.slice(2)
if (!fileEnv || !cartella) throw new Error('uso: node strumenti/copia-dati.mjs <file .env> <cartella>')
const env = Object.fromEntries(
  readFileSync(fileEnv, 'utf8').split('\n').filter((r) => /^\w+=/.test(r)).map((r) => [r.slice(0, r.indexOf('=')), r.slice(r.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]),
)
const chiave = env.VITE_FIREBASE_API_KEY
const progetto = env.VITE_FIREBASE_PROJECT_ID

async function chiama(url, opz) {
  const r = await fetch(url, opz)
  const j = await r.json()
  // nell'errore mai l'indirizzo intero: contiene la chiave
  if (!r.ok) throw new Error(`${new URL(url).pathname}: ${r.status} ${j.error?.message ?? ''}`)
  return j
}
const conto = (azione, corpo) => chiama(`https://identitytoolkit.googleapis.com/v1/accounts:${azione}?key=${chiave}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })

const { idToken } = await conto('signUp', { returnSecureToken: true })
const copia = { fatta: new Date().toISOString(), raccolte: {} }
try {
  for (const raccolta of ['users', 'events']) {
    const righe = []
    let pagina = ''
    do {
      const j = await chiama(`https://firestore.googleapis.com/v1/projects/${progetto}/databases/(default)/documents/${raccolta}?pageSize=100${pagina ? `&pageToken=${encodeURIComponent(pagina)}` : ''}`, { headers: { authorization: `Bearer ${idToken}` } })
      righe.push(...(j.documents ?? []))
      pagina = j.nextPageToken
    } while (pagina)
    copia.raccolte[raccolta] = righe
  }
} finally {
  await conto('delete', { idToken })
}
mkdirSync(cartella, { recursive: true })
const testo = JSON.stringify(copia)
const file = join(cartella, `copia-${copia.fatta.slice(0, 16).replace(/[:T]/g, '-')}.json`)
writeFileSync(file, testo)
if (readFileSync(file, 'utf8') !== testo) throw new Error('la copia scritta non è uguale a quella letta')
console.log(file, `${(testo.length / 1024).toFixed(0)} KB`, Object.entries(copia.raccolte).map(([k, v]) => `${k}: ${v.length}`).join(', '), createHash('sha256').update(testo).digest('hex').slice(0, 16))
