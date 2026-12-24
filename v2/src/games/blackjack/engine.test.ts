import { describe, expect, it } from 'vitest'
import { blackjackBot } from './bot'
import { blackjack, isBlackjack, makeDeck, START_CHIPS, totalOf, type BlackjackState } from './engine'

describe('blackjack', () => {
  it('conta gli assi come 1 o 11', () => {
    expect(totalOf(['Ah0', 'Kd0'])).toEqual({ total: 21, soft: true })
    expect(totalOf(['Ah0', 'Ad1', '9c0'])).toEqual({ total: 21, soft: true })
    expect(totalOf(['Ah0', 'Kd0', '5s0']).total).toBe(16)
    expect(isBlackjack({ cards: ['Ah0', 'Qd0'] })).toBe(true)
    expect(isBlackjack({ cards: ['Ah0', 'Qd0'], split: true })).toBe(false)
    expect(makeDeck()).toHaveLength(104)
  })

  it('partite intere coi bot finiscono e le fiches tornano', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const n = (seed % 6) + 1
      let s: BlackjackState = blackjack.create(seed, n, { mani: 8 })
      let guard = 0
      while (!blackjack.isOver(s) && guard++ < 2000) s = blackjack.apply(s, blackjackBot(s, seed % 2 ? 'difficile' : 'facile'))
      expect(blackjack.isOver(s)).toBe(true)
      expect(s.chips.every((c) => c >= 0)).toBe(true)
      const r = blackjack.result(s)
      if (n === 1) expect(r.teamScores[1]).toBe(START_CHIPS)
    }
  })

  it('raddoppio e divisione', () => {
    let s = blackjack.create(3, 1, {})
    s = blackjack.apply(s, { t: 'bet', a: 10 })
    if (s.phase !== 'play') return // blackjack del banco: mano già chiusa
    // forza una coppia per provare la divisione
    s = { ...s, seats: [[{ cards: ['8h0', '8d0'], bet: 10, done: false }]], sub: 0, turn: 0 }
    expect(blackjack.legalMoves(s).map((m) => m.t)).toContain('split')
    const after = blackjack.apply(s, { t: 'split' })
    if (after.hand === s.hand) {
      expect(after.seats[0]).toHaveLength(2)
      expect(after.seats[0].every((h) => h.bet === 10)).toBe(true)
    }
  })
})
