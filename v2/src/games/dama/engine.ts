import type { Engine, GameResult } from '../../core/engine'
import { hasPower, picksOf } from '../../core/picks'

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

/**
 * Poteri (opts.poteri):
 * - corazza: una tua pedina non si può mangiare per due turni dell'avversario (non finisce il turno)
 * - doppio: dopo la prossima mossa giochi ancora (non finisce il turno)
 * - scambio: due tuoi pezzi si scambiano di posto (finisce il turno)
 * - gelo: un pezzo avversario non si muove nel suo prossimo turno (non finisce il turno)
 * - ritirata: una tua pedina torna indietro di una casa (finisce il turno)
 */
export type DamaPowerMove = { t: 'armor'; sq: number } | { t: 'double' } | { t: 'swap'; a: number; b: number } | { t: 'freeze'; sq: number } | { t: 'retreat'; from: number; to: number }
/**
 * Gesti fuori dalla damiera: resa, proposta di patta, risposta. La proposta occupa il turno di chi la fa e la risposta quello dell'altro:
 * poi tocca di nuovo a chi l'aveva fatta, così il conto dei turni (e l'orologio online) resta pari.
 */
export type DamaGesto = { t: 'resa' } | { t: 'patta' } | { t: 'si' } | { t: 'no' }
export type DamaAnyMove = DamaMove | DamaPowerMove | DamaGesto
export type DamaPower = DamaPowerMove['t']
export const DAMA_COST: Record<DamaPower, number> = { armor: 3, swap: 4, double: 6, freeze: 4, retreat: 4 }
/** costi di prima del 19/12 (v73): valgono per replay e partite salvate prima del cambio */
export const DAMA_COST_V1: Record<DamaPower, number> = { armor: 2, swap: 3, double: 4, freeze: 4, retreat: 4 }
/** costi dalla v73 alla v98 */
export const DAMA_COST_V2: typeof DAMA_COST = { ...DAMA_COST, double: 5 }
/** costi della partita: quelli vecchi solo se la partita è nata coi costi vecchi */
export const damaCost = (s: { oldCosts?: boolean; costsV2?: boolean }) => (s.oldCosts ? DAMA_COST_V1 : s.costsV2 ? DAMA_COST_V2 : DAMA_COST)
export const DAMA_MAX_ENERGY = 6
export const isGesto = (m: DamaAnyMove): m is DamaGesto => 't' in m && ['resa', 'patta', 'si', 'no'].includes(m.t)
export const isPower = (m: DamaAnyMove): m is DamaPowerMove => 't' in m && !isGesto(m)
/** la patta si propone a partita avviata, e dopo un no si aspetta un po' */
const PATTA_DA = 10, PATTA_ANCORA = 20
export const puoPatta = (s: DamaState, chi: 0 | 1) => !s.offerta && s.moveCount >= Math.max(PATTA_DA, (s.rifiuti?.[chi] ?? -99) + PATTA_ANCORA)

