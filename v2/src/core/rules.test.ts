import { describe, expect, it } from 'vitest'
import { withRules } from './replays'
import { navale, navaleCost } from '../games/navale/engine'
import { dama, damaCost } from '../games/dama/engine'

describe('costi dei poteri e partite vecchie', () => {
  it('replay e salvataggi senza regole si rigiocano coi costi vecchi', () => {
    expect(withRules({ opts: { poteri: 1 } }, undefined).opts).toEqual({ poteri: 1, costi: 1 })
    expect(withRules({ opts: { poteri: 1 } }, 2).opts).toEqual({ poteri: 1, costi: 2 })
    expect(withRules({ opts: { poteri: 1 } }, 3).opts).toEqual({ poteri: 1, costi: 3 })
    expect(withRules({ opts: { poteri: 1 } }, 4).opts).toEqual({ poteri: 1, costi: 4 })
    expect(withRules({ opts: { poteri: 1 } }, 5).opts).toEqual({ poteri: 1, maniLibere: 1 })
    expect(withRules({ opts: { poteri: 1 } }, 6).opts).toEqual({ poteri: 1 })
    // un replay vecchissimo riletto e risalvato tiene i suoi costi
    expect(withRules({ opts: { poteri: 1, costi: 1 } }, 2).opts).toEqual({ poteri: 1, costi: 1 })
    expect(navaleCost(navale.create(1, 2, { poteri: 1, costi: 2 })).torpedo).toBe(4)
    expect(navaleCost(navale.create(1, 2, { poteri: 1 })).torpedo).toBe(6)
    expect(damaCost(dama.create(1, 2, { poteri: 1, costi: 2 })).double).toBe(5)
    expect(damaCost(dama.create(1, 2, { poteri: 1 })).double).toBe(6)
  })
  it('un replay vecchio di Battaglia navale resta valido: radar a 2', () => {
    const old = { ...navale.create(1, 2, { poteri: 1, first: 0, costi: 1 }) }
    expect(old.oldCosts).toBe(true)
    expect(navale.create(1, 2, { poteri: 1, first: 0 }).oldCosts).toBeUndefined()
  })
})
