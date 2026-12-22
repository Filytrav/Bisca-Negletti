import { describe, expect, it } from 'vitest'
import { createRng } from '../core/rng'
import { isPlay, playMoves, scopa, type ScopaState } from './scopa/engine'
import { scopaBot } from './scopa/bot'
import { dadi, type DadiState } from './dadi/engine'
import { dadiBot } from './dadi/bot'
import { memory, type MemoryState } from './memory/engine'
import { memoryBot } from './memory/bot'

const P = { poteri: 1 }

describe('Scopa coi poteri', () => {
  const base = (over: Partial<ScopaState>): ScopaState => ({ ...scopa.create(1, 2, P), turn: 0, energy: [6, 0], ...over })
  it('1 energia ogni due carte, +1 per scopa, massimo 6', () => {
    let s = base({ energy: [0, 0], table: ['C5'], hands: [['B5', 'C2', 'C3'], ['S9', 'S8', 'S10']] })
    s = scopa.apply(s, { card: 'B5', take: ['C5'] })
    expect(s.energy).toEqual([1, 0]) // scopa
    s = scopa.apply(s, { card: 'S9', take: [] })
    s = scopa.apply(s, { card: 'C2', take: [] })
    expect(s.energy).toEqual([2, 0]) // seconda carta
  })
  it('Calamita: scambia una mia carta col tavolo senza perdere il turno', () => {
    const s = scopa.apply(base({ table: ['C5', 'D7'], hands: [['B1', 'C2'], ['S9']] }), { t: 'magnet', give: 'B1', get: 'D7' })
    expect(s.hands[0]).toEqual(['D7', 'C2'])
    expect(s.table).toEqual(['C5', 'B1'])
    expect([s.turn, s.energy![0]]).toEqual([0, 1])
    expect(() => scopa.apply(s, { t: 'magnet', give: 'C2', get: 'C5' })).toThrow()
    // nello stesso turno non vale scopa
    const t = scopa.apply({ ...s, table: ['B7'] }, { card: 'D7', take: ['B7'] })
    expect([t.table.length, t.scope[0], t.magnet]).toEqual([0, 0, false])
  })
  it('Scopa d’oro: vale doppio una volta sola, ma la scopa contata è una', () => {
    let s = scopa.apply(base({ table: ['C5'], hands: [['B5', 'C2'], ['S9', 'S8']] }), { t: 'gold' })
    s = scopa.apply(s, { card: 'B5', take: ['C5'] })
    expect([s.scope[0], s.goldScope![0], s.gold![0]]).toEqual([1, 1, false])
    while (s.round === 0 && !s.over) s = scopa.apply(s, playMoves(s)[0])
    const b = s.lastRound!.breakdown[0]
    expect(b.points.scope).toBe(b.scope + 1)
  })
  it('Sbircia mostra una carta avversaria solo a chi la usa', () => {
    const s = scopa.apply(base({}), { t: 'peek' })
    expect(s.hands[1]).toContain(s.peeks![0].card)
    expect(s.peeks![0].by).toBe(0)
  })
  it('le 40 carte restano 40 anche coi poteri', () => {
    const rand = createRng(5)
    for (const [n, variant] of [[2, 'classica'], [4, 'scopone'], [4, 'assi']] as const) {
      let s = scopa.create(9, n, { ...P, variant })
      for (let i = 0; i < 300 && !s.over; i++) {
        const legal = scopa.legalMoves(s)
        const pw = legal.filter((m) => !isPlay(m))
        s = scopa.apply(s, pw.length ? pw[Math.floor(rand() * pw.length)] : legal[Math.floor(rand() * legal.length)])
        const all = [...s.deck, ...s.table, ...s.hands.flat(), ...s.taken.flat()]
        if (!s.over) expect(new Set(all).size).toBe(40)
      }
    }
  })
})

