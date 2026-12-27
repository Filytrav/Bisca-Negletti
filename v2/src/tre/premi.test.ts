import { describe, expect, it } from 'vitest'
import { finaleDi, Attore, VIVI } from './recita'
import { scenaPartita, scenaPodio } from './premi'

const s = (name: string) => ({ name, kind: 'bot' as const })
/** due gradini alla stessa profondità non si toccano */
const staccati = (g: ReturnType<typeof scenaPodio>) => g.every((a, i) => g.every((b, j) => i >= j || Math.abs(a.z - b.z) > 1 || Math.abs(a.x - b.x) >= (a.largo + b.largo) / 2 - 0.05))

describe('premiazioni', () => {
  it('a fine partita ognuno ha il suo posto al bancone, chi vince è il più grande e nessuno si copre', () => {
    for (const alto of [true, false])
      for (let v = 1; v <= 3; v++)
        for (let p = 1; p <= 5; p++) {
          const g = scenaPartita(Array.from({ length: v }, (_, i) => s(`v${i}`)), Array.from({ length: p }, (_, i) => s(`p${i}`)), alto)
          expect(g).toHaveLength(v + p)
          const vince = g.filter((x) => x.vince), perde = g.filter((x) => !x.vince)
          expect(vince).toHaveLength(v)
          expect(Math.min(...vince.map((x) => x.s))).toBeGreaterThan(Math.max(...perde.map((x) => x.s)))
          expect(Math.min(...vince.map((x) => x.y))).toBeGreaterThanOrEqual(Math.max(...perde.map((x) => x.y)))
          // le spalle si possono sfiorare, le facce no
          expect(g.every((a, i) => g.every((b, k) => i >= k || Math.abs(a.y - b.y) > 1 || Math.abs(a.x - b.x) >= (a.s + b.s) * 0.72))).toBe(true)
        }
  })
  it('sul podio il primo è il più alto, poi secondo e terzo, e sul telefono dritto davanti ce ne sta uno solo', () => {
    for (const alto of [true, false])
      for (const posti of [[1, 2], [1, 2, 3], [1, 2, 3, 4], [1, 1, 3, 4], [1, 2, 3, 3], [1, 2, 2, 4, 5, 6]]) {
        const g = scenaPodio(posti.map((posto, i) => ({ seat: s(`g${i}`), posto })), alto)
        const giu = posti.filter((x) => x > 3).length
        expect(g).toHaveLength(posti.length - giu + (alto ? Math.min(1, giu) : giu))
        const y = (n: number) => g.find((x) => x.numero === n)?.y ?? -9
        expect(y(1)).toBeGreaterThan(Math.max(y(2), y(3)))
        expect(staccati(g)).toBe(true)
      }
  })
  it('ogni personaggio ha un modo di vincere e uno di perdere, e chi sprofonda torna su', () => {
    for (const id of Object.keys(VIVI)) {
      for (const umore of ['felice', 'triste', 'fiero'] as const) {
        const a = new Attore(() => 0.5, undefined, id)
        const giri = (umore === 'felice' ? finaleDi(id).vince : finaleDi(id).perde).reduce((t, b) => t + b[1], 0)
        let giu = 0
        for (let t = 0; t < giri; t += 1 / 30) {
          a.ora(t, { lato: false, attivo: false, assente: false, umore })
          giu = Math.max(giu, a.corpo.giu)
          expect(Number.isFinite(a.corpo.su + a.corpo.gira + a.corpo.alza)).toBe(true)
        }
        expect(giu).toBeLessThan(0.7)
      }
    }
  })
})
