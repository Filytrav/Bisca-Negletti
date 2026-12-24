import { describe, expect, it } from 'vitest'
import type { GameId } from '../core/engine'
import { ALL_POWERS, botPicks, cleanPicks, picksCode, readPicksCode, togglePick } from '../core/picks'
import { POWER_INFO } from '../core/powers'
import { createRng, shuffle } from '../core/rng'
import { matchPicks } from '../online/rooms'
import { ENGINES } from '../play/useMatch'
import { briscola, BRISCOLA_COST, type BriscolaState } from './briscola/engine'
import { briscolaBot } from './briscola/bot'
import { dadi, DADI_COST, totalDice, type DadiState } from './dadi/engine'
import { dadiBot } from './dadi/bot'
import { dama, DAMA_COST, boardMoves, type DamaState } from './dama/engine'
import { damaBot } from './dama/bot'
import { forza4, F4_COST, at, WALL, type Forza4State } from './forza4/engine'
import { forza4Bot } from './forza4/bot'
import { memory, MEMORY_COST, type MemoryState } from './memory/engine'
import { memoryBot } from './memory/bot'
import { navale, POWER_COST, berths, randomFleet, type NavaleState } from './navale/engine'
import { navaleBot } from './navale/bot'
import { playMoves, scopa, SCOPA_COST, type ScopaState } from './scopa/engine'
import { scopaBot } from './scopa/bot'

const COSTS: Record<string, Record<string, number>> = { briscola: BRISCOLA_COST, scopa: SCOPA_COST, dadi: DADI_COST, memory: MEMORY_COST, forza4: F4_COST, dama: DAMA_COST, navale: POWER_COST }
const GAMES = Object.keys(ALL_POWERS) as GameId[]
const opts = (...picks: string[][]) => ({ poteri: 1, first: 0, picks })

describe('scelta di 3 poteri', () => {
  it('nomi e costi mostrati sono quelli dei motori', () => {
    for (const g of GAMES) {
      expect(POWER_INFO[g].map((p) => p.id)).toEqual(ALL_POWERS[g])
      expect(Object.fromEntries(POWER_INFO[g].map((p) => [p.id, p.cost]))).toEqual(COSTS[g])
    }
  })
  it('sono sempre 3, diversi e validi', () => {
    expect(cleanPicks('briscola', undefined)).toEqual(['peek', 'swap', 'double'])
    expect(cleanPicks('briscola', ['insure', 'insure', 'boh'])).toEqual(['insure', 'peek', 'swap'])
    expect(cleanPicks('dadi', { 0: 'extra', 1: 'nojoker', 2: 'peek' })).toEqual(['extra', 'nojoker', 'peek'])
    expect(togglePick(['a', 'b', 'c'], 'd')).toEqual(['a', 'b', 'c'])
    expect(togglePick(['a', 'b', 'c'], 'b')).toEqual(['a', 'c'])
    for (const g of GAMES) expect(new Set(botPicks(g, 5, 1)).size).toBe(3)
    expect(readPicksCode(picksCode('scopa', ['lock', 'gold', 'peek']))).toEqual({ game: 'scopa', picks: ['lock', 'gold', 'peek'] })
    expect(readPicksCode('bet:1:2:3')).toBeNull()
  })
  it('un potere non scelto non si può usare; senza scelte valgono quelli di sempre', () => {
    const s = { ...briscola.create(1, 2, opts(['peek', 'redraw', 'insure'], ['peek', 'swap', 'double'])), energy: [6, 6] } as BriscolaState
    expect(() => briscola.apply(s, { t: 'double' })).toThrow('non scelto')
    const old = { ...briscola.create(1, 2, { poteri: 1, first: 0 }), energy: [6, 6] } as BriscolaState
    expect(old.picks).toBeUndefined()
    expect(() => briscola.apply(old, { t: 'insure' })).toThrow('non scelto')
    expect(briscola.apply(old, { t: 'double' }).double).toBe(0)
  })
  it('online: ogni posto porta i suoi, i bot scelgono da soli, i posti vuoti della Serata sono bot', () => {
    const seats = [{ kind: 'human' as const, name: 'A', picks: { scopa: ['lock', 'gold', 'peek'] } }, { kind: 'human' as const, name: 'B' }, { kind: 'bot' as const, name: 'C' }]
    const p = matchPicks('scopa', { poteri: 1 }, seats, [0, 1, 2, -1])!
    expect(p.slice(0, 2)).toEqual([['lock', 'gold', 'peek'], ['peek', 'magnet', 'gold']])
    expect(p.map((x) => x.length)).toEqual([3, 3, 3, 3])
    expect(matchPicks('scopa', {}, seats)).toBeNull()
  })
})

