import type { Engine, GameResult } from '../../core/engine'
import { fullDeck, rankOf, type CardId } from '../../core/cards'
import { createRng, shuffle } from '../../core/rng'

/**
 * Memory dei Negletti: coppie di carte del nostro mazzo coperte sul tavolo.
 * A turno si girano due carte: se sono uguali si prendono e si rigioca, altrimenti si ricoprono e tocca al prossimo.
 * Vince chi ha più coppie. Opzione pairs: 8, 12 o 18 coppie.
 */
export interface MemoryState {
  n: number
  cards: CardId[]
  /** chi ha preso la carta (null = ancora sul tavolo) */
  taken: (number | null)[]
  /** carta girata in attesa della seconda */
  open: number | null
  /** carte già viste scoperte almeno una volta (per i bot e per l'animazione) */
  seen: boolean[]
  turn: number
  scores: number[]
  /** ultima coppia girata */
  last: { a: number; b: number; match: boolean; by: number } | null
  moveCount: number
}

export type MemoryMove = number

export const PAIR_OPTIONS = [8, 12, 18] as const

export const memory: Engine<MemoryState, MemoryMove> = {
  id: 'memory',
  create(seed, n, opts) {
    const pairs = Number(opts?.pairs ?? 12)
    const rand = createRng(seed)
    // figure e assi prima (sono le più belle), poi il resto
    const fancy = (c: CardId) => (rankOf(c) >= 8 || rankOf(c) === 1 ? 1 : 0)
    const pick = shuffle(fullDeck(), rand)
      .sort((a, b) => fancy(b) - fancy(a))
      .slice(0, pairs)
    const cards = shuffle([...pick, ...pick], rand)
    return { n, cards, taken: cards.map(() => null), open: null, seen: cards.map(() => false), turn: Number(opts?.first ?? 0) % n, scores: Array(n).fill(0), last: null, moveCount: 0 }
  },
  current: (s) => s.turn,
  legalMoves: (s) => s.cards.flatMap((_, i) => (s.taken[i] === null && i !== s.open ? [i] : [])),
  apply(s, i) {
    if (s.taken[i] !== null || i === s.open || i < 0 || i >= s.cards.length) throw new Error('Carta non valida')
    const seen = s.seen.slice()
    seen[i] = true
    if (s.open === null) return { ...s, open: i, seen, moveCount: s.moveCount + 1 }
    const a = s.open
    const match = s.cards[a] === s.cards[i]
    const taken = s.taken.slice()
    const scores = s.scores.slice()
    if (match) {
      taken[a] = s.turn
      taken[i] = s.turn
      scores[s.turn]++
    }
    return { ...s, open: null, seen, taken, scores, last: { a, b: i, match, by: s.turn }, turn: match ? s.turn : (s.turn + 1) % s.n, moveCount: s.moveCount + 1 }
  },
  isOver: (s) => s.taken.every((t) => t !== null),
  result(s): GameResult {
    const best = Math.max(...s.scores)
    const winners = s.scores.flatMap((v, i) => (v === best ? [i] : []))
    return { teamScores: s.scores.slice(), winners: winners.length === s.n ? [] : winners }
  },
  numPlayers: (s) => s.n,
}
