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
    if (!card || !w || lite || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const f = speedFactor()
    const body = (el: Element) => el.querySelector<HTMLElement>('.card-tilt')
    const el = document.querySelector(`[data-trick="${card}"]`)
    const b = el && body(el)
    if (!b) return
    const up = 1 + 0.16 + 0.2 * w
    const anim = b.animate(
      [
        { transform: 'translateY(0) scale(1)', easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: `translateY(${-10 - 16 * w}%) scale(${up})`, offset: 0.42 },
        // l'attimo di pausa prima del colpo
        { transform: `translateY(${-12 - 16 * w}%) scale(${up + 0.02})`, offset: 0.66, easing: 'cubic-bezier(.7,0,1,.6)' },
        { transform: `translateY(${2 * w}%) scale(${1 - 0.09 * w})`, offset: 0.78, easing: 'cubic-bezier(.2,.8,.3,1.6)' },
        { transform: 'translateY(0) scale(1)' },
      ],
      { duration: (LAND_MS / 0.78) * f },
    )
    const t = setTimeout(() => {
      shake(0.18 + 0.4 * w)
      thump(w)
      vibrate(Math.round(12 + 28 * w))
      document.querySelectorAll('[data-trick]').forEach((o, i) => {
        if (o === el) return
        body(o)?.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: `translateY(${-6 - 16 * w}%) rotate(${(i % 2 ? 5 : -5) * w}deg)`, offset: 0.35 }, { transform: 'translateY(0) rotate(0)' }], { duration: 340 * f, easing: 'ease-out' })
      })
    }, LAND_MS * f)
    return () => {
      clearTimeout(t)
      anim.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card])
}
