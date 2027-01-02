// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { bugie, isTruthful, type BugieState } from '../games/bugie/engine'
import { dadi, matches, type DadiMove } from '../games/dadi/engine'
import { ACCESSORIES, PREMI_ANNO, premiVinti } from './accessori'
import { matchFacts } from './matchFacts'
import { totalsOf, useStats, type MatchSummary } from './stats'

const gioca = (m: Partial<MatchSummary>) => useStats.getState().record({ game: 'dama', outcome: 'win', ...m })
const vinti = () => premiVinti(totalsOf(useStats.getState()))
const fatti = (id: string) => PREMI_ANNO.find((p) => p.accessory.id === id)!.need(totalsOf(useStats.getState()))

beforeEach(() => useStats.setState(useStats.getInitialState(), true))

describe('accessori dell’anno', () => {
  it('nessun id doppio con quelli degli eventi', () => {
    expect(Object.keys(ACCESSORIES)).toHaveLength(11)
  })
  it('corona: 7 di fila, e resta anche dopo una sconfitta', () => {
    for (let i = 0; i < 6; i++) gioca({})
    expect(vinti()).toEqual([])
    gioca({ game: 'scopa' })
    expect(vinti()).toEqual(['corona'])
    gioca({ outcome: 'lose' })
    expect(vinti()).toEqual(['corona'])
  })
  it('visiera: 50 vittorie, sommando i dispositivi', () => {
    for (let i = 0; i < 49; i++) { gioca({}); gioca({ outcome: 'lose' }) }
    expect(vinti()).toEqual([])
    const altro = useStats.getState()
    useStats.setState({ remote: { pc: { ...useStats.getInitialState(), games: { ...useStats.getInitialState().games, scopa: { ...altro.games.scopa, played: 1, won: 1 } } } } })
    expect(vinti()).toEqual(['visiera'])
  })
  it('occhiali: contano solo le vittorie con un bluff, non le sconfitte, i poteri o le partite guidate', () => {
    for (let i = 0; i < 9; i++) { gioca({ game: 'dadi', bluffato: true }); gioca({ game: 'bugie', bluffato: true, outcome: 'lose' }) }
    gioca({ game: 'dadi', bluffato: false }); gioca({ outcome: 'lose' })
    gioca({ game: 'dadi', bluffato: true, powers: true }); gioca({ outcome: 'lose' })
    gioca({ game: 'dadi', bluffato: true, guida: true })
    expect(fatti('occhiali')).toBe(9)
    expect(vinti()).not.toContain('occhiali')
    gioca({ game: 'bugie', bluffato: true })
    expect(vinti()).toContain('occhiali')
  })
  it('un bluff ai Dadi non dà la medaglia di Carte bugiarde', () => {
    gioca({ game: 'dadi', bluffato: true })
    expect(useStats.getState().unlocked['faccia-bronzo']).toBeUndefined()
  })
})

describe('bluff passati lisci', () => {
  it('Dadi: puntata falsa e poi rialzo conta; vera, o scoperta, no', () => {
    const s = dadi.create(3, 2)
    const io = s.turn, lui = 1 - io
    const quanti = (v: number) => s.dice.reduce((t, d) => t + matches(d, v), 0)
    const v = [2, 3, 4, 5].find((x) => quanti(x) > 0 && quanti(x) < 9)!
    const conta = (...m: [number, DadiMove][]) => matchFacts({ game: 'dadi', seed: 3, seats: 2, moves: m.map(([player, move]) => ({ player, move })), viewer: io }).bluffDadi
    const bid = (q: number): DadiMove => ({ t: 'bid', q, v })
    expect(conta([io, bid(quanti(v) + 1)], [lui, bid(quanti(v) + 2)])).toBe(1)
    expect(conta([io, bid(quanti(v))], [lui, bid(quanti(v) + 1)])).toBe(0)
    expect(conta([io, bid(quanti(v) + 1)], [lui, { t: 'call' }])).toBe(0)
  })
  it('Carte bugiarde: i bluff ai Dadi e quelli alle carte restano separati', () => {
    let s = bugie.create(5, 2) as BugieState
    const moves: { player: number; move: unknown }[] = []
    const io = s.turn
    const falsa = s.hands[io].find((c) => !isTruthful(s, c))!
    const mosse = bugie.legalMoves(s) as { cards?: number[] }[]
    const m = mosse.find((x) => x.cards?.length === 1 && x.cards[0] === falsa)!
    moves.push({ player: io, move: m }); s = bugie.apply(s, m as never)
    const r = (bugie.legalMoves(s) as { cards?: number[] }[]).find((x) => x.cards)!
    moves.push({ player: s.turn, move: r })
    const f = matchFacts({ game: 'bugie', seed: 5, seats: 2, moves, viewer: io })
    expect(f.bluffs).toBe(1)
    expect(f.bluffDadi).toBe(0)
  })
})
