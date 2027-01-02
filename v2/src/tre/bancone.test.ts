import { expect, test, vi } from 'vitest'
vi.mock('../online/firebase', () => ({ firebaseEnabled: false }))
import { senzaTeste } from './bancone'

test('il boccale non si ferma dietro alla testa di chi gioca', () => {
  const ok = senzaTeste([-4, -2, 0, 2, 4], -12.75, [0, 9, 14], [{ x: 0, z: -4, s: 2 }], 0.6)
  expect(ok).toEqual([-4, 4])
  expect(senzaTeste([1], -12.75, [0, 9, 14], [], 0.6)).toEqual([1])
})
