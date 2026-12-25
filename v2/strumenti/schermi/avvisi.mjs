// node avvisi.mjs : gli avvisi per gli schermi stretti. Quando escono, se si chiudono girando il telefono o col tasto, e se restano zitti dopo
import { apri, partita, SEATS } from './lib.mjs'
import { mkdirSync } from 'fs'
const D = '/tmp/schermi/foto'; mkdirSync(D, { recursive: true })
const titolo = (p) => p.evaluate(() => document.querySelector('.avviso-schermo h2')?.textContent ?? null)
const dentro = (p) => p.evaluate(() => { const f = document.querySelector('.avviso-foglio'), b = f?.getBoundingClientRect(); return !b || (b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth && f.scrollHeight <= f.clientHeight + 1) })
const dire = (ok, x) => console.log(ok ? 'ok ' : 'NO ', x)
async function caso(nome, w, h, game, n, atteso, dopo, tel = true) {
  const { b, p, err } = await apri({ tel, w, h, dsf: 2, avvisi: true, set: { qualita: 'bassa' } })
  await partita(p, { game, seats: SEATS.bot(n), opts: {} })
  await p.waitForTimeout(7500)
  const t = await titolo(p)
  dire(t === atteso && (await dentro(p)), `${nome} ${w}x${h} ${game} in ${n}: ${t}`)
  await p.screenshot({ path: `${D}/avviso-${nome}.jpg`, type: 'jpeg', quality: 85 })
  await dopo?.(p)
  if (err.filter((e) => !/vibrate/.test(e)).length) dire(false, err.slice(0, 2).join(' '))
  await b.close()
}
const tasto = (p) => p.click('.avviso-schermo button')
await Promise.all([
  caso('se', 375, 553, 'blackjack', 6, 'Gira il telefono', async (p) => {
    await p.setViewportSize({ width: 667, height: 320 }); await p.waitForTimeout(1500)
    dire((await titolo(p)) === null && (await p.$('.saloon, .hud')), 'girato: l’avviso si chiude e si comincia')
    await p.setViewportSize({ width: 375, height: 553 }); await p.waitForTimeout(1500)
    dire((await titolo(p)) === 'Gira il telefono', 'rimesso in piedi a partita iniziata: torna')
    await tasto(p); await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(2500)
    dire((await titolo(p)) === null, 'dopo "Gioco così" non torna più')
  }),
  caso('l640', 640, 280, 'dama', 2, 'Tienilo in piedi'),
  caso('l568', 568, 232, 'briscola', 2, 'Schermo piccolino'),
])
await Promise.all([
  caso('p320', 320, 454, 'briscola', 2, 'Schermo piccolino', async (p) => { await tasto(p); await p.waitForTimeout(1500); dire((await titolo(p)) === null && (await p.$('.saloon, .hud')), '"Ho capito" fa cominciare') }),
  caso('pc', 900, 280, 'scopa', 2, 'Allarga la finestra', null, false),
  caso('normale', 393, 660, 'blackjack', 6, null),
  caso('tastiera', 360, 640, 'intesa', 3, null, async (p) => {
    for (let i = 0; i < 30 && !(await p.$('.hud input')); i++) { await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^(Pronto|Salta|Via|Si parte)/.test(b.textContent.trim()))?.click()); await p.waitForTimeout(500) }
    await p.focus('.hud input'); await p.setViewportSize({ width: 360, height: 330 }); await p.waitForTimeout(900)
    dire((await titolo(p)) === null, 'la tastiera aperta non fa uscire l’avviso')
  }),
])
