import { describe, expect, it } from 'vitest'
import { briscola } from '../games/briscola/engine'
import { bugie } from '../games/bugie/engine'
import { dadi } from '../games/dadi/engine'
import { dama } from '../games/dama/engine'
import { forza4 } from '../games/forza4/engine'
import { scopa } from '../games/scopa/engine'
import { tressette } from '../games/tressette/engine'
import type { Engine } from './engine'

const ENGINES: Record<string, Engine<any, any>> = { briscola, scopa, tressette, dama, forza4, dadi, bugie }

describe('lancio della moneta: opts.first decide chi inizia', () => {
  for (const g of ['briscola', 'scopa', 'tressette', 'dama', 'forza4', 'dadi', 'bugie'] ) {
    it(g, () => {
      for (const first of [0, 1]) for (const seed of [1, 2, 3, 99]) {
        const e = ENGINES[g]
        expect(e.current(e.create(seed, 2, { first }))).toBe(first)
      }
    })
  }
})
