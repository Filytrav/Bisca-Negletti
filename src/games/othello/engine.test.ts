import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { othelloBot } from './bot'
import { count, movesFor, othello } from './engine'

describe('Othello', () => {
  it('posizione iniziale: 4 mosse per il Ciano', () => {
    const s = othello.create(1, 2)
    expect(movesFor(s.board, 0).sort((a, b) => a - b)).toEqual([19, 26, 37, 44])
    const t = othello.apply(s, 19)
    expect(t.last!.flipped).toEqual([27])
    expect(count(t.board)).toEqual([4, 1])
    expect(t.turn).toBe(1)
  })
  it('mossa non valida', () => {
    expect(() => othello.apply(othello.create(1, 2), 0)).toThrow()
  })
  it('il Professore batte Zio Lag', () => {
    const rand = createRng(3)
    let wins = 0
    for (let g = 0; g < 4; g++) {
      let s = othello.create(g, 2)
      const pro = g % 2
      while (!s.over) s = othello.apply(s, othelloBot(s, s.turn === pro ? 'difficile' : 'facile', rand))
      expect(count(s.board)[0] + count(s.board)[1]).toBeLessThanOrEqual(64)
      if (othello.result(s).winners[0] === pro) wins++
    }
    expect(wins).toBeGreaterThanOrEqual(3)
  })
})
