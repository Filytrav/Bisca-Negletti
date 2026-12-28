import { beforeEach, expect, it, vi } from 'vitest'

const f = vi.hoisted(() => ({ db: {} as Record<string, any>, n: 0 }))
vi.mock('firebase/database', () => ({
  ref: (_: unknown, dove: string) => dove,
  push: () => ({ key: `k${++f.n}` }),
  serverTimestamp: () => 1000,
  get: async (dove: string) => ({ val: () => f.db[dove] ?? null }),
  update: async (_: string, x: Record<string, unknown>) => { for (const [k, v] of Object.entries(x)) if (v === null) delete f.db[k]; else f.db[k] = v },
  query: (x: unknown) => x, endAt: () => 0, limitToLast: () => 0, orderByChild: () => 0,
}))
vi.mock('./firebase', () => ({ getRtdb: () => ({}), getFbAuth: () => ({ currentUser: { uid: 'u1', displayName: 'Filippo' } }) }))
import { annulla, scrivi, stabile, type Modifica } from './registro'

beforeEach(() => { f.db = {}; f.n = 0 })
const righe = () => Object.entries(f.db).filter(([k]) => k.startsWith('banco/modifiche/')).map(([, v]) => v as Modifica)

it('ogni cambio lascia una riga, e si annulla', async () => {
  await scrivi('bar/stato/avviso', { testo: 'ciao', id: 'a' }, 'Avviso')
  await scrivi('bar/stato/avviso', { id: 'a', testo: 'ciao' }, 'Uguale: niente riga')
  expect(righe()).toHaveLength(1)
  expect(righe()[0]).toMatchObject({ chi: 'u1', nome: 'Filippo', cosa: 'Avviso', dove: 'bar/stato/avviso', prima: 'null', dopo: '{"id":"a","testo":"ciao"}' })
  await annulla(righe()[0])
  expect(f.db['bar/stato/avviso']).toBeUndefined()
  expect(righe().at(-1)!.cosa).toBe('Annullato: Avviso')
  // annullare l'annullamento rimette l'avviso
  await annulla(righe().at(-1)!)
  expect(f.db['bar/stato/avviso']).toEqual({ id: 'a', testo: 'ciao' })
})
it('se è cambiata ancora non si tocca', async () => {
  await scrivi('x', 1, 'Uno')
  await scrivi('x', 2, 'Due')
  await expect(annulla(righe()[0])).rejects.toThrow('CAMBIATA')
  expect(f.db.x).toBe(2)
})
it('stabile: chiavi in ordine, niente vuoti', () => {
  expect(stabile({ b: 1, a: { x: null } })).toBe('{"b":1}')
  expect([stabile(null), stabile(undefined), stabile({}), stabile(false), stabile(0)]).toEqual(['null', 'null', 'null', 'false', '0'])
})
