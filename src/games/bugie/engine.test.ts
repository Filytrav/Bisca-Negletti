import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { bugieBot, hyperAtLeast } from './bot'
import { bugie, isTruthful, type BugieState } from './engine'

describe('Carte bugiarde', () => {
  it('mazzo e mani', () => {
    const s = bugie.create(4, 4)
    expect(s.kinds).toHaveLength(20)
    expect(s.hands.every((h) => h.length === 5)).toBe(true)
    const six = bugie.create(4, 6)
    expect(six.kinds).toHaveLength(26)
    expect(six.hands.every((h) => h.length === 4)).toBe(true)
    expect(bugie.legalMoves(s).every((m) => m.t === 'play')).toBe(true)
  })
  it('bugiardo smascherato perde un gettone', () => {
    let s = bugie.create(2, 2)
    const p = s.turn
    const bad = s.hands[p].find((c) => !isTruthful(s, c))
    const good = s.hands[p].find((c) => isTruthful(s, c))
    if (bad !== undefined) {
      const after = bugie.apply(bugie.apply(s, { t: 'play', cards: [bad] }), { t: 'call' })
      expect(after.last!.liar).toBe(true)
      expect(after.lives[p]).toBe(2)
      expect(after.round).toBe(1)
    }
    if (good !== undefined) {
      s = bugie.create(2, 2)
      const after = bugie.apply(bugie.apply(s, { t: 'play', cards: [good] }), { t: 'call' })
      expect(after.last!.liar).toBe(false)
      expect(after.lives[1 - p]).toBe(2)
    }
  })
  it('se nessun altro ha carte si è obbligati a vedere', () => {
    const base = bugie.create(7, 2)
    const s: BugieState = { ...base, turn: 0, hands: [[0, 1], []], lastPlay: { by: 1, cards: [5] }, pile: [5] }
    expect(bugie.legalMoves(s)).toEqual([{ t: 'call' }])
  })
  it('ipergeometrica', () => {
    expect(hyperAtLeast(10, 10, 3, 3)).toBeCloseTo(1)
    expect(hyperAtLeast(4, 2, 2, 2)).toBeCloseTo(1 / 6)
  })
  it('partite tra bot in 2-6 finiscono', () => {
    const rand = createRng(9)
    let wins = 0
    for (let g = 0; g < 30; g++) {
      const n = 2 + (g % 5)
      let s = bugie.create(g, n)
      let guard = 0
      while (!s.over && guard++ < 3000) s = bugie.apply(s, bugieBot(s, s.turn === 0 ? 'difficile' : 'facile', rand))
      expect(s.over).toBe(true)
      if (s.winner === 0) wins++
    }
    expect(wins).toBeGreaterThanOrEqual(9)
  })
})
