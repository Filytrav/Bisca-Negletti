import type { Engine, GameResult } from '../../core/engine'
import { type PowerUses, canUse, picksOf, spendUse, usesOf } from '../../core/picks'
import { createRng } from '../../core/rng'

/**
 * Battaglia navale. Griglia 10×10, flotta: 5, 4, 3, 3, 2. Prima ognuno schiera le navi (a turno, in segreto),
 * poi si spara un colpo a testa a turno. Vince chi affonda per primo tutta la flotta avversaria.
 */
export const N = 10
export const FLEET = [5, 4, 3, 3, 2]
export const SHIP_NAMES: Record<number, string> = { 5: 'Portaerei', 4: 'Corazzata', 3: 'Incrociatore', 2: 'Cacciatorpediniere' }

/**
 * Mosse. Con i poteri (opts.poteri) ci sono anche:
 * - radar: scopre quante caselle di nave ci sono nel 3×3 attorno a cell (non finisce il turno)
 * - scudo: protegge una tua nave dal prossimo colpo (non finisce il turno)
 * - bomba: colpisce a croce (cell e le 4 vicine)
 * - siluro: parte da sinistra sulla riga e si ferma sulla prima nave che trova
 */
export type NavaleMove =
  | { t: 'place'; ships: number[][] }
  | { t: 'shot'; cell: number }
  | { t: 'radar'; cell: number }
  | { t: 'shield'; ship: number }
  | { t: 'bomb'; cell: number }
  /** siluro lungo una riga (parte da sinistra) o, dalla v73, lungo una colonna (parte dall'alto) */
  | { t: 'torpedo'; row: number }
  | { t: 'torpedo'; col: number }
  /** manovra: sposta una propria nave mai colpita (non finisce il turno) */
  | { t: 'move'; ship: number; cells: number[] }

export type NavalePower = 'radar' | 'shield' | 'bomb' | 'torpedo' | 'move'
/** costo in energia */
export const POWER_COST: Record<NavalePower, number> = { radar: 3, shield: 3, bomb: 4, torpedo: 6, move: 5 }
/** costi di prima del 19/12 (v73): valgono per replay e partite salvate prima del cambio */
export const POWER_COST_V1: Record<NavalePower, number> = { radar: 2, shield: 2, bomb: 3, torpedo: 4, move: 5 }
/** costi dalla v73 alla v98 */
export const POWER_COST_V2: typeof POWER_COST = { ...POWER_COST, torpedo: 4 }
/** costi della partita: quelli vecchi solo se la partita è nata coi costi vecchi */
export const navaleCost = (s: { oldCosts?: boolean; costsV2?: boolean }) => (s.oldCosts ? POWER_COST_V1 : s.costsV2 ? POWER_COST_V2 : POWER_COST)
export const MAX_ENERGY = 6

export interface Shot {
  cell: number
  hit: boolean
  /** indice della nave affondata con questo colpo */
  sunk: number | null
}

export interface Scan {
  cell: number
  /** caselle di nave non ancora colpite nel 3×3 */
  count: number
  /** quanti colpi avevo già sparato: i colpi a segno venuti dopo fanno scendere il conto sullo schermo */
  after?: number
}

export interface NavaleState {
  /** partita coi costi dei poteri di prima della v73 (replay e salvataggi vecchi) */
  oldCosts?: boolean
  /** partita coi costi dalla v73 alla v98 */
  costsV2?: boolean
  /** chi ha già lanciato il siluro: uno a partita (manca nelle partite di prima della v100) */
  fired?: [boolean, boolean]
  /** usi dei poteri coi limiti (vedi POWER_LIMIT); assente = partita di prima della v105 */
  uses?: PowerUses
  phase: 'place' | 'battle'
  ships: (number[][] | null)[]
  /** colpi sparati da ciascun giocatore sulla griglia dell'altro */
  shots: Shot[][]
  turn: 0 | 1
  first: 0 | 1
  last: {
    by: 0 | 1
    shot: Shot
    /** tutti i colpi di questa mossa (bomba, siluro) */
    shots?: Shot[]
    power?: NavalePower
    /** il colpo è finito sullo scudo */
    blocked?: boolean
  } | null
  winner: 0 | 1 | null
  seed: number
  /** modalità con i poteri */
  powers?: boolean
  energy?: [number, number]
  /** colpi a segno di fila (2 = +1 energia) */
  combo?: [number, number]
  /** nave protetta da ciascuno (indice) o null */
  shield?: [number | null, number | null]
  /** radar usati da ciascuno */
  scans?: [Scan[], Scan[]]
  /** poteri usati da ciascuno */
  used?: [number, number]
  /** poteri scelti da ognuno prima della partita */
  picks?: string[][]
  /** ultima manovra: serve solo per avvisare, non dice quale nave */
  lastMoveBy?: { by: 0 | 1; n: number } | null
}

