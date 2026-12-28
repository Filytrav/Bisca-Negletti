import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COSMETICS, isListed, unlockedIds } from './cosmetics'
import { giftWaiting, isXmas, isXmasDay, XMAS_CHALLENGES, xmasCount, xmasDaysLeft, xmasFrames } from './natale'
import { useXmasNews } from './nataleUi'
import { myAvatarId } from './settings'
import { ACHIEVEMENTS, mergeSnapshots, snapshotOf, totalsOf, useStats, visibleMedal, type MatchSummary, type Trophy } from './stats'

const base = useStats.getState()
const all = () => totalsOf(useStats.getState())
const rec = (m: Partial<MatchSummary> & Pick<MatchSummary, 'game'>) => {
  useStats.getState().record({ outcome: 'win', ...m })
  return Object.keys(all().natale ?? {})
}
const cup = (place: number): Trophy => ({ id: `evento-${place}`, name: 'Coppa di Natale', kind: 'evento', place, of: 8, date: 1, games: ['briscola'], natale: true })

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-20T12:00:00+01:00') })
  useStats.setState({ ...base, unlocked: {}, natale: {}, trophies: [], remote: {} })
  useXmasNews.setState({ news: [] })
})
afterEach(() => vi.useRealTimers())

describe('Natale dei Negletti', () => {
  it('dura dal 16 dicembre al 6 gennaio, ora italiana', () => {
    expect(isXmas(new Date('2026-12-15T22:59:00Z'))).toBe(false)
    expect(isXmas(new Date('2026-12-15T23:01:00Z'))).toBe(true)
    expect(isXmas(new Date('2027-01-06T22:59:00Z'))).toBe(true)
    expect(isXmas(new Date('2027-01-06T23:01:00Z'))).toBe(false)
    expect(isXmasDay(new Date('2026-12-24T23:30:00Z'))).toBe(true)
    expect(xmasDaysLeft(new Date('2027-01-06T12:00:00Z'))).toBe(1)
  })

  it('ogni sfida si vince con la sua partita e con nient’altro', () => {
    const ok: [string, Partial<MatchSummary> & Pick<MatchSummary, 'game'>][] = [
      ['n1', { game: 'scopa', settebello: true }],
      ['n2', { game: 'briscola', briscolaPoints: 80 }],
      ['n3', { game: 'briscola', vsBotLevel: 'difficile' }],
      ['n4', { game: 'forza4', flags: ['diagonale'] }],
      ['n5', { game: 'navale', powers: true, flags: ['affonda-bomba'], outcome: 'lose' }],
      ['n6', { game: 'scopa', scope: 3 }],
      ['n7', { game: 'bugie', flags: ['smaschera-3'] }],
      ['n8', { game: 'dadi', flags: ['tre-bot'] }],
      ['n9', { game: 'memory', flags: ['tre-di-fila'] }],
      ['n10', { game: 'rubamazzo', flags: ['ladro'] }],
      ['n11', { game: 'dama', bestCapture: 3 }],
    ]
    for (const [id, m] of ok) {
      useStats.setState({ natale: {} })
      expect(rec(m)).toEqual([id])
    }
    useStats.setState({ natale: {} })
    expect(rec({ game: 'scopa', settebello: true, outcome: 'lose' })).toEqual([])
    expect(rec({ game: 'dadi', flags: ['tre-bot'], outcome: 'lose' })).toEqual([])
    expect(rec({ game: 'briscola', briscolaPoints: 79 })).toEqual([])
    expect(rec({ game: 'briscola', briscolaPoints: 90, powers: true })).toEqual([])
  })

  it('fuori dall’evento le sfide non contano', () => {
    vi.setSystemTime(new Date('2027-01-08T12:00:00+01:00'))
    expect(rec({ game: 'scopa', scope: 3 })).toEqual([])
  })

  it('premi a 1, 4, 8 e 12 e medaglia Albero completo', () => {
    const { markXmas } = useStats.getState()
    const ids = XMAS_CHALLENGES.map((c) => c.id)
    markXmas(ids.slice(0, 1))
    expect(xmasFrames(all())).toEqual(['natale-ghirlanda'])
    expect(unlockedIds(all())).toEqual([])
    markXmas(ids.slice(0, 4))
    expect(unlockedIds(all())).toEqual(['pupazzo'])
    markXmas(ids.slice(0, 8))
    expect(unlockedIds(all())).toEqual(['pupazzo', 'baita'])
    expect(all().unlocked['natale-albero']).toBeUndefined()
    markXmas(ids)
    expect(unlockedIds(all())).toEqual(['pupazzo', 'maglione', 'baita'])
    expect(all().unlocked['natale-albero']).toBeTruthy()
    expect(useXmasNews.getState().news).toEqual(ids)
  })

  it('l’ultima sfida dà la medaglia nel riepilogo della partita', () => {
    useStats.getState().markXmas(XMAS_CHALLENGES.map((c) => c.id).filter((id) => id !== 'n11'))
    const got = useStats.getState().record({ game: 'dama', outcome: 'win', bestCapture: 3 })
    expect(got.map((a) => a.id)).toContain('natale-albero')
  })

  it('le palline di due dispositivi si sommano', () => {
    const a = { ...snapshotOf(base), natale: { n1: 5, n2: 7 } }
    const b = { ...snapshotOf(base), natale: { n2: 3, n3: 9 } }
    const t = mergeSnapshots([a, b])
    expect(t.natale).toEqual({ n1: 5, n2: 3, n3: 9 })
    expect(xmasCount(t)).toBe(3)
  })

  it('Coppa di Natale: il vincitore ha cornice, medaglia e dorso del gatto; 2° e 3° quello del pupazzo; gli altri la targa', () => {
    const { addTrophy } = useStats.getState()
    addTrophy(cup(1))
    expect(xmasFrames(all())).toEqual(['natale-re'])
    expect(all().unlocked['natale-re']).toBeTruthy()
    expect(unlockedIds(all())).toEqual(['gatto'])
    for (const p of [2, 3]) {
      useStats.setState({ trophies: [cup(p)], unlocked: {} })
      expect(unlockedIds(all())).toEqual(['pupazzo'])
    }
    useStats.setState({ trophies: [] })
    addTrophy(cup(5))
    expect(unlockedIds(all())).toEqual([])
    expect(all().unlocked['natale-re']).toBeUndefined()
  })

  it('regalo: spetta a chi ha aperto il gioco il 25, una volta sola', () => {
    const { markXmas } = useStats.getState()
    expect(giftWaiting(all())).toBe(false)
    markXmas(['visto'])
    expect(giftWaiting(all())).toBe(true)
    markXmas(['aperto'])
    expect(giftWaiting(all())).toBe(false)
    expect(all().unlocked['natale-2026']).toBeTruthy()
    expect(markXmas(['aperto'])).toEqual([])
  })

  it('finito l’evento i premi non vinti spariscono, quelli vinti restano', () => {
    useStats.getState().markXmas(['n1', 'n2', 'n3', 'n4'])
    vi.setSystemTime(new Date('2027-01-10T12:00:00+01:00'))
    expect(COSMETICS.filter((c) => c.limited && isListed(c, all())).map((c) => c.id)).toEqual(['pupazzo'])
    expect(ACHIEVEMENTS.filter((a) => a.limited && visibleMedal(a, all().unlocked))).toEqual([])
  })

  it('il cappello viaggia con l’avatar, con e senza cornice', () => {
    expect(myAvatarId({ avatar: 2, frame: null, hat: 'natale26' })).toBe('a3~~natale26')
    expect(myAvatarId({ avatar: 2, frame: 'dama', hat: 'natale26' })).toBe('a3~dama~natale26')
    expect(myAvatarId({ avatar: 2, frame: 'dama', hat: null })).toBe('a3~dama')
    expect(myAvatarId({ avatar: 2, frame: null })).toBe('a3')
  })
})
