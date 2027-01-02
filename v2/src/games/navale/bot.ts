import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { canUse } from '../../core/picks'
import { createRng } from '../../core/rng'
import { pickByStyle } from '../style'
import { berths, crossCells, N, navale, navaleCost, randomFleet, type NavaleMove, type NavalePower, type NavaleState, type Shot } from './engine'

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

/**
 * Quanto è probabile trovare una nave in ogni casella, per chi ha sparato `shots`: si provano tutti i posti delle navi
 * ancora a galla. I posti che passano per un colpo a segno non ancora affondato contano molto di più.
 */
function density(shots: Shot[], ships: number[][]): number[] {
  const sunk = new Set(shots.filter((x) => x.sunk !== null).flatMap((x) => ships[x.sunk!]))
  const miss = new Set(shots.filter((x) => !x.hit).map((x) => x.cell))
  const open = new Set(shots.filter((x) => x.hit && !sunk.has(x.cell)).map((x) => x.cell))
  const score = new Array<number>(N * N).fill(0)
  for (const size of ships.flatMap((sh, i) => (shots.some((x) => x.sunk === i) ? [] : [sh.length])))
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++)
        for (const horiz of [true, false]) {
          if ((horiz ? c : r) + size > N) continue
          const cells = Array.from({ length: size }, (_, k) => (horiz ? r * N + c + k : (r + k) * N + c))
          if (cells.some((x) => miss.has(x) || sunk.has(x))) continue
          const weight = 30 ** cells.filter((x) => open.has(x)).length
          for (const x of cells) if (!open.has(x)) score[x] += weight
        }
  return score
}
const sum = (score: number[], cells: number[]) => cells.reduce((t, c) => t + score[c], 0)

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
    const chance = density(shots, enemy)
    // bomba dove c'è già un colpo a segno, sulla croce che ha più probabilità di prendere la nave
    if (can('bomb') && open.length) {
      const value = (c: number) => sum(chance, crossCells(c).filter(free))
      const best = moves.map((m) => m.cell).reduce((a, b) => (value(b) > value(a) ? b : a))
      return { t: 'bomb', cell: best }
    }
    // manovra: porta via la nave intatta che rischia di più, ma solo se trova un posto molto più sicuro
    if (can('move') && s.shots[1 - me].length > 15) {
      const danger = density(s.shots[1 - me], myShips)
      const risk = (cells: number[]) => sum(danger, cells) / cells.length
      const spots = myShips.flatMap((now, ship) => berths(s, me, ship).map((cells) => ({ ship, cells, left: risk(cells) + rand() * 0.01, gain: risk(now) - risk(cells), now: risk(now) })))
      const best = spots.filter((x) => x.left < x.now * 0.4).sort((a, b) => b.gain - a.gain)[0]
      if (best) return { t: 'move', ship: best.ship, cells: best.cells }
    }
    // siluro quando non c'è niente da inseguire, sulla riga o colonna dove è più facile trovare una nave
    if (can('torpedo') && !s.fired?.[me] && !open.length) {
      const lines = Array.from({ length: N }, (_, r) => r).flatMap((r) => [false, true].map((vertical) => ({ r, vertical, v: sum(chance, Array.from({ length: N }, (_, k) => (vertical ? k * N + r : r * N + k)).filter(free)) + rand() * 0.01 })))
      const best = lines.reduce((a, b) => (b.v > a.v ? b : a))
      if (best.v >= 1) return best.vertical ? { t: 'torpedo', col: best.r } : { t: 'torpedo', row: best.r }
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
    // si insegue la nave colpita: tra le caselle accanto, quella più probabile (due colpi in fila danno la direzione)
    const around = open.flatMap(neighbors).filter(free)
    if (around.length) {
      const chance = density(shots, enemy)
      const top = Math.max(...around.map((c) => chance[c]))
      return pick(level === 'difficile' ? around.filter((c) => chance[c] === top) : around.filter((c) => chance[c] >= top * 0.5))
    }
  }
  // caccia: densità di probabilità sulle navi rimaste (il Professore), scacchiera per Nonna Ping
  if (level === 'medio') {
    const parity = moves.map((m) => m.cell).filter((c) => (Math.floor(c / N) + (c % N)) % 2 === 0)
    return hunt(parity.length ? parity : moves.map((m) => m.cell))
  }
  const score = density(shots, enemy)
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
