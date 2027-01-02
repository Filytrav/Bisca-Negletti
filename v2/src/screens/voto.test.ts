// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
vi.mock('../online/firebase', () => ({}))
import { chiaveColpo, piuVotato } from './EveningMoments'
import type { bestMoments } from '../core/moments'

it('il colpo della serata: il più votato, a pari voti il primo della lista', () => {
  const m = [{ k: 'bluff', v: 4, s: [0], game: 'bugie', idx: 0 }, { k: 'scope', v: 5, s: [1], game: 'scopa', idx: 1 }] as ReturnType<typeof bestMoments>
  const [a, b] = m.map(chiaveColpo)
  expect(piuVotato(m, [])).toBeUndefined()
  expect(piuVotato(m, [b])).toBe(m[1])
  expect(piuVotato(m, [b, a])).toBe(m[0])
  expect(piuVotato(m, [b, a, b])).toBe(m[1])
  expect(piuVotato(m, ['vecchio'])).toBeUndefined()
})
