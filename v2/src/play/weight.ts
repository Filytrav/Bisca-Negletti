import { useEffect } from 'react'
import { thump, vibrate } from '../core/fx'
import { speedFactor, useSettings } from '../core/settings'
import { shake } from './shake'

/**
 * Colpi col peso (genere Balatro): la carta che chiude una presa ricca si alza, resta un attimo sospesa e cade.
 * Più punti ci sono, più sale, più pesa il colpo e più saltano le altre carte. Sotto i 4 punti non succede niente.
 */
const FROM = 4
const FULL = 22
export const weightOf = (points: number) => (points < FROM ? 0 : Math.min(1, 0.25 + (0.75 * (points - FROM)) / (FULL - FROM)))

/** quanto dopo l'inizio della mossa la carta tocca il tavolo */
export const LAND_MS = 640

export function useHeavyLanding(card: string | null | undefined, points: number) {
  const lite = useSettings((s) => s.lite)
  useEffect(() => {
    const w = weightOf(points)
    if (!card || !w || lite) return
    const t = setTimeout(() => {
      shake(0.18 + 0.4 * w)
      thump(w)
      vibrate(Math.round(12 + 28 * w))
    }, LAND_MS * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card])
}
