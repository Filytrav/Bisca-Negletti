// L'albero di Natale della pagina /natale, disegnato: node strumenti/albero.mjs → public/art/natale/albero.webp
// Le palline le appende il gioco (ui/Albero.tsx), qui ci sono rami, lucine, vaso e stella. La stella deve stare sopra il 16% dell'altezza.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const { chromium } = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright')
let s = 11
const caso = (a = 0, b = 1) => a + (b - a) * ((s = (s * 16807) % 2147483647) / 2147483647)
const [W, H, X] = [620, 931, 310]
const BORDO = '#122318'

/** un piano di rami: punta in alto, frange che scendono in basso */
function piano(y0, y1, largo, punte, i) {
  const giu = (u) => y1 - Math.abs(u) ** 1.7 * (y1 - y0) * 0.1 + (1 - u * u) * 16
  let d = `M${X} ${y0}`
  // fianco destro a gradini morbidi
  const lato = (v) => { let t = ''; const n = 3; for (let k = 1; k <= n; k++) { const f = k / n, w = largo * f ** 1.12, y = y0 + (giu(1) - y0) * f; t += ` Q${X + v * (w * 0.62)} ${y - (y1 - y0) / n * 0.42} ${X + v * w} ${y}`; if (k < n) t += ` Q${X + v * w * 0.93} ${y + 1} ${X + v * (w * 0.86)} ${y - 3}` } return t }
  d += lato(1)
  for (let k = 0; k < punte; k++) {
    const u0 = 1 - (2 * k) / punte, u1 = 1 - (2 * (k + 1)) / punte, m = (u0 + u1) / 2
    const a = X + u0 * largo, b = X + u1 * largo, c = X + m * largo
    d += ` Q${a - (a - c) * 0.25 + m * 10} ${giu(m) + 26} ${c + m * 12} ${giu(m) + 27 + (k % 2) * 6} Q${c - (c - b) * 0.35} ${giu(m) + 12} ${b} ${k === punte - 1 ? giu(1) : giu(u1) - 4}`
  }
  // fianco sinistro, dal basso alla punta
  const n = 3
  for (let k = n; k >= 1; k--) {
    const f = (k - 1) / n, w = k === 1 ? 0 : largo * f ** 1.12, y = y0 + (giu(1) - y0) * f, w0 = largo * (k / n) ** 1.12
    if (k < n) d += ` Q${X - w0 * 0.93} ${y0 + (giu(1) - y0) * (k / n) + 1} ${X - w0} ${y0 + (giu(1) - y0) * (k / n)}`
    d += ` Q${X - w0 * 0.62} ${y0 + (giu(1) - y0) * (k / n) - (y1 - y0) / n * 0.42} ${k === 1 ? X : X - w * 0.86} ${k === 1 ? y0 : y - 3}`
  }
  d += 'Z'
  let aghi = ''
  for (let k = 0; k < 230; k++) {
    const f = Math.sqrt(caso()), u = caso(-1, 1), x = X + u * largo * f * 0.95, y = y0 + (y1 - y0) * f + 8, l = caso(9, 20), g = Math.PI / 2 - u * 0.75 + caso(-0.25, 0.25)
    const chiaro = f > 0.42 + caso(-0.2, 0.3)
    aghi += `<path d="M${x} ${y}q${Math.cos(g) * l * 0.4 - 1} ${Math.sin(g) * l * 0.5} ${Math.cos(g) * l} ${Math.sin(g) * l}" stroke="${chiaro ? (caso() < 0.35 ? '#8fc06a' : '#5fa35a') : '#17402b'}" stroke-width="${caso(1.8, 3.2)}" opacity="${caso(0.45, 0.9)}"/>`
  }
  return `<g><clipPath id="p${i}"><path d="${d}"/></clipPath><path d="${d}" fill="url(#verde)" stroke="${BORDO}" stroke-width="9" stroke-linejoin="round"/>
    <g clip-path="url(#p${i})"><g fill="none" stroke-linecap="round">${aghi}</g>${i ? `<ellipse cx="${X}" cy="${y0 + 74}" rx="${largo * 0.72}" ry="46" fill="#0b2416" opacity=".62" filter="url(#sfuma)"/>` : ''}
    <path d="${d}" fill="none" stroke="#a9d67c" stroke-width="13" opacity=".28" transform="translate(-6,-7)"/></g></g>`
}
/** il filo dorato con le lucine, tra un piano e l'altro */
function filo(y, w, cala) {
  const p = (t) => [X - w + 2 * w * t, y + Math.sin(t * Math.PI) * cala + (t - 0.5) * 16]
  let luci = ''
  const n = Math.round(w / 21)
  for (let k = 1; k < n; k++) { const [x, q] = p(k / n), c = ['#ffd98a', '#ffb765', '#ffe9b8'][k % 3]; luci += `<circle cx="${x}" cy="${q + 5}" r="13" fill="${c}" opacity=".2" filter="url(#poco)"/><ellipse cx="${x}" cy="${q + 6}" rx="4.4" ry="6" fill="${c}" stroke="#6e4212" stroke-width="1.8"/><circle cx="${x - 1.3}" cy="${q + 4}" r="1.5" fill="#fff8e4"/>` }
  const [a, b] = [p(0), p(1)]
  const d = `M${a} Q${X} ${y + cala * 2} ${b}`
  return `<path d="${d}" fill="none" stroke="#3b230c" stroke-width="6.5"/><path d="${d}" fill="none" stroke="#d9a441" stroke-width="3.4"/>${luci}`
}
const stella = (r, k) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * k : r; return `${X + Math.cos(a) * q},${88 + Math.sin(a) * q}` }).join(' ')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><linearGradient id="verde" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4c8f4e"/><stop offset=".55" stop-color="#2f6b40"/><stop offset="1" stop-color="#1d4a30"/></linearGradient>
<linearGradient id="coccio" x1="0" x2="1"><stop offset="0" stop-color="#d9714b"/><stop offset=".45" stop-color="#b9502f"/><stop offset="1" stop-color="#7a2c18"/></linearGradient>
<linearGradient id="oro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9ab"/><stop offset=".5" stop-color="#f3b844"/><stop offset="1" stop-color="#b8741c"/></linearGradient>
<filter id="sfuma" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="16"/></filter><filter id="poco" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4"/></filter></defs>
<ellipse cx="${X}" cy="868" rx="128" ry="16" fill="#000" opacity=".4" filter="url(#poco)"/>
<path d="M280 660h60l8 100h-76z" fill="#6b4326" stroke="${BORDO}" stroke-width="8"/><path d="M293 690v60M318 680v70" stroke="#4a2b16" stroke-width="5"/>
<path d="M222 762h176l-22 100q-66 14 -132 0z" fill="url(#coccio)" stroke="#2c120a" stroke-width="8" stroke-linejoin="round"/>
<rect x="208" y="740" width="204" height="34" rx="9" fill="url(#coccio)" stroke="#2c120a" stroke-width="8"/><path d="M222 750h120" stroke="#f0a07c" stroke-width="5" stroke-linecap="round" opacity=".7"/>
<path d="M233 800q77 16 154 0" fill="none" stroke="url(#oro)" stroke-width="9"/>
${piano(330, 676, 262, 9, 2)}${filo(604, 184, 26)}${piano(218, 508, 208, 7, 1)}${filo(438, 138, 22)}${piano(134, 334, 142, 5, 0)}${filo(290, 84, 16)}
<polygon points="${stella(62, 0.46)}" fill="url(#oro)" stroke="#5a340c" stroke-width="8" stroke-linejoin="round"/><polygon points="${stella(38, 0.46)}" fill="#ffedb8" opacity=".55"/></svg>`
const b = await chromium.launch()
const p = await b.newPage()
const u = await p.evaluate(async ([svg, W, H]) => {
  const i = new Image()
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await i.decode()
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H })
  c.getContext('2d').drawImage(i, 0, 0)
  return c.toDataURL('image/webp', 0.9)
}, [svg, W, H])
writeFileSync(new URL('../public/art/natale/albero.webp', import.meta.url), Buffer.from(u.split(',')[1], 'base64'))
await b.close()
