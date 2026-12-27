import { describe, expect, it } from 'vitest'
import type { Engine } from '../core/engine'
import { withRules } from '../core/replays'
import { createRng } from '../core/rng'
import { ENGINES } from '../play/useMatch'
import { briscolaBot } from './briscola/bot'
import { bugieBot } from './bugie/bot'
import { bugie } from './bugie/engine'
import { dadiBot } from './dadi/bot'
import { forza4Bot } from './forza4/bot'
import { forza4 } from './forza4/engine'
import { memoryBot } from './memory/bot'
import { navaleBot } from './navale/bot'

/* eslint-disable @typescript-eslint/no-explicit-any */
const CASES: [string, any, string, number][] = [
  ['navale', navaleBot, 'shield', 3],
  ['navale', navaleBot, 'bomb', 3],
  ['memory', memoryBot, 'bis', 1],
  ['briscola', briscolaBot, 'insure', 1],
  ['dadi', dadiBot, 'nojoker', 1],
]

/** gioca partite intere coi bot contando gli usi del potere per posto */
function most(game: string, bot: any, power: string, opts: object) {
  const e = (ENGINES as Record<string, Engine<any, any>>)[game]
  let max = 0
  for (let seed = 1; seed <= 25; seed++) {
    let s = e.create(seed, 2, { poteri: 1, first: seed % 2, picks: [[power], [power]], ...opts })
    // solo questo potere, così l'energia va tutta lì
    s = { ...s, picks: [[power], [power]] }
    const rand = createRng(seed)
    const count = [0, 0]
    for (let i = 0; i < 3000 && !e.isOver(s); i++) {
      const p = e.current(s)
      const m = bot(s, 'medio', rand)
      if (m.t === power) count[p]++
      s = e.apply(s, m)
    }
    expect(e.isOver(s)).toBe(true)
    max = Math.max(max, ...count)
  }
  return max
}

describe('poteri con un massimo a partita', () => {
  it.each(CASES)('%s: %#', (game, bot, power, limit) => {
    expect(most(game, bot, power, {})).toBe(limit)
    // replay e partite salvate di prima: senza limite
    expect(most(game, bot, power, { costi: 4 })).toBeGreaterThan(limit)
  })
  it('oltre il massimo il motore rifiuta la mossa', () => {
    const e = ENGINES.memory
    const s = { ...e.create(1, 2, { poteri: 1, first: 0, picks: [['bis'], ['bis']] }), energy: [6, 6] }
    const after = { ...e.apply(s, { t: 'bis' }), bis: false, energy: [6, 6] }
    expect(() => e.apply(after, { t: 'bis' })).toThrow('finito')
    expect(e.apply({ ...after, turn: 1 }, { t: 'bis' }).bis).toBe(true)
  })
})

describe('Forza 4: primo gettone', () => {
  it('non al centro, dal secondo sì; anche i bot rispettano la regola', () => {
    const s = forza4.create(1, 2, { first: 0 })
    expect(forza4.legalMoves(s)).toEqual([0, 1, 2, 4, 5, 6])
    expect(() => forza4.apply(s, 3)).toThrow('centro')
    for (const l of ['facile', 'medio', 'difficile'] as const) expect(forza4Bot(s, l)).not.toBe(3)
    expect(forza4.legalMoves(forza4.apply(s, 2))).toContain(3)
  })
  it('un replay di prima può cominciare al centro', () => {
    const { opts } = withRules({ opts: { first: 0 } as Record<string, unknown> }, 4)
    expect(forza4.apply(forza4.create(1, 2, opts), 3).moveCount).toBe(1)
  })
})

it('Carte bugiarde: il Difficile batte il Medio', () => {
  let won = 0
  for (let k = 0; k < 200; k++) {
    let s = bugie.create(k + 1, 2, { first: k % 2 })
    const rand = createRng(k * 7 + 3)
    const hard = Math.floor(k / 2) % 2
    while (!bugie.isOver(s)) s = bugie.apply(s, bugieBot(s, bugie.current(s) === hard ? 'difficile' : 'medio', rand))
    if (bugie.result(s).winners[0] === hard) won++
  }
  expect(won).toBeGreaterThan(140)
})
