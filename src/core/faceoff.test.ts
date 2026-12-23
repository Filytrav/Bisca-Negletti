import { afterAll, describe, expect, it, vi } from 'vitest'
import { currentRun, detailOf, KEEP, mergeDetail, topCard, topShots, type Duel } from './faceoff'
import { cardPoints } from '../games/briscola/engine'
import { GAME_IDS, teamOfIn, type Engine, type GameId } from './engine'
import { MOMENTS } from './moments'
import { POWER_GAMES } from './powers'
import { ENGINES } from '../play/useMatch'
import { briscola } from '../games/briscola/engine'
import { scopa } from '../games/scopa/engine'
import { tressette } from '../games/tressette/engine'
import { chiamata } from '../games/chiamata/engine'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function play(engine: Engine<any, any>, game: GameId, seed: number, seats: number, opts?: Record<string, unknown>) {
  let s = engine.create(seed, seats, opts)
  let r = seed
  const moves: unknown[] = []
  while (!engine.isOver(s)) {
    const legal = engine.legalMoves(s)
    r = (r * 1103515245 + 12345) % 2147483648
    const m = legal[r % legal.length]
    moves.push(m)
    s = engine.apply(s, m)
  }
  return { state: s, input: { engine, game, seed, seats, opts, moves, result: engine.result(s) } }
}
const total = (c?: Partial<Record<string, number>>) => Object.values(c ?? {}).reduce((a: number, v) => a + (v ?? 0), 0)

describe('testa a testa', () => {
  it('Briscola: i punti delle mie carte fanno il mio punteggio, e i due lati si specchiano', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { input } = play(briscola, 'briscola', seed, 2)
      const a = detailOf(input, 0, 1, 5)
      const b = detailOf(input, 1, 0, 5)
      expect(total(a.cards?.briscola)).toBe(input.result.teamScores[0])
      expect(total(b.cards?.briscola)).toBe(input.result.teamScores[1])
      expect(a.last![0].me).toBe(b.last![0].opp)
      expect(a.wide?.me).toEqual(a.last![0].o === 'win' ? a.last![0] : undefined)
      expect(a.shots?.me ?? {}).toEqual(b.shots?.opp ?? {})
    }
  })

  it('Briscola in 4: le carte dei quattro posti sommano tutti i 120 punti', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { input } = play(briscola, 'briscola', seed, 4)
      expect([0, 1, 2, 3].reduce((a, i) => a + total(detailOf(input, i, (i + 1) % 4, 1).cards?.briscola), 0)).toBe(120)
    }
  })

  it('Tressette in 4 e Chiamata: contano solo le mani vinte da me', () => {
    const t = play(tressette, 'tressette', 3, 4)
    const all = [0, 1, 2, 3].map((i) => total(detailOf(t.input, i, (i + 1) % 4, 1).cards?.tressette))
    // ogni smazzata vale 32 terzi (10 punti e due terzi) senza l'ultima
    expect(all.reduce((a, v) => a + v, 0) % 32).toBe(0)
    const c = play(chiamata, 'chiamata', 4, 5)
    const mine = detailOf(c.input, 2, 3, 1)
    expect(total(mine.cards?.chiamata)).toBe(cardPoints(c.state.taken[2]))
    expect(mine.last![0].me).toBeUndefined()
  })

  it('i dati si salvano su Firestore: niente undefined', () => {
    const { input } = play(scopa, 'scopa', 7, 2, { target: 11 })
    const d = mergeDetail({}, detailOf(input, 0, 1, 1))
    expect(d).toEqual(JSON.parse(JSON.stringify(d)))
    const check = (x: unknown): void => {
      expect(x).not.toBeUndefined()
      if (x && typeof x === 'object') Object.values(x).forEach(check)
    }
    check(d)
    expect(teamOfIn('scopa', 1, 2)).toBe(1)
  })

  it('unisce partite e dispositivi: ordine, limite, record migliori', () => {
    const duel = (t: number, o: Duel['o'], me = 60, opp = 60): Duel => ({ t, g: 'briscola', o, me, opp })
    let d = {}
    for (let i = 1; i <= KEEP + 5; i++) d = mergeDetail(d, { last: [duel(i, 'win')] })
    const m = mergeDetail(d, {
      last: [duel(3.5, 'lose')],
      wide: { me: duel(1, 'win', 100, 20) },
      cards: { briscola: { C1: 30 } },
      shots: { me: { scope: { v: 3, g: 'scopa' }, lampo: { v: 6, g: 'forza4' } } },
    })
    expect(m.last).toHaveLength(KEEP)
    expect(m.last![0].t).toBe(KEEP + 5)
    const n = mergeDetail(m, { wide: { me: duel(2, 'win', 70, 50) }, cards: { briscola: { C1: 12 }, tressette: { S1: 90 } }, shots: { me: { scope: { v: 2, g: 'scopa' }, lampo: { v: 4, g: 'forza4' } } } })
    expect(n.wide?.me?.me).toBe(100)
    expect(topCard(n.cards)).toEqual({ g: 'briscola', card: 'C1', points: 42 })
    expect(n.shots?.me).toEqual({ scope: { v: 3, g: 'scopa' }, lampo: { v: 4, g: 'forza4' } })
    expect(topShots(n.shots?.me, 1)[0].k).toBe('scope')
  })

  it('serie in corso', () => {
    const l = (...o: Duel['o'][]) => o.map((x, i) => ({ t: 9 - i, g: 'dama' as const, o: x }))
    expect(currentRun(l('win', 'win', 'lose'))).toEqual({ o: 'win', n: 2 })
    expect(currentRun(l('lose'))).toEqual({ o: 'lose', n: 1 })
    expect(currentRun(l('draw', 'win'))).toBeNull()
    expect(currentRun()).toBeNull()
  })
})

