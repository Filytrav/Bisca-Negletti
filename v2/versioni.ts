import { existsSync, cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { relative } from 'node:path/posix'
import { fileURLToPath } from 'node:url'
import { normalizePath, type Plugin } from 'vite'

/**
 * Due versioni dallo stesso codice.
 *   vite build               la nostra, privata: come è sempre stata
 *   vite build --mode tutti  quella per tutti: ogni file che sta in src/tutti prende il posto di quello con lo stesso
 *                            percorso in src, e le immagini di public-tutti quello delle nostre
 * Salvataggi e database sono separati. Guida: docs/due-versioni.md
 */
const QUI = fileURLToPath(new URL('.', import.meta.url))
// Vite scrive i percorsi con / anche su Windows
const SRC = normalizePath(join(QUI, 'src')), TUTTI = `${SRC}/tutti`
/** immagini col nostro nome che nella versione per tutti non devono neanche partire */
const SOLO_NOSTRE = ['brand/negletti-512.png']
const salvataggi = (t: string) => t.replaceAll('bisca-negletti', 'bar-tutti').replaceAll('bisca-v2:', 'bar-tutti-v2:').replaceAll("'bisca:", "'bar-tutti:")
  // allo stesso indirizzo può esserci la nostra: il suo accesso non si tocca (src/resetEpoch.ts)
  .replaceAll("'firebaseLocalStorageDb'", "'bar-tutti-niente'")

/** La demo sta in demo/ accanto al gioco vero (strumenti/sito.mjs). Chi non fa partire il 3D, IA comprese, trova scritto qui cos'è */
const DEMO = `<noscript><main style="position:relative;z-index:10000;max-width:40rem;margin:auto;padding:2rem;font:16px/1.5 system-ui;color:#f6e3bd;background:#1d1411">
      <h1>Il Bar: demo</h1>
      <p>Questo è un sito demo: online, account e classifiche sono spenti, si gioca contro i bot o in più persone sullo stesso schermo. "Il Bar Senza Nome" è un nome provvisorio.</p>
      <p>Quindici giochi in una sala da bar in 3D: Briscola, Scopa, Tressette, Sette e mezzo, Blackjack, Tombola, Dama, Forza 4, Dadi, Carte bugiarde, Rubamazzo, Briscola a chiamata, Battaglia navale, Memory e Intesa.</p>
      <p>Per vederlo servono JavaScript e WebGL.</p>
    </main></noscript>`
const perDemo = (html: string) => html
  .replace(/ *<meta (property="og:(url|image[^"]*)"|name="twitter:card")[^>]*>\n/g, '')
  .replace('<title>{{siteName}}</title>', '<title>{{siteName}} (demo)</title>\n    <meta name="robots" content="noindex" />')
  .replace('<div id="root"></div>', `${DEMO}\n    <div id="root"></div>`)

const file = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? file(join(d, x.name)) : [join(d, x.name)]))

/** i file di src/tutti al posto dei nostri: serve anche a chi gioca in un filo a parte (i bot e l'allenatore) */
export const scambio = (): Plugin => ({
  name: 'file-per-tutti',
  enforce: 'pre',
  async resolveId(id, da, opzioni) {
    // i file di src/tutti possono usare quelli che sostituiscono
    if (!da || da.startsWith(TUTTI)) return null
    const r = await this.resolve(id, da, { ...opzioni, skipSelf: true })
    if (!r || !r.id.startsWith(SRC)) return null
    const [percorso, coda] = r.id.split('?')
    const suo = `${TUTTI}/${relative(SRC, percorso)}`
    return !percorso.startsWith(TUTTI) && existsSync(suo) ? { ...r, id: coda ? `${suo}?${coda}` : suo } : null
  },
  transform: (code, id) => (id.startsWith(SRC) && /bisca(-negletti|-v2)?:/.test(code) ? { code: salvataggi(code), map: null } : null),
})

export function perTutti(env: Record<string, string>, nomi: { siteName: string; delLocale: string; gruppo: string }): Plugin {
  let fuori = ''
  return {
    name: 'versione-per-tutti',
    enforce: 'pre',
    config() {
      // mai collegata al nostro database, neanche per sbaglio
      const nostro = /^VITE_FIREBASE_PROJECT_ID=\W*([\w-]+)/m.exec(existsSync(join(QUI, '../.env')) ? readFileSync(join(QUI, '../.env'), 'utf8') : '')?.[1]
      if (nostro && Object.values(env).some((v) => v.includes(nostro))) throw new Error('La versione per tutti è collegata al nostro database: serve un progetto Firebase suo (v2/docs/due-versioni.md)')
    },
    configResolved(c) { fuori = resolve(c.root, c.build.outDir) },
    transformIndexHtml: { order: 'pre', handler: (html) => (process.env.VITE_DEMO ? perDemo(salvataggi(html)) : salvataggi(html)) },
    closeBundle() {
      cpSync(join(QUI, 'public-tutti'), fuori, { recursive: true })
      for (const f of SOLO_NOSTRE) rmSync(join(fuori, f), { force: true })
      const sw = join(fuori, 'sw.js')
      writeFileSync(sw, salvataggi(readFileSync(sw, 'utf8')))
      // crediti dei mazzi e dei suoni: sono file pronti, il nome si cambia qui
      for (const f of file(fuori).filter((x) => /\.(json|txt)$/.test(x))) {
        const t = readFileSync(f, 'utf8')
        const n = t.replaceAll('della Bisca dei Negletti', `di ${nomi.siteName}`).replaceAll('la Bisca dei Negletti', nomi.siteName).replaceAll('Bisca dei Negletti', nomi.siteName).replaceAll('dei Negletti', nomi.delLocale).replaceAll('"Negletti"', `"${nomi.gruppo}"`)
        if (n !== t) writeFileSync(f, n)
      }
      // il nome interno del mazzo ("negletti", minuscolo) e i percorsi delle sue immagini non si vedono
      const resti = file(fuori).filter((f) => /\.(js|css|html|json|txt|md|webmanifest)$/.test(f)).flatMap((f) => (readFileSync(f, 'utf8').match(/.{0,50}(Neglett|NEGLETT|negletti\.app|bisca-negletti|Bisca).{0,40}/g) ?? []).map((t) => `${f.slice(fuori.length + 1)}: ${t}`))
      if (resti.length) throw new Error(`Nella versione per tutti è rimasto il nostro nome:\n${resti.join('\n')}`)
    },
  }
}
