import { describe, expect, it } from 'vitest'
import { CLOCK_GRACE_MS, replayClock } from './clock'

const S = 1_000_000
const G = CLOCK_GRACE_MS
describe('orologio della Dama online', () => {
  it('scala il tempo a turno, la grazia iniziale non conta', () => {
    const r = replayClock([S + G + 3000, S + G + 8000], 2, S, 60_000, 0)
    expect(r.used).toEqual([3000, 5000])
    expect(r.turn).toBe(0)
    expect(r.flagged).toBeNull()
  })
  it('chi inizia è quello della moneta', () => {
    const r = replayClock([S + G + 1000], 1, S, 60_000, 1)
    expect(r.used).toEqual([0, 1000])
    expect(r.turn).toBe(0)
  })
  it('una mossa fatta a tempo scaduto non vale e quel giocatore perde', () => {
    const r = replayClock([S + G + 2000, S + G + 2000 + 61_000, S + G + 70_000], 3, S, 60_000, 0)
    expect(r.flagged).toBe(1)
    expect(r.valid).toBe(1)
  })
})
