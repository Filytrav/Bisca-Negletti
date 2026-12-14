import { describe, expect, it } from 'vitest'
import { createRng } from '../../core/rng'
import { setteMezzoBot } from './bot'
import { isReale, scoreOf, settemezzo, START_CHIPS } from './engine'

describe('Sette e mezzo', () => {
  it('valori: figure mezzo punto, matta jolly', () => {
    expect(scoreOf(['C7', 'S8'])).toBe(7.5)
    expect(scoreOf(['C5', 'S2', 'B9'])).toBe(7.5)
    expect(scoreOf(['C5', 'S4'])).toBe(9)
    expect(scoreOf(['D10', 'C3'])).toBe(7)
    expect(scoreOf(['D10', 'C8'])).toBe(7.5)
    expect(scoreOf(['D10'])).toBe(7)
    expect(isReale(['C7', 'B10'])).toBe(true)
    expect(isReale(['C5', 'S2', 'B9'])).toBe(false)
  })
  it('ogni giocatore parte con una carta coperta e il primo dopo il banco punta', () => {
    const s = settemezzo.create(9, 3)
    expect(s.cards.every((c) => c.length === 1)).toBe(true)
    expect(s.turn).toBe((s.banco + 1) % 3)
    expect(settemezzo.legalMoves(s).every((m) => m.t === 'bet')).toBe(true)
  })
  it('a pari punteggio vince il banco', () => {
    let s = settemezzo.create(1, 2)
    // forziamo le carte: giocatore 5, banco 5
    const p = s.turn
    s = { ...s, cards: s.cards.map((_, i) => (i === p ? ['C5'] : ['S5'])) as typeof s.cards, deck: s.deck.filter((c) => c !== 'C5' && c !== 'S5') }
    s = settemezzo.apply(s, { t: 'bet', a: 10 })
    s = settemezzo.apply(s, { t: 'stop' })
    s = settemezzo.apply(s, { t: 'stop' })
    expect(s.lastHand!.delta[p]).toBe(-10)
    expect(s.chips[p]).toBe(START_CHIPS - 10)
  })
  for (const n of [2, 3, 4]) {
    for (const level of ['facile', 'medio', 'difficile'] as const) {
      it(`partite complete bot ${level} in ${n}: le fiches si conservano`, () => {
        for (let g = 0; g < (level === 'difficile' ? 3 : 20); g++) {
          const rand = createRng(g + 7)
          let s = settemezzo.create(g, n, { giri: 2 })
          let guard = 0
          while (!settemezzo.isOver(s) && guard++ < 2000) s = settemezzo.apply(s, setteMezzoBot(s, level, rand))
          expect(settemezzo.isOver(s)).toBe(true)
          expect(s.chips.reduce((a, b) => a + b, 0)).toBe(START_CHIPS * n)
        }
      }, 60000)
    }
  }
})
