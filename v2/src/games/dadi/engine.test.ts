import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { atLeast, dadiBot } from './bot'
import { dadi, type DadiState } from './engine'

describe('Dadi bugiardi', () => {
  it('si parte con 5 dadi a testa e la puntata deve salire', () => {
    const s = dadi.create(3, 4)
    expect(s.dice.every((d) => d.length === 5)).toBe(true)
    const a = dadi.apply(s, { t: 'bid', q: 3, v: 4 })
    expect(dadi.legalMoves(a).some((m) => m.t === 'bid' && m.q === 3 && m.v === 3)).toBe(false)
    expect(dadi.legalMoves(a).some((m) => m.t === 'bid' && m.q === 3 && m.v === 5)).toBe(true)
    expect(dadi.legalMoves(a).some((m) => m.t === 'call')).toBe(true)
    expect(() => dadi.apply(a, { t: 'bid', q: 2, v: 6 })).toThrow()
  })
  it('gli 1 sono jolly e chi sbaglia perde un dado', () => {
    let s: DadiState = { ...dadi.create(1, 2), turn: 0, dice: [[1, 3, 3, 5, 6], [2, 3, 4, 4, 1]] }
    s = dadi.apply(s, { t: 'bid', q: 5, v: 3 }) // 3,3,3 + due jolly = 5: è vero
    const after = dadi.apply(s, { t: 'call' })
    expect(after.last!.count).toBe(5)
    expect(after.last!.loser).toBe(1)
    expect(after.count).toEqual([5, 4])
    expect(after.turn).toBe(1)
    expect(after.dice[1]).toHaveLength(4)
  })
  it('probabilità binomiale', () => {
    expect(atLeast(3, 0, 0.5)).toBe(1)
    expect(atLeast(2, 2, 0.5)).toBeCloseTo(0.25)
  })
  it('partite tra bot finiscono con un vincitore, il Professore vince spesso', () => {
    const rand = createRng(5)
    let wins = 0
    for (let g = 0; g < 20; g++) {
      let s = dadi.create(g, 3)
      let guard = 0
      while (!s.over && guard++ < 2000) s = dadi.apply(s, dadiBot(s, s.turn === 0 ? 'difficile' : s.turn === 1 ? 'medio' : 'facile', rand))
      expect(s.over).toBe(true)
      expect(s.count.filter((c) => c > 0)).toHaveLength(1)
      if (s.winner === 0) wins++
    }
    expect(wins).toBeGreaterThanOrEqual(8)
  })
})
