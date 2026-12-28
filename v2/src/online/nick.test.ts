import { beforeEach, expect, it, vi } from 'vitest'

/** Cambiare nick, con un database finto: le regole vere si provano in firebase/prova-regole.mjs. */
const f = vi.hoisted(() => ({ db: {} as Record<string, unknown>, iscritti: ['mario', 'nino'], utente: { uid: 'u1', displayName: 'Mario' }, ora: 1_800_000_000_000, provati: 0 }))
vi.mock('firebase/app', () => ({ initializeApp: () => ({}), deleteApp: async () => {} }))
vi.mock('firebase/auth', () => ({
  getAuth: () => ({}),
  connectAuthEmulator: () => {},
  createUserWithEmailAndPassword: async (_: unknown, mail: string) => {
    f.provati++
    if (f.iscritti.includes(mail.split('@')[0])) throw { code: 'auth/email-already-in-use' }
    return { user: {} }
  },
  deleteUser: async () => {},
  updateProfile: async (u: object, x: object) => void Object.assign(u, x),
}))
vi.mock('firebase/database', () => ({
  ref: (_: unknown, dove = '') => dove,
  serverTimestamp: () => f.ora,
  get: async (dove: string) => ({ val: () => f.db[dove] ?? (dove.endsWith('/uid') ? (f.db[dove.slice(0, -4)] as { uid: string } | undefined)?.uid : null) ?? null }),
  update: async (_: string, x: Record<string, unknown>) => { for (const [k, v] of Object.entries(x)) if (v === null) delete f.db[k]; else f.db[k] = v },
}))
vi.mock('./clock', () => ({ serverNow: () => f.ora }))
vi.mock('./sync', () => ({ refreshAccount: async () => {} }))
vi.mock('./firebase', () => ({
  accountEmail: (n: string) => `${n}@negletti.app`,
  accountMail: () => 'mario@negletti.app',
  authError: (e: unknown) => e,
  chiaveInvito: (n: string) => n.trim().toLowerCase().replaceAll('.', ','),
  getFbAuth: () => ({ currentUser: f.utente }),
  getRtdb: () => ({}),
  nickKey: (n: string) => n.trim().toLowerCase(),
  validNick: (n: string) => (n.length < 3 ? 'corto' : null),
}))
import { useBar } from '../core/bar'
import { cambiaNick, prossimoCambio, togliNick } from './nick'

beforeEach(() => {
  f.db = {}
  f.utente.displayName = 'Mario'
  f.provati = 0
  useBar.setState({ nickOgni: null })
})
const GIORNO = 86_400_000

it('si cambia una volta al mese, e il nick di mezzo torna libero', async () => {
  expect(await prossimoCambio()).toBeNull()
  await cambiaNick('Super Mario')
  expect(f.utente.displayName).toBe('Super Mario')
  expect(f.db['nomi/super mario']).toMatchObject({ uid: 'u1', entra: 'mario' })
  expect(await prossimoCambio()).toBe(f.ora + 30 * GIORNO)
  await expect(cambiaNick('Luigi')).rejects.toThrow('abbastanza tempo')
  f.ora += 31 * GIORNO
  await cambiaNick('Luigi')
  expect(f.db['nomi/super mario']).toBeUndefined()
  // dal bancone si cambia l'attesa
  useBar.setState({ nickOgni: 0 })
  await cambiaNick('Peach')
  await togliNick('u1')
  expect(Object.keys(f.db).filter((k) => k.startsWith('nomi/') || k.startsWith('nick/'))).toEqual([])
})

it('un nick di un altro non si prende: né di chi è iscritto, né di chi ce l’ha preso cambiandolo', async () => {
  await expect(cambiaNick('Nino')).rejects.toThrow('già preso')
  f.db['nomi/zorro'] = { uid: 'u2', entra: 'altro', nome: 'Zorro' }
  await expect(cambiaNick('Zorro')).rejects.toThrow('già preso')
  await expect(cambiaNick('Mario')).rejects.toThrow('già il tuo')
  // il suo di quando si è iscritto, con le maiuscole cambiate, sì
  f.provati = 0
  await cambiaNick('MARIO')
  expect(f.provati).toBe(0)
})
