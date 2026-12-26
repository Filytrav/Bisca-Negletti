// Su Windows vero (lo lancia .github/workflows/windows.yml): installa l'app, le fa trovare una versione dopo su un sito finto
// e controlla che si scarichi, si monti e riapra da sola.   node prova-aggiornamento.mjs <cartella versione dopo> <versione dopo>
import { execFileSync, spawn } from 'node:child_process'
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { setTimeout as aspetta } from 'node:timers/promises'

const [dopo, versione] = process.argv.slice(2)
const PORTA = 8123, SPIA = 9333
const casa = join(process.env.LOCALAPPDATA, 'Programs', 'bisca-dei-negletti')
const exe = join(casa, 'La Bisca dei Negletti.exe')
const fino = async (cosa, f, sec) => {
  for (let i = 0; i < sec; i++) {
    const x = await Promise.resolve().then(f).catch(() => null)
    if (x) return x
    await aspetta(1000)
  }
  throw new Error(`non è successo in ${sec} secondi: ${cosa}`)
}

const chiesti = []
createServer((q, r) => {
  const nome = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1), f = join(dopo, nome)
  chiesti.push(nome)
  if (!nome || nome.includes('..') || !existsSync(f)) return r.writeHead(404).end()
  const tot = statSync(f).size, pezzo = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? '')
  const da = pezzo ? Number(pezzo[1]) : 0, a = pezzo?.[2] ? Number(pezzo[2]) : tot - 1
  r.writeHead(pezzo ? 206 : 200, { 'Content-Length': a - da + 1, ...(pezzo ? { 'Content-Range': `bytes ${da}-${a}/${tot}` } : {}) })
  createReadStream(f, { start: da, end: a }).pipe(r)
}).listen(PORTA)

execFileSync(join('uscita', 'La-Bisca-dei-Negletti-Installa.exe'), ['/S'])
await fino('installata', () => existsSync(exe), 120)
await aspetta(5000)
writeFileSync(join(casa, 'resources', 'app-update.yml'), `provider: generic\nurl: http://127.0.0.1:${PORTA}\nupdaterCacheDirName: bisca-prova\n`)
const app = spawn(exe, [`--remote-debugging-port=${SPIA}`], { stdio: 'inherit' })

const pagina = await fino('finestra aperta', async () => (await (await fetch(`http://127.0.0.1:${SPIA}/json`)).json()).find((p) => p.url.startsWith('bisca://')), 60)
const ws = new WebSocket(pagina.webSocketDebuggerUrl)
await new Promise((r, no) => ((ws.onopen = r), (ws.onerror = no)))
let n = 0
const chiedi = (method, params) => new Promise((ok) => {
  const id = ++n
  const senti = (m) => { const d = JSON.parse(m.data); if (d.id === id) { ws.removeEventListener('message', senti); ok(d.result) } }
  ws.addEventListener('message', senti)
  ws.send(JSON.stringify({ id, method, params }))
})
const valuta = async (expression) => (await chiedi('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value
await fino('menu disegnato', () => valuta(`document.getElementById('root').innerText.includes('Gioca')`), 90)
console.log('il gioco si apre')
await fino('tasto di aggiornamento nel menu', () => valuta(`[...document.querySelectorAll('button')].some((b) => b.innerText.includes('Riavvia'))`), 180)
console.log('versione nuova scaricata, il tasto si vede')
writeFileSync('prova-aggiornamento.png', Buffer.from((await chiedi('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
const uscita = new Promise((r) => app.on('exit', r))
valuta(`[...document.querySelectorAll('button')].find((b) => b.innerText.includes('Riavvia')).click()`)
await uscita
await fino(`montata la ${versione}`, () => {
  // la versione sta in chiaro dentro app.asar
  return readFileSync(join(casa, 'resources', 'app.asar')).includes(`"version": "${versione}"`)
}, 120)
await fino('riaperta da sola', () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq La Bisca dei Negletti.exe']).toString().includes('La Bisca'), 60)
console.log(`aggiornata alla ${versione} e riaperta. File chiesti: ${[...new Set(chiesti)].join(', ')}`)
execFileSync('taskkill', ['/F', '/IM', 'La Bisca dei Negletti.exe'])
process.exit(0)
