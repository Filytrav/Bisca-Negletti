// node pagine.mjs rotta rotta ... : apre ogni pagina su 6 schermi, segna cosa esce o è tagliato e fa la foto
// "#/armadio@Cornici" apre la pagina e tocca quel tasto; più tasti si separano con >
import { apri, URL0 } from './lib.mjs'
import { appendFileSync, mkdirSync } from 'node:fs'
const D = '/tmp/schermi/foto'
mkdirSync(D, { recursive: true })
const V = process.env.V ? JSON.parse(process.env.V) : [['suo', 393, 723], ['se', 375, 553], ['android', 360, 640], ['ipad', 820, 1100], ['lato', 852, 393], ['fhd', 1920, 960]]
const { b, p, err } = await apri({ tel: true, w: 393, h: 723, set: { qualita: 'bassa', avatar: 3, ...JSON.parse(process.env.SET ?? '{}') } })
for (const voce of process.argv.slice(2)) {
  const [rotta, tocchi] = voce.split('@')
  await p.setViewportSize({ width: 393, height: 723 })
  await p.goto(URL0 + rotta)
  await p.reload()
  // cartello all'ingresso e luci che si accendono: le foto si fanno dopo
  await p.waitForFunction(() => !document.getElementById('splash') && !document.querySelector('.apertura'), null, { timeout: 40000 })
  await p.waitForTimeout(1200)
  // il regalo di Natale arriva sulla prima pagina con calma: si aspetta e si chiude
  for (let i = 0; i < 6; i++) {
    if (await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Lo tengo!'); b?.click(); return !!b })) break
    if (voce !== process.argv[2]) break
    await p.waitForTimeout(500)
  }
  for (const t of tocchi?.split('>') ?? []) {
    await p.waitForTimeout(900)
    const c = await p.evaluate((t) => { const b = [...document.querySelectorAll('button, a')].find((x) => x.offsetParent && ((x.innerText || '').replace(/\s+/g, ' ').trim().startsWith(t) || x.getAttribute('aria-label')?.startsWith(t))); b?.click(); return !!b }, t)
    if (!c) appendFileSync(D + '/pagine.txt', `${voce}: MANCA IL TASTO ${t}\n`)
  }
  for (const [nome, w, h] of V) {
    await p.setViewportSize({ width: w, height: h })
    await p.waitForTimeout(500)
    const r = await p.evaluate(() => {
      const W = innerWidth, out = []
      const T = (e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 34)
      if (document.documentElement.scrollWidth > W + 1) out.push('PAGINA LARGA ' + document.documentElement.scrollWidth)
      const scorre = (e) => { for (let a = e.parentElement; a; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX) && a.scrollWidth > a.clientWidth) return true; return false }
      for (const e of document.querySelectorAll('#root *')) {
        if (![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) || e.closest('.sr-only,[aria-hidden=true]')) continue
        const s = getComputedStyle(e), k = e.getBoundingClientRect()
        if (s.visibility === 'hidden' || +s.opacity < 0.05 || k.width < 3) continue
        if ((k.left < -1 || k.right > W + 1) && !scorre(e)) out.push('FUORI ' + T(e))
        if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && s.overflowX !== 'visible') out.push('TAGLIATA ' + T(e))
        if (parseFloat(s.fontSize) * (k.width / (e.offsetWidth || k.width)) < 10.5) out.push('PICCOLA ' + T(e))
      }
      return [...new Set(out)]
    })
    const f = voce.replace(/[^a-z0-9]+/gi, '-')
    appendFileSync(D + '/pagine.txt', `${f} ${nome}: ${r.join(' | ') || 'ok'}\n`)
    await p.screenshot({ path: `${D}/P${f}-${nome}.jpg`, type: 'jpeg', quality: 75 })
  }
}
console.log('fine', err.slice(0, 3))
await b.close()
