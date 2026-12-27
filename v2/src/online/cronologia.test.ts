import { expect, it, vi } from 'vitest'
vi.mock('./firebase', () => ({ getFs: vi.fn() }))
import type { HistoryEntry } from '../core/stats'
import { unisci } from './cronologia'

const h = (t: number, g: HistoryEntry['g'] = 'dama'): HistoryEntry => ({ g, o: 'win', t })
it('le ultime partite di due dispositivi si uniscono senza doppioni, dalla più nuova, e sono al massimo 60', () => {
  expect(unisci([h(5), h(3)], [h(4), h(3), h(3, 'scopa')]).map((x) => `${x.t}${x.g}`)).toEqual(['5dama', '4dama', '3dama', '3scopa'])
  expect(unisci(Array.from({ length: 50 }, (_, i) => h(i)), Array.from({ length: 50 }, (_, i) => h(100 + i)))).toHaveLength(60)
})
