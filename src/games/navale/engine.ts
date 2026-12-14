import type { Engine, GameResult } from '../../core/engine'
import { createRng } from '../../core/rng'

/**
 * Battaglia navale. Griglia 10×10, flotta: 5, 4, 3, 3, 2. Prima ognuno schiera le navi (a turno, in segreto),
 * poi si spara un colpo a testa a turno. Vince chi affonda per primo tutta la flotta avversaria.
 */
export const N = 10
export const FLEET = [5, 4, 3, 3, 2]
export const SHIP_NAMES: Record<number, string> = { 5: 'Portaerei', 4: 'Corazzata', 3: 'Incrociatore', 2: 'Cacciatorpediniere' }

export type NavaleMove = { t: 'place'; ships: number[][] } | { t: 'shot'; cell: number }

export interface Shot {
  cell: number
  hit: boolean
  /** indice della nave affondata con questo colpo */
  sunk: number | null
}

export interface NavaleState {
  phase: 'place' | 'battle'
  ships: (number[][] | null)[]
  /** colpi sparati da ciascun giocatore sulla griglia dell'altro */
  shots: Shot[][]
  turn: 0 | 1
  first: 0 | 1
  last: { by: 0 | 1; shot: Shot } | null
  winner: 0 | 1 | null
  seed: number
}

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

export const shipCells = (ships: number[][]) => new Set(ships.flat())

export function allSunk(ships: number[][], shots: Shot[]) {
  const hit = new Set(shots.filter((s) => s.hit).map((s) => s.cell))
  return ships.every((s) => s.every((c) => hit.has(c)))
}

export const navale: Engine<NavaleState, NavaleMove> = {
  id: 'navale',
  create: (seed, _n, opts) => {
    const first = Number(opts?.first ?? 0) as 0 | 1
    return { phase: 'place', ships: [null, null], shots: [[], []], turn: 0, first, last: null, winner: null, seed }
  },
  current: (s) => s.turn,
  numPlayers: () => 2,
  legalMoves(s) {
    if (s.winner !== null) return []
    if (s.phase === 'place') return [{ t: 'place', ships: randomFleet(createRng(s.seed * 7 + s.turn)) }]
    const shot = new Set(s.shots[s.turn].map((x) => x.cell))
    return Array.from({ length: N * N }, (_, i) => i).filter((i) => !shot.has(i)).map((cell) => ({ t: 'shot' as const, cell }))
  },
  apply(s, m) {
    if (m.t === 'place') {
      if (s.phase !== 'place' || s.ships[s.turn]) throw new Error('Flotta già schierata')
      if (!validFleet(m.ships)) throw new Error('Flotta non valida')
      const ships = s.ships.slice()
      ships[s.turn] = m.ships
      if (s.turn === 0) return { ...s, ships, turn: 1 }
      return { ...s, ships, phase: 'battle', turn: s.first }
    }
    if (s.phase !== 'battle' || s.winner !== null) throw new Error('Non si spara ora')
    if (s.shots[s.turn].some((x) => x.cell === m.cell)) throw new Error('Casella già colpita')
    const enemy = s.ships[1 - s.turn]!
    const ship = enemy.findIndex((sh) => sh.includes(m.cell))
    const hit = ship >= 0
    const mine = [...s.shots[s.turn], { cell: m.cell, hit, sunk: null }]
    let sunk: number | null = null
    if (hit) {
      const hits = new Set(mine.filter((x) => x.hit).map((x) => x.cell))
      if (enemy[ship].every((c) => hits.has(c))) sunk = ship
    }
    mine[mine.length - 1] = { cell: m.cell, hit, sunk }
    const shots = s.shots.slice()
    shots[s.turn] = mine
    const won = allSunk(enemy, mine)
    return { ...s, shots, turn: won ? s.turn : ((1 - s.turn) as 0 | 1), last: { by: s.turn, shot: mine[mine.length - 1] }, winner: won ? s.turn : null }
  },
  isOver: (s) => s.winner !== null,
  result(s): GameResult {
    // punteggio = pezzi di nave nemica colpiti
    const scores = [0, 1].map((p) => s.shots[p].filter((x) => x.hit).length)
    return { teamScores: scores, winners: s.winner === null ? [] : [s.winner] }
  },
}
