import type { GameId } from './engine'
import { createRng, shuffle } from './rng'

/**
 * Sala dei poteri: prima della partita ognuno sceglie 3 poteri dalla lista del gioco.
 * Le scelte stanno nelle regole della partita (opts.picks, una lista per posto), così i replay e le partite
 * online le ricordano. Senza scelte (partite di prima della v98) valgono i poteri di sempre.
 */
export const PICKS = 3

/** i poteri di sempre, usati quando mancano le scelte */
export const CLASSIC: Partial<Record<GameId, string[]>> = {
  navale: ['radar', 'shield', 'bomb', 'torpedo'],
  forza4: ['block', 'bomb', 'jolly'],
  briscola: ['peek', 'swap', 'double'],
  dama: ['armor', 'swap', 'double'],
  scopa: ['peek', 'magnet', 'gold'],
  dadi: ['peek', 'reroll', 'chute'],
  memory: ['peek', 'swap', 'bis'],
}
/** tutti i poteri di ogni gioco: quelli di sempre e i nuovi */
export const ALL_POWERS: Partial<Record<GameId, string[]>> = {
  navale: [...CLASSIC.navale!, 'move'],
  forza4: [...CLASSIC.forza4!, 'wall', 'under'],
  briscola: [...CLASSIC.briscola!, 'redraw', 'insure'],
  dama: [...CLASSIC.dama!, 'freeze', 'retreat'],
  scopa: [...CLASSIC.scopa!, 'redraw', 'lock'],
  dadi: [...CLASSIC.dadi!, 'nojoker', 'extra'],
  memory: [...CLASSIC.memory!, 'lock', 'third'],
}
/** i poteri che i bot sanno usare: scelgono solo tra questi */
const BOT_POWERS: Partial<Record<GameId, string[]>> = {
  navale: ['shield', 'bomb', 'torpedo', 'move'],
  forza4: ['block', 'bomb', 'jolly', 'under'],
  briscola: ['swap', 'double', 'redraw', 'insure'],
  dama: ['armor', 'double', 'freeze', 'retreat'],
  scopa: ['magnet', 'gold', 'redraw', 'lock'],
  dadi: ['peek', 'reroll', 'chute', 'nojoker', 'extra'],
  memory: ['peek', 'bis', 'lock', 'third'],
}

/** scelta valida: 3 poteri diversi che esistono; quello che manca si completa coi poteri di sempre */
export function cleanPicks(game: GameId, picks: unknown): string[] {
  const all = ALL_POWERS[game] ?? []
  // il database può restituire una lista come oggetto
  const list = Array.isArray(picks) ? picks : picks && typeof picks === 'object' ? Object.values(picks) : []
  const ok = [...new Set(list.filter((x): x is string => typeof x === 'string' && all.includes(x)))]
  return [...new Set([...ok, ...all])].slice(0, PICKS)
}

/** scelte di tutti i posti dalle regole della partita (niente se la partita è nata senza) */
export function picksOf(game: GameId, opts: Record<string, unknown> | undefined, n: number): { picks?: string[][] } {
  const raw = opts?.picks as Record<number, unknown> | undefined
  return opts?.poteri && raw && typeof raw === 'object' ? { picks: Array.from({ length: n }, (_, p) => cleanPicks(game, raw[p])) } : {}
}

/** il giocatore p ha portato questo potere? */
export const hasPower = (game: GameId, s: { picks?: string[][] }, p: number, power: string) => (s.picks ? s.picks[p] : CLASSIC[game]!).includes(power)

/** scelta di un bot: uguale per tutti a parità di partita e posto */
export const botPicks = (game: GameId, seed: number, seat: number) => shuffle((BOT_POWERS[game] ?? []).slice(), createRng(seed * 13 + seat * 101 + 7)).slice(0, PICKS)

const KEY = 'bisca-negletti:poteri-scelti'
type Store = Partial<Record<string, string[]>>
const read = (): Store => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store
  } catch {
    return {}
  }
}
/** la mia ultima scelta per un gioco (guest: chi gioca con me sullo stesso telefono) */
export const myPicks = (game: GameId, guest = false) => cleanPicks(game, read()[guest ? `${game}:2` : game])
export function saveMyPicks(game: GameId, picks: string[], guest = false) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [guest ? `${game}:2` : game]: cleanPicks(game, picks) }))
  } catch {
    /* spazio pieno: pazienza */
  }
}
/** tocco un potere: se ne ho già 3, il nuovo prende il posto di quello scelto per primo */
export const togglePick = (picks: string[], id: string) => (picks.includes(id) ? picks : [...picks, id].slice(-PICKS))

/** le mie scelte per tutti i giochi: si portano nella stanza online */
export const allMyPicks = () => Object.fromEntries((Object.keys(ALL_POWERS) as GameId[]).map((g) => [g, myPicks(g)])) as Partial<Record<GameId, string[]>>

/** scelte di una partita sullo stesso telefono: io, chi gioca con me e i bot */
export const localPicks = (game: GameId, seed: number, seats: { kind: string }[]) => seats.map((s, i) => (s.kind === 'bot' ? botPicks(game, seed, i) : myPicks(game, i > 0)))

/** fuori dalla sala d'attesa solo chi ospita scrive i posti: la scelta gli arriva come voto "P:gioco:a,b,c" */
export const picksCode = (game: GameId, picks: string[]) => `P:${game}:${picks.join(',')}`
export function readPicksCode(v: unknown): { game: GameId; picks: string[] } | null {
  if (typeof v !== 'string') return null
  const [p, game, list] = v.split(':')
  return p === 'P' && list && game in ALL_POWERS ? { game: game as GameId, picks: cleanPicks(game as GameId, list.split(',')) } : null
}
