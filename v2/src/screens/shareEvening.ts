import { BRAND } from '../core/brand'
import { ORO, tinta } from '../core/tinta'
import { coverUrl } from '../core/art'
import type { bestMoments } from '../core/moments'
import { MOMENTS } from '../core/moments'

interface Evening {
  title: string
  headline: string
  moments: ReturnType<typeof bestMoments>
  names: string[]
  wins: number[]
}

const W = 1080
const PAD = 70

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => ok(null)
    i.src = src
  })

/** scrive una riga, rimpicciolendo (e poi tagliando) se non ci sta */
function line(c: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, font: string) {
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

/** Riepilogo della serata in un'immagine da chat. */
export async function drawEvening({ title, headline, moments, names, wins }: Evening): Promise<HTMLCanvasElement> {
  await document.fonts.load('60px "Lilita One"').catch(() => {})
  const covers = await Promise.all(moments.map((m) => loadImage(coverUrl(m.game))))
  const order = names.map((_, i) => i).sort((a, b) => wins[b] - wins[a])
  const rowsTop = 330 + order.length * 74
  const momentsTop = rowsTop + (moments.length ? 130 : 20)
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = momentsTop + moments.length * 170 + 110
  const c = cv.getContext('2d')!
  const DISPLAY = '"Lilita One", system-ui, sans-serif'
  const SANS = '"Rubik Variable", Rubik, system-ui, sans-serif'

  const bg = c.createLinearGradient(0, 0, 0, cv.height)
  bg.addColorStop(0, '#4b3022')
  bg.addColorStop(0.4, '#2e1c13')
  bg.addColorStop(1, '#1d120b')
  c.fillStyle = bg
  c.fillRect(0, 0, W, cv.height)
  // venature del legno e cornice d'ottone con le quattro viti
  c.fillStyle = 'rgba(0,0,0,0.1)'
  for (let y = 0; y < cv.height; y += 17) c.fillRect(0, y + ((y * 7) % 5), W, 2)
  c.strokeStyle = '#a8713f'
  c.lineWidth = 10
  c.strokeRect(20, 20, W - 40, cv.height - 40)
  c.strokeStyle = ORO
  c.lineWidth = 2
  c.strokeRect(34, 34, W - 68, cv.height - 68)
  for (const [x, y] of [[52, 52], [W - 52, 52], [52, cv.height - 52], [W - 52, cv.height - 52]]) {
    c.fillStyle = '#d9a441'
    c.beginPath()
    c.arc(x, y, 9, 0, 7)
    c.fill()
    c.fillStyle = '#6f4b17'
    c.fillRect(x - 7, y - 1.5, 14, 3)
  }

  c.textAlign = 'center'
  c.fillStyle = '#5a2a0c'
  line(c, title, W / 2, 155, W - PAD * 2, 76, DISPLAY)
  c.fillStyle = '#fff0d2'
  line(c, title, W / 2, 150, W - PAD * 2, 76, DISPLAY)
  c.fillStyle = ORO
  line(c, headline, W / 2, 225, W - PAD * 2, 42, SANS)

  order.forEach((i, k) => {
    const y = 330 + k * 74
    c.textAlign = 'left'
    c.fillStyle = k === 0 && wins[i] > 0 ? ORO : '#f8ecd9'
    line(c, names[i], PAD + 20, y, 660, 44, SANS)
    c.textAlign = 'right'
    line(c, `${wins[i]} ${wins[i] === 1 ? 'vinto' : 'vinti'}`, W - PAD - 20, y, 220, 44, DISPLAY)
  })

  if (moments.length) {
    c.textAlign = 'center'
    c.fillStyle = tinta('mio')
    line(c, 'Momenti della serata', W / 2, rowsTop + 60, W - PAD * 2, 50, DISPLAY)
  }
  moments.forEach((m, k) => {
    const y = momentsTop + k * 170
    c.fillStyle = 'rgba(255,209,102,0.08)'
    c.fillRect(PAD, y, W - PAD * 2, 150)
    const img = covers[k]
    if (img) c.drawImage(img, PAD + 15, y + 15, 160, 120)
    c.textAlign = 'left'
    c.fillStyle = ORO
    line(c, MOMENTS[m.k].title, PAD + 200, y + 65, W - PAD * 2 - 220, 44, DISPLAY)
    c.fillStyle = '#f8ecd9'
    line(c, `${m.s.map((s) => names[s]).join(' e ')}: ${MOMENTS[m.k].text(m.v)}`, PAD + 200, y + 115, W - PAD * 2 - 220, 34, SANS)
  })
  c.textAlign = 'center'
  c.fillStyle = '#c4a98c'
  line(c, BRAND.siteName, W / 2, cv.height - 55, W - PAD * 2, 34, DISPLAY)
  return cv
}

/** Apre la condivisione del telefono con l'immagine; dove non c'è, la scarica. */
export async function shareEvening(e: Evening): Promise<'shared' | 'saved' | 'cancelled'> {
  const cv = await drawEvening(e)
  const blob = await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('immagine vuota'))), 'image/png'))
  const file = new File([blob], 'serata-negletti.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: e.title })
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