describe('Briscola: poteri nuovi', () => {
  it('Scarto: cambia la carta, il mazzo resta lungo uguale e la briscola resta in fondo', () => {
    const s = { ...briscola.create(3, 2, opts(['redraw', 'peek', 'swap'], ['peek', 'swap', 'double'])), energy: [4, 0] } as BriscolaState
    const card = s.hands[0][0]
    const t = briscola.apply(s, { t: 'redraw', card })
    expect(t.hands[0]).toHaveLength(3)
    expect(t.hands[0]).not.toContain(card)
    expect(t.deck).toContain(card)
    expect([t.deck.length, t.deck.at(-1), t.turn, t.energy![0]]).toEqual([s.deck.length, s.briscolaCard, 0, 0])
  })
  it('Assicurazione: chi perde la presa tiene i punti, il totale resta 120', () => {
    let s = { ...briscola.create(3, 2, opts(['insure', 'peek', 'swap'], ['peek', 'swap', 'double'])), trump: 'S', energy: [6, 0], hands: [['C1', 'B2', 'B4'], ['S2', 'B5', 'B6']] } as BriscolaState
    s = briscola.apply(briscola.apply(briscola.apply(s, { t: 'insure' }), 'C1'), 'S2')
    expect(s.bonus).toEqual([11, -11])
    expect(briscola.result(s).teamScores).toEqual([11, 0])
    expect([s.insured, s.lastTrick!.saved]).toEqual([[], [{ by: 0, points: 11 }]])
  })
})

describe('Scopa: poteri nuovi', () => {
  const base = (over: Partial<ScopaState>): ScopaState => ({ ...scopa.create(1, 2, opts(['lock', 'redraw', 'gold'], ['magnet', 'peek', 'gold'])), energy: [6, 6], ...over })
  it('Lucchetto: chi viene dopo non prende la carta (nemmeno con la Calamita), poi si riapre', () => {
    let s = scopa.apply(base({ table: ['D7', 'C5'], hands: [['B1', 'C2', 'S3'], ['S7', 'S5', 'S9']] }), { t: 'lock', card: 'D7' })
    s = scopa.apply(s, { card: 'B1', take: [] })
    expect(playMoves(s).some((m) => m.take.includes('D7'))).toBe(false)
    expect(() => scopa.apply(s, { t: 'magnet', give: 'S9', get: 'D7' })).toThrow()
    s = scopa.apply(s, { card: 'S9', take: [] })
    expect(s.lock).toBeNull()
  })
  it('Scarto: le carte restano 40', () => {
    const s = base({})
    const t = scopa.apply(s, { t: 'redraw', card: s.hands[0][0] })
    expect(new Set([...t.deck, ...t.table, ...t.hands.flat()]).size).toBe(40)
    expect(t.hands[0]).not.toContain(s.hands[0][0])
  })
})

