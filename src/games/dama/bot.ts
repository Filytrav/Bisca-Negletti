import type { BotLevel } from '../../core/brand'
import { applyToBoard, boardMoves, damaCost, legalMovesFor, rc, type Board, type DamaAnyMove, type DamaMove, type DamaState } from './engine'

/** valutazione dal punto di vista del Bianco */
function evaluate(b: Board): number {
  let score = 0
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq]
    if (!p) continue
    const [r, c] = rc(sq)
    const center = c >= 2 && c <= 5 && r >= 2 && r <= 5 ? 6 : 0
    if (p === 1) score += 100 + (7 - r) * 5 + center + (r === 7 ? 8 : 0)
    else if (p === -1) score -= 100 + r * 5 + center + (r === 0 ? 8 : 0)
    else if (p === 2) score += 165 + center
    else score -= 165 + center
  }
  return score
}

interface SearchCtx {
  deadline: number
  nodes: number
  aborted: boolean
}

function negamax(b: Board, turn: 0 | 1, depth: number, alpha: number, beta: number, ctx: SearchCtx): number {
  if ((++ctx.nodes & 1023) === 0 && performance.now() > ctx.deadline) ctx.aborted = true
  if (ctx.aborted) return 0
  const moves = legalMovesFor(b, turn)
  const color = turn === 0 ? 1 : -1
  if (!moves.length) return -100000 - depth
  // le prese non contano nella profondità (evita l'effetto orizzonte)
  if (depth <= 0 && !moves[0].captures.length) return color * evaluate(b)
  moves.sort((x, y) => y.captures.length - x.captures.length)
  let best = -Infinity
  for (const m of moves) {
    const v = -negamax(applyToBoard(b, m, turn), (1 - turn) as 0 | 1, depth - 1, -beta, -alpha, ctx)
    if (v > best) best = v
    if (best > alpha) alpha = best
    if (alpha >= beta) break
  }
  return best
}

function searchRoot(s: DamaState, maxDepth: number, timeMs: number, rand: () => number): DamaMove {
  const moves = boardMoves(s)
  if (moves.length === 1) return moves[0]
  const ctx: SearchCtx = { deadline: performance.now() + timeMs, nodes: 0, aborted: false }
  let bestMove = moves[Math.floor(rand() * moves.length)]
  for (let depth = 1; depth <= maxDepth; depth++) {
    let iterBest: DamaMove | null = null
    let iterScore = -Infinity
    // piccolo rumore per non giocare sempre identico
    const ordered = moves.slice().sort(() => rand() - 0.5)
    for (const m of ordered) {
      const v = -negamax(applyToBoard(s.board, m, s.turn), (1 - s.turn) as 0 | 1, depth - 1, -Infinity, -iterScore, ctx)
      if (ctx.aborted) break
      if (v > iterScore) {
        iterScore = v
        iterBest = m
      }
    }
    if (ctx.aborted) break
    if (iterBest) bestMove = iterBest
  }
  return bestMove
}

/** poteri: corazza al pezzo che sta per essere mangiato, doppio passo quando c'è da mangiare */
function powerMove(s: DamaState, level: BotLevel, rand: () => number): DamaAnyMove | null {
  if (!s.powers || (level === 'facile' && rand() < 0.6)) return null
  const me = s.turn
  const e = s.energy![me]
  const mine = boardMoves(s)
  if (e >= damaCost(s).double && !s.double && mine.length && mine[0].captures.length && rand() < 0.7) return { t: 'double' }
  if (e >= damaCost(s).armor && !s.armor!.some((a) => a.owner === me)) {
    // cosa può mangiare l'avversario se tocca a lui adesso
    const theirs = legalMovesFor(s.board, (1 - me) as 0 | 1)
    if (theirs.length && theirs[0].captures.length) {
      const hit = new Map<number, number>()
      for (const t of theirs) for (const c of t.captures) hit.set(c, (hit.get(c) ?? 0) + Math.abs(s.board[c]))
      const target = [...hit.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
      if (target !== undefined && !mine[0]?.captures.length) return { t: 'armor', sq: target }
    }
  }
  return null
}

export function damaBot(s: DamaState, level: BotLevel, rand: () => number = Math.random): DamaAnyMove {
  const pm = powerMove(s, level, rand)
  if (pm) return pm
  const moves = boardMoves(s)
  if (level === 'facile') return moves[Math.floor(rand() * moves.length)]
  if (level === 'medio') return searchRoot(s, 4, 400, rand)
  return searchRoot(s, 12, 900, rand)
}
