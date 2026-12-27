import { beforeEach, describe, expect, it } from 'vitest'
import { totalsOf, useStats } from './stats'
import { WEEKLY_POOL, weekChallenges, weekDaysLeft, weekKey, weeklyCount, weeklyHits, weeksFull } from './weekly'

describe('sfide della settimana', () => {
  beforeEach(() => useStats.setState({ weekly: {}, unlocked: {}, remote: {} }))

  it('la settimana parte di lunedì, ora di Roma', () => {
    expect(weekKey(new Date('2026-12-19T10:00:00Z'))).toBe('2026-12-14')
    expect(weekKey(new Date('2026-12-21T00:30:00+01:00'))).toBe('2026-12-21')
    expect(weekKey(new Date('2026-12-20T22:59:00Z'))).toBe('2026-12-14')
    expect(weekDaysLeft(new Date('2026-12-14T12:00:00Z'))).toBe(7)
    expect(weekDaysLeft(new Date('2026-12-20T12:00:00Z'))).toBe(1)
  })

  it('3 sfide di giochi diversi, uguali per tutti, che cambiano tra le settimane', () => {
    const seen = new Set<string>()
    let d = Date.parse('2027-01-04T12:00:00Z')
    for (let i = 0; i < 20; i++, d += 7 * 86_400_000) {
      const w = weekKey(new Date(d))
      const list = weekChallenges(w)
      expect(list).toHaveLength(3)
      expect(new Set(list.map((c) => c.game)).size).toBe(3)
      expect(weekChallenges(w).map((c) => c.id)).toEqual(list.map((c) => c.id))
      list.forEach((c) => seen.add(c.id))
    }
    expect(seen.size).toBeGreaterThan(WEEKLY_POOL.length / 2)
  })

  it('la partita le segna, si contano una volta e la settimana piena dà la medaglia', () => {
    const w = '2026-12-14'
    const list = weekChallenges(w)
    for (const c of list) {
      const hit = WEEKLY_POOL.find((x) => x.id === c.id)!
      // una partita finta che soddisfa la sfida
      const m = { game: c.game, outcome: 'win' as const, vsBotLevel: 'difficile' as const, powers: c.to.startsWith('/poteri'), briscolaPoints: 90, scope: 3, settebello: true, bestRound: 9, kingsMade: 2, bestCapture: 3, discsUsed: 8, caught: 3, bluffs: 3, flags: ['tre-di-fila'] }
      expect(hit.test(m)).toBe(true)
      useStats.getState().markWeekly(weeklyHits(m, w))
    }
    const t = totalsOf(useStats.getState())
    expect(weeklyCount(t, w)).toBe(3)
    expect(weeksFull(t)).toBe(1)
    expect(useStats.getState().markWeekly(weeklyHits({ game: list[0].game, outcome: 'win', vsBotLevel: 'difficile', powers: list[0].to.startsWith('/poteri'), briscolaPoints: 90, scope: 3, settebello: true, bestRound: 9, kingsMade: 2, bestCapture: 3, discsUsed: 8, caught: 3, bluffs: 3, flags: ['tre-di-fila'] }, w))).toEqual([])
    expect(useStats.getState().claimOwed()).toContain('settimana-1')
  })

  it('si sommano tra i dispositivi', () => {
    const w = '2026-12-14'
    const [a, b, c] = weekChallenges(w)
    useStats.setState({ weekly: { [`${w}:${a.id}`]: 1 }, remote: { altro: { ...totalsOf(useStats.getState()), weekly: { [`${w}:${b.id}`]: 2, [`${w}:${c.id}`]: 3 } } } })
    expect(weeksFull(totalsOf(useStats.getState()))).toBe(1)
  })
})