describe('Dadi: poteri nuovi', () => {
  const base = (over: Partial<DadiState>): DadiState => ({ ...dadi.create(1, 2, opts(['nojoker', 'extra', 'chute'], ['peek', 'reroll', 'chute'])), energy: [6, 6], dice: [[1, 1, 3, 3, 4], [1, 5, 5, 6, 6]], ...over })
  it('Niente jolly: gli 1 non contano, solo per quel giro', () => {
    let s = dadi.apply(base({ turn: 1 }), { t: 'bid', q: 4, v: 3 })
    s = dadi.apply(dadi.apply(s, { t: 'nojoker' }), { t: 'call' })
    expect([s.last!.count, s.last!.loser, s.last!.noJoker, s.noJoker]).toEqual([2, 1, true, false])
  })
  it('Dado in più: conta nel giro e poi sparisce', () => {
    let s = dadi.apply(base({}), { t: 'extra' })
    expect([s.dice[0].length, totalDice(s), s.count[0]]).toEqual([6, 11, 5])
    expect(() => dadi.apply({ ...s, energy: [6, 6] }, { t: 'extra' })).toThrow()
    s = dadi.apply(dadi.apply(s, { t: 'bid', q: 11, v: 2 }), { t: 'call' })
    expect([s.dice[0].length, totalDice(s)]).toEqual([4, 9])
  })
})

describe('Memory: poteri nuovi', () => {
  const base = (over: Partial<MemoryState>): MemoryState => ({ ...memory.create(1, 2, { ...opts(['lock', 'third', 'peek'], ['peek', 'swap', 'bis']), pairs: 8 }), cards: ['C1', 'C1', 'D1', 'D1', 'S1', 'S1', 'B1', 'B1', 'C8', 'C8', 'D8', 'D8', 'S8', 'S8', 'B8', 'B8'], energy: [6, 6], ...over })
  it('Terza carta: con due diverse se ne gira una terza', () => {
    let s = memory.apply(base({}), { t: 'third' })
    s = memory.apply(memory.apply(s, 0), 2)
    expect([s.open, s.open2, s.turn]).toEqual([0, 2, 0])
    const ok = memory.apply(s, 3)
    expect([ok.scores[0], ok.turn, ok.open, ok.open2, ok.third, ok.last!.c]).toEqual([1, 0, null, null, false, 0])
    expect(ok.taken[0]).toBeNull()
    expect(memory.apply(s, 5).turn).toBe(1)
  })
  it('Lucchetto: vale per il turno dopo e poi si apre', () => {
    let s = memory.apply(base({}), { t: 'lock', i: 4 })
    s = memory.apply(memory.apply(s, 0), 2)
    expect(memory.legalMoves(s)).not.toContain(4)
    expect(() => memory.apply(s, 4)).toThrow()
    s = memory.apply(memory.apply(s, 0), 2)
    expect([s.turn, s.lock]).toEqual([0, null])
  })
})

describe('Forza 4: poteri nuovi', () => {
  const base = (over: Partial<Forza4State>): Forza4State => ({ ...forza4.create(1, 2, opts(['wall', 'under', 'bomb'], ['block', 'bomb', 'jolly'])), energy: [6, 0], ...over })
  it('Muro: finisce il turno e quattro muri non fanno quaterna', () => {
    const board = Array(42).fill(0)
    for (const c of [0, 1, 2]) board[at(5, c)] = WALL
    const s = forza4.apply(base({ board, moveCount: 3 }), { t: 'wall', col: 3 })
    expect([s.board[at(5, 3)], s.over, s.turn]).toEqual([WALL, false, 1])
  })
  it('Dal basso: la colonna sale e può chiudere la quaterna di uno dei due', () => {
    const board = Array(42).fill(0)
    for (const c of [0, 1, 2]) board[at(5, c)] = 1
    board[at(5, 3)] = 2
    const s = forza4.apply(base({ board }), { t: 'under', col: 3 })
    expect([s.board[at(5, 3)], s.board[at(4, 3)], s.winner]).toEqual([1, 2, 0])
  })
})

