import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { hasPower } from '../../core/picks'
import { pickByStyle } from '../style'
import { applyToBoard, boardMoves, damaCost, legalMovesFor, rc, retreatTo, type Board, type DamaAnyMove, type DamaMove, type DamaPower, type DamaState } from './engine'

/** che cosa conta per ognuno dei due: quanto avanzare e quanto tenere la riga di casa */
interface Style {
  push: [number, number]
  home: [number, number]
}
const PLAIN: Style = { push: [5, 5], home: [8, 8] }

function styleOf(me: 0 | 1, level: BotLevel, mood?: BotMood): Style {
  if (!mood) return PLAIN
  const w = MOOD_WEIGHT[level]
  const st: Style = { push: [5, 5], home: [8, 8] }
  // il prudente tiene la riga di casa e avanza piano, lo spericolato corre a fare dama
  st.push[me] += mood === 'prudente' ? -4 * w : 6 * w
  st.home[me] += mood === 'prudente' ? 22 * w : -8 * w
  return st
}

/** valutazione dal punto di vista del Bianco */
function evaluate(b: Board, { push, home }: Style): number {
  let score = 0
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq]
    if (!p) continue
    const [r, c] = rc(sq)
    const center = c >= 2 && c <= 5 && r >= 2 && r <= 5 ? 6 : 0
    if (p === 1) score += 100 + (7 - r) * push[0] + center + (r === 7 ? home[0] : 0)
    else if (p === -1) score -= 100 + r * push[1] + center + (r === 0 ? home[1] : 0)
    else if (p === 2) score += 165 + center
    else score -= 165 + center
  }
  return score
}

interface SearchCtx {
  deadline: number
  nodes: number
  aborted: boolean
  style: Style
}

function negamax(b: Board, turn: 0 | 1, depth: number, alpha: number, beta: number, ctx: SearchCtx, frozen = -1): number {
  if ((++ctx.nodes & 1023) === 0 && performance.now() > ctx.deadline) ctx.aborted = true
  if (ctx.aborted) return 0
  let moves = legalMovesFor(b, turn, undefined, frozen)
  if (!moves.length && frozen >= 0) moves = legalMovesFor(b, turn)
  const color = turn === 0 ? 1 : -1
  if (!moves.length) return -100000 - depth
  // le prese non contano nella profondità (evita l'effetto orizzonte)
  if (depth <= 0 && !moves[0].captures.length) return color * evaluate(b, ctx.style)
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

function searchRoot(s: DamaState, maxDepth: number, timeMs: number, rand: () => number, style: Style): DamaMove {
  const moves = boardMoves(s)
  if (moves.length === 1) return moves[0]
  const ctx: SearchCtx = { deadline: performance.now() + timeMs, nodes: 0, aborted: false, style }
  let bestMove = moves[Math.floor(rand() * moves.length)]
  for (let depth = 1; depth <= maxDepth; depth++) {
    let iterBest: DamaMove | null = null
    let iterScore = -Infinity
    // piccolo rumore per non giocare sempre identico
    const ordered = moves.slice().sort(() => rand() - 0.5)
    for (const m of ordered) {
      const v = -negamax(applyToBoard(s.board, m, s.turn), (1 - s.turn) as 0 | 1, depth - 1, -Infinity, -iterScore, ctx, s.frozen?.owner !== s.turn && !m.captures.includes(s.frozen?.sq ?? -1) ? s.frozen?.sq : -1)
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
  const can = (t: DamaPower) => s.energy![me] >= damaCost(s)[t] && hasPower('dama', s, me, t)
  const mine = boardMoves(s)
  if (can('double') && !s.double && mine.length && mine[0].captures.length && rand() < 0.7) return { t: 'double' }
  // sta per perdere pezzi e non può mangiare: gela chi mangia, o si ritira
  if (!mine[0]?.captures.length && ((can('freeze') && !s.frozen) || can('retreat'))) {
    const foe = (1 - me) as 0 | 1
    const worst = (b: Board, frozen = -1) => Math.max(0, ...legalMovesFor(b, foe, undefined, frozen).map((m) => m.captures.length))
    const now = worst(s.board)
    if (now) {
      const eaters = [...new Set(legalMovesFor(s.board, foe).filter((m) => m.captures.length).map((m) => m.path[0]))]
      if (can('freeze') && !s.frozen) {
        const best = eaters.map((sq) => ({ sq, left: worst(s.board, sq) })).sort((a, b) => a.left - b.left)[0]
        if (best && best.left < now) return { t: 'freeze', sq: best.sq }
      }
      if (can('retreat'))
        for (const from of new Set(legalMovesFor(s.board, foe).flatMap((m) => m.captures)))
          for (const to of retreatTo(s, from)) if (!worst(applyToBoard(s.board, { path: [from, to], captures: [] }, me))) return { t: 'retreat', from, to }
    }
  }
  if (can('armor') && !s.armor!.some((a) => a.owner === me)) {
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

export function damaBot(s: DamaState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): DamaAnyMove {
  if (s.offerta) {
    // risponde chi non è di turno: accetta se è sotto, o se non si mangia da un pezzo e nessuno è davanti
    const mio = evaluate(s.board, PLAIN) * (s.turn === 0 ? -1 : 1)
    return { t: mio < -90 || (mio < 60 && s.quietPlies >= 24) ? 'si' : 'no' }
  }
  const pm = powerMove(s, level, rand)
  if (pm) return pm
  const moves = boardMoves(s)
  if (level === 'facile') {
    if (!mood) return moves[Math.floor(rand() * moves.length)]
    // riga di partenza: quella di casa vale di più per il prudente, quelle avanti per lo spericolato
    const row = (m: DamaMove) => (s.turn === 0 ? 7 - rc(m.path[0])[0] : rc(m.path[0])[0])
    return pickByStyle(moves, (m) => (mood === 'prudente' ? (row(m) === 0 ? -1 : 1) : row(m)), rand)
  }
  const style = styleOf(s.turn, level, mood)
  if (level === 'medio') return searchRoot(s, 4, 400, rand, style)
  return searchRoot(s, 12, 900, rand, style)
}

/** per l'allenatore: valore di ogni mossa (100 = una pedina), tutte guardate alla stessa profondità */
export function rateDama(s: DamaState, maxDepth: number, timeMs: number): { moves: DamaMove[]; values: number[]; depth: number } {
  const moves = boardMoves(s)
  const ctx: SearchCtx = { deadline: performance.now() + timeMs, nodes: 0, aborted: false, style: PLAIN }
  let values = moves.map(() => 0)
  let done = 0
  for (let depth = 2; depth <= maxDepth; depth++) {
    const next = moves.map((m) => -negamax(applyToBoard(s.board, m, s.turn), (1 - s.turn) as 0 | 1, depth - 1, -Infinity, Infinity, ctx))
    if (ctx.aborted) break
    values = next
    done = depth
  }
  return { moves, values, depth: done }
}