export interface DamaState {
  /** partita coi costi dei poteri di prima della v73 (replay e salvataggi vecchi) */
  oldCosts?: boolean
  /** partita coi costi dalla v73 alla v98 */
  costsV2?: boolean
  board: Board
  turn: 0 | 1
  quietPlies: number
  /** chi è di turno ha proposto la patta: adesso risponde l'altro */
  offerta?: boolean
  /** a che mossa è arrivato l'ultimo no, per ognuno */
  rifiuti?: [number, number]
  /** finita senza giocarla fino in fondo: chi si è arreso, o patta d'accordo */
  chiusa?: { resa: 0 | 1 } | { patta: true }
  lastMove: DamaMove | null
  moveCount: number
  powers?: boolean
  energy?: [number, number]
  /** pezzi corazzati: casella, di chi, turni dell'avversario che restano */
  armor?: { sq: number; owner: 0 | 1; left: number }[]
  /** chi ha il doppio passo pronto (null = nessuno); 'go' = sta giocando la seconda mossa */
  double?: { by: 0 | 1; stage: 'ready' | 'second' } | null
  used?: [number, number]
  /** poteri scelti da ognuno prima della partita */
  picks?: string[][]
  /** pezzo congelato e di chi è: non si muove nel suo prossimo turno */
  frozen?: { sq: number; owner: 0 | 1 } | null
  /** ultimo potere usato (per gli effetti) */
  lastPower?: { by: 0 | 1; t: DamaPower; cells: number[]; n: number; at: number } | null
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

function captureSequences(board: Board, from: number, turn: 0 | 1, shield?: Set<number>): Seq[] {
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
        if (shield?.has(mid)) continue // pezzo corazzato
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

export function legalMovesFor(board: Board, turn: 0 | 1, shield?: Set<number>, frozen = -1): DamaMove[] {
  const me = sign(turn)
  const caps: Seq[] = []
  for (let sq = 0; sq < 64; sq++) if (board[sq] * me > 0 && sq !== frozen) caps.push(...captureSequences(board, sq, turn, shield))
  if (caps.length) return filterPrecedence(caps).map(({ path, captures }) => ({ path, captures }))

  const moves: DamaMove[] = []
  for (let sq = 0; sq < 64; sq++) {
    if (board[sq] * me <= 0 || sq === frozen) continue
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

/** caselle dei pezzi corazzati dell'avversario di `turn` */
export const shieldFor = (s: DamaState, turn: 0 | 1) => new Set((s.armor ?? []).filter((a) => a.owner !== turn).map((a) => a.sq))
/** mosse normali (con le corazze) */
export function boardMoves(s: DamaState): DamaMove[] {
  if (s.chiusa || s.quietPlies >= DRAW_QUIET_PLIES) return []
  const shield = s.powers ? shieldFor(s, s.turn) : undefined
  const iced = s.frozen && s.frozen.owner === s.turn ? s.frozen.sq : -1
  const moves = legalMovesFor(s.board, s.turn, shield, iced)
  // il gelo non può togliere l'ultima mossa: se si resta fermi il pezzo si muove lo stesso
  return moves.length || iced < 0 ? moves : legalMovesFor(s.board, s.turn, shield)
}
/** case dove una pedina può tornare indietro */
export const retreatTo = (s: DamaState, from: number) => {
  if (s.board[from] !== sign(s.turn) || (s.frozen?.owner === s.turn && s.frozen.sq === from)) return []
  const [r, c] = rc(from)
  const nr = r - forward(s.turn)
  return [-1, 1].flatMap((dc) => (inside(nr, c + dc) && s.board[sqOf(nr, c + dc)] === 0 ? [sqOf(nr, c + dc)] : []))
}

export const dama: Engine<DamaState, DamaAnyMove> = {
  id: 'dama',
  create: (_seed, _n, opts) => {
    const first = Number(opts?.first ?? 0) as 0 | 1
    const base: DamaState = { board: initialBoard(), turn: first, quietPlies: 0, lastMove: null, moveCount: 0 }
    return opts?.poteri ? { ...base, powers: true, ...(opts?.costi === 1 ? { oldCosts: true } : opts?.costi === 2 ? { costsV2: true } : {}), energy: first === 0 ? [1, 0] : [0, 1], armor: [], double: null, used: [0, 0], lastPower: null, ...picksOf('dama', opts, 2) } : base
  },
  current: (s) => (s.offerta ? 1 - s.turn : s.turn),
  numPlayers: () => 2,
  // resa e patta non stanno nell'elenco: un bot non deve trovarle tra le mosse
  legalMoves(s) {
    if (s.offerta) return [{ t: 'si' }, { t: 'no' }]
    const moves: DamaAnyMove[] = boardMoves(s)
    if (!s.powers || !moves.length) return moves
    const me = s.turn
    const e = s.energy![me]
    const mine = s.board.flatMap((p, sq) => (p * sign(me) > 0 ? [sq] : []))
    const can = (t: DamaPower) => e >= damaCost(s)[t] && hasPower('dama', s, me, t)
    if (can('armor') && !s.armor!.some((a) => a.owner === me)) for (const sq of mine) moves.push({ t: 'armor', sq })
    if (can('double') && !s.double) moves.push({ t: 'double' })
    if (can('freeze') && !s.frozen) s.board.forEach((p, sq) => p * sign(me) < 0 && moves.push({ t: 'freeze', sq }))
    if (can('retreat')) for (const from of mine) for (const to of retreatTo(s, from)) moves.push({ t: 'retreat', from, to })
    if (can('swap'))
      for (const a of mine) for (const b of mine) if (a < b && s.board[a] !== s.board[b]) moves.push({ t: 'swap', a, b })
    return moves
  },

  apply(s, m) {
    const me = s.turn
    if (s.chiusa) throw new Error('Partita finita')
    if (isGesto(m)) {
      if (m.t === 'resa') return { ...s, offerta: false, chiusa: { resa: (s.offerta ? 1 - me : me) as 0 | 1 } }
      if (m.t === 'patta') {
        if (!puoPatta(s, me)) throw new Error('Adesso non si può proporre la patta')
        return { ...s, offerta: true }
      }
      if (!s.offerta) throw new Error('Nessuno ha proposto la patta')
      if (m.t === 'si') return { ...s, offerta: false, chiusa: { patta: true } }
      const rifiuti = [...(s.rifiuti ?? [-99, -99])] as [number, number]
      rifiuti[me] = s.moveCount
      return { ...s, offerta: false, rifiuti }
    }
    if (s.offerta) throw new Error('Prima si risponde alla patta')
    if (isPower(m)) {
      if (!s.powers) throw new Error('Poteri non attivi')
      if (!hasPower('dama', s, me, m.t)) throw new Error('Potere non scelto')
      if (s.energy![me] < damaCost(s)[m.t]) throw new Error('Energia insufficiente')
      const energy = s.energy!.slice() as [number, number]
      energy[me] -= damaCost(s)[m.t]
      const used = s.used!.slice() as [number, number]
      used[me]++
      const n = (s.lastPower?.n ?? 0) + 1
      if (m.t === 'armor') {
        if (s.board[m.sq] * sign(me) <= 0) throw new Error('Non è un tuo pezzo')
        if (s.armor!.some((a) => a.owner === me)) throw new Error('Hai già una corazza')
        return { ...s, energy, used, armor: [...s.armor!, { sq: m.sq, owner: me, left: 2 }], lastPower: { by: me, t: 'armor', cells: [m.sq], n, at: s.moveCount } }
      }
      if (m.t === 'double') {
        if (s.double) throw new Error('Doppio passo già pronto')
        return { ...s, energy, used, double: { by: me, stage: 'ready' }, lastPower: { by: me, t: 'double', cells: [], n, at: s.moveCount } }
      }
      if (m.t === 'freeze') {
        if (s.board[m.sq] * sign(me) >= 0) throw new Error('Non è un pezzo avversario')
        if (s.frozen) throw new Error('C’è già un pezzo congelato')
        return { ...s, energy, used, frozen: { sq: m.sq, owner: (1 - me) as 0 | 1 }, lastPower: { by: me, t: 'freeze', cells: [m.sq], n, at: s.moveCount } }
      }
      if (m.t === 'retreat') {
        if (!retreatTo(s, m.from).includes(m.to)) throw new Error('Ritirata non valida')
        const board = s.board.slice()
        ;[board[m.from], board[m.to]] = [0, board[m.from]]
        const armor = s.armor!.map((a) => (a.sq === m.from ? { ...a, sq: m.to } : a))
        return endTurn({ ...s, board, energy, used, armor, lastMove: { path: [m.from, m.to], captures: [] }, quietPlies: s.quietPlies + 1, moveCount: s.moveCount + 1, lastPower: { by: me, t: 'retreat', cells: [m.from, m.to], n, at: s.moveCount + 1 } }, me, false)
      }
      // scambio: finisce il turno come una mossa
      if (s.board[m.a] * sign(me) <= 0 || s.board[m.b] * sign(me) <= 0) throw new Error('Si scambiano solo pezzi tuoi')
      const board = s.board.slice()
      ;[board[m.a], board[m.b]] = [board[m.b], board[m.a]]
      const armor = s.armor!.map((a) => (a.sq === m.a ? { ...a, sq: m.b } : a.sq === m.b ? { ...a, sq: m.a } : a))
      return endTurn({ ...s, board, energy, used, armor, lastMove: null, quietPlies: s.quietPlies + 1, moveCount: s.moveCount + 1, lastPower: { by: me, t: 'swap', cells: [m.a, m.b], n, at: s.moveCount + 1 } }, me, false)
    }
    const legal = boardMoves(s).find((x) => sameMove(x, m))
    if (!legal) throw new Error(`Mossa illegale: ${m.path.join('-')}`)
    const promoted = Math.abs(s.board[m.path[0]]) === 1 && rc(m.path[m.path.length - 1])[0] === (s.turn === 0 ? 0 : 7)
    const from = legal.path[0]
    const to = legal.path[legal.path.length - 1]
    const next: DamaState = {
      ...s,
      board: applyToBoard(s.board, legal, s.turn),
      quietPlies: legal.captures.length || promoted ? 0 : s.quietPlies + 1,
      lastMove: legal,
      moveCount: s.moveCount + 1,
      ...(s.powers ? { armor: s.armor!.filter((a) => !legal.captures.includes(a.sq)).map((a) => (a.sq === from ? { ...a, sq: to } : a)) } : {}),
      ...(s.frozen && legal.captures.includes(s.frozen.sq) ? { frozen: null } : {}),
    }
    if (!s.powers) return { ...next, turn: (1 - s.turn) as 0 | 1 }
    return endTurn(next, me, legal.captures.length > 0)
  },

  isOver: (s) => boardMoves(s).length === 0,

  result(s): GameResult {
    const white = s.board.filter((p) => p > 0).length
    const black = s.board.filter((p) => p < 0).length
    if (s.chiusa) return { teamScores: [white, black], winners: 'resa' in s.chiusa ? [1 - s.chiusa.resa] : [] }
    const draw = s.quietPlies >= DRAW_QUIET_PLIES
    return { teamScores: [white, black], winners: draw ? [] : [1 - s.turn] }
  },
}

/** fine di una mossa con i poteri: energia, corazze che scadono, doppio passo */
function endTurn(s: DamaState, me: 0 | 1, captured: boolean): DamaState {
  const energy = s.energy!.slice() as [number, number]
  if (captured) energy[me] = Math.min(DAMA_MAX_ENERGY, energy[me] + 1)
  // doppio passo: la prima mossa dopo averlo attivato non passa il turno
  if (s.double && s.double.by === me && s.double.stage === 'ready') {
    const again: DamaState = { ...s, energy, double: { by: me, stage: 'second' } }
    if (boardMoves(again).length) return again
  }
  const other = (1 - me) as 0 | 1
  energy[other] = Math.min(DAMA_MAX_ENERGY, energy[other] + 1)
  // le corazze di chi ha appena giocato durano i turni dell'avversario: scalano quando torna a me
  const armor = s.armor!.map((a) => (a.owner === other ? { ...a, left: a.left - 1 } : a)).filter((a) => a.left > 0)
  return { ...s, ...(s.frozen?.owner === me ? { frozen: null } : {}), energy, armor, turn: other, double: s.double && s.double.by === me ? null : s.double }
}
