// node strumenti/atlanti.mjs : rifà public/v2/carte/*.webp (serve Playwright; dopo ogni cambio ai disegni delle carte)
import { createServer } from 'vite'
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright')) }
const s = await createServer({ server: { port: 5199 }, base: '/', logLevel: 'error' })
await s.listen()
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 2600, height: 1000 } })
await p.goto('http://localhost:5199/strumenti/atlanti.html')
await p.waitForSelector('#retri img')
await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => {}))]))
await p.waitForTimeout(1500)
mkdirSync('public/v2/carte', { recursive: true })
for (const id of ['pop-full', 'pop-frame', 'retro-full', 'retro-frame', 'bar', 'francese', 'francese-bar', 'retri']) {
  writeFileSync(`/tmp/${id}.png`, await p.locator('#' + id).screenshot())
  execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],quality=86,method=4)', `/tmp/${id}.png`, `public/v2/carte/${id}.webp`])
}
await b.close()
await s.close()
