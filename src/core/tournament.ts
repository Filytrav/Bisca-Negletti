import type { GameId, GameResult } from './engine'
import { createRng, shuffle } from './rng'

import { GAME_IDS } from './engine'

/**
 * Giochi del torneo uno contro uno: tutti quelli che si giocano in due.
 * Fuori solo i giochi che richiedono più giocatori (Briscola chiamata, sempre in 5).
 * Quando si aggiunge un gioco, TypeScript obbliga a dargli opzioni e bonus qui sotto
 * (oppure ad aggiungerlo a NOT_IN_TOUR), così il torneo resta sempre aggiornato.
 */
export const NOT_IN_TOUR = ['chiamata'] as const
export type TourGame = Exclude<GameId, (typeof NOT_IN_TOUR)[number]>
export const isTourGame = (g: GameId): g is TourGame => !(NOT_IN_TOUR as readonly string[]).includes(g)
export const TOUR_GAMES = GAME_IDS.filter(isTourGame)

/** opzioni delle singole partite: versioni "da torneo", più corte */
export const TOUR_OPTS: Record<TourGame, Record<string, unknown>> = {
  briscola: {},
  scopa: { target: 11, variant: 'classica' },
  tressette: { target: 11 },
  settemezzo: { giri: 2 },
  dama: {},
  forza4: {},
  dadi: {},
  bugie: {},
  rubamazzo: {},
  navale: {},
  memory: { pairs: 8 },
}

export interface TourMatch {
  game: TourGame
  opts: Record<string, unknown>
}

export interface TourResult {
  /** vincitore (posto 0 o 1), null = pareggio */
  winner: number | null
  scores: number[]
  bonus: boolean
}

export type TourCounts = Record<TourGame, number>

/** conteggi a zero per tutti i giochi, più quelli indicati */
export const tourCounts = (c: Partial<TourCounts> = {}): TourCounts => Object.fromEntries(TOUR_GAMES.map((g) => [g, c[g] ?? 0])) as TourCounts

export const PRESETS: { id: string; name: string; text: string; counts: TourCounts }[] = [
  { id: 'classica', name: 'Classica', text: 'Briscola, Scopa e Tressette', counts: tourCounts({ briscola: 1, scopa: 1, tressette: 1 }) },
  { id: 'bar', name: 'Tutto il bar', text: 'Due Briscole e un po’ di tutto', counts: tourCounts({ briscola: 2, scopa: 1, tressette: 1, dama: 1, forza4: 1, dadi: 1 }) },
  { id: 'giochi', name: 'Sala giochi', text: 'Forza 4, Battaglia navale, Memory e Dadi', counts: tourCounts({ forza4: 1, navale: 1, memory: 1, dadi: 1 }) },
  { id: 'lampo', name: 'Lampo', text: 'Tre Briscole veloci', counts: tourCounts({ briscola: 3 }) },
]

export function buildSequence(counts: TourCounts, shuffled: boolean, seed: number, opts?: Partial<Record<TourGame, Record<string, unknown>>>): TourMatch[] {
  const list = TOUR_GAMES.flatMap((g) => Array.from({ length: counts[g] }, () => ({ game: g, opts: { ...TOUR_OPTS[g], ...(opts?.[g] ?? {}) } })))
  return shuffled ? shuffle(list, createRng(seed ^ 0x70)) : list
}

/** Vittoria schiacciante: +1 punto torneo. */
export function isCrushing(game: GameId, r: GameResult): boolean {
  if (r.winners.length !== 1) return false
  const w = r.winners[0]
  const win = r.teamScores[w]
  const lose = r.teamScores[1 - w]
  if (game === 'briscola') return win >= 91
  if (game === 'scopa') return lose <= 2
  if (game === 'tressette') return lose <= 3
  if (game === 'dama') return win >= 8
  if (game === 'forza4') return win >= 12
  if (game === 'rubamazzo') return lose <= 8
  if (game === 'navale') return lose <= 8
  if (game === 'settemezzo') return win >= 150
  if (game === 'dadi') return win >= 3
  if (game === 'bugie') return win >= 3
  // Memory: almeno tre quarti delle coppie (6 su 8, 9 su 12, 14 su 18)
  if (game === 'memory') return win >= Math.ceil((win + lose) * 0.75)
  return false
}

export const BONUS_TEXT: Record<TourGame, string> = {
  briscola: 'almeno 91 punti',
  scopa: 'avversario fermo a 2 o meno',
  tressette: 'avversario fermo a 3 o meno',
  dama: 'almeno 8 pezzi rimasti',
  forza4: 'quaterna entro 9 gettoni',
  rubamazzo: 'avversario con 8 carte o meno',
  navale: 'avversario a 8 colpi o meno',
  settemezzo: 'almeno 150 fiches',
  dadi: 'vinci con 3 dadi o più',
  bugie: 'vinci senza perdere gettoni',
  memory: 'almeno 3/4 delle coppie (6 su 8)',
}

export function toResult(game: GameId, r: GameResult): TourResult {
  return { winner: r.winners.length === 1 ? r.winners[0] : null, scores: r.teamScores.slice(0, 2), bonus: isCrushing(game, r) }
}

export const matchPoints = (r: TourResult, seat: number) => (r.winner === null ? 1 : r.winner === seat ? 3 + (r.bonus ? 1 : 0) : 0)

export interface Standing {
  points: number[]
  wins: number[]
  /** chi è in testa (null = pari anche agli spareggi) */
  leader: number | null
}

export function standings(results: (TourResult | null | undefined)[]): Standing {
  const points = [0, 0]
  const wins = [0, 0]
  let lastWinner: number | null = null
  for (const r of results) {
    if (!r) continue
    for (const s of [0, 1]) points[s] += matchPoints(r, s)
    if (r.winner !== null) {
      wins[r.winner]++
      lastWinner = r.winner
    }
  }
  const leader = points[0] !== points[1] ? (points[0] > points[1] ? 0 : 1) : wins[0] !== wins[1] ? (wins[0] > wins[1] ? 0 : 1) : lastWinner
  return { points, wins, leader }
}