describe('testa a testa in tutte le modalità', () => {
  const powers = new Set<GameId>(POWER_GAMES)
  const cases = GAME_IDS.filter((g) => g !== 'intesa').flatMap((g) =>
    [2, 3, 4, 5, 6].flatMap((n) => (powers.has(g) ? [false, true] : [false]).map((p) => [g, n, p] as const)),
  )
  it.each(cases)('%s in %i, poteri %s', (game, seats, poteri) => {
    const engine = ENGINES[game]
    const opts = poteri ? { poteri: 1 } : {}
    let match
    try {
      // un numero di giocatori non previsto fa saltare il motore: quella modalità non esiste
      if (engine.numPlayers(engine.create(1, seats, opts)) !== seats) return
      match = play(engine, game, 11, seats, opts)
    } catch {
      return
    }
    const { input } = match
    const err = vi.spyOn(console, 'error')
    for (let me = 0; me < seats; me++)
      for (let opp = 0; opp < seats; opp++) {
        const [a, b] = [teamOfIn(game, me, seats), teamOfIn(game, opp, seats)]
        if (a === b) continue
        const d = detailOf(input, me, opp, 1)
        const w = input.result.winners
        expect(d.last![0].o).toBe(!w.length ? 'draw' : w.includes(a) ? 'win' : 'lose')
        if (d.last![0].me !== undefined) expect([d.last![0].me, d.last![0].opp]).toEqual([input.result.teamScores[a], input.result.teamScores[b]])
        expect(d).toEqual(JSON.parse(JSON.stringify(d)))
        for (const x of topShots(d.shots?.me)) expect(MOMENTS[x.k].text(x.v)).not.toMatch(/undefined|NaN/)
        played.add(`${game} ${seats}${poteri ? ' poteri' : ''}`)
      }
    expect(err).not.toHaveBeenCalled()
  })
  const played = new Set<string>()
  // se un motore smettesse di accettare una modalità, qui se ne accorge
  afterAll(() => expect(played.size).toBe(58))
})
