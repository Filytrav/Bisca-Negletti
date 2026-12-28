// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'

/** Uscire dall'account: si salva, poi il dispositivo riparte pulito e con un altro nome. */
const scritti: { uid: string; dati: { progress: { devices: Record<string, { dailyWins: number }> } } }[] = []
let rete = true
let utente: { uid: string; isAnonymous: boolean; displayName?: string; email?: string } | null = { uid: 'mario', isAnonymous: false, displayName: 'Mario', email: 'mario@negletti.app' }
let avvisa: (u: typeof utente) => void = () => {}
vi.mock('firebase/auth', () => ({ onAuthStateChanged: (_a: unknown, f: typeof avvisa) => ((avvisa = f), f(utente)) }))
vi.mock('firebase/firestore', () => ({
  FieldPath: class {},
  doc: (_f: unknown, _c: string, uid: string) => uid,
  getDoc: async () => {
    if (!rete) throw new Error('offline')
    return { exists: () => false }
  },
  setDoc: async (uid: string, dati: never) => void scritti.push({ uid, dati: JSON.parse(JSON.stringify(dati)) }),
}))
vi.mock('./pulizia', () => ({ pulisciStanze: async () => {} }))
vi.mock('./chiavi', () => ({ guardaChiavi: () => {} }))
vi.mock('./firebase', () => ({
  ammesso: async () => true,
  accountMail: (u: typeof utente) => u?.email ?? null,
  ensureUser: async () => utente,
  getFbAuth: () => ({ currentUser: utente }),
  getFs: () => null,
  logout: async (uscito: () => void) => {
    avvisa((utente = null))
    uscito()
    avvisa((utente = { uid: 'ospite', isAnonymous: true }))
  },
}))

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

it('esce solo se ha salvato, e l’ospite dopo non eredita niente', async () => {
  const { esci, startSync, deviceId } = await import('./sync')
  const { useStats } = await import('../core/stats')
  const { useSettings } = await import('../core/settings')
  await startSync()
  useStats.setState({ dailyWins: 7 })
  useSettings.getState().set({ calme: { ABCD: 0 }, friends: [{ uid: 'x', name: 'X' }] })
  const prima = deviceId()

  rete = false
  expect(await esci()).toBe(false)
  expect(utente?.uid).toBe('mario')
  expect(useStats.getState().dailyWins).toBe(7)

  rete = true
  expect(await esci()).toBe(true)
  expect(utente?.uid).toBe('ospite')
  expect(scritti.filter((s) => s.uid === 'mario').at(-1)!.dati.progress.devices[prima].dailyWins).toBe(7)
  expect(deviceId()).not.toBe(prima)
  expect(useStats.getState().dailyWins ?? 0).toBe(0)
  expect(useSettings.getState().calme).toEqual({})
  expect(useSettings.getState().friends).toEqual([])
  const ospite = scritti.filter((s) => s.uid === 'ospite')
  expect(ospite.length).toBeGreaterThan(0)
  for (const s of ospite) expect(Object.values(s.dati.progress.devices)[0].dailyWins).toBe(0)
})
