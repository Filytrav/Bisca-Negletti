import { it, expect } from 'vitest'
import { inquadra, type V3 } from './scena'
it('la camera trova sempre una distanza sensata, anche sugli schermi stretti e ad angoli bassi', () => {
  for (const g of [6, 10, 15, 25, 40, 60, 75]) for (const [w, h] of [[300, 620], [320, 568], [360, 640], [390, 844], [640, 360], [1280, 720], [2560, 1080], [820, 1180]]) for (const giu of [60, 150, 260]) {
    const p: V3[] = [[-5, 0, -4], [5, 0, -4], [-5, 0, 5], [5, 0, 5], [0, 7, -2]]
    const v = inquadra(p, g, w, h, { su: 60, giu: Math.min(giu, h * .45), lati: 4 })
    const d = Math.hypot(v.pos[0] - v.look[0], v.pos[1] - v.look[1], v.pos[2] - v.look[2])
    expect(Number.isFinite(d) && d < 90, `${g} ${w}x${h} ${giu} ${d}`).toBe(true)
  }
})
