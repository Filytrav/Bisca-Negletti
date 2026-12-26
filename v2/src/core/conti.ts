import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Chi } from './dialoghi'
import { teamOfIn, type GameId } from './engine'
import { chiDa, moodOf, type MoodChoice } from './moods'
import type { BotLevel } from './brand'

/** quante sconfitte di fila col solito personaggio fanno uscire il suo manifesto */
export const DI_FILA = 3
/** Un ricercato: da quando, a che gioco vi ha battuto l'ultima volta e quante volte di fila. */
export interface Taglia {
  t: number
  g: GameId
  n: number
}
/** cosa cambia sul manifesto dopo una partita */
export type Cartello = { chi: Chi; che: 'ricercato' | 'preso'; n: number }

/** Il conto in sospeso con ogni personaggio: [vinte da te, vinte da lui]. Resta su questo telefono. */
interface Conti {
  c: Partial<Record<Chi, [number, number]>>
  /** quante volte di fila ti ha battuto */
  fila: Partial<Record<Chi, number>>
  /** i manifesti appesi: restano finché non lo batti */
  taglie: Partial<Record<Chi, Taglia>>
  /** taglie riscosse */
  presi: number
  /** segna una partita finita; torna il manifesto nuovo, o quello appena riscosso */
  segna: (chi: Chi, vinta: boolean, g: GameId) => Cartello | null
}
export const useConti = create<Conti>()(
  persist(
    (set, get) => ({
      c: {},
      fila: {},
      taglie: {},
      presi: 0,
      segna: (chi, vinta, g) => {
        const s = get(), [tu, lui] = s.c[chi] ?? [0, 0], c = { ...s.c, [chi]: vinta ? [tu + 1, lui] : [tu, lui + 1] }
        const n = vinta ? 0 : (s.fila[chi] ?? 0) + 1, fila = { ...s.fila, [chi]: n }, vecchia = s.taglie[chi]
        if (vinta) {
          const { [chi]: _via, ...taglie } = s.taglie
          set({ c, fila, taglie, presi: s.presi + (vecchia ? 1 : 0) })
          return vecchia ? { chi, che: 'preso', n: vecchia.n } : null
        }
        // il manifesto esce una volta sola: se continua a vincere cambia solo il numero
        set({ c, fila, taglie: n >= DI_FILA ? { ...s.taglie, [chi]: { t: vecchia?.t ?? Date.now(), g, n } } : s.taglie })
        return n >= DI_FILA && !vecchia ? { chi, che: 'ricercato', n } : null
      },
    }),
    { name: 'bisca-negletti:conti', version: 1 },
  ),
)

type Posto = { kind: string; level?: BotLevel; mood?: MoodChoice; avatar?: string }
/** che personaggio c'è seduto; niente per le persone e per chi è "A sorpresa" (finché non si scopre) */
export function chiSiede(game: GameId, seat: Posto | undefined, seed: number, i: number, scoperto = false): Chi | null {
  if (seat?.kind !== 'bot' || !seat.level) return null
  if (seat.mood === 'sorpresa') return scoperto ? (moodOf(game, seat.mood, seed, i) ?? seat.level) : null
  return chiDa(seat.avatar) ?? moodOf(game, seat.mood, seed, i) ?? seat.level
}
/** il rivale con cui c'è il conto più lungo tra quelli seduti al tavolo; a fine partita (`solo`) tra quelli che hanno appena vinto o perso con te */
export function rivale(game: GameId, seats: Posto[], seed: number, c: Conti['c'], solo?: Set<string>) {
  const l = seats.flatMap((x, i) => {
    // il compagno di squadra non è un rivale
    if (!solo && seats.length > 2 && teamOfIn(game, i, seats.length) === teamOfIn(game, 0, seats.length)) return []
    const chi = chiSiede(game, x, seed, i, !!solo)
    const n = chi && (!solo || solo.has(chi)) && c[chi]
    return chi && n ? [{ i, chi, n }] : []
  })
  return l.sort((a, b) => b.n[0] + b.n[1] - a.n[0] - a.n[1])[0] ?? null
}
