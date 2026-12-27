import { describe, expect, it } from 'vitest'
import { bisca, durationText, type Player } from './numbers'
import { mergeSnapshots, useStats, type StatsSnapshot } from './stats'

const player = (uid: string, games: object): Player => ({ uid, name: uid, stats: mergeSnapshots([{ games, unlocked: {} } as unknown as StatsSnapshot]) })
const st = (played: number, won: number, extra = {}) => ({ played, won, streak: 0, bestStreak: 0, ...extra })

describe('Numeri della Bisca', () => {
  const list = [
    player('Anna', { briscola: st(10, 7, { online: [4, 1], time: [2, 600], longest: 400 }), dama: st(1, 1) }),
    player('Bruno', { briscola: st(20, 10, { online: [6, 5], time: [1, 300], longest: 300 }) }),
  ]
  it('somma le partite, fa la media pesata delle durate e trova chi vince di più', () => {
    const b = bisca(list).games.find((g) => g.game === 'briscola')!
    expect(b).toMatchObject({ played: 30, avg: 300, timed: 3, longest: 400 })
    expect(b.best?.uid).toBe('Anna')
  })
  it('una partita sola non basta per essere il migliore', () => {
    expect(bisca(list).games.find((g) => g.game === 'dama')!.best).toBeNull()
  })
  it('solo online conta le partite in stanza', () => {
    const o = bisca(list, true)
    expect(o.played).toBe(10)
    expect(o.winners.map((r) => r.uid)).toEqual(['Bruno'])
  })
  it('la durata si salva partita per partita, senza i poteri', () => {
    const rec = useStats.getState().record
    rec({ game: 'dama', outcome: 'win', seconds: 100 })
    rec({ game: 'dama', outcome: 'lose', seconds: 300 })
    rec({ game: 'dama', outcome: 'win', seconds: 999, powers: true })
    rec({ game: 'dama', outcome: 'win' })
    expect(useStats.getState().games.dama).toMatchObject({ played: 3, time: [2, 400], longest: 300 })
  })
  it('scrive le durate in chiaro', () => {
    expect([45, 360, 4800, 7200].map(durationText)).toEqual(['45 s', '6 min', '1 h 20 min', '2 h'])
  })
})
