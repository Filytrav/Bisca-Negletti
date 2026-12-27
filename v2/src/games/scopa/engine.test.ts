import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { scopaBot } from './bot'
import { playMoves, breakdown, primieraOf, scopa, type ScopaState } from './engine'

const base = (over: Partial<ScopaState>): ScopaState => ({ ...scopa.create(7, 2), ...over })

describe('Scopa', () => {
  it('4 carte in tavola e 3 a testa', () => {
    const s = scopa.create(3, 2)
    expect(s.table.length).toBe(4)
    expect(s.hands.map((h) => h.length)).toEqual([3, 3])
    expect(s.deck.length).toBe(30)
  })
  it('presa singola obbligatoria se esiste una carta uguale', () => {
    const s = base({ turn: 0, table: ['C5', 'D2', 'S3'], hands: [['B5'], ['C1']], deck: ['C9'] })
    const moves = scopa.legalMoves(s)
    expect(moves).toEqual([{ card: 'B5', take: ['C5'] }])
  })
  it('presa per somma quando non c’è carta uguale', () => {
    const s = base({ turn: 0, table: ['D2', 'S3', 'C4'], hands: [['B5'], ['C1']], deck: ['C9'] })
    expect(scopa.legalMoves(s)).toEqual([{ card: 'B5', take: ['D2', 'S3'] }])
  })
  it('svuotare il tavolo è scopa, ma non con l’ultima giocata', () => {
    let s = base({ turn: 0, table: ['C5'], hands: [['B5', 'C1'], ['D9']], deck: ['S1', 'S2', 'S3'], scope: [0, 0] })
    s = scopa.apply(s, { card: 'B5', take: ['C5'] })
    expect(s.scope[0]).toBe(1)
    let last = base({ turn: 0, table: ['C5'], hands: [['B5'], []], deck: [], scope: [0, 0], totals: [0, 0], taken: [[], []] })
    last = scopa.apply(last, { card: 'B5', take: ['C5'] })
    expect(last.lastRound!.breakdown[0].scope).toBe(0)
  })
  it('primiera: 7 vale 21, figure 10', () => {
    expect(primieraOf(['C7', 'D7', 'S7', 'B7'])).toBe(84)
    expect(primieraOf(['C10', 'D6'])).toBe(28)
  })
  it('conteggio punti: carte, denari, settebello, primiera', () => {
    const bd = breakdown([['D7', 'D1', 'D2', 'D3', 'D4', 'D5', 'C7', 'S7', 'B7', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'], ['B1']], [2, 0])
    expect(bd[0].points).toEqual({ carte: 1, denari: 1, settebello: 1, primiera: 1, scope: 2, total: 6 })
    expect(bd[1].points.total).toBe(0)
  })
  for (const n of [2, 4] as const) {
    it(`30 partite bot vs bot a ${n} giocatori arrivano a 11`, () => {
      for (let g = 0; g < 30; g++) {
        const rand = createRng(g)
        let s = scopa.create(g, n)
        let guard = 0
        while (!scopa.isOver(s) && guard++ < 5000) s = scopa.apply(s, scopaBot(s, 'medio', rand))
        expect(scopa.isOver(s)).toBe(true)
        expect(Math.max(...s.totals)).toBeGreaterThanOrEqual(11)
      }
    })
  }
  it('ogni smazzata conserva tutte le 40 carte', () => {
    const rand = createRng(9)
    let s = scopa.create(9, 2)
    while (s.round === 0) s = scopa.apply(s, scopaBot(s, 'facile', rand))
    const bd = s.lastRound!.breakdown
    expect(bd[0].cards + bd[1].cards).toBe(40)
  })

  it('Scopone scientifico: tavolo vuoto e 10 carte a testa', () => {
    const s = scopa.create(5, 4, { variant: 'scopone' })
    expect(s.table).toEqual([])
    expect(s.hands.map((h) => h.length)).toEqual([10, 10, 10, 10])
    expect(s.deck.length).toBe(0)
  })
  it('Scopone si gioca solo in 4', () => {
    expect(scopa.create(5, 2, { variant: 'scopone' }).variant).toBe('classica')
  })
  it("Scopa d'assi: l'asso prende tutto e non vale scopa", () => {
    let s = base({ variant: 'assi', turn: 0, table: ['C5', 'D2', 'S9'], hands: [['B1', 'C3'], ['D9']], deck: ['S1', 'S2'], scope: [0, 0] })
    expect(playMoves(s).find((m) => m.card === 'B1')!.take).toEqual(['C5', 'D2', 'S9'])
    s = scopa.apply(s, { card: 'B1', take: ['C5', 'D2', 'S9'] })
    expect(s.table).toEqual([])
    expect(s.scope[0]).toBe(0)
  })
  it("Scopa d'assi: se in tavola c'è un asso, l'asso prende solo quello", () => {
    const s = base({ variant: 'assi', turn: 0, table: ['C1', 'D2'], hands: [['B1'], ['D9']], deck: ['S1'] })
    expect(scopa.legalMoves(s)).toEqual([{ card: 'B1', take: ['C1'] }])
  })
  for (const variant of ['scopone', 'assi'] as const) {
    it(`20 partite bot vs bot in variante ${variant}`, () => {
      for (let g = 0; g < 20; g++) {
        const rand = createRng(g)
        let s = scopa.create(g, 4, { variant })
        let guard = 0
        while (!scopa.isOver(s) && guard++ < 5000) s = scopa.apply(s, scopaBot(s, 'medio', rand))
        expect(scopa.isOver(s)).toBe(true)
      }
    })
  }
})
