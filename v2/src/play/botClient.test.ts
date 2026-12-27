// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { ENGINES } from './useMatch'

it('se il calcolo dei bot a parte non parte, i bot giocano lo stesso', async () => {
  class Rotto {
    onmessage: unknown = null
    onerror: ((e: unknown) => void) | null = null
    postMessage() {
      setTimeout(() => this.onerror?.({ preventDefault() {}, message: 'rotto' }), 0)
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', Rotto)
  const { askBot } = await import('./botClient')
  const s = ENGINES.forza4.create(7, 2, { first: 0 })
  const legali = ENGINES.forza4.legalMoves(s)
  expect(legali).toContainEqual(await askBot('forza4', 'facile', s))
  expect(legali).toContainEqual(await askBot('forza4', 'facile', s))
})
