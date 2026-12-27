import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { memoryBot } from './bot'
import { memory } from './engine'

describe('Memory', () => {
  it('ogni carta ha la sua gemella', () => {
    const s = memory.create(3, 2, { pairs: 12 })
    expect(s.cards).toHaveLength(24)
    const counts = new Map<string, number>()
    s.cards.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1))
    expect([...counts.values()].every((v) => v === 2)).toBe(true)
  })
  it('coppia giusta: si prende e si rigioca; sbagliata: passa il turno', () => {
    let s = memory.create(5, 2, { pairs: 8 })
    const a = 0
    const b = s.cards.findIndex((c, i) => i !== a && c === s.cards[a])
    const wrong = s.cards.findIndex((c, i) => i !== a && c !== s.cards[a])
    s = memory.apply(memory.apply(s, a), b)
    expect(s.scores[0]).toBe(1)
    expect(s.turn).toBe(0)
    const c = s.cards.findIndex((_, i) => s.taken[i] === null)
    const d = s.cards.findIndex((x, i) => s.taken[i] === null && i !== c && x !== s.cards[c])
    s = memory.apply(memory.apply(s, c), d)
    expect(s.turn).toBe(1)
    expect(wrong).toBeGreaterThan(-1)
  })
  it('partite complete tra bot finiscono e il Professore vince di più', () => {
    const rand = createRng(9)
    let prof = 0
    for (let g = 0; g < 10; g++) {
      let s = memory.create(100 + g, 2, { pairs: 12, first: g % 2 })
      let guard = 0
      while (!memory.isOver(s) && guard++ < 500) s = memory.apply(s, memoryBot(s, s.turn === 0 ? 'difficile' : 'facile', rand))
      expect(memory.isOver(s)).toBe(true)
      if (s.scores[0] > s.scores[1]) prof++
    }
    expect(prof).toBeGreaterThanOrEqual(7)
  })
})
