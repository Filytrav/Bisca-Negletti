import { describe, expect, it } from 'vitest'
import { withRules } from './replays'
import { navale } from '../games/navale/engine'

describe('costi dei poteri e partite vecchie', () => {
  it('replay e salvataggi senza regole si rigiocano coi costi vecchi', () => {
    expect(withRules({ opts: { poteri: 1 } }, undefined).opts).toEqual({ poteri: 1, costi: 1 })
    expect(withRules({ opts: { poteri: 1 } }, 2).opts).toEqual({ poteri: 1 })
  })
  it('un replay vecchio di Battaglia navale resta valido: radar a 2', () => {
    const old = { ...navale.create(1, 2, { poteri: 1, first: 0, costi: 1 }) }
    expect(old.oldCosts).toBe(true)
    expect(navale.create(1, 2, { poteri: 1, first: 0 }).oldCosts).toBeUndefined()
  })
})
