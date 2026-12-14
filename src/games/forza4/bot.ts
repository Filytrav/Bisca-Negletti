import type { BotLevel } from '../../core/brand'
import { at, COLS, dropRow, forza4, lineThrough, ROWS, type Forza4State } from './engine'

const ORDER = [3, 2, 4, 1, 5, 0, 6]

/** valuta tutte le finestre da 4 dal punto di vista di `me` (1 o 2) */
function evaluate(b: number[], me: number): number {
  const op = 3 - me
  let score = 0
  for (let r = 0; r < ROWS; r++) if (b[at(r, 3)] === me) score += 4
  else if (b[at(r, 3)] === op) score -= 4
  const win = (cells: number[]) => {
    let m = 0
    let o = 0
    for (const x of cells) {
      if (b[x] === me) m++
      else if (b[x] === op) o++
    }
    if (m && o) return 0
    if (m === 3) return 6
    if (m === 2) return 2
    if (o === 3) return -7
    if (o === 2) return -2
    return 0
  }
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (c + 3 < COLS) score += win([0, 1, 2, 3].map((k) => at(r, c + k)))
      if (r + 3 < ROWS) score += win([0, 1, 2, 3].map((k) => at(r + k, c)))
      if (r + 3 < ROWS && c + 3 < COLS) score += win([0, 1, 2, 3].map((k) => at(r + k, c + k)))
      if (r + 3 < ROWS && c - 3 >= 0) score += win([0, 1, 2, 3].map((k) => at(r + k, c - k)))
    }
  return score
}

interface Ctx {
  deadline: number
  nodes: number
  aborted: boolean
}

function negamax(b: number[], who: number, depth: number, alpha: number, beta: number, ctx: Ctx, filled: number): number {
  if ((++ctx.nodes & 1023) === 0 && performance.now() > ctx.deadline) ctx.aborted = true
  if (ctx.aborted) return 0
  if (filled === COLS * ROWS) return 0
  if (depth === 0) return evaluate(b, who)
  let best = -Infinity
  for (const c of ORDER) {
    const r = dropRow(b, c)
    if (r < 0) continue
    b[at(r, c)] = who
    const v = lineThrough(b, r, c) ? 10000 + depth : -negamax(b, 3 - who, depth - 1, -beta, -alpha, ctx, filled + 1)
    b[at(r, c)] = 0
    if (v > best) best = v
    if (best > alpha) alpha = best
    if (alpha >= beta) break
  }
  return best
}

function search(s: Forza4State, maxDepth: number, timeMs: number, rand: () => number): number {
  const moves = forza4.legalMoves(s)
  const me = s.turn + 1
  const ctx: Ctx = { deadline: performance.now() + timeMs, nodes: 0, aborted: false }
  const b = s.board.slice()
  // un po' di varietà: a parità di valore vince la colonna che viene prima, e l'ordine viene mescolato appena
  // (niente rumore sul punteggio: con l'alfa-beta falserebbe i limiti e il bot non vedrebbe le minacce)
  const ordered = ORDER.filter((c) => moves.includes(c))
  for (let i = 0; i + 1 < ordered.length; i++) if (rand() < 0.3) [ordered[i], ordered[i + 1]] = [ordered[i + 1], ordered[i]]
  let bestMove = ordered[0]
  for (let depth = 1; depth <= maxDepth; depth++) {
    let iterBest = -1
    let iterScore = -Infinity
    for (const c of ordered) {
      const r = dropRow(b, c)
      b[at(r, c)] = me
      const v = (lineThrough(b, r, c) ? 10000 + depth : -negamax(b, 3 - me, depth - 1, -Infinity, -iterScore, ctx, s.moveCount + 1))
      b[at(r, c)] = 0
      if (ctx.aborted) break
      if (v > iterScore) {
        iterScore = v
        iterBest = c
      }
    }
    if (ctx.aborted) break
    if (iterBest >= 0) bestMove = iterBest
    if (iterScore > 9000) break
  }
  return bestMove
}

/** mossa che vince subito (per `who`), altrimenti -1 */
function winningMove(s: Forza4State, who: number) {
  const b = s.board.slice()
  for (const c of forza4.legalMoves(s)) {
    const r = dropRow(b, c)
    b[at(r, c)] = who
    const ok = lineThrough(b, r, c)
    b[at(r, c)] = 0
    if (ok) return c
  }
  return -1
}

export function forza4Bot(s: Forza4State, level: BotLevel, rand: () => number = Math.random): number {
  const moves = forza4.legalMoves(s)
  if (level === 'facile') {
    // Zio Lag vede le quaterne solo ogni tanto
    const win = winningMove(s, s.turn + 1)
    if (win >= 0 && rand() < 0.7) return win
    const block = winningMove(s, 2 - s.turn)
    if (block >= 0 && rand() < 0.5) return block
    const central = moves.filter((c) => c >= 1 && c <= 5)
    const pool = central.length && rand() < 0.6 ? central : moves
    return pool[Math.floor(rand() * pool.length)]
  }
  if (level === 'medio') return search(s, 4, 300, rand)
  return search(s, 14, 900, rand)
}
