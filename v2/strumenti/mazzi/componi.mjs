// node strumenti/mazzi/componi.mjs saloon [cartella di pezzi diversa] [cartella d'arrivo] : compone le 40 carte italiane e le 53 francesi di un mazzo e scrive
// i due fogli in public/v2/carte (serve Playwright). Servono solo assi, figure, jolly: i numeri si fanno ripetendo il seme.
// Un mazzo nuovo: una cartella coi suoi pezzi qui accanto, una voce in STILI, una in src/core/mazzi.ts.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const QUI = fileURLToPath(new URL('.', import.meta.url))
const { chromium } = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright')

/** velluto e oro: il fondo e le cornici di tutti i mazzi che ci sono adesso, cambiano le figure */
const VELLUTO = {
  fondo: ['#7d1c30', '#4f0e1d', '#2a0610'],
  oro: ['#fff0bd', '#e9b552', '#9a6320'],
  targa: ['#4a0c1a', '#24050d'],
  scritte: '#ffe2a0',
  /** colore del segno sotto al numero */
  semi: { C: '#ff7a66', D: '#ffcb52', S: '#a4d2f2', B: '#6fcf8e', h: '#ff5a4d', d: '#ffb53d', c: '#58c487', s: '#8fc4ee' },
}
const STILI = { saloon: VELLUTO, bar: VELLUTO, voi: VELLUTO }
const [nome = 'saloon', pezzi = QUI + nome, arrivo = QUI + '../../public/v2/carte'] = process.argv.slice(2)
const st = STILI[nome]
const W = 320, H = 512
const file = (f) => `data:image/webp;base64,${readFileSync(f).toString('base64')}`
const misura = (f) => execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;[print(*Image.open(f).size) for f in sys.argv[1:]]', ...f]).toString().trim().split('\n').map((x) => x.split(' ').map(Number))

const IT = ['C', 'D', 'S', 'B'], FR = ['h', 'd', 'c', 's']
const NOMI = ['C', 'D', 'S', 'B'].flatMap((s) => [1, 8, 9, 10].map((n) => s + n)).concat(FR.flatMap((s) => ['J', 'Q', 'K'].map((r) => `${r}-${s}`)), 'jolly', ...FR.filter((s) => existsSync(`${pezzi}/${s}.webp`)))
const P = {}
{
  const f = NOMI.map((n) => `${pezzi}/${n}.webp`), m = misura(f)
  NOMI.forEach((n, i) => (P[n] = { url: file(f[i]), w: m[i][0], h: m[i][1] }))
}

/* ---- semi francesi disegnati: smalto colorato, bordo d'oro, contorno nero. Centrati in 0,0, alti circa 100 ---- */
const FORMA = {
  h: 'M0 46 C-14 30 -48 8 -48 -18 C-48 -38 -33 -48 -20 -48 C-9 -48 -2 -41 0 -32 C2 -41 9 -48 20 -48 C33 -48 48 -38 48 -18 C48 8 14 30 0 46 Z',
  d: 'M0 -52 C9 -32 22 -14 38 0 C22 14 9 32 0 52 C-9 32 -22 14 -38 0 C-22 -14 -9 -32 0 -52 Z',
  s: 'M0 -50 C12 -30 46 -12 46 14 C46 31 33 38 22 36 C14 35 8 30 5 24 C6 36 11 44 19 50 H-19 C-11 44 -6 36 -5 24 C-8 30 -14 35 -22 36 C-33 38 -46 31 -46 14 C-46 -12 -12 -30 0 -50 Z',
  c: 'M0 -50 C14 -50 24 -40 24 -27 C24 -19 20 -13 15 -8 C19 -11 24 -12 28 -12 C40 -12 49 -2 49 10 C49 23 39 32 27 32 C17 32 9 27 5 20 C6 34 11 44 19 50 H-19 C-11 44 -6 34 -5 20 C-9 27 -17 32 -27 32 C-39 32 -49 23 -49 10 C-49 -2 -40 -12 -28 -12 C-24 -12 -19 -11 -15 -8 C-20 -13 -24 -19 -24 -27 C-24 -40 -14 -50 0 -50 Z',
}
const SMALTO = { h: ['#ff6a58', '#d3241f', '#7c0c10'], d: ['#ffd36a', '#ee8d1c', '#9a4808'], c: ['#5fce8b', '#1f8a52', '#0b4527'], s: ['#a9d6f5', '#3f82bd', '#173f68'] }
const defsSemi = FR.map((s) => `<linearGradient id="sm-${s}" x1="0" y1="0" x2=".5" y2="1">${SMALTO[s].map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`).join('')}</linearGradient><clipPath id="cf-${s}"><path d="${FORMA[s]}"/></clipPath>`).join('')
const semeFr = (s, grande) => `<g stroke-linejoin="round"><path d="${FORMA[s]}" fill="#1a0508" stroke="#1a0508" stroke-width="17"/><path d="${FORMA[s]}" fill="url(#oro)" stroke="url(#oro)" stroke-width="10"/><path d="${FORMA[s]}" fill="url(#sm-${s})" stroke="#1a0508" stroke-width="2.6"/>
<g clip-path="url(#cf-${s})"><path d="${FORMA[s]}" fill="none" stroke="${SMALTO[s][0]}" stroke-width="7" opacity=".55" transform="translate(3 4)"/><path d="${FORMA[s]}" fill="none" stroke="${SMALTO[s][2]}" stroke-width="12" opacity=".55" transform="translate(-4 -5)"/></g>
${grande ? `<g transform="scale(.6)" opacity=".85"><path d="${FORMA[s]}" fill="none" stroke="url(#oro)" stroke-width="3"/></g>` : ''}
<path d="${{ h: 'M-36 -20 C-35 -32 -28 -37 -20 -38', d: 'M-23 -4 C-14 -13 -7 -22 -3 -32', s: 'M-34 12 C-33 -2 -20 -11 -9 -24', c: 'M-14 -28 C-13 -36 -7 -40 0 -40' }[s]}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/></g>`