describe('Dama: poteri nuovi', () => {
  const base = (cells: Record<number, number>, over: Partial<DamaState> = {}): DamaState => ({ ...dama.create(1, 2, opts(['freeze', 'retreat', 'armor'], ['armor', 'swap', 'double'])), board: Array.from({ length: 64 }, (_, i) => cells[i] ?? 0), energy: [6, 0], ...over })
  it('Gelo: il pezzo salta un turno, ma non se è l’unico che può muoversi', () => {
    let s = dama.apply(base({ 54: 1, 0: -1, 4: -1 }), { t: 'freeze', sq: 0 })
    s = dama.apply(s, boardMoves(s)[0])
    expect(boardMoves(s).every((m) => m.path[0] === 4)).toBe(true)
    s = dama.apply(s, boardMoves(s)[0])
    expect(s.frozen).toBeNull()
    let one = dama.apply(base({ 54: 1, 0: -1 }), { t: 'freeze', sq: 0 })
    one = dama.apply(one, boardMoves(one)[0])
    expect(boardMoves(one).length).toBeGreaterThan(0)
  })
  it('Ritirata: la pedina torna indietro e passa il turno', () => {
    const s = base({ 36: 1, 0: -1 })
    const t = dama.apply(s, { t: 'retreat', from: 36, to: 45 })
    expect([t.board[36], t.board[45], t.turn]).toEqual([0, 1, 1])
    expect(() => dama.apply(s, { t: 'retreat', from: 36, to: 27 })).toThrow()
  })
})

describe('Battaglia navale: Manovra', () => {
  it('sposta solo navi mai colpite, dove non si è ancora sparato', () => {
    let s = navale.create(1, 2, opts(['move', 'radar', 'bomb'], ['radar', 'bomb', 'shield'])) as NavaleState
    s = navale.apply(navale.apply(s, { t: 'place', ships: randomFleet(createRng(1)) }), { t: 'place', ships: randomFleet(createRng(2)) })
    const hit = s.ships[0]![0][0]
    s = { ...s, energy: [6, 0], shots: [[], [{ cell: hit, hit: true, sunk: null }]] }
    expect(berths(s, 0, 0)).toEqual([])
    const cells = berths(s, 0, 4)[0]
    const t = navale.apply(s, { t: 'move', ship: 4, cells })
    expect([t.ships[0]![4], t.turn, t.energy![0]]).toEqual([cells, 0, 1])
    expect(() => navale.apply(s, { t: 'move', ship: 4, cells: s.ships[0]![0].slice(0, 2) })).toThrow()
  })
})

const BOTS = { briscola: briscolaBot, scopa: scopaBot, dadi: dadiBot, memory: memoryBot, forza4: forza4Bot, dama: damaBot, navale: navaleBot } as Record<string, (s: never, l: 'facile' | 'medio', r: () => number) => unknown>
describe('partite intere con scelte a caso', () => {
  for (const g of GAMES)
    it(`${g}: mosse a caso (poteri compresi) e bot arrivano in fondo`, () => {
      const E = ENGINES[g]
      for (let k = 0; k < 12; k++) {
        const rand = createRng(k * 31 + 5)
        const n = ['scopa', 'dadi', 'memory', 'briscola'].includes(g) && k % 3 === 2 ? 4 : 2
        const picks = Array.from({ length: n }, () => shuffle(ALL_POWERS[g]!.slice(), rand).slice(0, 3))
        let s = E.create(k + 1, n, { poteri: 1, first: k % n, picks, ...(g === 'memory' ? { pairs: 8 } : {}) })
        let i = 0
        while (!E.isOver(s) && i++ < 4000) {
          const legal = E.legalMoves(s)
          const powers = legal.filter((m) => typeof m === 'object' && 't' in (m as object))
          const move = k % 2 ? BOTS[g](s as never, 'facile', rand) : powers.length && rand() < 0.4 ? powers[Math.floor(rand() * powers.length)] : legal[Math.floor(rand() * legal.length)]
          s = E.apply(s, move)
        }
        expect(E.isOver(s)).toBe(true)
        if (g === 'briscola') expect((s as BriscolaState).taken.flat()).toHaveLength(40)
      }
    }, 60000)
})
