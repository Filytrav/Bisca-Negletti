import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GAME_IDS } from './engine'
import { ACHIEVEMENTS, GAME_ACHIEVEMENTS, PLATINUM, progressOf, progressRatio, snapshotOf, totalsOf, useStats } from './stats'

// la medaglia di chi c'era dalla 1 dipende dal giorno in cui girano le prove: ha le sue in impossibili.test.ts
vi.mock('./veterani', async (vero) => ({ ...(await vero<typeof import('./veterani')>()), eraDellaUno: () => false }))

const base = useStats.getState()
beforeEach(() => useStats.setState({ ...base, unlocked: {}, history: [], streak: 0, games: Object.fromEntries(Object.entries(base.games).map(([k]) => [k, { played: 0, won: 0, streak: 0, bestStreak: 0 }])) as typeof base.games }))

describe('medaglie per gioco', () => {
  it('ogni gioco ha 5 medaglie (Intesa 4, senza bot; Briscola 4) e un platino', () => {
    for (const [g, list] of Object.entries(GAME_ACHIEVEMENTS)) expect(list).toHaveLength(g === 'intesa' || g === 'briscola' ? 4 : 5)
    expect(PLATINUM.briscola.tier).toBe('platino')
  })
  it('professore, serie e veterano contano per il gioco giusto', () => {
    const rec = useStats.getState().record
    const got = rec({ game: 'forza4', outcome: 'win', vsBotLevel: 'difficile', flags: ['diagonale'] }).map((a) => a.id)
    expect(got).toContain('forza4-prof')
    expect(got).toContain('forza4-diagonale')
    expect(got).not.toContain('briscola-prof')
    for (let i = 0; i < 4; i++) rec({ game: 'forza4', outcome: 'win', vsBotLevel: 'facile' })
    expect(useStats.getState().unlocked['forza4-serie']).toBeTruthy()
  })
  it('il platino arriva quando ci sono tutte', () => {
    const ids = GAME_ACHIEVEMENTS.navale.map((a) => a.id).filter((id) => id !== 'navale-cecchino')
    useStats.setState({ unlocked: Object.fromEntries(ids.map((id) => [id, 1])) })
    const got = useStats.getState().record({ game: 'navale', outcome: 'win', flags: ['cecchino'] }).map((a) => a.id)
    expect(got).toContain('navale-cecchino')
    expect(got).toContain('navale-platino')
  })
  it('il Cappotto non blocca il platino di Briscola', () => {
    const ids = GAME_ACHIEVEMENTS.briscola.map((a) => a.id).filter((id) => id !== 'centoventi')
    useStats.setState({ unlocked: Object.fromEntries(ids.map((id) => [id, 1])) })
    expect(useStats.getState().record({ game: 'briscola', outcome: 'win', briscolaPoints: 95 }).map((a) => a.id)).toEqual(expect.arrayContaining(['centoventi', 'briscola-platino']))
    expect(useStats.getState().unlocked.cappotto).toBeUndefined()
    expect(GAME_ACHIEVEMENTS.briscola.some((a) => a.id === 'cappotto')).toBe(false)
  })
  it('niente platino se manca una medaglia', () => {
    const got = useStats.getState().record({ game: 'navale', outcome: 'win', flags: ['cecchino'] }).map((a) => a.id)
    expect(got).not.toContain('navale-platino')
  })
})

describe('medaglie sommate tra i dispositivi', () => {
  const dev = (g: string, won: number, extra: object = {}) => ({ ...snapshotOf(useStats.getState()), games: { [g]: { played: won, won, streak: 0, bestStreak: 1, ...extra } }, unlocked: {} }) as never
  const reset = (o: object) => useStats.setState({ games: {} as never, unlocked: {}, remote: {}, records: {}, dailyWins: 0, totalSettebelli: 0, totalScope: 0, bestCapture: 0, tournamentsWon: 0, powersUsed: 0, streak: 0, trophies: [], ...o })

  it('17 vittorie a Briscola tra telefono e PC danno il Veterano, anche senza giocare', () => {
    reset({ games: { briscola: { played: 9, won: 9, streak: 0, bestStreak: 2 } } as never, remote: { pc: dev('briscola', 8) } })
    expect(useStats.getState().claimOwed()).toContain('briscola-veterano')
    expect(useStats.getState().claimOwed()).toEqual([])
  })
  it('la quindicesima vittoria in totale la dà a fine partita', () => {
    reset({ games: { briscola: { played: 6, won: 6, streak: 0, bestStreak: 2 } } as never, remote: { pc: dev('briscola', 8) }, unlocked: { 'first-win': 1 } })
    expect(useStats.getState().claimOwed()).toEqual([])
    expect(useStats.getState().record({ game: 'briscola', outcome: 'win' }).map((a) => a.id)).toEqual(['briscola-veterano'])
  })
  it('sfide del giorno, Professore e online contano da qualsiasi dispositivo', () => {
    reset({ dailyWins: 4, remote: { pc: { ...(dev('dama', 1, { bots: { difficile: [1, 1] }, online: [1, 1] }) as object), dailyWins: 3 } as never } })
    expect(useStats.getState().claimOwed()).toEqual(expect.arrayContaining(['sfida-7', 'dama-prof', 'prof', 'online']))
  })
  it('per ogni medaglia: barra piena e medaglia spenta non possono stare insieme', () => {
    const games = Object.fromEntries(GAME_IDS.map((g) => [g, { played: 40, won: 15, streak: 0, bestStreak: 5, bots: { difficile: [1, 1] } }]))
    reset({ games: games as never, dailyWins: 7, totalScope: 1, totalSettebelli: 10, bestCapture: 3, tournamentsWon: 1, powersUsed: 10, records: { streak: 10, 'scopa-3': 3, centoventi: 90, cappotto: 0, 'dama-5': 5, napoli: 9, 'occhio-falco': 3, 'faccia-bronzo': 3, 'settemezzo-raddoppio': 200, 'rubamazzo-gigante': 26, 'forza4-lampo': 6 } })
    useStats.getState().claimOwed()
    const t = totalsOf(useStats.getState())
    for (const a of ACHIEVEMENTS.filter((x) => !x.limited)) {
      const p = progressOf(a.id, t)
      if (p && progressRatio(p) >= 1) expect(t.unlocked[a.id], a.id).toBeTruthy()
    }
    // la speciale di Briscola + veterano, serie e professore = platino
    expect(t.unlocked['briscola-platino']).toBeTruthy()
  })
  it('senza averle raggiunte non regala niente', () => {
    reset({ games: { briscola: { played: 14, won: 14, streak: 4, bestStreak: 4 } } as never, unlocked: { 'first-win': 1 } })
    expect(useStats.getState().claimOwed()).toEqual([])
  })
  it('Impara giocando resta nelle ultime partite, ma non dà medaglie né adesso né dopo', () => {
    for (let i = 0; i < 16; i++) expect(useStats.getState().record({ game: 'forza4', outcome: 'win', vsBotLevel: 'difficile', flags: ['diagonale'], guida: true })).toEqual([])
    const s = useStats.getState()
    expect(s.claimOwed()).toEqual([])
    expect(s.unlocked).toEqual({})
    expect(s.games.forza4.played).toBe(0)
    expect(s.history).toHaveLength(16)
  })
})
