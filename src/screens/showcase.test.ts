import { describe, expect, it } from 'vitest'
import { allItems, showcaseOf } from './TrophyCabinet'
import type { StatsSnapshot, Trophy } from '../core/stats'

const tr = (id: string, place: number, date: number): Trophy => ({ id, name: id, kind: 'torneo', place, of: 4, date, games: ['briscola'] })
const base = { games: {}, streak: 0, totalScope: 0, totalSettebelli: 0, bestCapture: 0 } as unknown as StatsSnapshot

describe('vetrina dei trofei', () => {
  it('in automatico: coppe vinte, poi platini, poi targhe, al massimo 8', () => {
    const t = { ...base, unlocked: { 'scopa-platino': 5 }, trophies: [tr('t1', 2, 10), tr('t2', 1, 1), ...Array.from({ length: 9 }, (_, i) => tr(`x${i}`, 3, 20 + i))] }
    const v = showcaseOf(t)
    expect(v).toHaveLength(8)
    expect(v[0].type === 'coppa' && v[0].t.id).toBe('t2')
    expect(v[1].type).toBe('platino')
  })
  it('scelta: solo quelli scelti, nell’ordine scelto', () => {
    const t = { ...base, unlocked: {}, trophies: [tr('a', 1, 1), tr('b', 3, 2)], showcase: { ids: ['b', 'sparito'], at: 1 } }
    expect(showcaseOf(t).map((x) => (x.type === 'coppa' ? x.t.id : x.game))).toEqual(['b'])
    expect(allItems(t)).toHaveLength(2)
  })
})
