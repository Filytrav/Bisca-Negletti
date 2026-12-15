import { beforeEach, describe, expect, it } from 'vitest'
import { GAME_ACHIEVEMENTS, PLATINUM, useStats } from './stats'

const base = useStats.getState()
beforeEach(() => useStats.setState({ ...base, unlocked: {}, history: [], streak: 0, games: Object.fromEntries(Object.entries(base.games).map(([k]) => [k, { played: 0, won: 0, streak: 0, bestStreak: 0 }])) as typeof base.games }))

describe('medaglie per gioco', () => {
  it('ogni gioco ha 5 medaglie e un platino', () => {
    for (const list of Object.values(GAME_ACHIEVEMENTS)) expect(list).toHaveLength(5)
    expect(PLATINUM.briscola.tier).toBe('platino')
  })
  it('professore, serie e veterano contano per il gioco giusto', () => {
    const rec = useStats.getState().record
    const got = rec({ game: 'forza4', outcome: 'win', vsBotLevel: 'difficile', flags: ['diagonale'] }).map((a) => a.id)
    expect(got).toContain('forza4-prof')
    expect(got).toContain('forza4-diagonale')
    expect(got).not.toContain('briscola-prof')
    for (let i = 0; i < 4; i++) rec({ game: 'forza4', outcome: 'win', vsBotLevel: 'facile' })
    expect(useStats.getState().unlocked['forza4-serie']).toBeTruthy()
  })
  it('il platino arriva quando ci sono tutte', () => {
    const ids = GAME_ACHIEVEMENTS.navale.map((a) => a.id).filter((id) => id !== 'navale-cecchino')
    useStats.setState({ unlocked: Object.fromEntries(ids.map((id) => [id, 1])) })
    const got = useStats.getState().record({ game: 'navale', outcome: 'win', flags: ['cecchino'] }).map((a) => a.id)
    expect(got).toContain('navale-cecchino')
    expect(got).toContain('navale-platino')
  })
  it('niente platino se manca una medaglia', () => {
    const got = useStats.getState().record({ game: 'navale', outcome: 'win', flags: ['cecchino'] }).map((a) => a.id)
    expect(got).not.toContain('navale-platino')
  })
})
