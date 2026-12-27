import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { canUse } from '../../core/picks'
import { createRng } from '../../core/rng'
import { pickByStyle } from '../style'
import { berths, crossCells, FLEET, N, navale, navaleCost, randomFleet, type NavaleMove, type NavalePower, type NavaleState } from './engine'

const neighbors = (c: number) => {
  const r = Math.floor(c / N)
  const k = c % N
  return [r > 0 ? c - N : -1, r < N - 1 ? c + N : -1, k > 0 ? c - 1 : -1, k < N - 1 ? c + 1 : -1].filter((x) => x >= 0)
}

/** quanto una flotta è spinta verso i bordi (il prudente) o in mezzo al mare (lo spericolato) */
const edgeCells = (ships: number[][]) => ships.flat().filter((c) => c % N === 0 || c % N === N - 1 || c < N || c >= N * (N - 1)).length

/** tra qualche flotta a caso, quella che piace al carattere: non sempre la stessa, sennò si impara */
function moodFleet(mood: BotMood, rand: () => number) {
  const fleets = Array.from({ length: 4 }, () => randomFleet(createRng(Math.floor(rand() * 1e9))))
  return fleets.reduce((a, b) => ((mood === 'prudente' ? edgeCells(b) - edgeCells(a) : edgeCells(a) - edgeCells(b)) > 0 ? b : a))
}

export function navaleBot(s: NavaleState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): NavaleMove {
  if (s.phase === 'place' && mood) return { t: 'place', ships: moodFleet(mood, rand) }
  if (s.phase === 'place') return { t: 'place', ships: randomFleet(createRng(Math.floor(rand() * 1e9))) }
  const me = s.turn
  const shots = s.shots[me]
  const shot = new Set(shots.map((x) => x.cell))
  const free = (c: number) => c >= 0 && !shot.has(c)
  // colpi a segno su navi non ancora affondate
  const enemy = s.ships[1 - me]!
  const sunkCells = new Set(shots.filter((x) => x.sunk !== null).flatMap((x) => enemy[x.sunk!]))
  const open = shots.filter((x) => x.hit && !sunkCells.has(x.cell)).map((x) => x.cell)
  const moves = navale.legalMoves(s).filter((m): m is { t: 'shot'; cell: number } => m.t === 'shot')
  // cercando le navi: il prudente spara lontano dai colpi già fatti, lo spericolato vicino a dove ha già colpito
  const hits = shots.filter((x) => x.hit)
  const dist = (a: number, b: number) => Math.abs(Math.floor(a / N) - Math.floor(b / N)) + Math.abs((a % N) - (b % N))
  const near = (c: number, list: { cell: number }[]) => list.reduce((d, x) => Math.min(d, dist(c, x.cell)), 8)
  const like = (c: number) => (mood === 'prudente' ? near(c, shots) : -near(c, hits))
  const hunt = (cells: number[]) => (mood ? { t: 'shot' as const, cell: pickByStyle(cells, like, rand) } : pick(cells))
  const pick = (cells: number[]) => ({ t: 'shot' as const, cell: cells[Math.floor(rand() * cells.length)] })

  // poteri: il bot li usa con un po' di criterio (Nonna Ping meno spesso)
  if (s.powers && level !== 'facile' ? true : s.powers && rand() < 0.4) {
    const can = (t: NavalePower, extra = 0) => s.energy![me] >= navaleCost(s)[t] + extra && canUse('navale', s, me, t)
    const myShips = s.ships[me]!
    const theirHits = new Set(s.shots[1 - me].filter((x) => x.hit).map((x) => x.cell))
    // scudo sulla nave più grande già colpita ma ancora a galla
    if (can('shield') && s.shield![me] === null && rand() < 0.5) {
      const hurt = myShips.map((sh, i) => ({ i, hit: sh.filter((c) => theirHits.has(c)).length, len: sh.length })).filter((x) => x.hit > 0 && x.hit < x.len)
      if (hurt.length) return { t: 'shield', ship: hurt.sort((a, b) => b.len - a.len)[0].i }
    }
    // bomba accanto a un colpo aperto
    if (can('bomb') && open.length) {
      const around = open.flatMap(neighbors).filter(free)
      if (around.length) {
        const best = around.sort((a, b) => crossCells(b).filter(free).length - crossCells(a).filter(free).length)[0]
        return { t: 'bomb', cell: best }
      }
    }
    // manovra: a metà partita porta una nave intatta accanto all'acqua già colpita, dove si cerca meno
    if (can('move') && !open.length && s.shots[1 - me].length > 25 && rand() < 0.5) {
      const tried = new Set(s.shots[1 - me].map((x) => x.cell))
      const spots = myShips.flatMap((_, ship) => berths(s, me, ship).map((cells) => ({ ship, cells, near: cells.flatMap(neighbors).filter((c) => tried.has(c)).length + rand() })))
      const best = spots.sort((a, b) => b.near - a.near)[0]
      if (best) return { t: 'move', ship: best.ship, cells: best.cells }
    }
    // siluro sulla riga più libera quando non c'è niente da inseguire
    if (can('torpedo') && !s.fired?.[me] && !open.length) {
      // righe e colonne: si sceglie la linea con più acqua libera
      let best: NavaleMove | null = null
      let bestFree = -1
      for (let r = 0; r < N; r++) {
        for (const vertical of [false, true]) {
          const f = Array.from({ length: N }, (_, k) => (vertical ? k * N + r : r * N + k)).filter(free).length + rand()
          if (f > bestFree) {
            bestFree = f
            best = vertical ? { t: 'torpedo', col: r } : { t: 'torpedo', row: r }
          }
        }
      }
      if (best && bestFree >= 1) return best
    }
  }

  if (level === 'facile') {
    if (open.length && rand() < (mood === 'prudente' ? 0.75 : mood === 'spericolato' ? 0.5 : 0.6)) {
      const around = open.flatMap(neighbors).filter(free)
      if (around.length) return pick(around)
    }
    return hunt(moves.map((m) => m.cell))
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
    return hunt(parity.length ? parity : moves.map((m) => m.cell))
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
    const v = score[m.cell] + rand() * 0.5 + (mood ? like(m.cell) * MOOD_WEIGHT[level] : 0)
    if (v > bv) {
      bv = v
      best = m.cell
    }
  }
  return { t: 'shot', cell: best }
}
