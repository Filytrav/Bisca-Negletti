import { coverUrl, TABLES_LARGHE } from '../core/art'
import { BRAND, GAME_NAMES } from '../core/brand'
import { cella, COLONNE, righe } from '../core/fogli'
import { mazzoDi } from '../core/mazzi'
import { esitoDi, meritoDi, type Disegno, type Scena } from '../core/foto'
import { disegnaPezzo } from '../core/pezzi'
import type { Replay } from '../core/replays'
import { useSettings } from '../core/settings'
import { ORO } from '../core/tinta'

const W = 1080
const H = 1350
const DISPLAY = '"Lilita One", system-ui, sans-serif'
const SANS = '"Rubik Variable", Rubik, system-ui, sans-serif'
const CREMA = '#fff0d2'
type G = CanvasRenderingContext2D

export const caricaImmagine = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => ok(null)
    i.src = src
  })

/** scrive una riga, rimpicciolendo (e poi tagliando) se non ci sta */
export function riga(c: G, text: string, x: number, y: number, max: number, size: number, font: string) {
  let px = size
  const set = () => (c.font = `${px}px ${font}`)
  set()
  while (px > size * 0.65 && c.measureText(text).width > max) {
    px -= 2
    set()
  }
  let t = text
  while (t.length > 1 && c.measureText(t).width > max) t = `${t.slice(0, -2).trimEnd()}…`
  c.fillText(t, x, y)
}

function ombra(c: G, sfoca: number, giu: number, a = 0.55) {
  c.shadowColor = `rgba(0,0,0,${a})`
  c.shadowBlur = sfoca
  c.shadowOffsetY = giu
}
const senzaOmbra = (c: G) => ombra(c, 0, 0, 0)

function carta(c: G, fogli: { it: HTMLImageElement | null; fr: HTMLImageElement | null }, f: string, x: number, y: number, w: number, gradi: number) {
  const { fr, i } = cella(f)
  const foglio = fr ? fogli.fr : fogli.it
  const h = w * 1.6
  c.save()
  c.translate(x, y)
  c.rotate((gradi * Math.PI) / 180)
  c.beginPath()
  c.roundRect(-w / 2, -h / 2, w, h, w * 0.085)
  ombra(c, 26, 12)
  c.fillStyle = '#17100b'
  c.fill()
  senzaOmbra(c)
  c.clip()
  if (foglio) {
    const cw = foglio.width / COLONNE, ch = foglio.height / righe(fr)
    c.drawImage(foglio, (i % COLONNE) * cw + 1, Math.floor(i / COLONNE) * ch + 1, cw - 2, ch - 2, -w / 2, -h / 2, w, h)
  }
  c.restore()
}

/** carte a ventaglio, centrate */
function ventaglio(c: G, fogli: Parameters<typeof carta>[1], carte: string[], x: number, y: number, w: number, largo: number) {
  const n = carte.length
  const passo = n > 1 ? Math.min(w * 1.04, (largo - w) / (n - 1)) : 0
  const piega = Math.min(5, 14 / n)
  carte.forEach((f, i) => {
    const k = i - (n - 1) / 2
    carta(c, fogli, f, x + k * passo, y + Math.abs(k) ** 1.6 * 7, w, k * piega)
  })
}

const PALLINI: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }

/** i giochi senza carte: il tavolo com'era, in un quadrato di lato 500 centrato in x, y */
function tavolo(c: G, d: Disegno, x: number, y: number) {
  c.save()
  c.translate(x, y)
  if (d.t === 'dama' || d.t === 'navale') c.scale(0.9, 0.9)
  if (d.t === 'forza4') {
    const p = 78, w = p * 7 + 24, h = p * 6 + 24
    ombra(c, 30, 14)
    c.fillStyle = '#6d3417'
    c.beginPath()
    c.roundRect(-w / 2, -h / 2, w, h, 20)
    c.fill()
    senzaOmbra(c)
    c.strokeStyle = '#a8713f'
    c.lineWidth = 5
    c.stroke()
    d.board.forEach((v, i) => {
      const cx = ((i % 7) - 3) * p, cy = (Math.floor(i / 7) - 2.5) * p
      c.fillStyle = '#1b0f08'
      c.beginPath()
      c.arc(cx, cy, p * 0.42, 0, 7)
      c.fill()
      if (v !== 1 && v !== 2) return
      c.save()
      c.translate(cx - p * 0.4, cy - p * 0.4)
      disegnaPezzo(c, p * 0.8, v === 1 ? 0 : 1, false)
      c.restore()
      if (d.fila.includes(i)) {
        c.strokeStyle = '#fff3c4'
        c.lineWidth = 7
        c.beginPath()
        c.arc(cx, cy, p * 0.43, 0, 7)
        c.stroke()
      }
    })
  } else if (d.t === 'dama') {
    const p = 64, posto = (sq: number) => {
      const r = Math.floor(sq / 8), k = sq % 8
      return d.gira ? [(7 - k - 3.5) * p, (7 - r - 3.5) * p] : [(k - 3.5) * p, (r - 3.5) * p]
    }
    ombra(c, 30, 14)
    c.fillStyle = '#4a2412'
    c.beginPath()
    c.roundRect(-p * 4 - 16, -p * 4 - 16, p * 8 + 32, p * 8 + 32, 12)
    c.fill()
    senzaOmbra(c)
    for (let sq = 0; sq < 64; sq++) {
      const [cx, cy] = posto(sq)
      c.fillStyle = (Math.floor(sq / 8) + sq) % 2 ? '#7a4525' : '#d9b07a'
      c.fillRect(cx - p / 2, cy - p / 2, p, p)
      const v = d.board[sq]
      if (!v) continue
      c.save()
      c.translate(cx - p * 0.42, cy - p * 0.42)
      disegnaPezzo(c, p * 0.84, v > 0 ? 0 : 1, Math.abs(v) === 2)
      c.restore()
    }
    if (d.via.length > 1) {
      c.strokeStyle = '#ffd98a'
      c.lineWidth = 9
      c.lineJoin = c.lineCap = 'round'
      ombra(c, 8, 2, 0.9)
      c.beginPath()
      d.via.forEach((sq, i) => c[i ? 'lineTo' : 'moveTo'](...(posto(sq) as [number, number])))
      c.stroke()
      const [ax, ay] = posto(d.via.at(-1)!)
      c.beginPath()
      c.arc(ax, ay, p * 0.3, 0, 7)
      c.stroke()
    }
  } else if (d.t === 'navale') {
    const p = 51, posto = (q: number) => [((q % 10) - 4.5) * p, (Math.floor(q / 10) - 4.5) * p]
    ombra(c, 30, 14)
    c.fillStyle = '#1d4f58'
    c.beginPath()
    c.roundRect(-p * 5 - 10, -p * 5 - 10, p * 10 + 20, p * 10 + 20, 12)
    c.fill()
    senzaOmbra(c)
    c.strokeStyle = 'rgba(214,240,235,.28)'
    c.lineWidth = 2
    for (let i = 0; i <= 10; i++) {
      c.beginPath()
      c.moveTo((i - 5) * p, -5 * p)
      c.lineTo((i - 5) * p, 5 * p)
      c.moveTo(-5 * p, (i - 5) * p)
      c.lineTo(5 * p, (i - 5) * p)
      c.stroke()
    }
    c.lineCap = 'round'
    for (const nave of d.navi) {
      const [a, b] = [posto(nave[0]), posto(nave.at(-1)!)]
      for (const [col, l] of [['#24150c', p * 0.72], ['#c9b08a', p * 0.6]] as const) {
        c.strokeStyle = col
        c.lineWidth = l
        c.beginPath()
        c.moveTo(a[0], a[1])
        c.lineTo(b[0], b[1])
        c.stroke()
      }
    }
    for (const t of d.colpi) {
      const [cx, cy] = posto(t.cell)
      c.fillStyle = t.hit ? '#d8432a' : 'rgba(240,250,248,.75)'
      c.beginPath()
      c.arc(cx, cy, t.hit ? p * 0.24 : p * 0.11, 0, 7)
      c.fill()
    }
  } else if (d.t === 'dadi') {
    const n = d.dadi.length, col = n > 20 ? 8 : n > 10 ? 6 : 5, p = Math.min(120, 760 / col), l = p * 0.8, rig = Math.ceil(n / col)
    d.dadi.forEach((v, i) => {
      const r = Math.floor(i / col), inRiga = r === rig - 1 ? n - r * col : col
      const buono = v === d.vale || (d.jolly && v === 1)
      c.save()
      c.translate(((i % col) - (inRiga - 1) / 2) * p, (r - (rig - 1) / 2) * p)
      c.rotate((((i * 37) % 13) - 6) * 0.02)
      c.globalAlpha = buono ? 1 : 0.42
      ombra(c, 14, 7)
      c.fillStyle = '#f6e9cb'
      c.beginPath()
      c.roundRect(-l / 2, -l / 2, l, l, l * 0.2)
      c.fill()
      senzaOmbra(c)
      if (buono) {
        c.strokeStyle = ORO
        c.lineWidth = 6
        c.stroke()
      }
      c.fillStyle = v === 1 ? '#c4321f' : '#2b1a10'
      for (const [dx, dy] of PALLINI[v]) {
        c.beginPath()
        c.arc(dx * l * 0.25, dy * l * 0.25, l * (v === 1 ? 0.13 : 0.09), 0, 7)
        c.fill()
      }
      c.restore()
    })
  } else {
    const p = 88, h = 116, w = p * 9
    ombra(c, 30, 14)
    c.fillStyle = '#f6e9cb'
    c.beginPath()
    c.roundRect(-w / 2 - 16, -h * 1.5 - 16, w + 32, h * 3 + 32, 14)
    c.fill()
    senzaOmbra(c)
    c.textAlign = 'center'
    d.cartella.forEach((v, i) => {
      const cx = ((i % 9) - 4) * p, cy = (Math.floor(i / 9) - 1) * h
      c.strokeStyle = '#b98a55'
      c.lineWidth = 2
      c.strokeRect(cx - p / 2, cy - h / 2, p, h)
      if (!v) return
      if (d.usciti.includes(v)) {
        c.fillStyle = '#d8432a'
        c.beginPath()
        c.arc(cx, cy, p * 0.42, 0, 7)
        c.fill()
        c.fillStyle = CREMA
      } else c.fillStyle = '#3a2414'
      c.font = `46px ${DISPLAY}`
      c.fillText(String(v), cx, cy + 16)
    })
  }
  c.restore()
}

