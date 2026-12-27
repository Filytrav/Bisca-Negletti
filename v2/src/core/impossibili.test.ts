import { beforeEach, describe, expect, it } from 'vitest'
import { GAME_IDS } from './engine'
import { MEDALS } from './art'
import { giroDelBar, IMPOSSIBILI, meglioImpossibili } from './impossibili'
import { ACHIEVEMENTS, GAME_ACHIEVEMENTS, progressOf, totalsOf, useStats, VETERANO, visibleMedal, type HistoryEntry, type MatchSummary } from './stats'
import { eraDellaUno } from './veterani'

const base = useStats.getState()
beforeEach(() => useStats.setState({ ...base, unlocked: {}, records: {}, history: [], streak: 0 }))
const gioca = (m: MatchSummary) => useStats.getState().record(m).map((a) => a.id)
const h = (g: HistoryEntry['g'], o: HistoryEntry['o'] = 'win', extra: Partial<HistoryEntry> = {}): HistoryEntry => ({ g, o, t: 1, bot: 'difficile', ...extra })

describe('medaglie quasi impossibili', () => {
  it('hanno tutte il disegno e nessuna serve per un platino', () => {
    for (const a of IMPOSSIBILI) {
      expect(MEDALS.has(a.id), a.id).toBe(true)
      for (const g of GAME_IDS) expect(GAME_ACHIEVEMENTS[g].some((x) => x.id === a.id)).toBe(false)
    }
  })
  it('arrivano al traguardo e non un passo prima', () => {
    const prove: [string, MatchSummary, MatchSummary][] = [
      ['imp-cappotto', { game: 'briscola', outcome: 'win', vsBotLevel: 'difficile', opponentPoints: 0 }, { game: 'briscola', outcome: 'win', vsBotLevel: 'medio', opponentPoints: 0 }],
      ['imp-scopa', { game: 'scopa', outcome: 'lose', scope: 7, flags: ['a-11'] }, { game: 'scopa', outcome: 'win', scope: 9 }],
      ['imp-reali', { game: 'settemezzo', outcome: 'lose', reali: 3 }, { game: 'settemezzo', outcome: 'win', reali: 2 }],
      ['imp-blackjack', { game: 'blackjack', outcome: 'win', blackjack: 4 }, { game: 'blackjack', outcome: 'win', blackjack: 3 }],
      ['imp-rubamazzo', { game: 'rubamazzo', outcome: 'win', myScore: 40 }, { game: 'rubamazzo', outcome: 'win', myScore: 39 }],
      ['imp-dadi', { game: 'dadi', outcome: 'lose', caught: 8 }, { game: 'bugie', outcome: 'win', caught: 9 }],
      ['imp-memory', { game: 'memory', outcome: 'win', fila: 10 }, { game: 'memory', outcome: 'win', fila: 9 }],
      ['imp-navale', { game: 'navale', outcome: 'win', colpi: 28 }, { game: 'navale', outcome: 'lose', colpi: 12 }],
      ['imp-dama', { game: 'dama', outcome: 'win', vsBotLevel: 'difficile', persi: 4 }, { game: 'dama', outcome: 'win', vsBotLevel: 'difficile', persi: 5 }],
      ['imp-bugie', { game: 'bugie', outcome: 'win', flags: ['vite-intatte', 'tre-prof'] }, { game: 'bugie', outcome: 'win', flags: ['vite-intatte'] }],
    ]
    for (const [id, si, no] of prove) {
      expect(gioca(no), `${id} troppo presto`).not.toContain(id)
      expect(gioca({ ...si, powers: true }), `${id} coi poteri`).not.toContain(id)
      expect(gioca(si), id).toContain(id)
    }
    expect(meglioImpossibili({ game: 'dama', outcome: 'lose', vsBotLevel: 'difficile', persi: 0 })).toEqual({})
  })
  it('il giro del bar: 8 giochi diversi di fila col Professore', () => {
    const otto = GAME_IDS.filter((g) => g !== 'intesa').slice(0, 8)
    expect(giroDelBar(otto.map((g) => h(g)))).toBe(8)
    expect(giroDelBar([h('briscola'), h('scopa'), h('briscola'), h('dama')])).toBe(2)
    expect(giroDelBar([h('briscola'), h('scopa', 'lose'), h('dama')])).toBe(1)
    // le altre partite in mezzo non contano
    expect(giroDelBar([h('briscola'), h('dadi', 'lose', { bot: 'facile' }), h('dadi', 'lose', { p: true }), h('scopa')])).toBe(2)
    let got: string[] = []
    for (const g of otto) got = gioca({ game: g, outcome: 'win', vsBotLevel: 'difficile' })
    expect(got).toContain('imp-giro')
  })
  it('tutti i platini: senza la Tombola', () => {
    const tutti = Object.fromEntries(GAME_IDS.filter((g) => g !== 'tombola').map((g) => [`${g}-platino`, 5]))
    useStats.setState({ unlocked: tutti })
    expect(useStats.getState().claimOwed()).toContain('imp-platini')
    expect(progressOf('imp-platini', totalsOf(useStats.getState()))).toMatchObject({ cur: 14, goal: 14 })
  })
})

describe('chi c’era dalla 1', () => {
  const uscita = '2027-01-31T21:00'
  const t = (o: object) => ({ unlocked: {}, trophies: [], games: {}, ...o }) as never
  it('vale chi ha una medaglia, una coppa o una partita di prima', () => {
    const prima = Date.parse('2026-12-20'), dopo = Date.parse('2027-03-01')
    expect(eraDellaUno(t({ unlocked: { 'first-win': prima } }), uscita)).toBe(true)
    expect(eraDellaUno(t({ trophies: [{ date: prima }] }), uscita)).toBe(true)
    expect(eraDellaUno(t({ games: { briscola: { last: prima } } }), uscita)).toBe(true)
    expect(eraDellaUno(t({ unlocked: { 'first-win': dopo }, trophies: [{ date: dopo }], games: { briscola: { last: dopo } } }), uscita)).toBe(false)
    expect(eraDellaUno(t({}), uscita)).toBe(false)
    expect(eraDellaUno(t({ unlocked: { 'first-win': prima } }), null)).toBe(false)
  })
  it('chi non ce l’ha non la vede', () => {
    expect(visibleMedal(VETERANO, {})).toBe(false)
    expect(visibleMedal(VETERANO, { [VETERANO.id]: 5 })).toBe(true)
    expect(ACHIEVEMENTS).toContain(VETERANO)
  })
})
