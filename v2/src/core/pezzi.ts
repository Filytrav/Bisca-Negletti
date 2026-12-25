import { useSettings } from './settings'

/**
 * Pedine della Dama e gettoni di Forza 4. Nella Sera da bar sono d'avorio e di bachelite rossa, negli altri temi restano
 * ciano e magenta. Il primo della coppia è sempre chi muove per primo.
 */
const BAR = { nomi: ['Avorio', 'Rosso'], colori: ['#f0deb4', '#d2452f'], lati: ['#c9a874', '#7a1c12'] }
const NEON = { nomi: ['Ciano', 'Magenta'], colori: ['#3ff0ff', '#ff2bd6'], lati: ['#24507e', '#4b2a6e'] }
export const pezziDi = (tema: string) => (tema === 'bar' ? BAR : NEON)
export const usePezzi = () => pezziDi(useSettings((s) => s.theme))

/** la faccia del gettone da bar: due cerchi incisi e la N; la dama ha la corona */
export function disegnaPezzo(g: CanvasRenderingContext2D, lato: number, chi: 0 | 1, dama: boolean) {
  const k = lato / 256
  const [fondo, bordo, segno] = chi ? ['#b0301f', '#ffc765', '#ffd98a'] : ['#f0deb4', '#a8713f', '#7d4120']
  g.save()
  g.scale(k, k)
  const luce = g.createRadialGradient(100, 90, 10, 128, 128, 128)
  luce.addColorStop(0, chi ? '#c8432f' : '#faeecb')
  luce.addColorStop(1, chi ? '#96241a' : '#dfc794')
  g.fillStyle = fondo
  g.beginPath()
  g.arc(128, 128, 127, 0, 7)
  g.fill()
  g.fillStyle = luce
  g.fill()
  // tacche sul bordo, come sui gettoni veri
  g.strokeStyle = bordo
  g.lineWidth = 15
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    g.beginPath()
    g.arc(128, 128, 119, a - 0.085, a + 0.085)
    g.stroke()
  }
  g.lineWidth = 9
  g.beginPath()
  g.arc(128, 128, 99, 0, 7)
  g.stroke()
  g.lineWidth = 3.5
  g.beginPath()
  g.arc(128, 128, 86, 0, 7)
  g.stroke()
  g.fillStyle = segno
  if (dama) {
    g.beginPath()
    g.moveTo(74, 168)
    for (const [x, y] of [[62, 92], [98, 128], [128, 74], [158, 128], [194, 92], [182, 168]]) g.lineTo(x, y)
    g.closePath()
    g.fill()
    g.fillRect(74, 176, 108, 13)
    for (const [x, y] of [[62, 88], [128, 70], [194, 88]]) {
      g.beginPath()
      g.arc(x, y, 9, 0, 7)
      g.fill()
    }
  } else {
    // la N disegnata a mano: non dipende dal carattere, che potrebbe non essere ancora arrivato
    g.beginPath()
    g.moveTo(88, 176)
    for (const [x, y] of [[88, 82], [116, 82], [144, 132], [144, 82], [170, 82], [170, 176], [142, 176], [114, 126], [114, 176]]) g.lineTo(x, y)
    g.closePath()
    g.fill()
  }
  g.restore()
}
const fatti = new Map<string, string>()
/** la stessa faccia come immagine, per le pagine */
export function figuraPezzo(tema: string, chi: 0 | 1, dama: boolean) {
  if (tema !== 'bar') return `${import.meta.env.BASE_URL}pieces/${dama ? 'dama' : 'pedina'}-${chi ? 'magenta' : 'ciano'}.webp`
  const k = `${chi}${dama}`
  let u = fatti.get(k)
  if (!u) {
    const c = document.createElement('canvas')
    c.width = c.height = 160
    disegnaPezzo(c.getContext('2d')!, 160, chi, dama)
    fatti.set(k, (u = c.toDataURL()))
  }
  return u
}
