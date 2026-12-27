import { expect, test } from 'vitest'
import { prossimo } from './comandi'

const griglia = Array.from({ length: 9 }, (_, i) => ({ x: (i % 3) * 50, y: Math.floor(i / 3) * 50 }))

test('le frecce vanno alla casella accanto', () => {
  expect(prossimo(griglia[4], griglia, [1, 0])).toBe(5)
  expect(prossimo(griglia[4], griglia, [-1, 0])).toBe(3)
  expect(prossimo(griglia[4], griglia, [0, 1])).toBe(7)
  expect(prossimo(griglia[4], griglia, [0, -1])).toBe(1)
})

test('sul bordo non si va da nessuna parte', () => {
  expect(prossimo(griglia[2], griglia, [1, 0])).toBe(-1)
})

test('in mancanza di un vicino dritto prende quello in diagonale', () => {
  expect(prossimo({ x: 0, y: 0 }, [{ x: 60, y: 40 }, { x: 0, y: 200 }], [1, 0])).toBe(0)
})
