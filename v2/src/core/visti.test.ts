import { expect, it } from 'vitest'
import { recenti, unisciVisti, VISTI_MAX, type Visto } from './visti'

const v = (name: string, t: number): Visto => ({ name, t, g: 'scopa' })

it('di ognuno vale l’ultima volta, anche tra dispositivi, e se ne tengono pochi', () => {
  const u = unisciVisti([{ a: v('Ada', 1), b: v('Bea', 5) }, { a: v('Ada nuova', 9) }])
  expect(Object.entries(u).map(([id, x]) => [id, x.name])).toEqual([['a', 'Ada nuova'], ['b', 'Bea']])
  expect(Object.keys(unisciVisti([Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`u${i}`, v('x', i)]))]))).toHaveLength(VISTI_MAX)
})
it('le partite di prima arrivano dai testa a testa, io non ci sono mai', () => {
  const l = recenti({ visti: { a: v('Ada', 9), io: v('Io', 10) }, h2h: { c: { name: 'Ciro', g: {}, last: [{ t: 12, g: 'dama', o: 'win' }] }, d: { name: 'Dino', g: {} } } }, 'io')
  expect(l.map((x) => [x.uid, x.g])).toEqual([['c', 'dama'], ['a', 'scopa']])
})
