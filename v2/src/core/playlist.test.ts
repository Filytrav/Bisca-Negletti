import { describe, expect, it } from 'vitest'
import { gamesFor, lineupFor, listStandings, PLAYERS } from './playlist'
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
  it('in tanti i giochi a due si fanno a turno, la chiamata si completa con i bot', () => {
    expect(lineupFor('dama', 4, 0)).toEqual([0, 1])
    expect(lineupFor('dama', 4, 1)).toEqual([2, 3])
    expect(lineupFor('navale', 3, 1)).toEqual([2, 0])
    expect(lineupFor('briscola', 3, 0)).toHaveLength(2)
    expect(lineupFor('briscola', 6, 0)).toHaveLength(4)
    expect(lineupFor('chiamata', 3, 0)).toEqual([0, 1, 2, -1, -1])
    expect(lineupFor('dadi', 5, 2)).toEqual([0, 1, 2, 3, 4])
  })
})