const img = (p, cx, cy, w, h) => { const k = Math.min(w / p.w, h / p.h); return `<image href="#" data-p="${p.n}" x="${cx - (p.w * k) / 2}" y="${cy - (p.h * k) / 2}" width="${p.w * k}" height="${p.h * k}"/>` }
for (const n in P) P[n].n = n
/** un seme al suo posto: italiano (l'immagine dell'asso rimpicciolita) o francese */
const segno = (s, x, y, h, giu) => IT.includes(s)
  // il bastone rimpicciolito sarebbe un filo scuro: si ingrossa e si schiarisce
  ? `<g transform="translate(${x} ${y}) ${s === 'B' ? 'rotate(8) scale(1.08 1)' : s === 'S' ? 'scale(1.12 1)' : ''}" ${s === 'B' ? 'filter="url(#chiaro)"' : ''}>${img(P[s + 1], 0, 0, h, h)}</g>`
  : P[s] ? `<g transform="translate(${x} ${y}) rotate(${giu ? 180 : 0})">${img(P[s], 0, 0, h, h)}</g>`
  : `<g transform="translate(${x} ${y}) scale(${h / 112}) rotate(${giu ? 180 : 0})">${semeFr(s, h > 150)}</g>`

const cornice = () => `<rect width="${W}" height="${H}" fill="url(#fondo)"/><rect width="${W}" height="${H}" fill="url(#rombi)"/>
<rect x="11" y="11" width="298" height="490" rx="20" fill="none" stroke="#1a0508" stroke-width="7" opacity=".5"/><rect x="11" y="11" width="298" height="490" rx="20" fill="none" stroke="url(#oro)" stroke-width="5"/><rect x="18.5" y="18.5" width="283" height="475" rx="14" fill="none" stroke="url(#oro)" stroke-width="1.6" opacity=".75"/>`
const scritta = (t, x, y, g, ex = '') => `<text x="${x}" y="${y}" font-size="${g}" text-anchor="middle" font-family="L" fill="${st.scritte}" stroke="#1a0508" stroke-width="${g / 7}" paint-order="stroke" stroke-linejoin="round" ${ex}>${t}</text>`
/** numero e seme: solo in alto a sinistra. Sotto Filippo non li vuole, la carta si riconosce già dalla figura */
const numero = (t) => scritta(t, 50, 72, t === '10' ? 50 : 56, t === '10' ? 'textLength="50" lengthAdjust="spacingAndGlyphs"' : '')
const angolo = (t, s) => `${numero(t)}<g transform="translate(50 105) scale(${IT.includes(s) ? 0.86 : 0.36})"><path d="${PICCOLI[s] ?? FORMA[s]}" fill-rule="evenodd" fill="${st.semi[s]}" stroke="#1a0508" stroke-width="${IT.includes(s) ? 6 : 14}" paint-order="stroke" stroke-linejoin="round"/></g>`

