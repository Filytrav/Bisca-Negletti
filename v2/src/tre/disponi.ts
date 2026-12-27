import { ORO } from '../core/tinta'
import type { useMano } from './carte'
import { GIRATA, manoDi, type CartaSpec } from './carte'
import { pila, type Palco } from './palco'
import type { V3 } from './scena'

type Extra = Partial<Omit<CartaSpec, 'id' | 'p' | 'su'>>
type Mano = ReturnType<typeof useMano>

/**
 * Mette le carte al loro posto: i giochi dicono solo cosa c'è (mazzo, mani, prese), qui si decide dove.
 * `tutte` è l'elenco da passare a <Carte>.
 */
export function disponi(palco: Palco, o: { n: number; viewer: number; spettatore?: boolean; dando?: boolean }) {
  const tutte: CartaSpec[] = []
  const S = palco.s
  const metti = (id: string, x: Omit<CartaSpec, 'id'> & { id?: string }) => void tutte.push({ faccia: id, da: palco.mazzo, ...x, id: x.id ?? id })
  const giro = (p: number) => (p - o.viewer + o.n) % o.n
  return {
    tutte,
    metti,
    /** il mazzo che si mescola al centro prima di dare le carte */
    mescola(ids: string[], faccia?: (id: string) => string | undefined) {
      ids.forEach((c, i) => metti(c, { faccia: faccia ? faccia(c) : c, su: false, p: [0, pila(i % 26), 0.2], s: S * 1.15, mescola: i }))
    },
    mazzo(ids: string[], at: V3 = palco.mazzo, s = S, x: Extra = {}) {
      const D = Math.max(0, ids.length - 1)
      ids.forEach((c, i) => metti(c, { su: false, p: [at[0], at[1] + pila(D - i), at[2]], rot: ((i * 7) % 5) - 2, s, ...x }))
    },
    /** le mie carte, davanti alla camera */
    mia<C extends string>(ids: C[], mano: Mano, f: (c: C, i: number) => Extra & { alza?: number } = () => ({}), quante = ids.length) {
      ids.forEach((c, i) => {
        const { alza = 0, ...x } = f(c, i)
        const m = mano.posto(i + (quante - ids.length) / 2, alza)
        metti(c, { ...m, su: !o.spettatore, q: o.spettatore ? m.q.clone().multiply(GIRATA) : m.q, mano: true, attesa: o.dando ? i * o.n * 90 : 0, ...x })
      })
    },
    /** le carte di un altro giocatore, col dorso verso di noi (viste = scoperte da un potere) */
    altrui<C extends string>(p: number, ids: C[], f: (c: C, i: number) => Extra & { vista?: boolean } = () => ({}), s?: number) {
      const q = palco.posto(p)
      ids.forEach((c, i) => {
        const { vista, ...x } = f(c, i)
        metti(c, { ...manoDi(q, i, ids.length, vista, s), su: !!vista, luce: vista ? ORO : null, attesa: o.dando ? (i * o.n + giro(p)) * 90 : 0, ...x })
      })
    },
    /** mazzetto delle prese */
    prese(ids: string[], at: V3, ultime: string[] = [], x: Extra = {}) {
      ids.forEach((c, i) => {
        const k = ultime.indexOf(c)
        metti(c, { su: false, p: [at[0], at[1] + pila(i), at[2]], rot: ((i * 13) % 11) - 5, s: S * 0.82, attesa: k > 0 ? k * 70 : 0, ...x })
      })
    },
  }
}
