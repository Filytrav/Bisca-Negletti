import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { bestOf, CARD_COST, makeCartella, netOf, tombola, type TombolaState } from './engine'

describe('tombola', () => {
  it('le cartelle sono valide: 15 numeri, 5 per riga, colonne giuste', () => {
    const rand = createRng(5)
    for (let k = 0; k < 50; k++) {
      const c = makeCartella(rand)
      expect(c.filter(Boolean)).toHaveLength(15)
      for (let r = 0; r < 3; r++) expect(c.slice(r * 9, r * 9 + 9).filter(Boolean)).toHaveLength(5)
      c.forEach((x, i) => {
        if (!x) return
        const col = i % 9
        expect(x).toBeGreaterThanOrEqual(col === 0 ? 1 : col * 10)
        expect(x).toBeLessThanOrEqual(col === 8 ? 90 : col * 10 + 9)
      })
      expect(new Set(c.filter(Boolean)).size).toBe(15)
    }
  })

  it('una partita arriva alla tombola e il piatto si spartisce tutto', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const n = 2 + (seed % 5)
      let s: TombolaState = tombola.create(seed, n)
      for (let p = 0; p < n; p++) s = tombola.apply(s, { t: 'buy', n: 1 + (p % 3) })
      while (!s.over) s = tombola.apply(s, { t: 'draw' })
      expect(s.won.map((w) => w.prize)).toEqual(['ambo', 'terno', 'quaterna', 'cinquina', 'tombola'])
      const paid = s.won.reduce((t, w) => t + w.amount * w.winners.length, 0)
      expect(paid).toBeLessThanOrEqual(s.pot)
      expect(s.pot - paid).toBeLessThan(10)
      const net = netOf(s)
      expect(net.reduce((a, b) => a + b, 0)).toBe(paid - s.pot)
      const t = s.won[4].winners[0]
      expect(bestOf(s.cards[t[0]][t[1]], new Set(s.drawn))).toBe(15)
      expect(s.cards.flat().length * CARD_COST).toBe(s.pot)
    }
  })
})
