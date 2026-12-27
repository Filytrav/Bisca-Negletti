// node finali.mjs gioco n [opts] [regex] : gioca fino in fondo (o fino al tasto che risponde alla regex), poi controlla la finestra su tutti gli schermi
import { apri, partita, SEATS } from './lib.mjs'
import { mkdirSync, appendFileSync } from 'fs'
const [g, n, opts = '{}', ferma = '^Rivincita|^Gioca ancora|^Prossima partita'] = process.argv.slice(2)
const D = '/tmp/schermi/foto'
mkdirSync(D, { recursive: true })
const V = process.env.V ? JSON.parse(process.env.V) : [['suo', 393, 723], ['se', 375, 553], ['android', 360, 640], ['lato', 852, 393], ['pc', 1366, 680], ['fhd', 1920, 960]]
const { b, p, err } = await apri({ tel: true, w: 393, h: 723, set: { qualita: 'bassa', animSpeed: 'veloce', avatar: 3 } })
await p.addInitScript(() => { delete Element.prototype.animate })
await p.clock.install()
await p.addInitScript(() => { window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), window.__passo ?? 600); window.cancelAnimationFrame = (i) => clearTimeout(i) })
await partita(p, { game: g, seats: SEATS.bot(+n), opts: JSON.parse(opts), seed: +(process.env.SEME ?? 7), resume: [] })
await p.waitForTimeout(2500)
await p.clock.pauseAt(new Date(await p.evaluate(() => Date.now()) + 6000))
let fine = false
const t0 = Date.now()
while (!fine && Date.now() - t0 < +(process.env.MAX ?? 70) * 1000) {
  await p.clock.runFor(400)
  fine = await p.evaluate((ferma) => {
    const B = [...document.querySelectorAll('button')].filter((x) => !x.disabled && x.offsetParent !== null)
    const T = (x) => (x.getAttribute('aria-label') ?? x.textContent).trim()
    if (B.some((x) => new RegExp(ferma).test(T(x)))) return true
    const finale = document.querySelector('[data-finale]')
    if (finale) { finale.click(); finale.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })) }
    const S = B.find((x) => /^(Salta|Ho capito|Continua|Avanti|Prossim|Pronto|1 cartella|Punta|Conferma)/.test(T(x)))
    if (S) { S.click(); return false }
    const C = B.filter((x) => 'mossa' in x.dataset || 'carta' in x.dataset || /^Colonna|^(Carta|Stai|Sto|Passo|BUGIARDO|Bugiardo|Rilancia|Gioca)\b/.test(T(x)))
    C[Math.floor(Math.random() * C.length)]?.click()
    return false
  }, ferma)
}
await p.clock.runFor(4000)
await p.evaluate(() => { window.__passo = 60 }) // da qui i movimenti finiscono per davvero
for (const [nome, w, h] of V) {
  await p.setViewportSize({ width: w, height: h })
  await p.waitForTimeout(100)
  await p.clock.runFor(1500)
  const r = await p.evaluate(() => {
    const W = innerWidth, H = innerHeight, out = []
    const nome = (e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 26)
    const vis = (e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && +s.opacity > 0.05 && b.width > 3 && b.height > 3 }
    const modal = document.querySelector('.ingrandita') ?? document.body
    for (const e of modal.querySelectorAll('*')) {
      if (!vis(e) || ![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue
      const b = e.getBoundingClientRect(), f = (parseFloat(getComputedStyle(e).fontSize) * b.width) / (e.offsetWidth || b.width)
      if (b.left < -1 || b.right > W + 1) out.push('FUORI ' + nome(e))
      if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && getComputedStyle(e).overflow !== 'visible') out.push('TAGLIATA ' + nome(e))
      if (f < 10.5) out.push('PICCOLA ' + f.toFixed(1) + ' ' + nome(e))
    }
    const tasti = [...modal.querySelectorAll('button')].filter(vis)
    for (const e of tasti) { const b = e.getBoundingClientRect(); if (b.bottom > H + 1 || b.top < -1 || b.left < -1 || b.right > W + 1) out.push('TASTO FUORI ' + nome(e)) }
    return [...new Set(out)]
  })
  const tag = `F-${process.env.TAG ?? ''}${g}${n}`
  appendFileSync(D + '/esito.txt', `${tag} ${nome}: ${fine ? '' : 'NON FINITA '}${r.join(' | ') || 'ok'}\n`)
  await p.screenshot({ path: `${D}/${tag}-${nome}.jpg`, type: 'jpeg', quality: 75 })
}
console.log(g, n, fine, Math.round((Date.now() - t0) / 1000) + 's', err.slice(0, 2))
await b.close()