/** La foto da mandare agli amici: chi ha giocato seduto al bancone, la sua mano sul tavolo e com'è andata. */
export async function disegnaFoto(r: Replay, s: Scena): Promise<HTMLCanvasElement> {
  const imp = useSettings.getState()
  const base = import.meta.env.BASE_URL
  const io = r.seats[r.mySeat]
  const id = (io.avatar ?? '').split('~')[0]
  const { fogli } = mazzoDi(imp.mazzo)
  const [, sfondo, busto, panno, it, fr] = await Promise.all([
    Promise.all([document.fonts.load('60px "Lilita One"'), document.fonts.load('40px "Rubik Variable"')]).catch(() => {}),
    caricaImmagine(coverUrl(r.game)),
    id ? caricaImmagine(`${base}v2/busti/${id}.webp`) : null,
    caricaImmagine(`${base}art/tables/${imp.table && TABLES_LARGHE[imp.table] ? TABLES_LARGHE[imp.table] : 'bar-wide'}.webp`),
    s.carte?.some((x) => !cella(x).fr) ? caricaImmagine(base + fogli.it) : null,
    [...(s.carte ?? []), ...(s.altre?.carte ?? [])].some((x) => cella(x).fr) ? caricaImmagine(base + fogli.fr) : null,
  ])
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d')!

  // il bar dietro: la copertina del gioco, sfocata rimpicciolendola e ingrandendola
  c.fillStyle = '#2e1c13'
  c.fillRect(0, 0, W, H)
  if (sfondo) {
    const p = document.createElement('canvas')
    p.width = 64
    p.height = Math.round((64 * sfondo.height) / sfondo.width)
    p.getContext('2d')!.drawImage(sfondo, 0, 0, p.width, p.height)
    c.imageSmoothingQuality = 'high'
    const h = 860, w = (h * p.width) / p.height
    c.drawImage(p, (W - w) / 2, 0, w, h)
  }
  const buio = c.createLinearGradient(0, 0, 0, 860)
  buio.addColorStop(0, 'rgba(18,10,5,.86)')
  buio.addColorStop(0.55, 'rgba(18,10,5,.35)')
  buio.addColorStop(1, 'rgba(18,10,5,.6)')
  c.fillStyle = buio
  c.fillRect(0, 0, W, 860)

  // chi ha fatto il colpo, dietro al tavolo
  if (busto) {
    const l = 430
    ombra(c, 40, 10, 0.7)
    c.drawImage(busto, (W - l) / 2, 262, l, l)
    senzaOmbra(c)
  }

  // il tavolo: bordo di legno e il tappeto scelto
  const T = 640
  ombra(c, 50, -8, 0.7)
  c.fillStyle = '#5b2c12'
  c.beginPath()
  c.roundRect(-40, T, W + 80, H, 60)
  c.fill()
  senzaOmbra(c)
  c.fillStyle = '#8d4c21'
  c.beginPath()
  c.roundRect(-30, T + 6, W + 60, 14, 7)
  c.fill()
  c.save()
  c.beginPath()
  c.roundRect(26, T + 38, W - 52, 520, 34)
  c.clip()
  c.fillStyle = '#17512f'
  c.fillRect(0, T, W, 600)
  if (panno) c.drawImage(panno, panno.width * 0.1, panno.height * 0.12, panno.width * 0.8, panno.height * 0.76, 26, T + 38, W - 52, 520)
  const luce = c.createRadialGradient(W / 2, T + 270, 60, W / 2, T + 270, 620)
  luce.addColorStop(0, 'rgba(255,225,160,.16)')
  luce.addColorStop(1, 'rgba(0,0,0,.5)')
  c.fillStyle = luce
  c.fillRect(0, T, W, 600)
  c.restore()

  const Y = T + 298
  if (s.disegno) tavolo(c, s.disegno, W / 2, Y)
  else if (s.altre) {
    ventaglio(c, { it, fr }, s.altre.carte, 255, Y + 14, 150, 390)
    ventaglio(c, { it, fr }, s.carte ?? [], 720, Y, 232, 620)
    c.textAlign = 'center'
    c.fillStyle = CREMA
    ombra(c, 8, 2, 0.9)
    riga(c, s.altre.nome, 255, Y - 140, 360, 34, SANS)
    senzaOmbra(c)
  } else ventaglio(c, { it, fr }, s.carte ?? [], W / 2, Y, 262, W - 130)

  // le scritte: il colpo in alto, com'è andata in basso
  c.textAlign = 'center'
  c.fillStyle = '#5a2a0c'
  riga(c, s.titolo, W / 2, 150, W - 110, 104, DISPLAY)
  c.fillStyle = CREMA
  riga(c, s.titolo, W / 2, 143, W - 110, 104, DISPLAY)
  c.fillStyle = ORO
  ombra(c, 8, 2, 0.9)
  riga(c, s.testo, W / 2, 212, W - 130, 44, SANS)
  senzaOmbra(c)

  c.textAlign = 'left'
  c.fillStyle = CREMA
  riga(c, io.name, 58, 1262, 470, 52, DISPLAY)
  c.fillStyle = '#e7cfa9'
  riga(c, meritoDi(r) ?? esitoDi(r), 58, 1308, 600, 32, SANS)
  c.textAlign = 'right'
  c.fillStyle = ORO
  riga(c, BRAND.siteName, W - 58, 1262, 430, 36, DISPLAY)
  c.fillStyle = '#e7cfa9'
  riga(c, `${GAME_NAMES[r.game].classic}, ${new Date(r.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}`, W - 58, 1308, 400, 30, SANS)
  return cv
}

export const inBlob = (cv: HTMLCanvasElement, tipo: 'image/jpeg' | 'image/png' = 'image/jpeg') => new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('immagine vuota'))), tipo, 0.9))

/** Apre la condivisione del telefono con l'immagine; dove non c'è, la scarica. */
export async function condividiFile(blob: Blob, nome: string, titolo: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const file = new File([blob], nome, { type: blob.type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: titolo })
      return 'shared'
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled'
      // condivisione negata dal browser: si scarica
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'saved'
}
