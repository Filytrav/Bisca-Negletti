import { nomeDi, type Chi } from './dialoghi'
import { todayKey } from './daily'
import type { GameId } from './engine'
import { MOMENTS, type MomentKind } from './moments'

/** I conti di un mese, su un dispositivo. Stanno nelle statistiche (core/stats.ts), così si sommano tra telefono e computer. */
export interface Mese {
  /** partite per gioco */
  g: Partial<Record<GameId, number>>
  /** vinte */
  v: number
  /** vittorie di fila adesso, e la serie più lunga del mese */
  s: number
  f: number
  /** chi mi ha battuto e quante volte: "bot-medio" o "n:Nome" */
  b: Record<string, number>
  /** il mio colpo più bello */
  c?: { k: MomentKind; v: number; g: GameId }
}
export type Mesi = Record<string, Mese>
export const meseKey = (d = new Date()) => todayKey(d).slice(0, 7)
export const mesePrima = (m: string) => {
  const [a, n] = m.split('-').map(Number)
  return n === 1 ? `${a - 1}-12` : `${a}-${String(n - 1).padStart(2, '0')}`
}
export const nomeMese = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('it-IT', { month: 'long', timeZone: 'UTC' })
/** si tengono questo mese e i due prima: la pagina parla solo dell'ultimo finito e di quello in corso */
const QUANTI = 3

export interface PartitaDelMese {
  game: GameId
  esito: 'win' | 'lose' | 'draw'
  /** chi mi ha battuto, se ho perso */
  da: string[]
  colpo?: { k: MomentKind; v: number } | null
}
const peso = (c: Mese['c']) => (c ? MOMENTS[c.k]?.weight(c.v) ?? 0 : 0)
const meglio = (a: Mese['c'], b: Mese['c']) => (peso(b) > peso(a) ? b : a)

export function segnaNelMese(mesi: Mesi = {}, p: PartitaDelMese, d = new Date()): Mesi {
  const k = meseKey(d), m = mesi[k] ?? { g: {}, v: 0, s: 0, f: 0, b: {} }
  const s = p.esito === 'win' ? m.s + 1 : p.esito === 'lose' ? 0 : m.s
  const b = { ...m.b }
  if (p.esito === 'lose') for (const chi of new Set(p.da)) b[chi] = (b[chi] ?? 0) + 1
  const c = meglio(m.c, p.colpo ? { ...p.colpo, g: p.game } : undefined)
  const nuovo: Mese = { g: { ...m.g, [p.game]: (m.g[p.game] ?? 0) + 1 }, v: m.v + (p.esito === 'win' ? 1 : 0), s, f: Math.max(m.f, s), b, ...(c ? { c } : {}) }
  return Object.fromEntries(Object.entries({ ...mesi, [k]: nuovo }).sort(([x], [y]) => y.localeCompare(x)).slice(0, QUANTI))
}

/** i dispositivi insieme: le partite si sommano, della serie vale la più lunga */
export function unisciMesi(l: Mesi[]): Mesi {
  const fuori: Mesi = {}
  const somma = (a: Record<string, number>, b: Record<string, number> = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, (a[k] ?? 0) + (b[k] ?? 0)]))
  for (const mesi of l)
    for (const [k, m] of Object.entries(mesi)) {
      const o = fuori[k]
      const c = meglio(o?.c, m.c)
      fuori[k] = o ? { g: somma(o.g as Record<string, number>, m.g as Record<string, number>), v: o.v + m.v, s: Math.max(o.s, m.s), f: Math.max(o.f, m.f), b: somma(o.b, m.b), ...(c ? { c } : {}) } : m
    }
  return fuori
}

const primo = <K extends string>(r: Partial<Record<K, number>>) => (Object.entries(r) as [K, number][]).sort((a, b) => b[1] - a[1])[0]
/** quello che si legge sulla pagina e nella foto */
export function riassunto(m: Mese) {
  const gioco = primo(m.g), nera = primo(m.b)
  return {
    partite: Object.values(m.g).reduce((a, b) => a + b, 0), vinte: m.v, fila: m.f,
    gioco: gioco && { g: gioco[0] as GameId, n: gioco[1] },
    // una sconfitta sola non fa una bestia nera
    nera: nera && nera[1] > 1 ? { chi: nera[0], nome: nera[0].startsWith('n:') ? nera[0].slice(2) : nomeDi(nera[0].replace('bot-', '') as Chi), n: nera[1] } : undefined,
    colpo: m.c && MOMENTS[m.c.k] ? { ...m.c, titolo: MOMENTS[m.c.k].title, testo: MOMENTS[m.c.k].text(m.c.v) } : undefined,
  }
}

/* il primo del mese la pagina si fa vedere nel menu, finché non la si apre (o per una settimana) */
const VISTO = 'bisca-negletti:mese-visto'
export function daVedere(mesi: Mesi | undefined, d = new Date()): string | null {
  const k = mesePrima(meseKey(d))
  if (!mesi?.[k] || Number(todayKey(d).slice(8)) > 7) return null
  try {
    return localStorage.getItem(VISTO) === k ? null : k
  } catch {
    return null
  }
}
export function segnaVisto(k: string) {
  try {
    localStorage.setItem(VISTO, k)
  } catch { /* resta nel menu qualche giorno */ }
}
