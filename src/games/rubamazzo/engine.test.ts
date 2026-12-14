import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { rubamazzoBot } from './bot'
import { optionsFor, rubamazzo, type RubaState } from './engine'

describe('Rubamazzo', () => {
  it('distribuzione', () => {
    const s = rubamazzo.create(3, 3)
    expect(s.table).toHaveLength(4)
    expect(s.hands.every((h) => h.length === 3)).toBe(true)
    expect(s.deck.length).toBe(40 - 4 - 9)
  })
  it('prende dal tavolo e ruba il mazzetto', () => {
    const base = rubamazzo.create(1, 2)
    let s: RubaState = { ...base, turn: 0, table: ['C5', 'D5', 'S2'], hands: [['B5', 'C7', 'D1'], ['S7', 'B2', 'C1']], piles: [[], []] }
    s = rubamazzo.apply(s, { card: 'B5', take: { kind: 'table' } })
    expect(s.piles[0]).toEqual(['C5', 'D5', 'B5'])
    expect(s.table).toEqual(['S2'])
    // l'avversario non ha un 5: gioca il 7 a vuoto
    expect(optionsFor(s, 'S7')).toEqual([{ kind: 'none' }])
    s = rubamazzo.apply(s, { card: 'S7', take: { kind: 'none' } })
    expect(optionsFor({ ...s, turn: 1, hands: [s.hands[0], ['D5']] }, 'D5')).toContainEqual({ kind: 'steal', from: 0 })
    const t = rubamazzo.apply({ ...s, turn: 1, hands: [s.hands[0], ['D5', 'B2']] }, { card: 'D5', take: { kind: 'steal', from: 0 } })
    expect(t.piles[1]).toHaveLength(4)
    expect(t.piles[0]).toHaveLength(0)
  })
  it('partite tra bot finiscono e tutte le carte sono contate', () => {
    const rand = createRng(4)
    let wins = 0
    for (let g = 0; g < 30; g++) {
      const n = 2 + (g % 3)
      let s = rubamazzo.create(g, n)
      while (!s.over) s = rubamazzo.apply(s, rubamazzoBot(s, s.turn === 0 ? 'difficile' : 'facile', rand))
      expect(s.piles.reduce((t, p) => t + p.length, 0) + s.table.length).toBe(40)
      if (rubamazzo.result(s).winners.includes(0)) wins++
    }
    expect(wins).toBeGreaterThanOrEqual(12)
  })
})