const around = (c: number, diag: boolean) => {
  const r = Math.floor(c / N)
  const k = c % N
  const out: number[] = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!diag && dr && dc) continue
      const rr = r + dr
      const cc = k + dc
      if (rr >= 0 && rr < N && cc >= 0 && cc < N) out.push(rr * N + cc)
    }
  return out
}
/** caselle della bomba a croce */
export const crossCells = (c: number) => around(c, false)
/** caselle del radar */
export const scanCells = (c: number) => around(c, true)

export function validFleet(ships: number[][]): boolean {
  if (ships.length !== FLEET.length) return false
  const sizes = ships.map((s) => s.length).sort((a, b) => b - a)
  if (sizes.join() !== [...FLEET].sort((a, b) => b - a).join()) return false
  const used = new Set<number>()
  for (const s of ships) {
    const sorted = s.slice().sort((a, b) => a - b)
    const rows = new Set(sorted.map((c) => Math.floor(c / N)))
    const step = rows.size === 1 ? 1 : N
    for (let i = 0; i < sorted.length; i++) {
      const c = sorted[i]
      if (c < 0 || c >= N * N || used.has(c)) return false
      if (i && c - sorted[i - 1] !== step) return false
      used.add(c)
    }
    if (rows.size !== 1 && new Set(sorted.map((c) => c % N)).size !== 1) return false
  }
  return true
}

/** flotta a caso, navi che non si toccano nemmeno di lato (più bello da vedere) */
export function randomFleet(rand: () => number): number[][] {
  for (;;) {
    const ships: number[][] = []
    const blocked = new Set<number>()
    let ok = true
    for (const size of FLEET) {
      let placed = false
      for (let tries = 0; tries < 200 && !placed; tries++) {
        const horiz = rand() < 0.5
        const r = Math.floor(rand() * (horiz ? N : N - size + 1))
        const c = Math.floor(rand() * (horiz ? N - size + 1 : N))
        const cells = Array.from({ length: size }, (_, k) => (horiz ? r * N + c + k : (r + k) * N + c))
        if (cells.some((x) => blocked.has(x))) continue
        ships.push(cells)
        for (const x of cells) {
          const xr = Math.floor(x / N)
          const xc = x % N
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const rr = xr + dr
            const cc = xc + dc
            if (rr >= 0 && rr < N && cc >= 0 && cc < N) blocked.add(rr * N + cc)
          }
        }
        placed = true
      }
      if (!placed) ok = false
    }
    if (ok) return ships
  }
}

/** la nave non è mai stata colpita: si può spostare */
export const untouched = (s: NavaleState, p: number, ship: number) => !s.shots[1 - p].some((x) => s.ships[p]![ship]?.includes(x.cell))
/** posti dove il giocatore p può spostare una nave: acqua mai colpita e senza altre navi */
export function berths(s: NavaleState, p: number, ship: number): number[][] {
  if (!untouched(s, p, ship)) return []
  const taken = new Set([...s.shots[1 - p].map((x) => x.cell), ...s.ships[p]!.flatMap((sh, i) => (i === ship ? [] : sh))])
  const now = [...s.ships[p]![ship]].sort((a, b) => a - b).join()
  const len = s.ships[p]![ship].length
  const out: number[][] = []
  for (const step of [1, N])
    for (let r = 0; r < (step === N ? N - len + 1 : N); r++)
      for (let c = 0; c < (step === 1 ? N - len + 1 : N); c++) {
        const cells = Array.from({ length: len }, (_, k) => r * N + c + k * step)
        if (cells.join() !== now && !cells.some((x) => taken.has(x))) out.push(cells)
      }
  return out
}

export const shipCells = (ships: number[][]) => new Set(ships.flat())

export function allSunk(ships: number[][], shots: Shot[]) {
  const hit = new Set(shots.filter((s) => s.hit).map((s) => s.cell))
  return ships.every((s) => s.every((c) => hit.has(c)))
}

