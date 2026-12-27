import { describe, expect, it } from 'vitest'
import { DIALOGHI, dialogoAt, fraseConto, type Chi } from './dialoghi'

const TUTTI: Chi[] = ['facile', 'medio', 'difficile', 'prudente', 'spericolato', 'bugiardo']
describe('i bot si parlano tra loro', () => {
  it('c’è una chiacchierata per ogni coppia di bot, anche uguali', () => {
    for (const a of TUTTI) for (const b of TUTTI) expect(DIALOGHI.some((d) => (d.tra[0] === a && d.tra[1] === b) || (d.tra[0] === b && d.tra[1] === a)), `${a} e ${b}`).toBe(true)
  })
  it('battute corte, almeno due, senza simboli strani', () => {
    for (const d of DIALOGHI) {
      expect(d.b.length).toBeGreaterThan(1)
      for (const b of d.b) expect(b.length, b).toBeLessThanOrEqual(44)
    }
  })
  it('dipendono solo da seme e mossa, e parlano solo i posti giusti', () => {
    let n = 0
    for (let seed = 1; seed < 60; seed++) {
      const visti = new Set<string>()
      for (let at = 1; at < 72; at++) {
        const chi = [null, 'facile', 'medio', 'bugiardo'] as (Chi | null)[]
        const x = dialogoAt(chi, seed, at)
        expect(dialogoAt(chi, seed, at)).toEqual(x)
        if (!x) continue
        n++
        expect(chi[x.posti[0]]).toBe(x.d.tra[0])
        expect(chi[x.posti[1]]).toBe(x.d.tra[1])
        expect(visti.has(x.d.b[0])).toBe(false)
        visti.add(x.d.b[0])
      }
    }
    expect(n).toBeGreaterThan(60)
  })
  it('con un bot solo stanno zitti', () => {
    for (let at = 1; at < 72; at++) expect(dialogoAt([null, 'facile'], 3, at)).toBeNull()
  })
  it('il conto dice i numeri giusti', () => {
    for (const c of TUTTI) for (const p of [[7, 3], [3, 7], [4, 4]] as [number, number][]) for (let s = 0; s < 4; s++) {
      const f = fraseConto(c, p, s)
      expect(f).toContain(`${p[0]}`)
      expect(f).not.toContain('{')
    }
  })
})
