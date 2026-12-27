import { describe, expect, it } from 'vitest'
import { briscolaBot } from '../games/briscola/bot'
import { briscola } from '../games/briscola/engine'
import { forza4 } from '../games/forza4/engine'
import { blackjack, type BlackjackState } from '../games/blackjack/engine'
import { valoriBlackjack } from '../games/blackjack/valori'
import { blackjackBot } from '../games/blackjack/bot'
import { settemezzo } from '../games/settemezzo/engine'
import { setteMezzoBot } from '../games/settemezzo/bot'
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

  it('Blackjack: i conti tornano con la strategia che si conosce', () => {
    const scelta = (cards: string[], banco: string) => {
      const s = { n: 1, seed: 1, hand: 0, hands: 5, phase: 'play', deck: [], dealer: [banco, '2h1'], chips: [100], seats: [[{ cards, bet: 10, done: false }]], turn: 0, sub: 0, lastHand: null, over: false } as BlackjackState
      const v = valoriBlackjack(s)!
      return v.mosse[v.resa.indexOf(Math.max(...v.resa))].t
    }
    expect(scelta(['10h0', '3h0'], '6d0')).toBe('stand')
    expect(scelta(['10h0', '5h0'], '10d0')).toBe('hit')
    expect(scelta(['6h0', '5h0'], '6d0')).toBe('double')
    expect(scelta(['8h0', '8d0'], '10d0')).toBe('split')
    expect(scelta(['10h0', 'Kd0'], '6d0')).toBe('stand')
    expect(scelta(['Ah0', '7d0'], '9d0')).toBe('hit')
    expect(scelta(['Ah0', '6d0'], '5d0')).toBe('double')
  })

  it.each(['blackjack', 'settemezzo'] as const)('%s: chi gioca male viene corretto, chi gioca bene no', (game) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [E, bot]: any[] = game === 'blackjack' ? [blackjack, blackjackBot] : [settemezzo, setteMezzoBot]
    const errori = (bravo: boolean) => {
      let tot = 0
      for (let k = 0; k < 4; k++) {
        let s = E.create(k + 1, 2, {})
        const rand = createRng(k)
        const moves: string[] = []
        while (!E.isOver(s)) {
          const legal = E.legalMoves(s)
          const m = E.current(s) || bravo ? bot(s, E.current(s) ? 'medio' : 'difficile', rand) : legal[Math.floor(rand() * legal.length)]
          moves.push(JSON.stringify(m))
          s = E.apply(s, m)
        }
        const r = coachMatch({ game, seed: k + 1, players: 2, opts: {}, moves, me: 0 })
        tot += r.judged - r.good
        for (const x of r.moments) expect(`${x.text} ${x.cost}`).not.toMatch(/undefined|NaN/)
      }
      return tot
    }
    expect(errori(false)).toBeGreaterThan(4)
    expect(errori(true)).toBeLessThanOrEqual(1)
  })

  it('non guarda i giochi che non conosce né le partite coi poteri', () => {
    expect(canCoach({ game: 'scopa', opts: {} })).toBe(true)
    expect(canCoach({ game: 'scopa', opts: { poteri: true } })).toBe(false)
    expect(canCoach({ game: 'tombola', opts: {} })).toBe(false)
  })
})
