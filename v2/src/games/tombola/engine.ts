import type { Engine, GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'

/**
 * Tombola dei Negletti (evento delle feste). Ognuno compra da 1 a 3 cartelle, poi Don Fiches estrae i numeri
 * da 1 a 90. Premi dal piatto: ambo, terno, quaterna, cinquina (su una riga) e tombola (tutta la cartella).
 * I numeri li estrae il giocatore 0 (l'host): la vista manda "draw" da sola, a tempo.
 */
export const CARD_COST = 10
export const MAX_CARDS = 3
export const PRIZES = ['ambo', 'terno', 'quaterna', 'cinquina', 'tombola'] as const
export type Prize = (typeof PRIZES)[number]
/** quota del piatto per ogni premio (in percentuale) */
export const PRIZE_SHARE: Record<Prize, number> = { ambo: 10, terno: 15, quaterna: 20, cinquina: 25, tombola: 30 }
export const PRIZE_NAME: Record<Prize, string> = { ambo: 'Ambo', terno: 'Terno', quaterna: 'Quaterna', cinquina: 'Cinquina', tombola: 'Tombola' }

/** cartella: 27 caselle (3 righe × 9 colonne), 0 = vuota; 5 numeri per riga */
export type Cartella = number[]
export type TMove = { t: 'buy'; n: number } | { t: 'draw' }

export interface PrizeWin {
  prize: Prize
  /** [giocatore, cartella] */
  winners: [number, number][]
  amount: number
  /** numero estratto che l'ha fatto vincere */
  at: number
}

export interface TombolaState {
  n: number
  seed: number
  phase: 'buy' | 'draw'
  turn: number
  cards: Cartella[][]
  bag: number[]
  drawn: number[]
  pot: number
  won: PrizeWin[]
  over: boolean
}

/** Una cartella valida: in ogni riga 5 numeri, la colonna c ha i numeri da 10c a 10c+9 (la prima 1-9, l'ultima 80-90). */
export function makeCartella(rand: () => number): Cartella {
  const cols = Array.from({ length: 9 }, (_, c) => c)
  const rows = [0, 1, 2].map(() => shuffle(cols, rand).slice(0, 5))
  const card: Cartella = Array(27).fill(0)
  for (let c = 0; c < 9; c++) {
    const lo = c === 0 ? 1 : c * 10
    const hi = c === 8 ? 90 : c * 10 + 9
    const inCol = [0, 1, 2].filter((r) => rows[r].includes(c))
    const pool = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i), rand).slice(0, inCol.length).sort((a, b) => a - b)
    inCol.forEach((r, i) => (card[r * 9 + c] = pool[i]))
  }
  return card
}

const rowHits = (card: Cartella, row: number, drawn: Set<number>) => card.slice(row * 9, row * 9 + 9).filter((x) => x && drawn.has(x)).length
/** il premio più alto già fatto da una cartella (0 = niente, 2..5 = riga, 15 = tombola) */
export function bestOf(card: Cartella, drawn: Set<number>): number {
  if (card.every((x) => !x || drawn.has(x))) return 15
  return Math.max(rowHits(card, 0, drawn), rowHits(card, 1, drawn), rowHits(card, 2, drawn))
}
const NEED: Record<Prize, number> = { ambo: 2, terno: 3, quaterna: 4, cinquina: 5, tombola: 15 }

export const nextPrize = (s: Pick<TombolaState, 'won'>): Prize | null => PRIZES[s.won.length] ?? null

function award(s: TombolaState, num: number): TombolaState {
  const drawn = new Set(s.drawn)
  const won = s.won.slice()
  let over = false
  for (;;) {
    const p = PRIZES[won.length]
    if (!p) break
    const winners: [number, number][] = []
    s.cards.forEach((cs, pl) => cs.forEach((c, i) => bestOf(c, drawn) >= NEED[p] && winners.push([pl, i])))
    if (!winners.length) break
    const share = Math.floor((s.pot * PRIZE_SHARE[p]) / 100)
    // la tombola prende anche gli spiccioli rimasti
    const paid = won.reduce((t, w) => t + w.amount * w.winners.length, 0)
    const total = p === 'tombola' ? s.pot - paid : share
    won.push({ prize: p, winners, amount: Math.floor(total / winners.length), at: num })
    if (p === 'tombola') over = true
  }
  return { ...s, won, over: over || s.drawn.length >= 90 }
}

/** fiches nette di ogni giocatore: premi vinti meno le cartelle comprate */
export function netOf(s: Pick<TombolaState, 'n' | 'cards' | 'won'>): number[] {
  const net = Array.from({ length: s.n }, (_, p) => -s.cards[p].length * CARD_COST)
  for (const w of s.won) for (const [p] of w.winners) net[p] += w.amount
  return net
}

export const tombola: Engine<TombolaState, TMove> = {
  id: 'tombola',

  create(seed, numPlayers) {
    const n = Math.min(10, Math.max(2, numPlayers))
    const bag = shuffle(Array.from({ length: 90 }, (_, i) => i + 1), createRng(seed ^ 0x90))
    return { n, seed, phase: 'buy', turn: 0, cards: Array.from({ length: n }, () => []), bag, drawn: [], pot: 0, won: [], over: false }
  },

  current: (s) => (s.phase === 'draw' ? 0 : s.turn),
  numPlayers: (s) => s.n,

  legalMoves(s) {
    if (s.over) return []
    if (s.phase === 'draw') return [{ t: 'draw' }]
    return Array.from({ length: MAX_CARDS }, (_, i) => ({ t: 'buy', n: i + 1 }) as TMove)
  },

  apply(s, m) {
    if (s.over) throw new Error('Partita finita')
    if (m.t === 'buy') {
      if (s.phase !== 'buy' || m.n < 1 || m.n > MAX_CARDS) throw new Error(`Mossa illegale: ${JSON.stringify(m)}`)
      // le cartelle dipendono solo dal seme, dal giocatore e da quante: tutti i telefoni le vedono uguali
      const rand = createRng(s.seed + 7919 * (s.turn + 1))
      const mine = Array.from({ length: m.n }, () => makeCartella(rand))
      const cards = s.cards.map((c, i) => (i === s.turn ? mine : c))
      const pot = s.pot + m.n * CARD_COST
      const turn = s.turn + 1
      return turn >= s.n ? { ...s, cards, pot, turn: 0, phase: 'draw' } : { ...s, cards, pot, turn }
    }
    if (s.phase !== 'draw') throw new Error('Prima si comprano le cartelle')
    const num = s.bag[s.drawn.length]
    return award({ ...s, drawn: [...s.drawn, num] }, num)
  },

  isOver: (s) => s.over,

  result(s): GameResult {
    const net = netOf(s)
    const max = Math.max(...net)
    const winners = net.flatMap((v, i) => (v === max ? [i] : []))
    return { teamScores: net, winners: winners.length === s.n ? [] : winners }
  },
}
