import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { chiamataBot } from './bot'
import { chiamata, teamPoints } from './engine'

describe('Briscola chiamata', () => {
  it('asta: si scende e chi resta sceglie il seme', () => {
    let s = chiamata.create(1, 5, { first: 0 })
    expect(s.hands.every((h) => h.length === 8)).toBe(true)
    s = chiamata.apply(s, { t: 'call', rank: 1 })
    expect(() => chiamata.apply(s, { t: 'call', rank: 1 })).toThrow()
    s = chiamata.apply(s, { t: 'call', rank: 3 })
    for (let i = 0; i < 3; i++) s = chiamata.apply(s, { t: 'pass' })
    s = chiamata.apply(s, { t: 'pass' }) // il primo passa: resta il giocatore 1
    expect(s.phase).toBe('suit')
    expect(s.caller).toBe(1)
    s = chiamata.apply(s, { t: 'suit', suit: 'D' })
    expect(s.called).toBe('D3')
    expect(s.hands[s.partner!]).toContain('D3')
    expect(s.turn).toBe(0)
  })
  it('chiamare il 2 chiude l’asta', () => {
    let s = chiamata.create(2, 5, { first: 3 })
    s = chiamata.apply(s, { t: 'call', rank: 2 })
    expect(s.phase).toBe('suit')
    expect(s.caller).toBe(3)
  })
  it('partite complete tra bot: 120 punti in tutto', () => {
    const rand = createRng(6)
    for (let g = 0; g < 25; g++) {
      let s = chiamata.create(g, 5)
      while (s.phase !== 'over') s = chiamata.apply(s, chiamataBot(s, (['facile', 'medio', 'difficile'] as const)[g % 3], rand))
      const [a, b] = teamPoints(s)
      expect(a + b).toBe(120)
      const r = chiamata.result(s)
      expect(r.winners.length === 0 || r.winners.length <= 4).toBe(true)
    }
  })
})
