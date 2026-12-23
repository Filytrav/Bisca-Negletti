import { describe, expect, it } from 'vitest'
import { seatsToGiveBack, watchersOf } from './rooms'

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

describe('chi guarda da fuori', () => {
  it('conta chi è collegato senza un posto, non chi gioca né chi ha un bot che gli tiene il posto', () => {
    const seats = [{ kind: 'human' as const, name: 'A', uid: 'a' }, { kind: 'bot' as const, name: 'B (bot)', was: 'b' }]
    expect(watchersOf({ seats, presence: { a: 102, b: 102, c: 102, d: true } })).toBe(2)
    expect(watchersOf({ seats, presence: { a: 102 } })).toBe(0)
  })
})
