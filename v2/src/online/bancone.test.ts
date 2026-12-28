import { describe, expect, it, vi } from 'vitest'
vi.mock('./firebase', () => ({ firebaseEnabled: false }))
import { dateDi, avvisoVivo, controllaAperto, leggiStato, useBar, VUOTO } from '../core/bar'
import { isXmas, xmasDaysLeft } from '../core/natale'
import { mergeSnapshots, owedMedals, type StatsSnapshot } from '../core/stats'
import { liveEvent } from '../core/themed'
import { STATS_EPOCH } from '../resetEpoch'
import { contiDi, guardaStanza, mazziDi, vocePer, vocePerMazzo } from './bancone'
import { profileTotals, type Profile } from './profiles'

const roma = (g: string) => new Date(`${g}T12:00:00Z`)

describe('date degli eventi da dietro al bancone', () => {
  it('spostate, spente e rimesse', () => {
    useBar.setState({ eventi: { carnevale27: { da: '2027-02-10', a: '2027-02-20' }, natale26: { spento: true } } })
    expect(liveEvent(roma('2027-02-03'))).toBeNull()
    expect(liveEvent(roma('2027-02-18'))?.id).toBe('carnevale27')
    expect(isXmas(roma('2026-12-25'))).toBe(false)
    useBar.setState({ eventi: { natale26: { da: '2026-12-16', a: '2027-01-10' } } })
    expect(isXmas(roma('2027-01-09'))).toBe(true)
    expect(xmasDaysLeft(roma('2027-01-09'))).toBe(2)
    useBar.setState(VUOTO)
    expect(liveEvent(roma('2027-02-03'))?.id).toBe('carnevale27')
    expect(dateDi('x', 'a', 'b')).toEqual({ from: 'a', to: 'b' })
  })
  it('dal database passa solo quello scritto bene', () => {
    expect(leggiStato(null)).toEqual(VUOTO)
    expect(leggiStato({ avviso: { testo: 3 }, chiuso: 'si', eventi: { a: { da: '2027-02-10', a: '2027-02-01' }, b: { da: 'boh', a: '2027-01-01', spento: true }, c: 4 } })).toEqual({ ...VUOTO, eventi: { b: { spento: true } } })
  })
})

it('avviso: sparisce quando scade o quando lo si chiude', () => {
  const avviso = { id: 'a', testo: 'Ciao', fino: 1000 }
  expect(avvisoVivo({ avviso, visto: null }, 999)).toBe(avviso)
  expect(avvisoVivo({ avviso, visto: null }, 1000)).toBeNull()
  expect(avvisoVivo({ avviso, visto: 'a' }, 0)).toBeNull()
})

it('bar chiuso: niente partite nuove, tranne per chi sta dietro al bancone', () => {
  useBar.setState({ chiuso: 1 })
  expect(controllaAperto).toThrow('torniamo tra poco')
  useBar.setState({ capo: true })
  expect(controllaAperto).not.toThrow()
  useBar.setState({ chiuso: null, capo: false })
})

