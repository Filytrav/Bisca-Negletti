import { afterEach, describe, expect, it } from 'vitest'
import { BLOCCATO, controllaAperto, leggiStato, useBar, VUOTO } from './bar'
import { todayKey } from './daily'
import { piuGiorni } from './calendario'
import { baseOpts, OPTION_FIELDS } from './gameOptions'
import { PARTENZE } from './partenze'
import { sceltePer } from './scelte'
import { eventi, liveEvent, ownedAccessories, themedHits } from './themed'
import { tolto, toltoIl } from './vetrina'
import type { GameId } from './engine'
import type { MatchSummary, StatsSnapshot } from './stats'

afterEach(() => useBar.setState({ ...VUOTO, bloccato: false }))

describe('vetrina a tempo', () => {
  it('le date sono comprese, e una può mancare', () => {
    const g = '2027-01-10'
    expect([toltoIl(undefined, g), toltoIl(true, g)]).toEqual([false, true])
    expect(['2027-01-10|', '|2027-01-10', '2027-01-01|2027-01-10', '2027-01-10|2027-01-20'].map((r) => toltoIl(r, g))).toEqual([true, true, true, true])
    expect(['2027-01-11|', '|2027-01-09', '2027-01-11|2027-01-20'].map((r) => toltoIl(r, g))).toEqual([false, false, false])
  })
  it('dal database passano solo le regole scritte bene', () => {
    const oggi = todayKey()
    useBar.setState(leggiStato({ via: { giochi: { dama: `${oggi}|`, scopa: `${piuGiorni(oggi, 1)}|`, navale: 'boh|', dadi: '|', forza4: true } } }))
    expect((['dama', 'scopa', 'navale', 'dadi', 'forza4'] as GameId[]).map((x) => tolto('giochi', x))).toEqual([true, false, false, false, true])
  })
})

describe('impostazioni di partenza', () => {
  it('valgono per la scheda del gioco e per la stanza, se sono possibili', () => {
    useBar.setState(leggiStato({ partenze: { scopa: { target: 21, variant: 'boh' }, tressette: { tTarget: 31 }, briscola: { segnali: true, bestOf: 3 } } }))
    expect(sceltePer('scopa')('target', 11, [11, 21])).toBe(21)
    expect(sceltePer('scopa')('variant', 'classica', ['classica', 'assi'])).toBe('classica')
    expect(sceltePer('briscola')('segnali', false, [true, false])).toBe(true)
    expect(baseOpts('scopa')).toMatchObject({ target: 21, variant: 'classica' })
    expect(baseOpts('tressette')).toEqual({ target: 31 })
    expect(baseOpts('briscola')).toEqual({ segnali: 1, poteri: 0 })
  })
  it('ogni regola che va in stanza lì esiste, con gli stessi valori', () => {
    for (const [g, l] of Object.entries(PARTENZE)) for (const p of l!) {
      expect(p.scelte.some(([v]) => v === p.base), `${g} ${p.chiave}`).toBe(true)
      if (p.stanza) for (const [v] of p.scelte) expect(OPTION_FIELDS[g as GameId].find((c) => c.key === p.stanza)?.choices.some(([x]) => x === (typeof v === 'boolean' ? Number(v) : v)), `${g} ${p.chiave} ${v}`).toBe(true)
    }
  })
})

describe('eventi fatti dal bancone', () => {
  const giorno = new Date('2027-05-03T12:00:00Z')
  const nuovo = { nome: 'Festa', icona: '🎉', da: '2027-05-01', a: '2027-05-08', premio: 'strega27', need: 2, sfide: 'scopa-2,dama-2,inventata' }
  it('si giocano come gli altri, e il premio resta', () => {
    useBar.setState(leggiStato({ nuovi: { mio1: nuovo, rotto: { ...nuovo, premio: undefined }, vuoto: { ...nuovo, sfide: 'inventata' } } }))
    const e = liveEvent(giorno)!
    expect([e.id, e.name, e.challenges.length, e.accessory.id]).toEqual(['mio1', 'Festa', 2, 'strega27'])
    expect(themedHits({ game: 'scopa', scope: 2, outcome: 'win' } as unknown as MatchSummary, giorno)).toEqual(['mio1:scopa-2'])
    const vinto = { themed: { 'mio1:scopa-2': 1, 'mio1:dama-2': 1 } } as unknown as StatsSnapshot
    expect(ownedAccessories(vinto).map((a) => a.id)).toEqual(['strega27'])
    useBar.setState((s) => ({ eventi: { ...s.eventi, mio1: { spento: true } } }))
    expect(liveEvent(giorno)).toBeNull()
    expect(ownedAccessories(vinto)).toHaveLength(1)
    expect(eventi().filter((x) => ['rotto', 'vuoto'].includes(x.id))).toEqual([])
  })
})

it('chi è bloccato non apre stanze, nemmeno a bar aperto', () => {
  useBar.setState({ bloccato: true })
  expect(controllaAperto).toThrow(BLOCCATO)
})