const SX = 112, DX = 208, CX = 160
const POSTI = {
  2: [[CX, 160], [CX, 352]],
  3: [[CX, 116], [CX, 256], [CX, 396]],
  4: [[SX, 156], [DX, 156], [SX, 356], [DX, 356]],
  5: [[SX, 136], [DX, 136], [CX, 256], [SX, 376], [DX, 376]],
  6: [[SX, 122], [DX, 122], [SX, 256], [DX, 256], [SX, 390], [DX, 390]],
  7: [[SX, 112], [DX, 112], [CX, 184], [SX, 256], [DX, 256], [SX, 400], [DX, 400]],
  8: [[SX, 112], [DX, 112], [CX, 184], [SX, 256], [DX, 256], [CX, 328], [SX, 400], [DX, 400]],
  9: [[SX, 100], [DX, 100], [SX, 204], [DX, 204], [CX, 256], [SX, 308], [DX, 308], [SX, 412], [DX, 412]],
  10: [[SX, 100], [DX, 100], [CX, 152], [SX, 204], [DX, 204], [SX, 308], [DX, 308], [CX, 360], [SX, 412], [DX, 412]],
}
/** il settebello come sulle carte vere: due, una, due e due sotto. Più raccolto degli altri sette, così sta centrato sopra alla targa */
const SETTEBELLO = [[SX, 130], [DX, 130], [CX, 194], [SX, 258], [DX, 258], [SX, 350], [DX, 350]]
/** quanto è grande il seme: dipende da quanti ce ne stanno */
const ALTO = { C: { 2: 158, 3: 126, 4: 100, 5: 96, 6: 96, 7: 96 }, D: { 2: 142, 3: 116, 4: 88, 5: 86, 6: 86, 7: 76 }, fr: { 2: 116, 3: 108, 4: 90, 5: 86, 6: 84, 7: 72, 8: 72, 9: 64, 10: 62 } }
/** spade e bastoni sono lunghi: si dispongono in file, senza mai toccare i numeri agli angoli */
const SETTE = [[118, 122], [202, 122], [84, 256], [160, 256], [236, 256], [118, 390], [202, 390]]
const LUNGHI = {
  2: [290, [[102, 256], [218, 256]]], 3: [232, [[96, 296], [160, 216], [224, 296]]], 4: [198, [[116, 150], [204, 150], [116, 362], [204, 362]]],
  5: [160, [[112, 134], [208, 134], [160, 256], [112, 378], [208, 378]]], 6: [186, [[112, 154], [172, 154], [232, 154], [88, 358], [148, 358], [208, 358]]], 7: [134, SETTE],
}
/** i semi italiani piccoli, sotto al numero: disegno semplice e un colore per ciascuno, così si riconoscono al volo */
const PICCOLI = {
  C: 'M-20 -22 H20 C20 -4 14 4 4 6 V14 C10 15 14 18 14 23 H-14 C-14 18 -10 15 -4 14 V6 C-14 4 -20 -4 -20 -22 Z',
  D: 'M0 -21 A21 21 0 1 1 0 21 A21 21 0 1 1 0 -21 Z M0 -11 L-11 0 L0 11 L11 0 Z',
  S: 'M0 -30 L7 -20 V6 H17 V13 H5 V25 H-5 V13 H-17 V6 H-7 V-20 Z',
  B: 'M9 -29 C17 -27 20 -19 17 -11 L15 -5 L20 -1 L16 5 L10 4 L-3 27 C-6 31 -15 27 -13 21 L-3 -20 C-1 -27 3 -31 9 -29 Z',
}
const nomeFig = { 8: 'FANTE', 9: 'CAVALLO', 10: 'RE', J: 'FANTE', Q: 'DONNA', K: 'RE' }
const fascia = (t, larga = 0) => {
  const w = larga || 74 + t.length * 15
  return `<path d="M${CX - w / 2} 446 h${w} l12 17 l-12 17 h-${w} l-12 -17 Z" fill="url(#targa)" stroke="url(#oro)" stroke-width="3" stroke-linejoin="round"/>${scritta(t, CX, 471, 23, 'letter-spacing="2"')}`
}
function figura(p, t, s, n) {
  // la figura sta sotto agli indici in alto; in basso la taglia la fascia dorata, così non galleggia
  const k = Math.min(284 / p.w, 350 / p.h), h = p.h * k
  return `${cornice()}<ellipse cx="160" cy="430" rx="128" ry="34" fill="#12030a" opacity=".45"/><g clip-path="url(#dentro)">${img(p, CX, 472 - h / 2, 284, 350)}<rect x="19" y="400" width="282" height="94" fill="url(#buio)"/></g>${angolo(t, s)}${fascia(n, 132)}`
}
const carta = (corpo) => `<svg class="k" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${corpo}</svg>`
function italiana(s, n) {
  const t = n === 1 ? 'A' : String(n)
  if (n >= 8) return carta(figura(P[s + n], t, s, nomeFig[n]))
  if (n === 1) return carta(`${cornice()}<circle cx="160" cy="256" r="150" fill="url(#raggio)"/>${img(P[s + 1], CX, 256, s === 'C' ? 190 : 216, s === 'D' ? 216 : 372)}${angolo(t, s)}`)
  const [alto, dove] = LUNGHI[n] && 'SB'.includes(s) ? LUNGHI[n] : [ALTO[s][n], s === 'C' && n === 7 ? SETTE : s === 'D' && n === 7 ? SETTEBELLO : POSTI[n]]
  const posti = dove.map(([x, y]) => segno(s, x, y, s === 'S' && n === 6 ? 156 : alto)).join('')
  return carta(`${cornice()}${posti}${angolo(t, s)}${s === 'D' && n === 7 ? fascia('SETTEBELLO', 158) : ''}`)
}
function francese(s, r) {
  if (/[JQK]/.test(r)) return carta(figura(P[`${r}-${s}`], r, s, nomeFig[r]))
  if (r === 'A') return carta(`${cornice()}<circle cx="160" cy="256" r="150" fill="url(#raggio)"/>${segno(s, CX, 256, 210)}${angolo(r, s)}`)
  return carta(`${cornice()}${POSTI[r].map(([x, y]) => segno(s, x, y, ALTO.fr[r], y > 256)).join('')}${angolo(r, s)}`)
}
const jolly = () => carta(`${cornice()}<circle cx="160" cy="230" r="170" fill="url(#raggio)"/><g clip-path="url(#dentro)">${img(P.jolly, CX, 466 - 200, 276, 400)}<rect x="19" y="400" width="282" height="94" fill="url(#buio)"/></g>${fascia('JOLLY', 148)}`)

