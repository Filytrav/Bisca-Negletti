import type { Engine, GameResult } from '../../core/engine'
import { hasPower, picksOf } from '../../core/picks'

/**
 * Forza 4: griglia 7 colonne × 6 righe. Casella = riga * 7 + colonna, riga 0 in alto.
 * 0 vuoto, 1 giocatore 0 (Ciano, muove per primo), 2 giocatore 1 (Magenta).
 * La mossa è il numero della colonna in cui si lascia cadere il gettone.
 */
export const COLS = 7
export const ROWS = 6

/**
 * Mossa: il numero della colonna. Con i poteri (opts.poteri) anche:
 * - bomba: toglie un gettone avversario, quelli sopra cadono giù
 * - jolly: lascia cadere un gettone che vale per tutti e due
 * - blocco: la colonna non si può usare nel prossimo turno dell'avversario (non finisce il turno)
 * - muro: lascia cadere un gettone che non vale per nessuno
 * - dal basso: infila il gettone sotto la colonna, che sale di una casella
 */
export type Forza4Move = number | { t: 'bomb'; cell: number } | { t: 'jolly'; col: number } | { t: 'block'; col: number } | { t: 'wall'; col: number } | { t: 'under'; col: number }
export type Forza4Power = 'bomb' | 'jolly' | 'block' | 'wall' | 'under'
export const F4_COST: Record<Forza4Power, number> = { block: 3, bomb: 4, jolly: 5, wall: 3, under: 4 }
/** costi di prima del 19/12 (v73): valgono per replay e partite salvate prima del cambio */
export const F4_COST_V1: Record<Forza4Power, number> = { block: 2, bomb: 3, jolly: 4, wall: 3, under: 4 }
/** costi della partita: quelli vecchi solo se la partita è nata coi costi vecchi */
export const f4Cost = (s: { oldCosts?: boolean }) => (s.oldCosts ? F4_COST_V1 : F4_COST)
export const F4_MAX_ENERGY = 6
/** valore del gettone jolly sulla griglia */
export const JOLLY = 3
/** gettone muro: non vale per nessuno */
export const WALL = 4

export interface Forza4State {
  /** il primo gettone non può cadere nella colonna centrale (dalla v105): chi inizia non parte avvantaggiato */
  noCenter?: boolean
  /** partita coi costi dei poteri di prima della v73 (replay e salvataggi vecchi) */
  oldCosts?: boolean
  board: number[]
  turn: 0 | 1
  moveCount: number
  last: {
    col: number
    row: number
    power?: Forza4Power
    /** bomba: casella fatta saltare e caselle dei gettoni caduti dopo */
    bombed?: number
    fell?: number[]
  } | null
  /** caselle della quaterna vincente */
  line: number[] | null
  winner: 0 | 1 | null
  over: boolean
  /** modalità con i poteri */
  powers?: boolean
  energy?: [number, number]
  /** colonna bloccata e per chi */
  blocked?: { col: number; for: 0 | 1 } | null
  used?: [number, number]
  /** poteri scelti da ognuno prima della partita */
  picks?: string[][]
}

export const CENTER = 3
/** la colonna centrale è vietata: solo per il primo gettone */
export const centerClosed = (s: Forza4State) => !!s.noCenter && s.moveCount === 0

export const at = (r: number, c: number) => r * COLS + c

/** colonna bloccata per chi è di turno, -1 se non ce n'è. Se è l'unica rimasta aperta il blocco non vale: la partita resterebbe ferma. */
export function colonnaBloccata(s: Forza4State) {
  if (!s.blocked || s.blocked.for !== s.turn) return -1
  const { col } = s.blocked
  return Array.from({ length: COLS }, (_, c) => c).some((c) => c !== col && !s.board[at(0, c)]) ? col : -1
}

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

/** linea più lunga del colore v (1 o 2) che passa per (r, c); il jolly vale per tutti */
export function lineFor(b: number[], r: number, c: number, v: number, need = 4): number[] | null {
  const ok = (x: number) => x === v || x === JOLLY
  if (!ok(b[at(r, c)])) return null
  for (const [dr, dc] of DIRS) {
    const cells = [at(r, c)]
    for (const s of [1, -1]) {
      let rr = r + dr * s
      let cc = c + dc * s
      while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && ok(b[at(rr, cc)])) {
        cells.push(at(rr, cc))
        rr += dr * s
        cc += dc * s
      }
    }
    if (cells.length >= need) return cells.sort((a, z) => a - z)
  }
  return null
}

