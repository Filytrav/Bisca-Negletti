import { describe, expect, it } from 'vitest'
import { mergeSnapshots, progressOf, progressRatio, type StatsSnapshot } from './stats'
import { GAME_IDS } from './engine'

const snap = (over: Partial<StatsSnapshot> = {}): StatsSnapshot => ({
  games: Object.fromEntries(GAME_IDS.map((g) => [g, { played: 0, won: 0, streak: 0, bestStreak: 0 }])) as StatsSnapshot['games'],
  streak: 0, totalScope: 0, totalSettebelli: 0, bestCapture: 0, unlocked: {}, ...over,
})

describe('avanzamento medaglie', () => {
  it('conteggi: vittorie verso il veterano', () => {
    const s = snap()
    s.games.briscola.won = 9
    expect(progressOf('briscola-veterano', s)).toMatchObject({ cur: 9, goal: 15 })
  })
  it('record: il meglio fatto, unito tra dispositivi (gettoni: vince il più basso)', () => {
    const t = mergeSnapshots([snap({ records: { 'scopa-3': 2, 'forza4-lampo': 9 } }), snap({ records: { 'scopa-3': 1, 'forza4-lampo': 7 } })])
    expect(progressOf('scopa-3', t)).toMatchObject({ cur: 2, goal: 3, record: true })
    const f = progressOf('forza4-lampo', t)!
    expect(f).toMatchObject({ cur: 7, goal: 6, lower: true })
    expect(progressRatio(f)).toBeCloseTo(6 / 7)
  })
  it('medaglie a sorpresa non hanno barra', () => {
    expect(progressOf('memory-filotto', snap())).toBeNull()
  })
})
