import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Chi } from './dialoghi'
import { teamOfIn, type GameId } from './engine'
import { moodOf, type MoodChoice } from './moods'
import type { BotLevel } from './brand'

/** Il conto in sospeso con ogni personaggio: [vinte da te, vinte da lui]. Resta su questo telefono. */
interface Conti {
  c: Partial<Record<Chi, [number, number]>>
  segna: (chi: Chi, vinta: boolean) => void
}
export const useConti = create<Conti>()(
  persist(
    (set) => ({
      c: {},
      segna: (chi, vinta) => set(({ c }) => { const [tu, lui] = c[chi] ?? [0, 0]; return { c: { ...c, [chi]: vinta ? [tu + 1, lui] : [tu, lui + 1] } } }),
    }),
    { name: 'bisca-negletti:conti', version: 1 },
  ),
)

type Posto = { kind: string; level?: BotLevel; mood?: MoodChoice }
/** che personaggio c'è seduto; niente per le persone e per chi è "A sorpresa" (finché non si scopre) */
export function chiSiede(game: GameId, seat: Posto | undefined, seed: number, i: number, scoperto = false): Chi | null {
  if (seat?.kind !== 'bot' || !seat.level) return null
  if (!seat.mood) return seat.level
  if (seat.mood === 'sorpresa' && !scoperto) return null
  return moodOf(game, seat.mood, seed, i) ?? seat.level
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