/** una quaterna qualsiasi del colore v sulla griglia */
export function findLine(b: number[], v: number): number[] | null {
  for (let i = 0; i < b.length; i++) if (b[i] === v) {
    const l = lineFor(b, Math.floor(i / COLS), i % COLS, v)
    if (l) return l
  }
  return null
}

/** quaterna (o più) che passa per la casella appena giocata */
export function lineThrough(b: number[], r: number, c: number): number[] | null {
  const v = b[at(r, c)]
  if (!v || v === WALL) return null
  if (v === JOLLY) return lineFor(b, r, c, 1) ?? lineFor(b, r, c, 2)
  for (const [dr, dc] of DIRS) {
    const cells = [at(r, c)]
    for (const s of [1, -1]) {
      let rr = r + dr * s
      let cc = c + dc * s
      while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && (b[at(rr, cc)] === v || b[at(rr, cc)] === JOLLY)) {
        cells.push(at(rr, cc))
        rr += dr * s
        cc += dc * s
      }
    }
    if (cells.length >= 4) return cells.sort((a, z) => a - z)
  }
  return null
}

export const forza4: Engine<Forza4State, Forza4Move> = {
  id: 'forza4',
  create: (_seed, _n, opts) => {
    const first = Number(opts?.first ?? 0) as 0 | 1
    const base: Forza4State = { board: Array(COLS * ROWS).fill(0), turn: first, moveCount: 0, last: null, line: null, winner: null, over: false, ...(opts?.costi ? {} : { noCenter: true }) }
    return opts?.poteri ? { ...base, powers: true, ...(opts?.costi === 1 ? { oldCosts: true } : {}), energy: first === 0 ? [1, 0] : [0, 1], blocked: null, used: [0, 0], ...picksOf('forza4', opts, 2) } : base
  },
  current: (s) => s.turn,
  numPlayers: () => 2,
  legalMoves(s) {
    if (s.over) return []
    const blockedCol = colonnaBloccata(s)
    const cols = Array.from({ length: COLS }, (_, c) => c).filter((c) => !s.board[at(0, c)] && c !== blockedCol && !(c === CENTER && centerClosed(s)))
    const moves: Forza4Move[] = [...cols]
    if (!s.powers) return moves
    const e = s.energy![s.turn]
    const can = (t: Forza4Power) => e >= f4Cost(s)[t] && hasPower('forza4', s, s.turn, t)
    if (can('block') && !s.blocked) for (let c = 0; c < COLS; c++) if (!s.board[at(0, c)]) moves.push({ t: 'block', col: c })
    if (can('bomb')) s.board.forEach((v, cell) => v === 2 - s.turn && moves.push({ t: 'bomb', cell }))
    for (const t of ['jolly', 'wall', 'under'] as const) if (can(t)) for (const c of cols) moves.push({ t, col: c })
    return moves
  },
  apply(s, mv) {
    if (s.over) throw new Error('Partita finita')
    const me = s.turn
    const blockedCol = colonnaBloccata(s)
    if (typeof mv !== 'number') {
      if (!s.powers) throw new Error('Poteri non attivi')
      if (!hasPower('forza4', s, me, mv.t)) throw new Error('Potere non scelto')
      if (s.energy![me] < f4Cost(s)[mv.t]) throw new Error('Energia insufficiente')
    }
    const pay = (t: Forza4Power) => {
      const energy = s.energy!.slice() as [number, number]
      energy[me] -= f4Cost(s)[t]
      const used = s.used!.slice() as [number, number]
      used[me]++
      return { energy, used }
    }
    // blocco: non finisce il turno
    if (typeof mv !== 'number' && mv.t === 'block') {
      if (s.blocked) throw new Error('C’è già una colonna bloccata')
      if (s.board[at(0, mv.col)]) throw new Error('Colonna piena')
      return { ...s, ...pay('block'), blocked: { col: mv.col, for: (1 - me) as 0 | 1 } }
    }
    let board = s.board.slice()
    let last: Forza4State['last']
    let line: number[] | null = null
    let winner: 0 | 1 | null = null
    let extra: Partial<Forza4State> = {}
    if (typeof mv !== 'number' && mv.t === 'bomb') {
      if (board[mv.cell] !== 2 - me) throw new Error('Si può far saltare solo un gettone avversario')
      const col = mv.cell % COLS
      const row = Math.floor(mv.cell / COLS)
      // i gettoni sopra scendono di una casella
      const fell: number[] = []
      for (let r = row; r > 0; r--) {
        board[at(r, col)] = board[at(r - 1, col)]
        if (board[at(r, col)]) fell.push(at(r, col))
      }
      board[at(0, col)] = 0
      last = { col, row, power: 'bomb', bombed: mv.cell, fell }
      // dopo il crollo può esserci una quaterna: prima la mia, poi quella dell'avversario
      const mine = findLine(board, me + 1)
      const theirs = mine ? null : findLine(board, 2 - me)
      line = mine ?? theirs
      winner = mine ? me : theirs ? ((1 - me) as 0 | 1) : null
      extra = pay('bomb')
    } else if (typeof mv !== 'number' && mv.t === 'under') {
      const col = mv.col
      if (col === blockedCol) throw new Error('Colonna bloccata')
      if (board[at(0, col)]) throw new Error('Colonna piena')
      // tutta la colonna sale di una casella e il gettone nuovo sta sotto
      const fell: number[] = []
      for (let r = 0; r < ROWS - 1; r++) {
        board[at(r, col)] = board[at(r + 1, col)]
        if (board[at(r, col)]) fell.push(at(r, col))
      }
      board[at(ROWS - 1, col)] = me + 1
      last = { col, row: ROWS - 1, power: 'under', fell }
      const mine = findLine(board, me + 1)
      const theirs = mine ? null : findLine(board, 2 - me)
      line = mine ?? theirs
      winner = mine ? me : theirs ? ((1 - me) as 0 | 1) : null
      extra = pay('under')
    } else {
      const col = typeof mv === 'number' ? mv : mv.col
      if (col === CENTER && centerClosed(s)) throw new Error('Il primo gettone non può andare al centro')
      if (col === blockedCol) throw new Error('Colonna bloccata')
      const row = dropRow(board, col)
      if (row < 0) throw new Error('Colonna piena')
      const jolly = typeof mv !== 'number' && mv.t === 'jolly'
      const wall = typeof mv !== 'number' && mv.t === 'wall'
      board[at(row, col)] = jolly ? JOLLY : wall ? WALL : me + 1
      last = { col, row, ...(jolly ? { power: 'jolly' as const } : wall ? { power: 'wall' as const } : {}) }
      if (jolly) {
        const mine = lineFor(board, row, col, me + 1)
        const theirs = mine ? null : lineFor(board, row, col, 2 - me)
        line = mine ?? theirs
        winner = mine ? me : theirs ? ((1 - me) as 0 | 1) : null
        extra = pay('jolly')
      } else if (wall) {
        extra = pay('wall')
      } else {
        line = lineThrough(board, row, col)
        winner = line ? me : null
      }
    }
    const full = board.every(Boolean)
    const next = (1 - me) as 0 | 1
    let st: Forza4State = { ...s, ...extra, board, turn: next, moveCount: s.moveCount + 1, last, line, winner, over: !!line || full }
    if (s.powers && !st.over) {
      const energy = (st.energy ?? s.energy!).slice() as [number, number]
      // combo: un tuo tris, o un gettone che chiude una quaterna all'avversario
      if (typeof mv === 'number') {
        const r = last!.row
        const c = last!.col
        const tris = !!lineFor(board, r, c, me + 1, 3)
        const tmp = board.slice()
        tmp[at(r, c)] = 2 - me
        const blockedWin = !!lineFor(tmp, r, c, 2 - me)
        if (tris || blockedWin) energy[me] = Math.min(F4_MAX_ENERGY, energy[me] + 1)
      }
      energy[next] = Math.min(F4_MAX_ENERGY, energy[next] + 1)
      // il blocco vale un turno solo: si toglie quando chi era bloccato ha giocato
      st = { ...st, energy, blocked: s.blocked && s.blocked.for === me ? null : s.blocked }
    }
    return st
  },
  isOver: (s) => s.over,
  result(s): GameResult {
    // punteggio = gettoni rimasti in mano al vincitore (vincere in fretta vale di più)
    const left = (p: number) => 21 - s.board.filter((v) => v === p + 1).length
    const teamScores = [0, 1].map((p) => (s.winner === p ? left(p) : 0))
    return { teamScores, winners: s.winner === null ? [] : [s.winner] }
  },
}