export const navale: Engine<NavaleState, NavaleMove> = {
  id: 'navale',
  create: (seed, _n, opts) => {
    const first = Number(opts?.first ?? 0) as 0 | 1
    const base: NavaleState = { phase: 'place', ships: [null, null], shots: [[], []], turn: 0, first, last: null, winner: null, seed }
    if (!opts?.poteri) return base
    return { ...base, powers: true, ...(opts?.costi === 1 ? { oldCosts: true } : opts?.costi === 2 ? { costsV2: true } : {}), ...(opts.costi && Number(opts.costi) < 4 ? {} : { fired: [false, false] as [boolean, boolean] }), energy: [0, 0], combo: [0, 0], shield: [null, null], scans: [[], []], used: [0, 0], ...picksOf('navale', opts, 2), ...usesOf(opts, 2) }
  },
  current: (s) => s.turn,
  numPlayers: () => 2,
  legalMoves(s) {
    if (s.winner !== null) return []
    if (s.phase === 'place') return [{ t: 'place', ships: randomFleet(createRng(s.seed * 7 + s.turn)) }]
    const shot = new Set(s.shots[s.turn].map((x) => x.cell))
    const free = Array.from({ length: N * N }, (_, i) => i).filter((i) => !shot.has(i))
    const moves: NavaleMove[] = free.map((cell) => ({ t: 'shot' as const, cell }))
    if (!s.powers) return moves
    const e = s.energy![s.turn]
    const can = (t: NavalePower) => e >= navaleCost(s)[t] && canUse('navale', s, s.turn, t)
    if (can('move')) s.ships[s.turn]!.forEach((_, ship) => berths(s, s.turn, ship).forEach((cells) => moves.push({ t: 'move', ship, cells })))
    if (can('bomb')) for (const cell of free) moves.push({ t: 'bomb', cell })
    if (can('torpedo') && !s.fired?.[s.turn]) {
      for (let row = 0; row < N; row++) if (free.some((c) => Math.floor(c / N) === row)) moves.push({ t: 'torpedo', row })
      for (let col = 0; col < N; col++) if (free.some((c) => c % N === col)) moves.push({ t: 'torpedo', col })
    }
    if (can('radar')) for (const cell of free) moves.push({ t: 'radar', cell })
    if (can('shield') && s.shield![s.turn] === null) {
      const hits = new Set(s.shots[1 - s.turn].filter((x) => x.hit).map((x) => x.cell))
      s.ships[s.turn]!.forEach((sh, i) => {
        if (!sh.every((c) => hits.has(c))) moves.push({ t: 'shield', ship: i })
      })
    }
    return moves
  },
  apply(s, m) {
    if (m.t === 'place') {
      if (s.phase !== 'place' || s.ships[s.turn]) throw new Error('Flotta già schierata')
      if (!validFleet(m.ships)) throw new Error('Flotta non valida')
      const ships = s.ships.slice()
      ships[s.turn] = m.ships
      if (s.turn === 0) return { ...s, ships, turn: 1 }
      return { ...s, ships, phase: 'battle', turn: s.first, ...(s.powers ? { energy: (s.first === 0 ? [1, 0] : [0, 1]) as [number, number] } : {}) }
    }
    if (s.phase !== 'battle' || s.winner !== null) throw new Error('Non si spara ora')
    const me = s.turn
    if (m.t !== 'shot' && !s.powers) throw new Error('Poteri non attivi')
    if (m.t !== 'shot') {
      spendUse('navale', s, me, m.t)
      const cost = navaleCost(s)[m.t]
      if (s.energy![me] < cost) throw new Error('Energia insufficiente')
      if (m.t === 'torpedo' && s.fired?.[me]) throw new Error('Siluro già lanciato')
    }
    const pay = (st: NavaleState, power: NavalePower): NavaleState => {
      const energy = st.energy!.slice() as [number, number]
      energy[me] -= navaleCost(s)[power]
      const used = st.used!.slice() as [number, number]
      used[me]++
      const fired = power === 'torpedo' && st.fired ? { fired: st.fired.map((x, p) => x || p === me) as [boolean, boolean] } : {}
      return { ...st, ...spendUse('navale', st, me, power), energy, used, ...fired }
    }
    // poteri che non finiscono il turno
    if (m.t === 'radar') {
      const enemy = s.ships[1 - me]!
      const hits = new Set(s.shots[me].filter((x) => x.hit).map((x) => x.cell))
      const cells = new Set(enemy.flat())
      const count = scanCells(m.cell).filter((c) => cells.has(c) && !hits.has(c)).length
      const scans = s.scans!.slice() as [Scan[], Scan[]]
      scans[me] = [...scans[me], { cell: m.cell, count, after: s.shots[me].length }]
      return { ...pay(s, 'radar'), scans }
    }
    if (m.t === 'move') {
      const cells = [...m.cells].sort((a, b) => a - b)
      if (!s.ships[me]![m.ship] || !berths(s, me, m.ship).some((b) => b.join() === cells.join())) throw new Error('Manovra non valida')
      const ships = s.ships.slice()
      ships[me] = s.ships[me]!.map((sh, i) => (i === m.ship ? cells : sh))
      return { ...pay(s, 'move'), ships, lastMoveBy: { by: me, n: (s.lastMoveBy?.n ?? 0) + 1 } }
    }
    if (m.t === 'shield') {
      if (s.shield![me] !== null) throw new Error('Scudo già attivo')
      if (!s.ships[me]![m.ship]) throw new Error('Nave inesistente')
      const shield = s.shield!.slice() as [number | null, number | null]
      shield[me] = m.ship
      return { ...pay(s, 'shield'), shield }
    }

    const enemy = s.ships[1 - me]!
    const already = new Set(s.shots[me].map((x) => x.cell))
    let targets: number[]
    if (m.t === 'shot') {
      if (already.has(m.cell)) throw new Error('Casella già colpita')
      targets = [m.cell]
    } else if (m.t === 'bomb') {
      if (already.has(m.cell)) throw new Error('Casella già colpita')
      targets = crossCells(m.cell).filter((c) => !already.has(c))
    } else {
      // siluro: da sinistra lungo la riga (o dall'alto lungo la colonna), attraversa l'acqua finché incontra una nave
      targets = []
      const shipCellsSet = new Set(enemy.flat())
      for (let k = 0; k < N; k++) {
        const c = 'col' in m ? k * N + m.col : m.row * N + k
        if (already.has(c)) continue
        targets.push(c)
        if (shipCellsSet.has(c)) break
      }
      if (!targets.length) throw new Error('Linea già tutta colpita')
    }

    let st: NavaleState = m.t === 'shot' ? s : pay(s, m.t)
    let shield = st.shield ? (st.shield.slice() as [number | null, number | null]) : undefined
    let blocked = false
    const mine = [...st.shots[me]]
    const fired: Shot[] = []
    for (const cell of targets) {
      const ship = enemy.findIndex((sh) => sh.includes(cell))
      // lo scudo del nemico assorbe il primo colpo su quella nave
      if (ship >= 0 && shield && shield[1 - me] === ship) {
        shield[1 - me] = null
        blocked = true
        continue
      }
      const hit = ship >= 0
      let sunk: number | null = null
      mine.push({ cell, hit, sunk })
      if (hit) {
        const hits = new Set(mine.filter((x) => x.hit).map((x) => x.cell))
        if (enemy[ship].every((c) => hits.has(c))) sunk = ship
      }
      mine[mine.length - 1] = { cell, hit, sunk }
      fired.push(mine[mine.length - 1])
    }
    const shots = st.shots.slice()
    shots[me] = mine
    const won = allSunk(enemy, mine)
    const next = (won ? me : 1 - me) as 0 | 1
    const main: Shot = fired.find((x) => x.sunk !== null) ?? fired.find((x) => x.hit) ?? fired[0] ?? { cell: targets[0], hit: false, sunk: null }
    st = {
      ...st,
      shots,
      turn: next,
      last: { by: me, shot: main, ...(m.t !== 'shot' ? { shots: fired, power: m.t } : {}), ...(blocked ? { blocked: true } : {}) },
      winner: won ? me : null,
      ...(shield ? { shield } : {}),
    }
    if (st.powers && !won) {
      const energy = st.energy!.slice() as [number, number]
      const combo = st.combo!.slice() as [number, number]
      // due colpi a segno di fila (solo col cannone): +1 energia
      if (m.t === 'shot') {
        combo[me] = fired[0]?.hit ? combo[me] + 1 : 0
        if (combo[me] >= 2) {
          energy[me] = Math.min(MAX_ENERGY, energy[me] + 1)
          combo[me] = 0
        }
      }
      // a ogni turno +1
      energy[next] = Math.min(MAX_ENERGY, energy[next] + 1)
      st = { ...st, energy, combo }
    }
    return st
  },
  isOver: (s) => s.winner !== null,
  result(s): GameResult {
    // punteggio = pezzi di nave nemica colpiti
    const scores = [0, 1].map((p) => s.shots[p].filter((x) => x.hit).length)
    return { teamScores: scores, winners: s.winner === null ? [] : [s.winner] }
  },
}
