// Costruisce il sito da pubblicare nella cartella dist, seguendo uscita.json.
//   "sito": 1  la versione 1, com'è sempre stata
//   "prova": ["nick", …]  solo con "sito": 1, mette la 2 in prova/ coi dati veri: entrano solo quegli account
//   "sito": 2  la versione 2 all'indirizzo di sempre, con la 1 nascosta in uno/ (solo contro i bot, coi suoi salvataggi)
//   "demo": true  in più la versione per tutti in demo/: senza nome, senza account e senza dati veri, da far vedere in giro
// Prova sul proprio computer, senza dati veri:  node strumenti/sito.mjs --sito 2 --prova
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const DUE = join(RADICE, 'v2'), FUORI = join(RADICE, 'dist')
const arg = process.argv.slice(2)
const prova = arg.includes('--prova')
const uscita = JSON.parse(readFileSync(join(RADICE, 'uscita.json'), 'utf8'))
const sito = arg.includes('--sito') ? Number(arg[arg.indexOf('--sito') + 1]) : uscita.sito
const invitati = sito === 1 ? (uscita.prova ?? []) : []
const leggi = (f) => readFileSync(join(RADICE, f), 'utf8')
const basta = (perche) => {
  console.error(`\nIl sito non si può pubblicare:\n${perche.map((p) => `- ${p}`).join('\n')}`)
  process.exit(1)
}
if (sito !== 1 && sito !== 2) basta(['in uscita.json "sito" deve essere 1 o 2'])

