import { describe, expect, it } from 'vitest'
import { chiCommenta, commentoAt, VOCI, VOCI_CARATTERE, voceAt } from './voci'

describe('voci dei bot', () => {
  it('salutano sempre, poi parlano poco', () => {
    for (const l of ['facile', 'medio', 'difficile'] as const) {
      expect(VOCI[l].inizio).toContain(voceAt(l, 'inizio', 5, 0))
      const n = Array.from({ length: 1000 }, (_, i) => voceAt(l, 'gioca', 7, i)).filter(Boolean).length
      expect(n).toBeGreaterThan(40)
      expect(n).toBeLessThan(130)
    }
  })
  it('commentano le prese grosse con le frasi giuste, uguali per tutti', () => {
    const dette = Array.from({ length: 300 }, (_, i) => commentoAt({ level: 'medio' }, false, 3, i))
    expect(dette).toEqual(Array.from({ length: 300 }, (_, i) => commentoAt({ level: 'medio' }, false, 3, i)))
    expect(new Set(dette.filter(Boolean)).size).toBe(VOCI.medio.male.length)
    expect(VOCI_CARATTERE.bugiardo.bene).toContain(Array.from({ length: 50 }, (_, i) => commentoAt({ level: 'medio', mood: 'bugiardo' }, true, 3, i)).find(Boolean))
    expect([1, 3]).toContain(chiCommenta([1, 3], 9, 4))
  })
  it('restano corte: il fumetto sta su un telefono piccolo', () => {
    const tutte = [...Object.values(VOCI).flatMap((v) => Object.values(v).flat()), ...Object.values(VOCI_CARATTERE).flatMap((v) => Object.values(v).flat())]
    for (const f of tutte) expect(f.length, f).toBeLessThanOrEqual(42)
  })
})