const grad = (id, c, x) => `<${x} id="${id}"`
const defs = `<svg width="0" height="0" style="position:absolute"><defs>
${grad('fondo', 0, 'radialGradient')} cx=".5" cy=".42" r=".75">${st.fondo.map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`).join('')}</radialGradient>
<linearGradient id="oro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${st.oro[0]}"/><stop offset=".28" stop-color="${st.oro[1]}"/><stop offset=".52" stop-color="${st.oro[2]}"/><stop offset=".74" stop-color="${st.oro[1]}"/><stop offset="1" stop-color="${st.oro[0]}"/></linearGradient>
<linearGradient id="targa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${st.targa[0]}"/><stop offset="1" stop-color="${st.targa[1]}"/></linearGradient>
<linearGradient id="buio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${st.fondo[2]}" stop-opacity="0"/><stop offset=".75" stop-color="${st.fondo[2]}"/></linearGradient>
<radialGradient id="raggio"><stop offset="0" stop-color="${st.oro[1]}" stop-opacity=".2"/><stop offset="1" stop-color="${st.oro[1]}" stop-opacity="0"/></radialGradient>
<pattern id="rombi" width="26" height="40" patternUnits="userSpaceOnUse"><path d="M13 0 L26 20 L13 40 L0 20 Z" fill="none" stroke="${st.oro[1]}" stroke-opacity=".09" stroke-width="1.2"/></pattern>
<filter id="chiaro" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="gamma" exponent=".72" amplitude="1.08"/><feFuncG type="gamma" exponent=".74" amplitude="1.05"/><feFuncB type="gamma" exponent=".8"/></feComponentTransfer></filter><clipPath id="dentro"><rect x="19" y="19" width="282" height="474" rx="14"/></clipPath>${defsSemi}</defs></svg>`
const foglio = (id, carte) => `<div id="${id}" class="f">${carte.join('')}</div>`
const L = readFileSync(QUI + '../../node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2').toString('base64')
const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:L;src:url(data:font/woff2;base64,${L})}body{margin:0;background:${st.fondo[2]}}.f{display:grid;grid-template-columns:repeat(8,${W}px);width:${8 * W}px}.k{display:block}</style>${defs}
${foglio('it', IT.flatMap((s) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => italiana(s, n))))}
${foglio('fr', [...FR.flatMap((s) => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].map((r) => francese(s, r))), jolly()])}`

const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 2600, height: 1000 } })
await p.setContent(html)
await p.evaluate(async (u) => { for (const i of document.querySelectorAll('image')) i.setAttribute('href', u[i.dataset.p]); await document.fonts.ready; await Promise.all(Object.values(u).map((s) => Object.assign(new Image(), { src: s }).decode())) }, Object.fromEntries(Object.values(P).map((x) => [x.n, x.url])))
await p.waitForTimeout(500)
mkdirSync(arrivo, { recursive: true })
for (const id of ['it', 'fr']) {
  writeFileSync(`/tmp/${nome}-${id}.png`, await p.locator('#' + id).screenshot())
  execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],quality=86,method=4)', `/tmp/${nome}-${id}.png`, `${arrivo}/${nome}-${id}.webp`])
}
await b.close()
