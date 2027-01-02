import { describe, expect, it } from 'vitest'
import { GAME_MOODS } from '../core/moods'
import { botPicks } from '../core/picks'
import { teamOf, type GameId } from '../core/engine'
import { createRng } from '../core/rng'
import { ENGINES } from '../play/useMatch'
import { blackjackBot } from './blackjack/bot'
import { blackjack } from './blackjack/engine'
import { briscolaBot } from './briscola/bot'
import { dadiBot } from './dadi/bot'
import { forza4Bot } from './forza4/bot'
import { at, forza4, type Forza4State } from './forza4/engine'
import { memoryBot } from './memory/bot'
import { scopaBot } from './scopa/bot'

/* eslint-disable @typescript-eslint/no-explicit-any */
/** partite intere tra bot coi poteri, di ogni livello e carattere: `guarda` riceve ogni mossa con lo stato prima e dopo */
function partite(game: GameId, bot: any, quante: number, guarda: (prima: any, mossa: any, dopo: any) => void) {
  const E = ENGINES[game] as any
  for (let k = 0; k < quante; k++) {
    const r = createRng(k * 7 + 3)
    const moods = [undefined, ...GAME_MOODS[game]!]
    let s = E.create(k + 1, 2, { poteri: 1, first: k % 2, picks: [botPicks(game, k, 0), botPicks(game, k, 1)] })
    for (let i = 0; i < 3000 && !E.isOver(s); i++) {
      const m = bot(s, k % 2 ? 'facile' : 'medio', r, moods[(k + E.current(s)) % moods.length])
      const dopo = E.apply(s, m)
      guarda(s, m, dopo)
      s = dopo
    }
  }
}

describe('i bot non buttano i poteri', () => {
  it('Briscola: il Raddoppio solo sulle prese che poi vincono', () => {
    let usati = 0
    partite('briscola', briscolaBot, 120, (a, m, b) => {
      if (typeof m !== 'string' || a.double == null || b.table.length) return
      usati++
      expect(teamOf(b.lastTrick.winner, 2)).toBe(a.double)
    })
    expect(usati).toBeGreaterThan(50)
  })

  it('Scopa: chi mette il Lucchetto non si prende la carta bloccata, dopo la Calamita si gioca la presa', () => {
    partite('scopa', scopaBot, 60, (a, m) => {
      if (m.t) return
      if (a.lock && a.lock.for !== a.turn) expect(m.take).not.toContain(a.lock.card)
    })
  })

  it('Dadi: tolti i jolly si va a vedere', () => {
    partite('dadi', dadiBot, 80, (a, m) => {
      if (a.lastPower?.t === 'nojoker' && a.lastPower.by === a.turn && a.lastPower.at === a.moveCount) expect(m.t).toBe('call')
    })
  })

  it('Memory: la gemella appena vista col Lampo si gira', () => {
    partite('memory', memoryBot, 80, (a, m) => {
      const p = a.lastPower
      if (typeof m === 'number' && p?.t === 'peek' && p.by === a.turn && p.at === a.moveCount && a.open !== null && a.cards[p.cells[0]] === a.cards[a.open]) expect(m).toBe(p.cells[0])
    })
  })

  it('Forza 4: con due minacce il Blocco ne ferma una e la mossa dopo copre l’altra', () => {
    const board = Array(42).fill(0)
    // l'altro (2) ha tre in fila in basso con i due lati liberi
    for (const c of [2, 3, 4]) board[at(5, c)] = 2
    board[at(4, 3)] = 1
    for (const level of ['facile', 'medio', 'difficile'] as const) {
      let s: Forza4State = { ...forza4.create(1, 2, { poteri: 1, picks: [['block', 'wall', 'under'], []] }), board, moveCount: 4, energy: [3, 0], turn: 0 }
      s = { ...s, picks: [['block'], []] }
      const m = forza4Bot(s, level, () => 0.9)
      expect(m).toMatchObject({ t: 'block' })
      s = forza4.apply(s, m)
      s = forza4.apply(s, forza4Bot(s, level, () => 0.9))
      for (const c of forza4.legalMoves(s)) if (typeof c === 'number') expect(forza4.apply(s, c).winner).toBeNull()
    }
  })
})

it('Blackjack: il difficile non mette tutto sul tavolo prima dell’ultima mano', () => {
  for (let k = 0; k < 20; k++) {
    const r = createRng(k + 1)
    let s = blackjack.create(k, 2, {})
    while (!s.over) {
      const m = blackjackBot(s, 'difficile', r)
      if (m.t === 'bet' && s.hand < s.hands - 1 && s.chips[s.turn] > 10) expect(m.a).toBeLessThanOrEqual(s.chips[s.turn] / 2)
      s = blackjack.apply(s, m)
    }
  }
})
