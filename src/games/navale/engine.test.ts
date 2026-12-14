import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { navaleBot } from './bot'
import { navale, randomFleet, validFleet } from './engine'

describe('Battaglia navale', () => {
  it('flotte casuali valide, flotte storte rifiutate', () => {
    const rand = createRng(1)
    for (let i = 0; i < 50; i++) expect(validFleet(randomFleet(rand))).toBe(true)
    expect(validFleet([[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [40, 42]])).toBe(false)
    expect(validFleet([[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [9, 10]])).toBe(false)
  })
  it('schieramento, colpo, affondato', () => {
    let s = navale.create(1, 2, { first: 1 })
    const fleet = [[0, 1, 2, 3, 4], [20, 21, 22, 23], [40, 41, 42], [60, 61, 62], [80, 81]]
    s = navale.apply(s, { t: 'place', ships: fleet })
    s = navale.apply(s, { t: 'place', ships: fleet })
    expect(s.phase).toBe('battle')
    expect(s.turn).toBe(1)
    s = navale.apply(s, { t: 'shot', cell: 80 })
    expect(s.last!.shot.hit).toBe(true)
    s = navale.apply(s, { t: 'shot', cell: 99 })
    s = navale.apply(s, { t: 'shot', cell: 81 })
    expect(s.last!.shot.sunk).toBe(4)
  })
  it('il Professore affonda prima di Zio Lag', () => {
    const rand = createRng(2)
    let wins = 0
    for (let g = 0; g < 10; g++) {
      let s = navale.create(g, 2, { first: g % 2 })
      const pro = g % 2
      while (s.winner === null) s = navale.apply(s, navaleBot(s, s.turn === pro ? 'difficile' : 'facile', rand))
      if (s.winner === pro) wins++
    }
    expect(wins).toBeGreaterThanOrEqual(8)
  })
})
