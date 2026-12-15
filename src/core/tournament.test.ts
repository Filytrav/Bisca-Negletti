import { describe, expect, it } from 'vitest'
import { briscola } from '../games/briscola/engine'
import { bugie } from '../games/bugie/engine'
import { dadi } from '../games/dadi/engine'
import { dama } from '../games/dama/engine'
import { forza4 } from '../games/forza4/engine'
import { memory } from '../games/memory/engine'
import { navale } from '../games/navale/engine'
import { rubamazzo } from '../games/rubamazzo/engine'
import { scopa } from '../games/scopa/engine'
import { settemezzo } from '../games/settemezzo/engine'
import { tressette } from '../games/tressette/engine'
import type { Engine } from './engine'
import { GAME_IDS } from './engine'
import { BONUS_TEXT, buildSequence, isCrushing, NOT_IN_TOUR, PRESETS, TOUR_GAMES, TOUR_OPTS, tourCounts, type TourGame } from './tournament'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ENG: Record<TourGame, Engine<any, any>> = { briscola, scopa, tressette, settemezzo, dama, forza4, dadi, bugie, rubamazzo, navale, memory }

describe('torneo', () => {
  it('comprende tutti i giochi tranne quelli che non si giocano in due', () => {
    expect([...TOUR_GAMES, ...NOT_IN_TOUR].sort()).toEqual([...GAME_IDS].sort())
    for (const g of TOUR_GAMES) {
      expect(BONUS_TEXT[g]).toBeTruthy()
      expect(TOUR_OPTS[g]).toBeDefined()
    }
  })

  it('i preset hanno un conteggio per ogni gioco', () => {
    for (const p of PRESETS) expect(Object.keys(p.counts).sort()).toEqual([...TOUR_GAMES].sort())
    expect(buildSequence(tourCounts({ memory: 2, dadi: 1 }), false, 1).map((m) => m.game)).toEqual(['dadi', 'memory', 'memory'])
  })

  it.each(TOUR_GAMES)('%s si gioca fino in fondo in due con le opzioni da torneo', (g) => {
    const e = ENG[g]
    let s = e.create(1234, 2, { ...TOUR_OPTS[g], first: 0 })
    let steps = 0
    while (!e.isOver(s) && steps < 5000) {
      const moves = e.legalMoves(s)
      s = e.apply(s, moves[(steps * 7919) % moves.length])
      steps++
    }
    expect(e.isOver(s)).toBe(true)
    const r = e.result(s)
    expect(r.teamScores.length).toBeGreaterThanOrEqual(2)
    expect(typeof isCrushing(g, r)).toBe('boolean')
  })
})