describe('medaglie a mano', () => {
  const gioco = (won: number) => ({ played: won, won, streak: 0, bestStreak: 0 })
  const dev = (unlocked: Record<string, number>, won = 0) => ({ games: { briscola: gioco(won) }, streak: 0, totalScope: 0, totalSettebelli: 0, bestCapture: 0, unlocked, epoch: STATS_EPOCH }) as unknown as StatsSnapshot
  const chi = (devices: Record<string, StatsSnapshot>) => ({ uid: 'u', name: 'Ada', progress: { devices } }) as unknown as Profile
  const con = (p: Profile, id: string, dai: boolean) => {
    const v = vocePer(p, id, dai, 500)
    return v ? chi({ ...p.progress!.devices, zbanco: v }) : p
  }
  it('i mazzi dati non toccano le medaglie, e viceversa', () => {
    const p = con(chi({ d1: dev({}) }), 'cappotto', true)
    const v = vocePerMazzo(p, 'bar', true, 600)!
    const conMazzo = chi({ ...p.progress!.devices, zbanco: v })
    expect(mazziDi(conMazzo)).toEqual({ bar: 600 })
    expect(vocePerMazzo(conMazzo, 'bar', true, 700)).toBeNull()
    expect(profileTotals(conMazzo)!.unlocked).toEqual({ cappotto: 500 })
    expect(mazziDi(con(conMazzo, 'cappotto', false))).toEqual({ bar: 600 })
    expect(vocePerMazzo(conMazzo, 'bar', false, 800)).toMatchObject({ mazzi: {}, unlocked: { cappotto: 500 } })
  })
  it('data e ritolta: non resta traccia, e la può ancora vincere', () => {
    const p = chi({ d1: dev({}) })
    const data = con(p, 'cappotto', true)
    expect(profileTotals(data)!.unlocked).toEqual({ cappotto: 500 })
    const via = con(data, 'cappotto', false)
    expect(profileTotals(via)!.unlocked).toEqual({})
    expect(profileTotals(via)!.tolte).toBeUndefined()
  })
  it('vinta giocando e tolta: resta tolta anche se i conti tornano, finché non si ridà con la sua data', () => {
    const p = chi({ d1: dev({ 'briscola-veterano': 7, 'first-win': 3 }, 20) })
    const via = con(p, 'briscola-veterano', false)
    const t = profileTotals(via)!
    expect(t.unlocked).toEqual({ 'first-win': 3 })
    expect(owedMedals(t)).not.toContain('briscola-veterano')
    expect(profileTotals(con(via, 'briscola-veterano', true))!.unlocked['briscola-veterano']).toBe(7)
  })
  it('dare quella che ha già non cambia niente, e le partite restano sue', () => {
    const p = chi({ d1: dev({ cappotto: 1 }, 4) })
    expect(vocePer(p, 'cappotto', true, 5)).toBeNull()
    expect(profileTotals(con(p, 'prof', true))!.games.briscola.won).toBe(4)
    expect(mergeSnapshots([dev({ a: 1 })]).unlocked).toEqual({ a: 1 })
  })
})

describe('stanze ferme', () => {
  const ORA = 3_600_000, ora = 1000 * ORA
  const s = (x: object) => guardaStanza('X', { host: 'u', status: 'playing', game: 'scopa', n: 2, seed: 1, createdAt: ora - 5 * ORA, ...x } as never, ora)
  it('chi gioca non si tocca', () => {
    expect(s({}).ferma).toBe(true)
    expect(s({ presence: { u: 1 } }).ferma).toBe(false)
    expect(s({ moves: { 0: { t: ora - ORA } } }).ferma).toBe(false)
  })
  it('con calma, tornei e serate hanno giorni', () => {
    expect(s({ tempo: 86400 }).ferma).toBe(false)
    expect(s({ tempo: 86400, createdAt: ora - 8 * 24 * ORA }).ferma).toBe(true)
    expect(s({ tempo: 7 * 86400, createdAt: ora - 8 * 24 * ORA }).ferma).toBe(false)
    expect(s({ playlist: { seq: [] } }).ferma).toBe(false)
  })
  it('avanzi senza chi ospita', () => expect(s({ host: undefined, createdAt: undefined })).toMatchObject({ stato: 'avanzo', ferma: true }))
})

it('numeri: ultimi 7 giorni e giochi più fatti', () => {
  const n = contiDi({ '2026-12-27': { scopa: { online: 2, qui: 3 }, dama: { qui: 9 } }, '2026-12-21': { scopa: { qui: 5 } }, '2026-12-20': { scopa: { qui: 50 } } }, roma('2026-12-27'))
  expect(n.giorni.map((g) => g.online + g.qui)).toEqual([5, 0, 0, 0, 0, 0, 14])
  expect(n.giochi).toEqual([['scopa', 10], ['dama', 9]])
})
