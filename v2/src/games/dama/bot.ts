import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { pickByStyle } from '../style'
import { applyToBoard, boardMoves, dama, isPower, legalMovesFor, rc, shieldFor, type Board, type DamaAnyMove, type DamaMove, type DamaPower, type DamaPowerMove, type DamaState } from './engine'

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

function negamax(b: Board, turn: 0 | 1, depth: number, alpha: number, beta: number, ctx: SearchCtx, frozen = -1, shield?: Set<number>): number {
  if ((++ctx.nodes & 1023) === 0 && performance.now() > ctx.deadline) ctx.aborted = true
  if (ctx.aborted) return 0
  let moves = legalMovesFor(b, turn, shield, frozen)
  if (!moves.length && frozen >= 0) moves = legalMovesFor(b, turn, shield)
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

/** quanto vale una mossa per chi la fa, tenendo conto di gelo, corazza e doppio passo già pronti */
function moveValue(s: DamaState, m: DamaMove, depth: number, alpha: number, ctx: SearchCtx): number {
  const me = s.turn
  const foe = (1 - me) as 0 | 1
  const b = applyToBoard(s.board, m, me)
  // doppio passo: dopo questa mossa tocca ancora a me
  if (s.double?.by === me && s.double.stage === 'ready' && legalMovesFor(b, me, shieldFor(s, me)).length) return negamax(b, me, depth, alpha, Infinity, ctx, -1, shieldFor(s, me))
  const iced = s.frozen?.owner === foe && !m.captures.includes(s.frozen.sq) ? s.frozen.sq : -1
  // la corazza si sposta col pezzo
  const shield = s.powers ? new Set([...shieldFor(s, foe)].map((sq) => (sq === m.path[0] ? m.path[m.path.length - 1] : sq))) : undefined
  return -negamax(b, foe, depth - 1, -Infinity, -alpha, ctx, iced, shield)
}

/** quanto vale la posizione per chi è di turno, a una profondità fissa: serve a capire se un potere conviene */
function rootValue(s: DamaState, depth: number): number {
  const ctx: SearchCtx = { deadline: performance.now() + 120, nodes: 0, aborted: false, style: PLAIN }
  let best = -Infinity
  for (const m of boardMoves(s)) best = Math.max(best, moveValue(s, m, depth, best, ctx))
  return ctx.aborted ? NaN : best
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
      const v = moveValue(s, m, depth, iterScore, ctx)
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

/** quanto deve rendere un potere per usarlo (100 = una pedina): chi costa di più deve rendere di più */
const WORTH: Partial<Record<DamaPower, number>> = { armor: 80, freeze: 80, retreat: 80, double: 140 }

/** poteri: si prova ognuno e si usa quello che salva o fa guadagnare almeno un pezzo rispetto alla mossa migliore senza poteri */
function powerMove(s: DamaState, level: BotLevel, rand: () => number): DamaAnyMove | null {
  if (!s.powers || (level === 'facile' && rand() < 0.6)) return null
  const tries = dama.legalMoves(s).filter((m): m is DamaPowerMove => isPower(m) && WORTH[m.t] !== undefined)
  if (!tries.length) return null
  const depth = level === 'facile' ? 2 : level === 'medio' ? 3 : 4
  const now = rootValue(s, depth)
  let best: DamaPowerMove | null = null
  let gain = 0
  for (const m of tries) {
    const next = dama.apply(s, m)
    // la ritirata vale come mossa: dopo tocca all'altro
    const v = m.t === 'retreat' && next.turn !== s.turn ? -rootValue(next, depth - 1) : rootValue(next, depth)
    if (v - now - WORTH[m.t]! > gain || (!best && v - now >= WORTH[m.t]!)) {
      gain = v - now - WORTH[m.t]!
      best = m
    }
  }
  return best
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
  // facile: di solito a caso, ma dopo un potere gioca la mossa per cui l'ha usato
  const ready = s.powers && (s.double?.by === s.turn || (s.lastPower?.by === s.turn && s.lastPower.at === s.moveCount))
  if (level === 'facile' && ready) return searchRoot(s, 2, 300, rand, PLAIN)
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
