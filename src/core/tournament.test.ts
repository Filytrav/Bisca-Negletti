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
import { BONUS_TEXT, buildSequence, rematchSequence, isCrushing, matchPoints, normalizeResult, NOT_IN_TOUR, presetFits, PRESETS, standings, toResult, TOUR_GAMES, TOUR_KEYS, TOUR_OPTS, tourCounts, tourGamesFor, type TourGame } from './tournament'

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
    for (const p of PRESETS) expect(Object.keys(p.counts).sort()).toEqual([...TOUR_KEYS].sort())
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

  it.each([3, 4])('in %i si gioca fino in fondo con tutti i giochi ammessi', (n) => {
    const games = tourGamesFor(n)
    expect(games).not.toContain('dama')
    expect(games).toContain('memory')
    if (n === 4) expect(games).toContain('briscola')
    else expect(games).not.toContain('briscola')
    for (const g of games) {
      const e = ENG[g]
      let s = e.create(77, n, { ...TOUR_OPTS[g], first: n - 1 })
      let steps = 0
      while (!e.isOver(s) && steps < 8000) {
        const moves = e.legalMoves(s)
        s = e.apply(s, moves[(steps * 7919) % moves.length])
        steps++
      }
      expect(e.isOver(s)).toBe(true)
      const r = toResult(g, e.result(s), n)
      expect(r.scores).toHaveLength(n)
      expect(r.winners.every((w) => w >= 0 && w < n)).toBe(true)
    }
    expect(PRESETS.some((p) => presetFits(p, n))).toBe(true)
  })

  it('in quattro a coppie i compagni prendono gli stessi punti e vincono insieme', () => {
    const r = toResult('briscola', { teamScores: [95, 25], winners: [0] }, 4)
    expect(r.winners).toEqual([0, 2])
    expect(r.bonus).toBe(true)
    expect([0, 1, 2, 3].map((s) => matchPoints(r, s, 4))).toEqual([4, 0, 4, 0])
    const st = standings([r, r], 4)
    expect(st.champions).toEqual([0, 2])
  })

  it('classifica a tre: punti, poi vittorie, poi chi ha vinto per ultimo', () => {
    const w = (winners: number[]) => ({ winners, scores: [0, 0, 0], bonus: false })
    const st = standings([w([1]), w([2]), w([]), w([0])], 3)
    // tutti 3 vinte da una e un pareggio: 4 punti a testa, decide l'ultima vittoria
    expect(st.points).toEqual([4, 4, 4])
    expect(st.ranking).toEqual([0, 2, 1])
    expect(st.champions).toEqual([0])
  })

  it('i risultati vecchi (a due, con winner) si leggono ancora', () => {
    expect(normalizeResult({ winner: 1, scores: [3, 9], bonus: true })).toEqual({ winners: [1], scores: [3, 9], bonus: true })
    expect(normalizeResult({ winner: null, scores: [5, 5] })?.winners).toEqual([])
    expect(standings([normalizeResult({ winner: 0, scores: [1, 0] })]).leader).toBe(0)
  })
})

describe('poteri partita per partita', () => {
  it('nella stessa scaletta ci stanno una Briscola normale e una coi poteri', () => {
    const seq = buildSequence(tourCounts({ briscola: 1, 'briscola+p': 2, 'dama+p': 1, dama: 1 }), false, 1, { 'dama+p': { clock: 5 } })
    expect(seq.map((m) => [m.game, m.opts.poteri])).toEqual([['briscola', 0], ['briscola', 1], ['briscola', 1], ['dama', 0], ['dama', 1]])
    expect(seq.map((m) => m.opts.clock)).toEqual([undefined, undefined, undefined, undefined, 5])
  })
  it('la rivincita tiene le stesse partite e le stesse regole, anche a sorpresa', () => {
    const c = tourCounts({ briscola: 1, 'briscola+p': 1, scopa: 1, 'navale+p': 1 })
    const rules = (s: { game: string; opts: object }[]) => s.map((m) => JSON.stringify(m)).sort()
    const plain = buildSequence(c, false, 1, { scopa: { target: 21 } })
    expect(rematchSequence(plain, 9)).toEqual(plain)
    const mixed = [...plain].reverse()
    expect(rules(rematchSequence(mixed, 9))).toEqual(rules(plain))
  })
})
