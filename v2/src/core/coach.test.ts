import { describe, expect, it } from 'vitest'
import { briscolaBot } from '../games/briscola/bot'
import { briscola } from '../games/briscola/engine'
import { forza4 } from '../games/forza4/engine'
import { coachMatch } from './coach'
import { canCoach } from './coachGames'
import { createRng } from './rng'

/** Forza 4 con mosse scritte a mano (una per turno, comincia il giocatore 0) */
const drops = (...cols: number[]) => cols.map((c) => JSON.stringify(c))

describe('allenatore', () => {
  it('Forza 4: vede il blocco mancato, e solo quello', () => {
    // il primo ne mette tre in fila in basso, il secondo guarda altrove
    const moves = drops(2, 2, 3, 3, 4, 0, 5)
    let s = forza4.create(1, 2, {})
    for (const m of moves) s = forza4.apply(s, JSON.parse(m))
    expect(forza4.isOver(s)).toBe(true)
    const r = coachMatch({ game: 'forza4', seed: 1, players: 2, opts: {}, moves, me: 1 })
    expect(r.moments.length).toBeGreaterThan(0)
    expect(r.moments.length).toBeLessThanOrEqual(3)
    for (const m of r.moments) expect(m.played).not.toEqual(m.best)
  })

  it('Briscola: al massimo tre momenti, sempre uguali per la stessa partita', () => {
    let s = briscola.create(7, 2, {})
    const rand = createRng(7)
    const moves: string[] = []
    while (!briscola.isOver(s)) {
      // il giocatore 0 butta sempre la carta che vale di più
      const legal = briscola.legalMoves(s)
      const pts = (c: unknown) => ({ 1: 11, 3: 10, 10: 4, 9: 3, 8: 2 })[+String(c).slice(1)] ?? 0
      const m = s.turn === 0 ? [...legal].sort((a, b) => pts(b) - pts(a))[0] : briscolaBot(s, 'medio', rand)
      moves.push(JSON.stringify(m))
      s = briscola.apply(s, m)
    }
    const run = () => coachMatch({ game: 'briscola', seed: 7, players: 2, opts: {}, moves, me: 0 })
    const a = run()
    expect(a.moments.length).toBeGreaterThan(0)
    expect(a.moments.length).toBeLessThanOrEqual(3)
    expect(a.good).toBeLessThan(a.judged)
    expect(run()).toEqual(a)
    // la partita si racconta in ordine
    expect(a.moments.map((m) => m.at)).toEqual([...a.moments.map((m) => m.at)].sort((x, y) => x - y))
  })

  it('non guarda i giochi che non conosce né le partite coi poteri', () => {
    expect(canCoach({ game: 'scopa', opts: {} })).toBe(true)
    expect(canCoach({ game: 'scopa', opts: { poteri: true } })).toBe(false)
    expect(canCoach({ game: 'tombola', opts: {} })).toBe(false)
  })
})
