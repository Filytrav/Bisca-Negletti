import { describe, expect, it } from 'vitest'
import { Attore, CALMO, CHIUSI, DISPERATO, ESULTA, GIOCA, PARLA, PUGNO } from './recita'

const fermo = { lato: false, attivo: false, assente: false, umore: null }
const giro = (a: Attore, da: number, per: number, s: Parameters<Attore['ora']>[1] = fermo) => Array.from({ length: Math.round(per * 60) }, (_, i) => a.ora(da + i / 60, s))

describe('attore', () => {
  it('sta calmo e batte le palpebre, senza restare a occhi chiusi', () => {
    const v = giro(new Attore(() => 0.5), 0, 20)
    const chiusi = v.filter((x) => x === CHIUSI).length
    expect(chiusi).toBeGreaterThan(10)
    expect(chiusi / v.length).toBeLessThan(0.1)
    expect(v.filter((x) => x === CALMO).length / v.length).toBeGreaterThan(0.6)
  })
  it('di fronte cala la carta col braccio e poi torna calmo, di lato no', () => {
    const a = new Attore(() => 0.9)
    a.gioca(1, false)
    expect(a.ora(1.1, fermo)).toBe(GIOCA)
    expect(a.ora(1.6, fermo)).not.toBe(GIOCA)
    const b = new Attore(() => 0.1)
    expect(b.gioca(1, false)).toBe(true)
    expect(b.ora(1.1, fermo)).toBe(PUGNO)
    const c = new Attore(() => 0.1)
    expect(c.gioca(1, true)).toBe(false)
    expect(c.ora(1.1, { ...fermo, lato: true })).toBe(CALMO + 6)
  })
  it('quando parla muove la bocca', () => {
    const a = new Attore(() => 0.9)
    a.parla(0, 1)
    const v = giro(a, 0, 1)
    expect(v).toContain(PARLA)
    expect(v).toContain(CALMO)
  })
  it('a fine partita esulta o si dispera, e chi è via dorme', () => {
    expect(new Attore().ora(9, { ...fermo, umore: 'felice' })).toBe(ESULTA)
    expect(new Attore().ora(9, { ...fermo, umore: 'triste', lato: true })).toBe(DISPERATO)
    expect(new Attore().ora(9, { ...fermo, assente: true })).toBe(CHIUSI)
  })
})
