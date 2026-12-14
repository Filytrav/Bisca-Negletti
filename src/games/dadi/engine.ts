import type { Engine, GameResult } from '../../core/engine'
import { createRng } from '../../core/rng'

/**
 * Dadi bugiardi (Perudo semplificato). 2–6 giocatori, 5 dadi a testa, gli 1 sono jolly.
 * A turno si alza la puntata ("ci sono almeno Q dadi di valore V sul tavolo") oppure si dà del bugiardo
 * a chi ha puntato prima. Si scoprono i bicchieri: chi ha torto perde un dado. Resta in gioco l'ultimo con dadi.
 */
export const START_DICE = 5

export interface Bid {
  q: number
  v: number
  by: number
}

export type DadiMove = { t: 'bid'; q: number; v: number } | { t: 'call' }

export interface DadiReveal {
  bid: Bid
  caller: number
  /** dadi che valgono per la puntata (V e jolly) */
  count: number
  loser: number
  dice: number[][]
}

export interface DadiState {
  n: number
  seed: number
  round: number
  count: number[]
  dice: number[][]
  turn: number
  bid: Bid | null
  /** puntate del giro in corso, per lo storico a schermo */
  bids: Bid[]
  last: DadiReveal | null
  out: number[]
  over: boolean
  winner: number | null
  moveCount: number
}

export const roll = (seed: number, round: number, count: number[]) => {
  const rand = createRng(seed * 31 + round * 7919 + 1)
  return count.map((c) => Array.from({ length: c }, () => 1 + Math.floor(rand() * 6)).sort((a, b) => a - b))
}

export const totalDice = (s: DadiState) => s.count.reduce((a, b) => a + b, 0)
export const matches = (dice: number[], v: number) => dice.filter((d) => d === v || d === 1).length

export const nextAlive = (s: { count: number[]; n: number }, from: number) => {
  for (let k = 1; k <= s.n; k++) {
    const p = (from + k) % s.n
    if (s.count[p] > 0) return p
  }
  return from
}

export const validRaise = (bid: Bid | null, q: number, v: number, total: number) =>
  v >= 2 && v <= 6 && q >= 1 && q <= total && (!bid || q > bid.q || (q === bid.q && v > bid.v))

export const dadi: Engine<DadiState, DadiMove> = {
  id: 'dadi',
  create(seed, n, opts) {
    const count = Array(n).fill(START_DICE)
    return { n, seed, round: 0, count, dice: roll(seed, 0, count), turn: opts?.first !== undefined ? Number(opts.first) : seed % n, bid: null, bids: [], last: null, out: [], over: false, winner: null, moveCount: 0 }
  },
  current: (s) => s.turn,
  numPlayers: (s) => s.n,
  legalMoves(s) {
    if (s.over) return []
    const total = totalDice(s)
    const moves: DadiMove[] = []
    for (let q = s.bid ? s.bid.q : 1; q <= total; q++) for (let v = 2; v <= 6; v++) if (validRaise(s.bid, q, v, total)) moves.push({ t: 'bid', q, v })
    if (s.bid) moves.push({ t: 'call' })
    return moves
  },
  apply(s, m) {
    if (s.over) throw new Error('Partita finita')
    if (m.t === 'bid') {
      if (!validRaise(s.bid, m.q, m.v, totalDice(s))) throw new Error('Puntata non valida')
      const bid = { q: m.q, v: m.v, by: s.turn }
      return { ...s, bid, bids: [...s.bids, bid], turn: nextAlive(s, s.turn), moveCount: s.moveCount + 1 }
    }
    if (!s.bid) throw new Error('Niente da contestare')
    const found = s.dice.reduce((t, d) => t + matches(d, s.bid!.v), 0)
    const loser = found >= s.bid.q ? s.turn : s.bid.by
    const count = s.count.slice()
    count[loser]--
    const out = count[loser] === 0 ? [...s.out, loser] : s.out
    const last: DadiReveal = { bid: s.bid, caller: s.turn, count: found, loser, dice: s.dice }
    const alive = count.filter((c) => c > 0).length
    if (alive <= 1) {
      const winner = count.findIndex((c) => c > 0)
      return { ...s, count, out, last, bid: null, bids: [], over: true, winner, moveCount: s.moveCount + 1 }
    }
    const round = s.round + 1
    const turn = count[loser] > 0 ? loser : nextAlive({ count, n: s.n }, loser)
    return { ...s, count, out, last, round, dice: roll(s.seed, round, count), bid: null, bids: [], turn, moveCount: s.moveCount + 1 }
  },
  isOver: (s) => s.over,
  result(s): GameResult {
    // punteggio = dadi rimasti (solo il vincitore ne ha)
    return { teamScores: s.count.slice(), winners: s.winner === null ? [] : [s.winner] }
  },
}
