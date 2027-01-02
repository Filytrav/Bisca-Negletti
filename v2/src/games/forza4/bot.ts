import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { hasPower } from '../../core/picks'
import { at, COLS, dropRow, f4Cost, forza4, JOLLY, lineFor, lineThrough, ROWS, WALL, type Forza4Move, type Forza4Power, type Forza4State } from './engine'

const ORDER = [3, 2, 4, 1, 5, 0, 6]

/** quanto pesano le file proprie (attack) e quelle dell'altro (guard) */
interface Style {
  me: number
  attack: number
  guard: number
}

/** valuta tutte le finestre da 4 dal punto di vista di `me` (1 o 2) */
function evaluate(b: number[], me: number, style: Style): number {
  const attack = me === style.me ? style.attack : style.guard
  const guard = me === style.me ? style.guard : style.attack
  const op = 3 - me
  let score = 0
  for (let r = 0; r < ROWS; r++) if (b[at(r, 3)] === me) score += 4
  else if (b[at(r, 3)] === op) score -= 4
  const win = (cells: number[]) => {
    let m = 0
    let o = 0
    let jolly = 0
    for (const x of cells) {
      if (b[x] === WALL) return 0
      if (b[x] === me) m++
      else if (b[x] === op) o++
      else if (b[x] === JOLLY) jolly++
    }
    if (m && o) return 0
    // il jolly vale per tutti e due
    if (m) m += jolly
    else if (o) o += jolly
    if (m === 3) return 6 * attack
    if (m === 2) return 2 * attack
    if (o === 3) return -7 * guard
    if (o === 2) return -2 * guard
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
  style: Style
}

function negamax(b: number[], who: number, depth: number, alpha: number, beta: number, ctx: Ctx, filled: number, banned = -1): number {
  if ((++ctx.nodes & 1023) === 0 && performance.now() > ctx.deadline) ctx.aborted = true
  if (ctx.aborted) return 0
  if (filled === COLS * ROWS) return 0
  if (depth === 0) return evaluate(b, who, ctx.style)
  let best = -Infinity
  for (const c of ORDER) {
    const r = dropRow(b, c)
    if (r < 0 || c === banned) continue
    b[at(r, c)] = who
    const v = lineThrough(b, r, c) ? 10000 + depth : -negamax(b, 3 - who, depth - 1, -beta, -alpha, ctx, filled + 1)
    b[at(r, c)] = 0
    if (v > best) best = v
    if (best > alpha) alpha = best
    if (alpha >= beta) break
  }
  // colonna bloccata, ma è l'unica aperta: il blocco non vale
  return best === -Infinity ? negamax(b, who, depth, alpha, beta, ctx, filled) : best
}

const cols = (s: Forza4State) => forza4.legalMoves(s).filter((m): m is number => typeof m === 'number')

function search(s: Forza4State, maxDepth: number, timeMs: number, rand: () => number, style: Style): number {
  const moves = cols(s)
  const me = s.turn + 1
  const ctx: Ctx = { deadline: performance.now() + timeMs, nodes: 0, aborted: false, style }
  const b = s.board.slice()
  // un po' di varietà: a parità di valore vince la colonna che viene prima, e l'ordine viene mescolato appena
  // (niente rumore sul punteggio: con l'alfa-beta falserebbe i limiti e il bot non vedrebbe le minacce)
  const ordered = ORDER.filter((c) => moves.includes(c))
  // la colonna che ho appena bloccato: nella prossima mossa l'altro non la può usare
  const banned = s.blocked && s.blocked.for !== s.turn ? s.blocked.col : -1
  for (let i = 0; i + 1 < ordered.length; i++) if (rand() < 0.3) [ordered[i], ordered[i + 1]] = [ordered[i + 1], ordered[i]]
  let bestMove = ordered[0]
  for (let depth = 1; depth <= maxDepth; depth++) {
    let iterBest = -1
    let iterScore = -Infinity
    for (const c of ordered) {
      const r = dropRow(b, c)
      b[at(r, c)] = me
      const v = (lineThrough(b, r, c) ? 10000 + depth : -negamax(b, 3 - me, depth - 1, -Infinity, -iterScore, ctx, s.moveCount + 1, banned))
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
  for (const c of cols(s)) {
    const r = dropRow(b, c)
    b[at(r, c)] = who
    const ok = lineThrough(b, r, c)
    b[at(r, c)] = 0
    if (ok) return c
  }
  return -1
}

/** colonne in cui `who` vincerebbe subito (senza contare blocchi) */
function threats(b: number[], who: number) {
  const out: number[] = []
  for (let c = 0; c < COLS; c++) {
    const r = dropRow(b, c)
    if (r < 0) continue
    b[at(r, c)] = who
    if (lineThrough(b, r, c)) out.push(c)
    b[at(r, c)] = 0
  }
  return out
}

/** colonna da bloccare perché, giocando bene subito dopo, l'altro non possa vincere (`attack`: e io vinca al turno dopo) */
function blockCol(s: Forza4State, attack: boolean): number {
  const me = s.turn + 1
  const b = s.board.slice()
  for (let col = 0; col < COLS; col++) {
    if (b[at(0, col)]) continue
    for (const c of cols(s)) {
      const r = dropRow(b, c)
      b[at(r, c)] = me
      const good = threats(b, 3 - me).every((t) => t === col) && (!attack || threats(b, me).includes(col))
      b[at(r, c)] = 0
      if (good) return col
    }
  }
  return -1
}

/** quanto spesso vede il blocco che fa vincere: l'altro non può più chiudere la mia fila da tre */
const SEES_BLOCK: Record<BotLevel, number> = { facile: 0, medio: 0.3, difficile: 1 }

/** poteri: jolly, bomba e dal basso se vincono o tolgono tutte le minacce, blocco se poi non si perde */
function powerMove(s: Forza4State, level: BotLevel, rand: () => number): Forza4Move | null {
  if (!s.powers || (level === 'facile' && rand() < 0.6)) return null
  const can = (t: Forza4Power) => s.energy![s.turn] >= f4Cost(s)[t] && hasPower('forza4', s, s.turn, t)
  const me = s.turn + 1
  const op = 3 - me
  const b = s.board.slice()
  const legal = cols(s)
  if (winningMove(s, me) >= 0) return null
  if (can('jolly'))
    for (const c of legal) {
      const r = dropRow(b, c)
      b[at(r, c)] = JOLLY
      const mine = lineFor(b, r, c, me)
      const theirs = lineFor(b, r, c, op)
      b[at(r, c)] = 0
      if (mine && !theirs) return { t: 'jolly', col: c }
    }
  const th = threats(b, op)
  // dal basso: se la colonna che sale fa quaterna, o toglie tutte le minacce quando sono almeno due
  if (can('under'))
    for (const c of legal) {
      const next = forza4.apply(s, { t: 'under', col: c })
      if (next.winner === s.turn || (th.length >= 2 && next.winner === null && !threats(next.board.slice(), op).length)) return { t: 'under', col: c }
    }
  if (can('bomb')) {
    // il gettone avversario che, tolto, mi fa vincere o non lascia minacce (una rimasta basterebbe per perdere)
    let best = -1
    s.board.forEach((v, cell) => {
      if (v !== op) return
      const next = forza4.apply(s, { t: 'bomb', cell })
      if (next.winner === s.turn) best = cell
      else if (best < 0 && th.length >= 2 && next.winner === null && !threats(next.board.slice(), op).length) best = cell
    })
    if (best >= 0) return { t: 'bomb', cell: best }
  }
  if (can('block') && !s.blocked) {
    const col = th.length >= 2 ? blockCol(s, false) : rand() < SEES_BLOCK[level] ? blockCol(s, true) : -1
    if (col >= 0) return { t: 'block', col }
  }
  return null
}

export function forza4Bot(s: Forza4State, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): Forza4Move {
  const pm = powerMove(s, level, rand)
  if (pm) return pm
  const moves = cols(s)
  // dopo il blocco si gioca la mossa per cui è stato usato, a tutti i livelli
  if (s.blocked && s.blocked.for !== s.turn && level === 'facile') return search(s, 3, 300, rand, { me: s.turn + 1, attack: 1, guard: 1 })
  if (level === 'facile') {
    // Zio Lag vede le quaterne solo ogni tanto
    const win = winningMove(s, s.turn + 1)
    if (win >= 0 && rand() < (mood === 'spericolato' ? 0.9 : mood === 'prudente' ? 0.6 : 0.7)) return win
    const block = winningMove(s, 2 - s.turn)
    if (block >= 0 && rand() < (mood === 'prudente' ? 0.75 : mood === 'spericolato' ? 0.35 : 0.5)) return block
    const central = moves.filter((c) => c >= 1 && c <= 5)
    const pool = central.length && rand() < 0.6 ? central : moves
    return pool[Math.floor(rand() * pool.length)]
  }
  // il prudente guarda soprattutto le file dell'altro, lo spericolato le sue
  // (al difficile basta pochissimo: cercando così a fondo, di più gli farebbe perdere partite già vinte)
  const w = level === 'difficile' ? 0.1 : MOOD_WEIGHT[level]
  const style: Style = { me: s.turn + 1, attack: mood === 'spericolato' ? 1 + w : 1, guard: mood === 'prudente' ? 1 + 1.5 * w : 1 }
  if (level === 'medio') return search(s, 4, 300, rand, style)
  return search(s, 14, 900, rand, style)
}

/** per l'allenatore: valore di ogni colonna, tutte guardate alla stessa profondità (sopra 9000 = vince di sicuro, sotto −9000 = perde) */
export function rateForza4(s: Forza4State, maxDepth: number, timeMs: number): { moves: number[]; values: number[]; depth: number } {
  const moves = cols(s)
  const me = s.turn + 1
  const ctx: Ctx = { deadline: performance.now() + timeMs, nodes: 0, aborted: false, style: { me, attack: 1, guard: 1 } }
  const b = s.board.slice()
  let values = moves.map(() => 0)
  let done = 0
  for (let depth = 2; depth <= Math.min(maxDepth, COLS * ROWS - s.moveCount); depth++) {
    const next = moves.map((c) => {
      const r = dropRow(b, c)
      b[at(r, c)] = me
      const v = lineThrough(b, r, c) ? 10000 + depth : -negamax(b, 3 - me, depth - 1, -Infinity, Infinity, ctx, s.moveCount + 1)
      b[at(r, c)] = 0
      return v
    })
    if (ctx.aborted) break
    values = next
    done = depth
  }
  return { moves, values, depth: done }
}
