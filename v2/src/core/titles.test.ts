import { describe, expect, it } from 'vitest'
import { rivalsOf, titleOf } from './titles'

describe('titoli e rivali', () => {
  it('il titolo arriva dal gioco con più vittorie, da 10 in su', () => {
    expect(titleOf({ scopa: 9 })).toBeNull()
    expect(titleOf({ scopa: 12, navale: 15 })).toBe('Ammiraglio')
  })
  it('vittima preferita e bestia nera', () => {
    const r = rivalsOf({ a: { name: 'Marco', w: 5, l: 1 }, b: { name: 'Luca', w: 1, l: 7 } })
    expect(r.vittima?.name).toBe('Marco')
    expect(r.bestia?.name).toBe('Luca')
    expect(rivalsOf(undefined).vittima).toBeNull()
  })
})
