import type { BotLevel } from '../../core/brand'
import { createRng } from '../../core/rng'
import { FLEET, N, navale, randomFleet, type NavaleMove, type NavaleState } from './engine'

const neighbors = (c: number) => {
  const r = Math.floor(c / N)
  const k = c % N
  return [r > 0 ? c - N : -1, r < N - 1 ? c + N : -1, k > 0 ? c - 1 : -1, k < N - 1 ? c + 1 : -1].filter((x) => x >= 0)
}

export function navaleBot(s: NavaleState, level: BotLevel, rand: () => number = Math.random): NavaleMove {
  if (s.phase === 'place') return { t: 'place', ships: randomFleet(createRng(Math.floor(rand() * 1e9))) }
  const me = s.turn
  const shots = s.shots[me]
  const shot = new Set(shots.map((x) => x.cell))
  const free = (c: number) => c >= 0 && !shot.has(c)
  // colpi a segno su navi non ancora affondate
  const enemy = s.ships[1 - me]!
  const sunkCells = new Set(shots.filter((x) => x.sunk !== null).flatMap((x) => enemy[x.sunk!]))
  const open = shots.filter((x) => x.hit && !sunkCells.has(x.cell)).map((x) => x.cell)
  const moves = navale.legalMoves(s) as { t: 'shot'; cell: number }[]
  const pick = (cells: number[]) => ({ t: 'shot' as const, cell: cells[Math.floor(rand() * cells.length)] })

  if (level === 'facile') {
    if (open.length && rand() < 0.6) {
      const around = open.flatMap(neighbors).filter(free)
      if (around.length) return pick(around)
    }
    return pick(moves.map((m) => m.cell))
  }
  if (open.length) {
    // bersaglio: se ci sono due colpi in fila, prosegui sulla linea
    if (open.length >= 2) {
      const sorted = open.slice().sort((a, b) => a - b)
      const sameRow = sorted.every((c) => Math.floor(c / N) === Math.floor(sorted[0] / N))
      const ends = sameRow
        ? [sorted[0] % N > 0 ? sorted[0] - 1 : -1, sorted.at(-1)! % N < N - 1 ? sorted.at(-1)! + 1 : -1]
        : [sorted[0] - N, sorted.at(-1)! + N]
      const line = ends.filter((c) => c >= 0 && c < N * N && free(c))
      if (line.length) return pick(line)
    }
    const around = open.flatMap(neighbors).filter(free)
    if (around.length) return pick(around)
  }
  // caccia: densità di probabilità sulle navi rimaste (il Professore), scacchiera per Nonna Ping
  const remaining = FLEET.filter((_, i) => !shots.some((x) => x.sunk === i))
  if (level === 'medio') {
    const parity = moves.map((m) => m.cell).filter((c) => (Math.floor(c / N) + (c % N)) % 2 === 0)
    return pick(parity.length ? parity : moves.map((m) => m.cell))
  }
  const misses = new Set(shots.filter((x) => !x.hit).map((x) => x.cell))
  const score = new Array(N * N).fill(0)
  for (const size of remaining)
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        for (const horiz of [true, false]) {
          const cells = Array.from({ length: size }, (_, k) => (horiz ? (c + k < N ? r * N + c + k : -1) : r + k < N ? (r + k) * N + c : -1))
          if (cells.some((x) => x < 0 || misses.has(x) || sunkCells.has(x))) continue
          for (const x of cells) if (!shot.has(x)) score[x]++
        }
      }
  let best = -1
  let bv = -1
  for (const m of moves) {
    const v = score[m.cell] + rand() * 0.5
    if (v > bv) {
      bv = v
      best = m.cell
    }
  }
  return { t: 'shot', cell: best }
}
