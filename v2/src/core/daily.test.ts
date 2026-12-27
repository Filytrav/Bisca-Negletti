import { describe, expect, it } from 'vitest'
import { dailyChallenge, dailyRank, todayKey } from './daily'

describe('sfida del giorno', () => {
  it('stesso giorno = stessa sfida, giorno dopo = gioco diverso', () => {
    const a = dailyChallenge('2026-12-15')
    expect(dailyChallenge('2026-12-15')).toEqual(a)
    expect(dailyChallenge('2026-12-16').game).not.toBe(a.game)
    expect(a.opts.daily).toBe('2026-12-15')
  })
  it('data di Roma', () => {
    expect(todayKey(new Date('2026-12-15T23:30:00Z'))).toBe('2026-12-16')
  })
  it('classifica: prima chi vince, poi il punteggio', () => {
    const l = [{ won: false, score: 90 }, { won: true, score: 61 }, { won: true, score: 80 }].sort(dailyRank)
    expect(l.map((x) => x.score)).toEqual([80, 61, 90])
  })
})
