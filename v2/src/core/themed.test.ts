import { beforeEach, describe, expect, it } from 'vitest'
import { totalsOf, useStats } from './stats'
import { liveEvent, ownedAccessories, THEMED_EVENTS, themedCount, themedHits, tombolaOpen } from './themed'

const big = (game: string, powers = false) => ({ game, outcome: 'win', vsBotLevel: 'difficile', powers, briscolaPoints: 90, scope: 3, settebello: true, bestRound: 9, kingsMade: 2, bestCapture: 3, discsUsed: 8, caught: 3, bluffs: 3, flags: ['tre-di-fila'] }) as never

describe('eventi a tema', () => {
  beforeEach(() => useStats.setState({ themed: {}, unlocked: {}, remote: {} }))

  it('ogni evento ha date in ordine, 5 sfide valide e un accessorio', () => {
    for (const e of THEMED_EVENTS) {
      expect(e.from < e.to).toBe(true)
      expect(e.challenges).toHaveLength(5)
      expect(e.challenges.every((c) => typeof c.test === 'function' && c.title)).toBe(true)
      expect(e.need).toBeLessThanOrEqual(5)
    }
    expect(liveEvent(new Date('2027-02-05T12:00:00Z'))?.id).toBe('carnevale27')
    expect(liveEvent(new Date('2027-10-31T12:00:00Z'))?.id).toBe('halloween27')
    expect(liveEvent(new Date('2027-05-10T12:00:00Z'))).toBeNull()
  })

  it('la Tombola torna da sola ogni Natale e il resto dell’anno è chiusa', () => {
    for (const g of ['2026-12-26', '2027-01-06', '2027-12-16', '2028-01-01', '2031-12-31']) expect(tombolaOpen(new Date(`${g}T12:00:00Z`)), g).toBe(true)
    for (const g of ['2027-01-07', '2027-06-01', '2027-12-15']) expect(tombolaOpen(new Date(`${g}T12:00:00Z`)), g).toBe(false)
    // a mezzanotte conta l'ora di Roma
    expect(tombolaOpen(new Date('2027-01-06T23:30:00Z'))).toBe(false)
  })

  it('fuori evento la partita non segna niente', () => {
    expect(themedHits(big('scopa'), new Date('2027-05-10T12:00:00Z'))).toEqual([])
  })

  it('con 4 sfide su 5 si vince l’accessorio e resta', () => {
    const d = new Date('2027-02-05T12:00:00Z')
    const e = THEMED_EVENTS.find((x) => x.id === 'carnevale27')!
    for (const c of e.challenges.slice(0, 4)) useStats.getState().markThemed(themedHits(big(c.game, c.to.startsWith('/poteri')), d))
    const t = totalsOf(useStats.getState())
    expect(themedCount(t, e)).toBe(4)
    expect(ownedAccessories(t).map((a) => a.id)).toEqual([e.accessory.id])
  })
})
