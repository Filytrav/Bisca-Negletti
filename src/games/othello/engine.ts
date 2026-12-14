import type { Engine, GameResult } from '../../core/engine'

/**
 * Othello (Reversi). Scacchiera 8×8, 0 vuota, 1 = giocatore 0 (Ciano), 2 = giocatore 1 (Magenta).
 * Si posa una pedina chiudendo in mezzo pedine avversarie, che si girano. Chi non può muovere passa.
 * Finisce quando nessuno può muovere: vince chi ha più pedine.
 */
export const SIZE = 8
export type OthelloMove = number // casella 0..63

export interface OthelloState {
  board: number[]
  turn: 0 | 1
  /** ultima mossa: casella e pedine girate (in ordine di distanza, per l'animazione) */
  last: { cell: number; flipped: number[]; by: 0 | 1 } | null
  /** l'ultimo giocatore ha dovuto passare */
  passed: 0 | 1 | null
  moveCount: number
  over: boolean
}

const DIRS = [-9, -8, -7, -1, 1, 7, 8, 9]

export function flipsFor(board: number[], cell: number, who: 0 | 1): number[] {
  if (board[cell]) return []
  const me = who + 1
  const op = 2 - who
  const out: number[] = []
  const r0 = Math.floor(cell / SIZE)
  const c0 = cell % SIZE
  for (const d of DIRS) {
    const dr = Math.round(d / SIZE) === 0 ? 0 : d > 0 ? (d >= 7 ? 1 : 0) : d <= -7 ? -1 : 0
    const dc = d - dr * SIZE
    const line: number[] = []
    let r = r0 + dr
    let c = c0 + dc
    while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === op) {
      line.push(r * SIZE + c)
      r += dr
      c += dc
    }
    if (line.length && r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === me) out.push(...line)
  }
  return out
}

export const movesFor = (board: number[], who: 0 | 1) => board.flatMap((v, i) => (!v && flipsFor(board, i, who).length ? [i] : []))

export function initialBoard() {
  const b = Array(SIZE * SIZE).fill(0)
  b[27] = 2
  b[28] = 1
  b[35] = 1
  b[36] = 2
  return b
}

export const count = (board: number[]) => [board.filter((v) => v === 1).length, board.filter((v) => v === 2).length]

export const othello: Engine<OthelloState, OthelloMove> = {
  id: 'othello',
  create: (_seed, _n, opts) => ({ board: initialBoard(), turn: Number(opts?.first ?? 0) as 0 | 1, last: null, passed: null, moveCount: 0, over: false }),
  current: (s) => s.turn,
  numPlayers: () => 2,
  legalMoves: (s) => (s.over ? [] : movesFor(s.board, s.turn)),
  apply(s, cell) {
    const flipped = flipsFor(s.board, cell, s.turn)
    if (!flipped.length) throw new Error('Mossa non valida')
    const board = s.board.slice()
    board[cell] = s.turn + 1
    for (const f of flipped) board[f] = s.turn + 1
    // ordine per distanza dalla pedina posata: si girano a cascata
    const rc = (i: number) => [Math.floor(i / SIZE), i % SIZE]
    const [r0, c0] = rc(cell)
    flipped.sort((a, b) => Math.max(Math.abs(rc(a)[0] - r0), Math.abs(rc(a)[1] - c0)) - Math.max(Math.abs(rc(b)[0] - r0), Math.abs(rc(b)[1] - c0)))
    const other = (1 - s.turn) as 0 | 1
    let turn: 0 | 1 = other
    let passed: 0 | 1 | null = null
    let over = false
    if (!movesFor(board, other).length) {
      if (movesFor(board, s.turn).length) {
        turn = s.turn
        passed = other
      } else over = true
    }
    return { board, turn, last: { cell, flipped, by: s.turn }, passed, moveCount: s.moveCount + 1, over }
  },
  isOver: (s) => s.over,
  result(s): GameResult {
    const [a, b] = count(s.board)
    return { teamScores: [a, b], winners: a === b ? [] : [a > b ? 0 : 1] }
  },
}
