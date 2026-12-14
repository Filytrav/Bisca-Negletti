import type { Engine, GameResult } from '../../core/engine'

/**
 * Dama italiana. Casella 0 = in alto a sinistra, 63 = in basso a destra.
 * Case giocabili: (riga + colonna) pari, quindi la casa in basso a destra (63) è scura.
 * Pezzi: 1 pedina bianca, 2 dama bianca, -1 pedina nera, -2 dama nera, 0 vuoto.
 * Giocatore 0 = Bianco (in basso, muove per primo verso l'alto), 1 = Nero.
 */
export type Board = number[]

export interface DamaMove {
  path: number[]
  captures: number[]
}

export interface DamaState {
  board: Board
  turn: 0 | 1
  quietPlies: number
  lastMove: DamaMove | null
  moveCount: number
}

export const DRAW_QUIET_PLIES = 80

export const rc = (sq: number) => [Math.floor(sq / 8), sq % 8] as const
export const sqOf = (r: number, c: number) => r * 8 + c
export const isDark = (sq: number) => {
  const [r, c] = rc(sq)
  return (r + c) % 2 === 0
}
const inside = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8
const sign = (turn: 0 | 1) => (turn === 0 ? 1 : -1)
const forward = (turn: 0 | 1) => (turn === 0 ? -1 : 1)

export function initialBoard(): Board {
  const b = Array(64).fill(0)
  for (let sq = 0; sq < 64; sq++) {
    if (!isDark(sq)) continue
    const r = Math.floor(sq / 8)
    if (r <= 2) b[sq] = -1
    else if (r >= 5) b[sq] = 1
  }
  return b
}

interface Seq extends DamaMove {
  byKing: boolean
  kingsCaptured: number
  firstKingAt: number
}

function captureSequences(board: Board, from: number, turn: 0 | 1): Seq[] {
  const me = sign(turn)
  const king = Math.abs(board[from]) === 2
  const dirs = king ? [-1, 1].flatMap((dr) => [[dr, -1], [dr, 1]]) : [[forward(turn), -1], [forward(turn), 1]]
  const lastRow = turn === 0 ? 0 : 7
  const results: Seq[] = []

  const dfs = (pos: number, path: number[], caps: number[]) => {
    const [r, c] = rc(pos)
    let extended = false
    // una pedina che arriva in fondo durante la presa si ferma
    const promotedStop = !king && r === lastRow && caps.length > 0
    if (!promotedStop) {
      for (const [dr, dc] of dirs) {
        const mr = r + dr, mc = c + dc, lr = r + 2 * dr, lc = c + 2 * dc
        if (!inside(lr, lc)) continue
        const mid = sqOf(mr, mc), land = sqOf(lr, lc)
        const victim = board[mid]
        if (victim * me >= 0 || caps.includes(mid)) continue
        if (!king && Math.abs(victim) === 2) continue // la pedina non mangia la dama
        if (board[land] !== 0 && land !== from) continue
        extended = true
        dfs(land, [...path, land], [...caps, mid])
      }
    }
    if (!extended && caps.length) {
      const kingIdx = caps.findIndex((s) => Math.abs(board[s]) === 2)
      results.push({
        path,
        captures: caps,
        byKing: king,
        kingsCaptured: caps.filter((s) => Math.abs(board[s]) === 2).length,
        firstKingAt: kingIdx === -1 ? 99 : kingIdx,
      })
    }
  }
  dfs(from, [from], [])
  return results
}

/** Regole di precedenza italiane: più pezzi > con la dama > più dame > dama incontrata prima. */
function filterPrecedence(seqs: Seq[]): Seq[] {
  const keep = (arr: Seq[], key: (s: Seq) => number) => {
    const best = Math.max(...arr.map(key))
    return arr.filter((s) => key(s) === best)
  }
  let s = keep(seqs, (x) => x.captures.length)
  s = keep(s, (x) => (x.byKing ? 1 : 0))
  s = keep(s, (x) => x.kingsCaptured)
  s = keep(s, (x) => -x.firstKingAt)
  return s
}

export function legalMovesFor(board: Board, turn: 0 | 1): DamaMove[] {
  const me = sign(turn)
  const caps: Seq[] = []
  for (let sq = 0; sq < 64; sq++) if (board[sq] * me > 0) caps.push(...captureSequences(board, sq, turn))
  if (caps.length) return filterPrecedence(caps).map(({ path, captures }) => ({ path, captures }))

  const moves: DamaMove[] = []
  for (let sq = 0; sq < 64; sq++) {
    if (board[sq] * me <= 0) continue
    const king = Math.abs(board[sq]) === 2
    const [r, c] = rc(sq)
    const drs = king ? [-1, 1] : [forward(turn)]
    for (const dr of drs)
      for (const dc of [-1, 1]) {
        const nr = r + dr, nc = c + dc
        if (inside(nr, nc) && board[sqOf(nr, nc)] === 0) moves.push({ path: [sq, sqOf(nr, nc)], captures: [] })
      }
  }
  return moves
}

export function applyToBoard(board: Board, m: DamaMove, turn: 0 | 1): Board {
  const b = board.slice()
  const from = m.path[0], to = m.path[m.path.length - 1]
  let piece = b[from]
  b[from] = 0
  for (const c of m.captures) b[c] = 0
  const [r] = rc(to)
  if (Math.abs(piece) === 1 && r === (turn === 0 ? 0 : 7)) piece *= 2
  b[to] = piece
  return b
}

const sameMove = (a: DamaMove, b: DamaMove) => a.path.length === b.path.length && a.path.every((p, i) => p === b.path[i])

export const dama: Engine<DamaState, DamaMove> = {
  id: 'dama',
  create: (_seed, _n, opts) => ({ board: initialBoard(), turn: (Number(opts?.first ?? 0) as 0 | 1), quietPlies: 0, lastMove: null, moveCount: 0 }),
  current: (s) => s.turn,
  numPlayers: () => 2,
  legalMoves: (s) => (s.quietPlies >= DRAW_QUIET_PLIES ? [] : legalMovesFor(s.board, s.turn)),

  apply(s, m) {
    const legal = legalMovesFor(s.board, s.turn).find((x) => sameMove(x, m))
    if (!legal) throw new Error(`Mossa illegale: ${m.path.join('-')}`)
    const promoted = Math.abs(s.board[m.path[0]]) === 1 && rc(m.path[m.path.length - 1])[0] === (s.turn === 0 ? 0 : 7)
    return {
      board: applyToBoard(s.board, legal, s.turn),
      turn: (1 - s.turn) as 0 | 1,
      quietPlies: legal.captures.length || promoted ? 0 : s.quietPlies + 1,
      lastMove: legal,
      moveCount: s.moveCount + 1,
    }
  },

  isOver: (s) => dama.legalMoves(s).length === 0,

  result(s): GameResult {
    const white = s.board.filter((p) => p > 0).length
    const black = s.board.filter((p) => p < 0).length
    const draw = s.quietPlies >= DRAW_QUIET_PLIES
    return { teamScores: [white, black], winners: draw ? [] : [1 - s.turn] }
  },
}