const versione = (f) => Number(/bisca-negletti-v(\d+)/.exec(leggi(f))?.[1] ?? 0)
/** VITE_FIREBASE_*: per il sito vero dal .env alla radice, vuote nelle prove e nella 1 nascosta */
const firebase = Object.fromEntries([...leggi('.env').matchAll(/^(VITE_\w+)=(.*)$/gm)].map(([, k, v]) => [k, v.trim().replace(/^(["'])(.*)\1$/, '$2')]))
const spento = Object.fromEntries(Object.keys(firebase).map((k) => [k, '']))
const lancia = (dove, cosa, env = {}) => execFileSync('npx', cosa, { cwd: dove, stdio: 'inherit', env: { ...process.env, ...env } })

rmSync(FUORI, { recursive: true, force: true })
if (sito === 1) {
  lancia(RADICE, ['tsc', '-b'])
  lancia(RADICE, ['vite', 'build'], prova ? spento : {})
  if (invitati.length) {
    const dominio = /dominio: '([^']+)'/.exec(leggi('v2/src/tema/bar/nomi.ts'))[1]
    const account = invitati.map((n) => (n.length > 20 ? n : `${n.toLowerCase()}@${dominio}`)).join(',')
    lancia(DUE, ['tsc', '-b'])
    lancia(DUE, ['vite', 'build', '--outDir', join(FUORI, 'prova'), '--emptyOutDir'], { ...(prova ? spento : firebase), VITE_PROVA: '1', VITE_SOLO_ACCOUNT: account })
  }
} else {
  const manca = []
  if (!/USCITA_V2: string \| null = '\d{4}-\d\d-\d\dT/.test(leggi('v2/src/core/veterani.ts'))) manca.push("v2/src/core/veterani.ts: scrivere il giorno dell'uscita in USCITA_V2, se no nessuno prende la medaglia di chi c'era")
  for (const k of ['AUTORE', 'CONTATTO']) if (new RegExp(`${k} = ''`).test(leggi('v2/src/tema/bar/crediti.ts'))) manca.push(`v2/src/tema/bar/crediti.ts: ${k} è vuoto, e la pagina Privacy resta a metà`)
  if (/CONTATTO = '[^']*@example\./.test(leggi('v2/src/tema/bar/crediti.ts'))) manca.push("v2/src/tema/bar/crediti.ts: CONTATTO è ancora l'email d'esempio, serve quella vera")
  if (versione('v2/public/sw.js') <= versione('public/sw.js')) manca.push('v2/public/sw.js: il numero deve essere più alto di quello della versione 1')
  if (manca.length && !prova) basta(manca)
  if (manca.length) console.log(`Prima dell'uscita vera:\n${manca.map((p) => `- ${p}`).join('\n')}\n`)

  lancia(DUE, ['tsc', '-b'])
  lancia(DUE, ['vite', 'build', '--outDir', FUORI, '--emptyOutDir'], { ...(prova ? spento : firebase), VITE_UNO: '1' })
  lancia(RADICE, ['vite', 'build', '--outDir', join(FUORI, 'uno'), '--emptyOutDir'], { ...spento, UNO: '1' })
}

// quello che esce si controlla: pagine al loro posto, e la 1 nascosta che non tocca né i salvataggi né i dati della 2
const file = (d) => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? file(join(d, x.name)) : [join(d, x.name)]))
const errori = []
for (const f of ['index.html', 'version.json', 'sw.js', 'manifest.webmanifest', ...(sito === 2 ? ['uno/index.html'] : [])]) if (!existsSync(join(FUORI, f))) errori.push(`manca ${f}`)
if (sito === 2 && !errori.length) {
  for (const f of ['uno/sw.js', 'uno/manifest.webmanifest']) if (existsSync(join(FUORI, f))) errori.push(`${f} non ci deve essere`)
  for (const f of file(join(FUORI, 'uno')).filter((x) => /\.(js|html)$/.test(x))) {
    const t = readFileSync(f, 'utf8')
    // solo la pagina iniziale legge il nick dalla 2, una volta
    if (!f.endsWith('index.html') && /bisca-negletti:/.test(t)) errori.push(`${f}: usa i salvataggi della 2`)
    if (firebase.VITE_FIREBASE_API_KEY && t.includes(firebase.VITE_FIREBASE_API_KEY)) errori.push(`${f}: è collegata ai dati veri`)
  }
}
if (invitati.length && !errori.length) {
  // la prova sta accanto alla 1 e non deve toccarne i salvataggi, e deve far entrare solo gli invitati
  const codice = file(join(FUORI, 'prova')).filter((x) => /\.(js|html)$/.test(x)).map((f) => [f, readFileSync(f, 'utf8')])
  for (const [f, t] of codice) if (/bisca-negletti(:|-v)/.test(t)) errori.push(`${f}: usa i salvataggi della 1`)
  for (const n of invitati) if (!codice.some(([, t]) => t.toLowerCase().includes(n.toLowerCase()))) errori.push(`prova/: manca ${n} tra gli invitati`)
}
if (errori.length) basta(errori)

// la demo sta accanto al gioco vero: se qualcosa non va resta fuori lei, il gioco esce lo stesso
if (uscita.demo) {
  const DEMO = join(FUORI, 'demo')
  try {
    lancia(DUE, ['vite', 'build', '--mode', 'tutti', '--outDir', DEMO, '--emptyOutDir'], { ...spento, VITE_UNO: '', VITE_PROVA: '', VITE_SOLO_ACCOUNT: '', VITE_DEMO: '1' })
    for (const f of file(DEMO).filter((x) => /\.(js|html)$/.test(x))) {
      const t = readFileSync(f, 'utf8')
      if (/bisca-negletti|'bisca:/.test(t)) throw new Error(`${f}: usa i salvataggi del gioco vero`)
      for (const [k, v] of Object.entries(firebase)) if (v.length > 5 && t.includes(v)) throw new Error(`${f}: c'è ${k} dei dati veri`)
      if (/@gmail\.com|Calogero|Travaglia/.test(t)) throw new Error(`${f}: c'è il nome o l'email di qualcuno`)
    }
    if (!readFileSync(join(DEMO, 'sw.js'), 'utf8').includes("'bar-tutti-v")) throw new Error('sw.js: la memoria ha il nome di quella del gioco vero')
  } catch (e) {
    rmSync(DEMO, { recursive: true, force: true })
    console.log(`::warning::La demo non è uscita, il gioco sì: ${e.message.split('\n').join(' ')}`)
  }
}
const mega = file(FUORI).reduce((t, f) => t + statSync(f).size, 0) / 1048576
console.log(`\nSito pronto in dist: versione ${sito}, numero ${JSON.parse(readFileSync(join(FUORI, 'version.json'), 'utf8')).v}, ${mega.toFixed(0)} MB${prova ? ' (prova, online spento)' : ''}`)
