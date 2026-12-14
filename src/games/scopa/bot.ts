import type { BotLevel } from '../../core/brand'
import { fullDeck, rankOf, suitOf, type CardId } from '../../core/cards'
import { teamOf } from '../../core/engine'
import { shuffle } from '../../core/rng'
import { scopa, type ScopaMove, type ScopaState } from './engine'

/** valore "strategico" di una carta per i punti di fine smazzata */
function value(c: CardId) {
  if (c === 'D7') return 10
  const r = rankOf(c)
  let v = 0.5
  if (suitOf(c) === 'D') v += 1.5
  if (r === 7) v += 3
  else if (r === 6) v += 1.2
  else if (r === 1) v += 0.8
  return v
}

const tableSum = (t: CardId[]) => t.reduce((s, c) => s + rankOf(c), 0)

/** Euristica: prendi tanto e bene, non lasciare scope facili, non regalare 7 e denari. */
export function scoreMove(s: ScopaState, m: ScopaMove) {
  const lastPlay = s.deck.length === 0 && s.hands.every((h, p) => (p === s.turn ? h.length === 1 : h.length === 0))
  if (m.take.length) {
    const remaining = s.table.filter((c) => !m.take.includes(c))
    let v = value(m.card) + m.take.reduce((t, c) => t + value(c), 0)
    const aceSweep = s.variant === 'assi' && rankOf(m.card) === 1 && !m.take.some((c) => rankOf(c) === 1)
    if (remaining.length === 0 && !lastPlay && !aceSweep) v += 12
    else if (remaining.length && tableSum(remaining) <= 10) v -= 4
    return v
  }
  const after = [...s.table, m.card]
  let v = -value(m.card) * 1.2
  if (tableSum(after) <= 10) v -= 5 // l'avversario può fare scopa
  // tenere in mano i 7 se possibile
  if (rankOf(m.card) === 7) v -= 2
  return v
}

export function heuristicMove(s: ScopaState): ScopaMove {
  const moves = scopa.legalMoves(s)
  return moves.reduce((best, m) => (scoreMove(s, m) > scoreMove(s, best) ? m : best))
}

function determinize(s: ScopaState, me: number, rand: () => number): ScopaState {
  const seen = new Set<CardId>([...s.hands[me], ...s.table, ...s.taken.flat()])
  const pool = shuffle(fullDeck().filter((c) => !seen.has(c)), rand)
  const hands = s.hands.map((h, p) => (p === me ? h.slice() : pool.splice(0, h.length)))
  return { ...s, hands, deck: pool }
}

function monteCarlo(s: ScopaState, samples: number, rand: () => number): ScopaMove {
  const me = s.turn
  const team = teamOf(me, s.n)
  const moves = scopa.legalMoves(s)
  if (moves.length === 1) return moves[0]
  // pre-filtro: le 6 mosse migliori per euristica
  const candidates = moves.sort((a, b) => scoreMove(s, b) - scoreMove(s, a)).slice(0, 6)
  const totals = candidates.map(() => 0)
  for (let i = 0; i < samples; i++) {
    const world = determinize(s, me, rand)
    candidates.forEach((m, k) => {
      let w = scopa.apply(world, m)
      while (w.round === s.round && !w.over) w = scopa.apply(w, heuristicMove(w))
      const gain = w.totals.map((t, j) => t - s.totals[j])
      totals[k] += gain[team] - gain[1 - team]
    })
  }
  let best = 0
  totals.forEach((t, k) => {
    if (t > totals[best]) best = k
  })
  return candidates[best]
}

export function scopaBot(s: ScopaState, level: BotLevel, rand: () => number = Math.random): ScopaMove {
  const moves = scopa.legalMoves(s)
  if (level === 'facile') {
    // prende quando può, altrimenti carta a caso
    const takes = moves.filter((m) => m.take.length)
    const pool = takes.length && rand() < 0.7 ? takes : moves
    return pool[Math.floor(rand() * pool.length)]
  }
  if (level === 'medio') return heuristicMove(s)
  return monteCarlo(s, 24, rand)
}
