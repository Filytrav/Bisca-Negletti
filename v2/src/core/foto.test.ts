import { describe, expect, it } from 'vitest'
import { ENGINES } from '../play/useMatch'
import { cella } from './fogli'
import { GAME_IDS, type GameId } from './engine'
import { esitoDi, meritoDi, scenaDi } from './foto'
import type { Replay } from './replays'
import { createRng } from './rng'

const QUANTI: Partial<Record<GameId, number>> = { chiamata: 5, blackjack: 1, dadi: 3, bugie: 3, settemezzo: 3, tombola: 3 }

/** una partita a mosse a caso, com'è salvata */
function partita(game: GameId, seed: number): Replay {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const E = ENGINES[game] as any, n = QUANTI[game] ?? 2, rand = createRng(seed)
  let s = E.create(seed, n, {})
  const moves: string[] = []
  for (let i = 0; i < 3000 && !E.isOver(s); i++) {
    const l = E.legalMoves(s), m = l[Math.floor(rand() * l.length)]
    moves.push(JSON.stringify(m))
    s = E.apply(s, m)
  }
  const { teamScores, winners } = E.result(s)
  return { id: `${game}${seed}`, at: 0, game, seed, opts: {}, seats: Array.from({ length: n }, (_, i) => ({ name: i ? `Bot ${i}` : 'Filippo', bot: i > 0 })), mySeat: 0, moves, scores: teamScores, winners }
}

describe('condividi il momento', () => {
  it.each(GAME_IDS.filter((g) => g !== 'intesa'))('%s: c’è sempre una foto da fare, con carte vere e parole intere', (game) => {
    let fatte = 0
    for (let k = 1; k <= 6; k++) {
      const r = partita(game, k * 13)
      const s = scenaDi(r)
      if (!s) continue
      fatte++
      expect(`${s.titolo} ${s.testo} ${esitoDi(r)} ${meritoDi(r) ?? ''}`).not.toMatch(/undefined|NaN|null|\bio\b(?! c)/)
      expect(!!s.carte?.length || !!s.disegno).toBe(true)
      for (const c of [...(s.carte ?? []), ...(s.altre?.carte ?? [])]) {
        const { i, fr } = cella(c)
        expect(i, c).toBeGreaterThanOrEqual(0)
        expect(i, c).toBeLessThan(fr ? 53 : 40)
      }
    }
    expect(fatte).toBeGreaterThanOrEqual(4)
  })
})
