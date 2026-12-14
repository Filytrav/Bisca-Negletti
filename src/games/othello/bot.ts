import type { BotLevel } from '../../core/brand'
import { count, flipsFor, movesFor, othello, SIZE, type OthelloState } from './engine'

// valore delle caselle: angoli d'oro, caselle accanto agli angoli pericolose
const W = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120,
]

function evaluate(b: number[], who: 0 | 1) {
  const me = who + 1
  let v = 0
  for (let i = 0; i < 64; i++) if (b[i]) v += b[i] === me ? W[i] : -W[i]
  const mob = movesFor(b, who).length - movesFor(b, (1 - who) as 0 | 1).length
  const [a, c] = count(b)
  const empties = 64 - a - c
  const disc = (who === 0 ? a - c : c - a) * (empties < 12 ? 6 : 0)
  return v + mob * 6 + disc
}

function play(b: number[], cell: number, who: 0 | 1) {
  const n = b.slice()
  n[cell] = who + 1
  for (const f of flipsFor(b, cell, who)) n[f] = who + 1
  return n
}

function negamax(b: number[], who: 0 | 1, depth: number, alpha: number, beta: number, deadline: number): number {
  const moves = movesFor(b, who)
  const other = (1 - who) as 0 | 1
  if (!moves.length) {
    if (!movesFor(b, other).length) {
      const [a, c] = count(b)
      const d = who === 0 ? a - c : c - a
      return d * 1000
    }
    return -negamax(b, other, depth, -beta, -alpha, deadline)
  }
  if (depth === 0 || performance.now() > deadline) return evaluate(b, who)
  moves.sort((x, y) => W[y] - W[x])
  let best = -Infinity
  for (const m of moves) {
    const v = -negamax(play(b, m, who), other, depth - 1, -beta, -alpha, deadline)
    if (v > best) best = v
    if (best > alpha) alpha = best
    if (alpha >= beta) break
  }
  return best
}

export function othelloBot(s: OthelloState, level: BotLevel, rand: () => number = Math.random): number {
  const moves = othello.legalMoves(s)
  if (level === 'facile') {
    // Zio Lag: preferisce le mosse che girano tante pedine, a volte a caso
    if (rand() < 0.4) return moves[Math.floor(rand() * moves.length)]
    return moves.reduce((a, b) => (flipsFor(s.board, b, s.turn).length > flipsFor(s.board, a, s.turn).length ? b : a))
  }
  const depth = level === 'medio' ? 2 : 6
  const deadline = performance.now() + (level === 'medio' ? 300 : 900)
  let best = moves[0]
  let bv = -Infinity
  const ordered = moves.slice().sort((x, y) => W[y] - W[x])
  for (const m of ordered) {
    const v = -negamax(play(s.board, m, s.turn), (1 - s.turn) as 0 | 1, depth - 1, -Infinity, -bv, deadline) + rand() * 0.001
    if (v > bv) {
      bv = v
      best = m
    }
  }
  return best
}

export const _size = SIZE
