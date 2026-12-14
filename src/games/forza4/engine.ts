import type { Engine, GameResult } from '../../core/engine'

/**
 * Forza 4: griglia 7 colonne × 6 righe. Casella = riga * 7 + colonna, riga 0 in alto.
 * 0 vuoto, 1 giocatore 0 (Ciano, muove per primo), 2 giocatore 1 (Magenta).
 * La mossa è il numero della colonna in cui si lascia cadere il gettone.
 */
export const COLS = 7
export const ROWS = 6

export interface Forza4State {
  board: number[]
  turn: 0 | 1
  moveCount: number
  last: { col: number; row: number } | null
  /** caselle della quaterna vincente */
  line: number[] | null
  winner: 0 | 1 | null
  over: boolean
}

export const at = (r: number, c: number) => r * COLS + c

/** riga in cui cadrebbe il gettone, -1 se la colonna è piena */
export function dropRow(b: number[], col: number) {
  for (let r = ROWS - 1; r >= 0; r--) if (!b[at(r, col)]) return r
  return -1
}

const DIRS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
]

/** quaterna (o più) che passa per la casella appena giocata */
export function lineThrough(b: number[], r: number, c: number): number[] | null {
  const v = b[at(r, c)]
  if (!v) return null
  for (const [dr, dc] of DIRS) {
    const cells = [at(r, c)]
    for (const s of [1, -1]) {
      let rr = r + dr * s
      let cc = c + dc * s
      while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && b[at(rr, cc)] === v) {
        cells.push(at(rr, cc))
        rr += dr * s
        cc += dc * s
      }
    }
    if (cells.length >= 4) return cells.sort((a, z) => a - z)
  }
  return null
}

export const forza4: Engine<Forza4State, number> = {
  id: 'forza4',
  create: (_seed, _n, opts) => ({ board: Array(COLS * ROWS).fill(0), turn: Number(opts?.first ?? 0) as 0 | 1, moveCount: 0, last: null, line: null, winner: null, over: false }),
  current: (s) => s.turn,
  numPlayers: () => 2,
  legalMoves: (s) => (s.over ? [] : Array.from({ length: COLS }, (_, c) => c).filter((c) => !s.board[at(0, c)])),
  apply(s, col) {
    const row = dropRow(s.board, col)
    if (row < 0 || s.over) throw new Error('Colonna piena')
    const board = s.board.slice()
    board[at(row, col)] = s.turn + 1
    const line = lineThrough(board, row, col)
    const full = board.every(Boolean)
    return {
      board,
      turn: (1 - s.turn) as 0 | 1,
      moveCount: s.moveCount + 1,
      last: { col, row },
      line,
      winner: line ? s.turn : null,
      over: !!line || full,
    }
  },
  isOver: (s) => s.over,
  result(s): GameResult {
    // punteggio = gettoni rimasti in mano al vincitore (vincere in fretta vale di più)
    const left = (p: number) => 21 - s.board.filter((v) => v === p + 1).length
    const teamScores = [0, 1].map((p) => (s.winner === p ? left(p) : 0))
    return { teamScores, winners: s.winner === null ? [] : [s.winner] }
  },
}
