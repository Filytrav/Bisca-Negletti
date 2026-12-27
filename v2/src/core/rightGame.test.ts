import { beforeEach, describe, expect, it } from 'vitest'
import { GAME_IDS, type GameId } from './engine'
import { XMAS_CHALLENGES } from './natale'
import { ACHIEVEMENTS, totalsOf, useStats, type MatchSummary } from './stats'
import { THEMED_EVENTS, themedCount, themedHits } from './themed'
import { WEEKLY_POOL } from './weekly'

/** partita vinta alla grande, con tutti i fatti speciali di tutti i giochi insieme */
const FLAGS = ['ambo', 'terno', 'quaterna', 'cinquina', 'tombola', 'una-cartella', 'blackjack', 'diagonale', 'ultimo-dado', 'vite-intatte', 'ladro', 'chiamante', 'socio', 'filotto', 'elefante', 'flotta-intatta', 'cecchino', 'telepatia', 'dieci', 'tre-di-fila', 'affonda-bomba', 'smaschera-3', 'tre-bot']
const triumph = (game: GameId, powers = false): MatchSummary => ({ game, outcome: 'win', vsBotLevel: 'difficile', powers, flags: FLAGS, myScore: 300, oppScore: 1 })

const clean = () => useStats.setState({ ...useStats.getInitialState(), unlocked: {}, records: {}, themed: {}, weekly: {}, natale: {}, remote: {} })

describe('ogni sfida e ogni medaglia si vince solo col suo gioco', () => {
  beforeEach(clean)

  it('sfide della settimana, di Natale e degli eventi', () => {
    const all = [...WEEKLY_POOL, ...XMAS_CHALLENGES, ...THEMED_EVENTS.flatMap((e) => e.challenges)]
    for (const c of all) if (c.test) for (const g of GAME_IDS) if (g !== c.game) for (const p of [false, true]) expect([c.id, g, c.test!(triumph(g, p))]).toEqual([c.id, g, false])
  })

  it('medaglie dei giochi', () => {
    for (const g of GAME_IDS) {
      clean()
      useStats.getState().record(triumph(g))
      const wrong = Object.keys(useStats.getState().unlocked).filter((id) => {
        const a = ACHIEVEMENTS.find((x) => x.id === id)
        return a?.game && a.game !== g
      })
      expect([g, wrong]).toEqual([g, []])
    }
  })

  it('“Piatto ricco” presa per sbaglio non conta finché non si vince una tombolata', () => {
    const e = THEMED_EVENTS.find((x) => x.id === 'tombola26')!
    expect(themedHits(triumph('briscola'), new Date('2026-12-23T12:00:00Z'))).toEqual([])
    useStats.setState({ themed: { 'tombola26:tombola-vinci': 1 } })
    useStats.getState().record({ game: 'briscola', outcome: 'win' })
    expect(themedCount(totalsOf(useStats.getState()), e)).toBe(0)
    useStats.getState().record({ game: 'tombola', outcome: 'win' })
    expect(themedCount(totalsOf(useStats.getState()), e)).toBe(1)
  })
})
