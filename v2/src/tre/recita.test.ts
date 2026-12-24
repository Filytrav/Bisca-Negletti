import { describe, expect, it } from 'vitest'
import { Attore, CALMO, CHIUSI, DISPERATO, ESULTA, GIOCA, Molla, PARLA, PUGNO } from './recita'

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
  it('di fronte cala la carta col braccio per il tempo giusto e poi torna calmo, di lato no', () => {
    const a = new Attore(() => 0.9)
    a.gioca(1, false, 0.5)
    expect(a.ora(1.1, fermo)).toBe(GIOCA)
    expect(a.ora(1.6, fermo)).not.toBe(GIOCA)
    const b = new Attore(() => 0.9)
    b.gioca(1, false, 0.5, true)
    expect(b.ora(1.1, fermo)).toBe(PUGNO)
    const c = new Attore(() => 0.9)
    c.gioca(1, true)
    expect(c.ora(1.1, { ...fermo, lato: true })).toBe(CALMO + 6)
  })
  it('non esulta mentre sta ancora calando la carta', () => {
    const a = new Attore(() => 0.1)
    a.gioca(1, false, 0.6)
    a.contento(1.1)
    expect(a.ora(1.4, fermo)).toBe(GIOCA)
    expect(a.ora(1.8, fermo)).toBe(ESULTA)
  })
  it('mentre pensa guarda le sue carte e ne tira su qualcuna, mai una che non ha', () => {
    const a = new Attore()
    let giu = 0, su = 0
    for (let t = 0; t < 60; t += 1 / 60) {
      a.ora(t, { ...fermo, attivo: true, carte: 3 })
      if (a.corpo.oy < -0.8) giu++
      if (a.corpo.tira > 0.5) {
        su++
        expect(a.corpo.alzata).toBeGreaterThanOrEqual(0)
        expect(a.corpo.alzata).toBeLessThan(3)
      }
    }
    expect(giu / 3600).toBeGreaterThan(0.4)
    expect(su).toBeGreaterThan(60)
  })
  it('la molla arriva dove deve, anche a scatti', () => {
    for (const dt of [1 / 120, 1 / 60, 0.05]) {
      const m = new Molla(2, 0.6)
      for (let t = 0; t < 3; t += dt) m.verso(1, dt)
      expect(m.x).toBeCloseTo(1, 2)
    }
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

describe('caratteri', () => {
  it('ognuno fa più spesso quello che ama, e chi è irrequieto cambia più in fretta', () => {
    const cambi = (calma: number) => {
      let seme = 7
      const r = () => (seme = (seme * 16807) % 2147483647) / 2147483647
      const a = new Attore(r, { calma, ama: 'tavolo' })
      let n = 0, prima = 0
      for (let i = 0; i < 60 * 60; i++) {
        a.ora(i / 60, fermo)
        if (a.corpo.oy !== prima) n++
        prima = a.corpo.oy
      }
      return n
    }
    expect(cambi(0.5)).toBeGreaterThan(cambi(1.5))
  })
})
