import { describe, expect, it } from 'vitest'
import { altroMese, giorniTra, piuGiorni, settimane, striscia } from './calendario'

describe('calendario degli eventi', () => {
  it('giorni e mesi passano da un anno all’altro', () => {
    expect(piuGiorni('2026-12-31', 1)).toBe('2027-01-01')
    expect(piuGiorni('2027-03-28', 1)).toBe('2027-03-29') // cambio dell'ora
    expect(giorniTra('2026-12-16', '2027-01-06')).toBe(21)
    expect(altroMese('2026-12', 1)).toBe('2027-01')
    expect(altroMese('2027-01', -1)).toBe('2026-12')
  })
  it('le settimane vanno da lunedì a domenica e contengono tutto il mese', () => {
    const s = settimane('2026-12')
    expect(s).toHaveLength(5)
    expect(s[0][0]).toBe('2026-11-30')
    expect(s[4][6]).toBe('2027-01-03')
    expect(settimane('2027-02')).toHaveLength(4) // comincia di lunedì e finisce di domenica
    expect(settimane('2027-05')).toHaveLength(6)
  })
  it('una striscia si spezza a fine settimana', () => {
    const s = settimane('2026-12')
    expect(striscia(s[2], '2026-12-16', '2027-01-06')).toEqual({ col: 2, n: 5, inizio: true, fine: false })
    expect(striscia(s[3], '2026-12-16', '2027-01-06')).toEqual({ col: 0, n: 7, inizio: false, fine: false })
    expect(striscia(s[0], '2026-12-16', '2027-01-06')).toBeNull()
    expect(striscia(s[1], '2026-12-09', '2026-12-09')).toEqual({ col: 2, n: 1, inizio: true, fine: true })
  })
})