describe('Dadi bugiardi coi poteri', () => {
  const base = (over: Partial<DadiState>): DadiState => ({ ...dadi.create(3, 3, { ...P, first: 0 }), energy: [6, 0, 0], ...over })
  it('1 energia a turno, +1 a chi smaschera un bugiardo', () => {
    let s = base({ energy: [1, 0, 0], dice: [[2, 2, 2, 2, 2], [3, 3, 3, 3, 3], [4, 4, 4, 4, 4]] })
    s = dadi.apply(s, { t: 'bid', q: 3, v: 6 })
    expect(s.energy).toEqual([1, 1, 0])
    s = dadi.apply(s, { t: 'call' }) // giocatore 1 smaschera 0, che riparte
    expect(s.energy).toEqual([2, 2, 0])
  })
  it('Paracadute: chi perde il giro non perde il dado, poi è finito', () => {
    let s = dadi.apply(base({ dice: [[2, 2, 2, 2, 2], [3, 3, 3, 3, 3], [4, 4, 4, 4, 4]] }), { t: 'chute' })
    expect(s.turn).toBe(0)
    s = dadi.apply(dadi.apply(s, { t: 'bid', q: 3, v: 6 }), { t: 'call' })
    expect(s.count).toEqual([5, 5, 5])
    expect(s.last!.saved).toBe(true)
    expect(s.chute).toEqual([false, false, false])
  })
  it('Occhiata guarda chi ha puntato, Nuovi dadi cambia solo i miei', () => {
    const s = base({ turn: 1, energy: [0, 6, 0], bid: { q: 2, v: 3, by: 0 } })
    expect(dadi.apply(s, { t: 'peek' }).peeks![0]).toMatchObject({ by: 1, p: 0 })
    const r = dadi.apply(s, { t: 'reroll' })
    expect([r.dice[0], r.dice[2]]).toEqual([s.dice[0], s.dice[2]])
    expect(r.dice[1]).toHaveLength(5)
    expect(r.energy![1]).toBe(1)
  })
})

describe('Memory coi poteri', () => {
  const base = (over: Partial<MemoryState> = {}): MemoryState => ({ ...memory.create(4, 2, { ...P, pairs: 8 }), energy: [6, 0], ...over })
  const wrong = (s: MemoryState) => [0, s.cards.findIndex((c) => c !== s.cards[0])]
  const miss = (s: MemoryState) => wrong(s).reduce<MemoryState>((x, i) => memory.apply(x, i), s)
  it('1 energia a tentativo, 2 se si sbaglia', () => {
    expect(miss(base({ energy: [0, 0] })).energy).toEqual([2, 0])
    const s = base({ energy: [0, 0] })
    const twin = s.cards.findIndex((c, i) => i && c === s.cards[0])
    expect(memory.apply(memory.apply(s, 0), twin).energy).toEqual([1, 0])
  })
  it('Bis: un errore non passa il turno, il secondo sì', () => {
    let s = miss(memory.apply(base(), { t: 'bis' }))
    expect([s.turn, s.bis]).toEqual([0, false])
    s = miss(s)
    expect(s.turn).toBe(1)
  })
  it('Mescola scambia due carte e le fa dimenticare agli altri', () => {
    const s = base({ seen: Array(16).fill(true) })
    const [a, b] = wrong(s)
    const r = memory.apply(s, { t: 'swap', a, b })
    expect([r.cards[a], r.cards[b]]).toEqual([s.cards[b], s.cards[a]])
    expect([r.seen[a], r.seen[b], r.turn]).toEqual([false, false, 0])
    expect(() => memory.apply({ ...s, open: 3 }, { t: 'swap', a, b })).toThrow()
  })
  it('Lampo non gira la carta', () => {
    const r = memory.apply(base(), { t: 'peek', i: 5 })
    expect([r.open, r.seen[5], r.moveCount]).toEqual([null, false, 0])
  })
})

describe('i bot finiscono le partite coi poteri e li usano', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cases: [string, any, any, number, Record<string, unknown>][] = [['scopa', scopa, scopaBot, 2, {}], ['scopa', scopa, scopaBot, 4, {}], ['dadi', dadi, dadiBot, 2, {}], ['dadi', dadi, dadiBot, 5, {}], ['memory', memory, memoryBot, 2, { pairs: 12 }], ['memory', memory, memoryBot, 4, { pairs: 18 }]]
  it.each(cases)('%s', (_name, e, bot, n, opts) => {
    let used = 0
    for (let seed = 1; seed <= 25; seed++) {
      let s = e.create(seed * 31, n, { ...P, ...opts })
      let k = 0
      const rand = createRng(seed)
      while (!e.isOver(s) && k++ < 4000) s = e.apply(s, bot(s, seed % 3 ? 'medio' : 'facile', rand))
      expect(e.isOver(s)).toBe(true)
      used += (s.used as number[]).reduce((a, b) => a + b, 0)
      expect((s.energy as number[]).every((x) => x >= 0 && x <= 6)).toBe(true)
    }
    expect(used).toBeGreaterThan(25)
  })
})
