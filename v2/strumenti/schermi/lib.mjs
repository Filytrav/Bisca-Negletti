import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
const { chromium, devices } = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright')
export const URL0 = process.env.U ?? 'http://localhost:5183/'
const GIOCHI = ['briscola', 'scopa', 'tressette', 'settemezzo', 'blackjack', 'tombola', 'dama', 'forza4', 'dadi', 'bugie', 'rubamazzo', 'chiamata', 'navale', 'memory', 'intesa']
export const SEATS = { bot: (n, avs = ['bot-facile', 'bot-medio', 'bot-difficile', 'bot-prudente', 'bot-bugiardo']) => [{ name: 'Filippo', kind: 'human', avatar: 'a1' }, ...Array.from({ length: n - 1 }, (_, i) => ({ name: ['Zio Lag', 'Nonna Ping', 'Prof. Glitch', 'Zia Cautela', 'Don Frottola'][i], kind: 'bot', level: 'facile', avatar: avs[i] }))] }
export async function apri({ dsf = 1, tel = false, avvisi = false, set = {}, w, h } = {}) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const c = await b.newContext(tel ? { ...(process.env.IPHONE ? { userAgent: devices['iPhone 13'].userAgent } : {}), viewport: { width: w ?? 390, height: h ?? 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: dsf } : { viewport: { width: w ?? 1280, height: h ?? 760 }, deviceScaleFactor: dsf })
  const p = await c.newPage()
  const err = []
  p.on('pageerror', (e) => err.push('PE ' + e.message.slice(0, 300)))
  
  p.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && err.push('CE ' + m.text().slice(0, 400)))
  await p.addInitScript((s) => {
    if (!localStorage.getItem('bisca-negletti:impostazioni-test')) {
      localStorage.setItem('bisca-negletti:impostazioni-test', '1'); localStorage.setItem('bisca-negletti:epoch','2026-12-15'); localStorage.setItem('bisca-negletti:stats-epoch','2026-12-15b')
      localStorage.setItem(s.K, JSON.stringify({ state: { nickname: 'Filippo', animSpeed: 'normale', musicOn: false, lite: false, ...s.set }, version: s.V }))
    }
    // gli avvisi "gira il telefono" starebbero sopra alle foto: si guardano con avvisi.mjs
    if (s.zitti) localStorage.setItem('bisca-negletti:avvisi-schermo', JSON.stringify(['di-lato', 'in-piedi', 'piccolo', 'finestra'].flatMap((a) => s.giochi.map((g) => `${a}:${g}`))))
    localStorage.setItem('bisca-negletti:proposta-guidata', JSON.stringify(s.zitti ? s.giochi : []))
    sessionStorage.setItem('splash', '1'); if (s.ieri) { const D = Date, o = 864e5; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + o) } static now() { return D.now() + o } } }
  }, { ieri: !process.env.OGGI, zitti: !avvisi, giochi: GIOCHI, set, K: 'bisca-negletti:settings', V: 11 })
  return { b, p, err }
}
export async function partita(p, cfg) {
  await p.goto(URL0)
  await p.waitForTimeout(300)
  await p.evaluate((c) => { history.replaceState({ usr: c, key: 'x', idx: 0 }, '', '#/partita') }, { mode: 'bot', mySeat: 0, seed: 7, resume: [], ...cfg })
  await p.reload()
}
