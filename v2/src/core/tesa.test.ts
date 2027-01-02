import { describe, expect, it } from 'vitest'
import { createRng } from './rng'
import { ENGINES } from '../play/useMatch'
import { GAME_IDS, type Engine } from './engine'
import { TESA } from './tesa'

/** il finale punto a punto: mai all'inizio, mai a partita finita da un pezzo, e non in tutte le partite */
describe('musica del finale', () => {
  for (const g of GAME_IDS.filter((x) => x !== 'intesa'))
    it(g, () => {
      const e = ENGINES[g] as Engine<unknown, unknown>
      let accese = 0, prima = 0, mosse = 0, tese = 0
      const N = 12
      for (let k = 0; k < N; k++) {
        const r = createRng(k + 1)
        let s = e.create(k + 1, ['chiamata'].includes(g) ? 5 : ['dadi', 'bugie', 'tombola'].includes(g) ? 3 : 2), si = false
        if ((TESA[g] as (s: unknown) => boolean)(s)) prima++
        for (let i = 0; i < 1500 && !e.isOver(s); i++) {
          const m = e.legalMoves(s)
          s = e.apply(s, m[Math.floor(r() * m.length)])
          mosse++
          if (!e.isOver(s) && (TESA[g] as (s: unknown) => boolean)(s)) { si = true; tese++ }
        }
        if (si) accese++
      }
      if (process.env.CONTA) process.stderr.write([g, 'partite', accese, '/', N, 'mosse', Math.round((tese / mosse) * 100) + '%'].join(' ') + '\n')
      expect(prima).toBe(0)
      expect(tese / mosse).toBeLessThan(0.5)
    })
})
