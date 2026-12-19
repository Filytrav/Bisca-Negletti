import { describe, expect, it } from 'vitest'
import { seatsToGiveBack } from './rooms'

describe('posto tenuto dal bot', () => {
  it('torna a chi era stato sostituito appena è di nuovo presente', () => {
    const seats = [
      { kind: 'human' as const, name: 'Filo', uid: 'a' },
      { kind: 'bot' as const, name: 'Lollo (bot)', level: 'medio' as const, was: 'b', wasName: 'Lollo' },
      { kind: 'bot' as const, name: 'Zio Lag', level: 'facile' as const },
    ]
    expect(seatsToGiveBack({ seats, presence: { a: 80 } })).toEqual([])
    expect(seatsToGiveBack({ seats, presence: { a: 80, b: 81 } })).toEqual([1])
  })
})
