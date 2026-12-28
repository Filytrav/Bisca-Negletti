import { afterEach, describe, expect, it, vi } from 'vitest'
vi.mock('../online/firebase', () => ({ firebaseEnabled: false }))
import { leggiStato, useBar, VUOTO } from './bar'
import { COSMETICS, isListed, unlockedIds } from './cosmetics'
import { dailyChallenge } from './daily'
import { DA_DARE, MAZZI, mazzoDi, mazzoMio } from './mazzi'
import { gamesFor } from './playlist'
import { sceglibili } from './reazioni'
import { totalsOf, useStats } from './stats'
import { primaScaletta, tourGamesFor, tourKeysFor } from './tournament'
import { acceso, chiaveVia, giochiAperti, PER_COMINCIARE, perCominciare, siGioca } from './vetrina'
import { weekChallenges } from './weekly'

const metti = (v: unknown) => useBar.setState(leggiStato(v))
afterEach(() => useBar.setState(VUOTO))

describe('la vetrina', () => {
  it('dal database passa solo quello scritto bene', () => {
    metti({ via: { giochi: { dama: true, scopa: 1 }, boh: 3 }, mazzi: { bar: 'tutti', voi: 'forse' }, inizio: 'scopa,inventato', nickOgni: -2 })
    expect(useBar.getState()).toMatchObject({ via: { 'giochi/dama': true }, mazzi: { bar: 'tutti' }, nickOgni: null })
    expect(perCominciare()).toEqual(['scopa'])
    expect(chiaveVia('t:Dai.. su/giù?')).toBe('t:Dai__ su_giù?')
  })

  it('un gioco tolto non c’è da nessuna parte, e quando torna è tutto com’era', () => {
    const giorni = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10))
    const prima = giorni.map((g) => dailyChallenge(g).game), sett = weekChallenges('2027-01-04')
    metti({ via: { giochi: { [prima[0]]: true, briscola: true } } })
    expect(siGioca('briscola')).toBe(false)
    expect([giochiAperti(), gamesFor(2), tourGamesFor(2), perCominciare(), giorni.map((g) => dailyChallenge(g).game)].flat()).not.toContain('briscola')
    // le altre giornate non cambiano
    giorni.forEach((g, i) => { if (siGioca(prima[i])) expect(dailyChallenge(g).game).toBe(prima[i]) })
    useBar.setState(VUOTO)
    expect(giorni.map((g) => dailyChallenge(g).game)).toEqual(prima)
    expect(weekChallenges('2027-01-04')).toEqual(sett)
    expect(perCominciare()).toEqual(PER_COMINCIARE)
  })

  it('con tre giochi soli il gioco sta ancora in piedi', () => {
    const tre = ['dama', 'scopa', 'forza4']
    metti({ via: { giochi: Object.fromEntries(giochiAperti().filter((g) => !tre.includes(g)).map((g) => [g, true])), funzioni: { poteri: true } } })
    expect(giochiAperti().sort()).toEqual([...tre].sort())
    expect(perCominciare().length).toBeGreaterThan(0)
    for (let i = 0; i < 30; i++) expect(tre).toContain(dailyChallenge(`2027-03-${String(i + 1).padStart(2, '0')}`).game)
    expect(Object.values(primaScaletta(2)).some((n) => n > 0)).toBe(true)
    for (let i = 0; i < 10; i++) for (const c of weekChallenges(new Date(Date.UTC(2027, 0, 4 + i * 7)).toISOString().slice(0, 10))) expect(tre).toContain(c.game)
  })

  it('poteri spenti: niente nei tornei e nelle sfide', () => {
    metti({ via: { funzioni: { poteri: true } } })
    expect(acceso('poteri')).toBe(false)
    expect(tourKeysFor(2).length).toBeLessThan((useBar.setState(VUOTO), tourKeysFor(2).length))
  })

  it('dorsi, tavoli e reazioni tolti non si scelgono più', () => {
    const t = totalsOf(useStats.getState()), dorso = COSMETICS.find((c) => c.kind === 'back')!
    const r = sceglibili(false)
    metti({ via: { dorsi: { [dorso.id]: true }, reazioni: { [chiaveVia(r[0])]: true } } })
    expect(isListed(dorso, t)).toBe(false)
    expect(unlockedIds(t)).not.toContain(dorso.id)
    expect(sceglibili(false)).toEqual(r.slice(1))
  })

  it('un mazzo si dà a tutti, a mano o a nessuno. Il Saloon ce l’hanno sempre', () => {
    const [m] = DA_DARE
    expect(mazzoMio(m, undefined, false, {})).toBe(false)
    expect(mazzoMio(m, undefined, false, { [m.id]: 'tutti' })).toBe(true)
    expect(mazzoMio(m, { [m.id]: 1 }, false, {})).toBe(true)
    expect(mazzoDi(m.id, { [m.id]: 1 }, true, { [m.id]: 'nessuno' })).toBe(MAZZI[0])
    expect(mazzoMio(MAZZI[0], undefined, false, { [MAZZI[0].id]: 'nessuno' })).toBe(true)
  })
})
