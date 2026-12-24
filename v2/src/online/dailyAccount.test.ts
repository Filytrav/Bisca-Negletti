import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reconcileAttempt } from '../core/daily'

// Firebase finto: un solo documento users/<uid> in memoria, niente rete
const db: Record<string, Record<string, unknown>> = {}
vi.mock('./firebase', () => ({ ensureUser: async () => ({ uid: 'u1' }), getFs: () => ({}) }))
vi.mock('firebase/firestore', () => {
  const merge = (path: string, v: Record<string, unknown>) => (db[path] = { ...(db[path] ?? {}), ...v })
  const snap = (path: string) => ({ exists: () => !!db[path], data: () => db[path] })
  return {
    doc: (_fs: unknown, col: string, id: string) => `${col}/${id}`,
    getDoc: async (path: string) => snap(path),
    setDoc: async (path: string, v: Record<string, unknown>) => merge(path, v),
    runTransaction: async (_fs: unknown, fn: (t: unknown) => Promise<unknown>) => fn({ get: async (path: string) => snap(path), set: (path: string, v: Record<string, unknown>) => merge(path, v) }),
    collection: vi.fn(), getDocs: vi.fn(), limit: vi.fn(), orderBy: vi.fn(), query: vi.fn(), where: vi.fn(), increment: vi.fn(),
  }
})

const DATE = '2026-12-19'

describe('Sfida del giorno sull\'account', () => {
  beforeEach(() => {
    for (const k of Object.keys(db)) delete db[k]
  })

  it('iniziata sul telefono: dal computer non si rigioca, poi vale il risultato del telefono', async () => {
    const { markDailyStarted, getDailyTry, saveDaily } = await import('./profiles')
    await markDailyStarted(DATE, 'telefono')
    const r1 = reconcileAttempt(null, await getDailyTry(DATE), 'computer', DATE)
    expect(r1.elsewhere).toBe(true)
    // sul telefono invece si continua
    expect(reconcileAttempt({ date: DATE, done: false, started: true }, await getDailyTry(DATE), 'telefono', DATE).elsewhere).toBe(false)
    expect(await saveDaily(DATE, 'scopa', 11, true)).toBe(true)
    const r2 = reconcileAttempt(null, await getDailyTry(DATE), 'computer', DATE)
    expect(r2).toEqual({ attempt: { date: DATE, done: true, won: true, score: 11 }, elsewhere: false, push: false })
  })

  it('un secondo risultato non sostituisce il primo in classifica', async () => {
    const { saveDaily } = await import('./profiles')
    expect(await saveDaily(DATE, 'scopa', 3, false)).toBe(true)
    expect(await saveDaily(DATE, 'scopa', 11, true)).toBe(false)
    expect((db['users/u1'].daily as { score: number; won: boolean })).toMatchObject({ score: 3, won: false })
  })

  it('il giorno dopo si gioca di nuovo', async () => {
    const { markDailyStarted, getDailyTry, saveDaily } = await import('./profiles')
    await markDailyStarted('2026-12-18', 'telefono')
    await saveDaily('2026-12-18', 'dama', 5, true)
    expect(await getDailyTry(DATE)).toBeNull()
    expect(reconcileAttempt(null, null, 'computer', DATE)).toEqual({ attempt: null, elsewhere: false, push: false })
  })

  it('finita qui ma l\'account non lo sa: si ricarica il risultato', () => {
    const local = { date: DATE, done: true, won: false, score: 2 }
    expect(reconcileAttempt(local, null, 'computer', DATE)).toEqual({ attempt: local, elsewhere: false, push: true })
  })
})
