import { afterEach, describe, expect, it } from 'vitest'
import { soloAlzata, useAlzata } from '../tre/carte'
import { cambiaStella, iTuoi } from './preferiti'
import { DI_PARTENZA, mieReazioni, PRONTE_MAX, sceglibili } from './reazioni'
import { useSettings } from './settings'
import type { GameStats } from './stats'

const giocate = (n: number) => ({ played: n }) as GameStats

describe('I tuoi', () => {
  it('prima le stelle, poi i più giocati, e i mai giocati no', () => {
    expect(iTuoi(['dama'], { briscola: giocate(3), scopa: giocate(9), dadi: giocate(0) })).toEqual(['dama', 'scopa', 'briscola'])
  })
  it('la stella si mette e si toglie', () => {
    cambiaStella('scopa')
    expect(useSettings.getState().preferiti).toEqual(['scopa'])
    cambiaStella('scopa')
    expect(useSettings.getState().preferiti).toEqual([])
  })
})

describe('Le tue reazioni', () => {
  it('senza scelta ci sono quelle di partenza, tutte tra quelle che si possono scegliere', () => {
    expect(mieReazioni([], false)).toEqual(DI_PARTENZA)
    expect(DI_PARTENZA).toHaveLength(PRONTE_MAX)
    for (const r of DI_PARTENZA) expect(sceglibili(false)).toContain(r)
  })
  it('quelle che non esistono più spariscono', () => {
    expect(mieReazioni(['s:mai-esistita', DI_PARTENZA[0]], false)).toEqual([DI_PARTENZA[0]])
  })
})

describe('Conferma prima di giocare', () => {
  afterEach(() => {
    useSettings.setState({ conferma: false })
    useAlzata.setState({ id: null })
  })
  const carta = (id: string, piu = {}) => ({ id, mano: true, ...piu })
  it('spenta: il primo tocco gioca', () => expect(soloAlzata(carta('C1'))).toBe(false))
  it('accesa: il primo tocco alza, il secondo gioca, e un’altra carta prende il posto', () => {
    useSettings.setState({ conferma: true })
    expect(soloAlzata(carta('C1'))).toBe(true)
    expect(soloAlzata(carta('D2'))).toBe(true)
    expect(soloAlzata(carta('C1'))).toBe(true)
    expect(soloAlzata(carta('C1'))).toBe(false)
    expect(useAlzata.getState().id).toBeNull()
  })
  it('non chiede niente dove il tocco non gioca la carta', () => {
    useSettings.setState({ conferma: true })
    expect(soloAlzata(carta('C1', { subito: true }))).toBe(false)
    expect(soloAlzata({ id: 'C1' })).toBe(false)
  })
})
