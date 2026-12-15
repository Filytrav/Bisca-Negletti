import { describe, expect, it } from 'vitest'
import { gamesFor, listStandings, PLAYERS } from './playlist'
import { GAME_IDS } from './engine'

describe('serata', () => {
  it('ogni gioco ha i suoi numeri di giocatori', () => {
    for (const g of GAME_IDS) expect(PLAYERS[g].length).toBeGreaterThan(0)
    expect(gamesFor(5)).toEqual(expect.arrayContaining(['chiamata', 'dadi', 'bugie']))
    expect(gamesFor(3)).not.toContain('briscola')
  })
  it('conta le vittorie (le coppie vincono in due)', () => {
    const st = listStandings([{ winners: [0, 2], scores: [] }, { winners: [1], scores: [] }, { winners: [0], scores: [] }, null], 4)
    expect(st.wins).toEqual([2, 1, 1, 0])
    expect(st.leaders).toEqual([0])
  })
})
