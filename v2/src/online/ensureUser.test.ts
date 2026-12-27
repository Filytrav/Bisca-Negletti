import { beforeEach, describe, expect, it, vi } from 'vitest'

// Firebase finto: l'account salvato arriva solo dopo un po' (come nel browser vero)
const fake = vi.hoisted(() => ({ current: null as null | { uid: string; isAnonymous: boolean }, saved: null as null | { uid: string; isAnonymous: boolean }, anon: 0, fuori: 0 }))
vi.mock('firebase/app', () => ({ initializeApp: () => ({}), getApps: () => [], getApp: () => ({}) }))
vi.mock('firebase/database', () => ({ getDatabase: () => ({}) }))
vi.mock('firebase/firestore', () => ({ getFirestore: () => ({}), initializeFirestore: () => ({}) }))
vi.mock('firebase/auth', () => {
  const auth = {
    get currentUser() { return fake.current },
    authStateReady: async () => { await new Promise((r) => setTimeout(r, 5)); fake.current = fake.saved },
  }
  return {
    getAuth: () => auth,
    onAuthStateChanged: () => () => {},
    signOut: async () => { fake.fuori++; fake.current = null },
    setPersistence: async () => {},
    signInWithEmailAndPassword: async (_: unknown, mail: string) => { fake.current = { uid: mail.split('@')[0], isAnonymous: false }; return { user: fake.current } },
    signInAnonymously: async () => { fake.anon++; fake.current = { uid: 'anon', isAnonymous: true }; return { user: fake.current } },
    GoogleAuthProvider: class {}, EmailAuthProvider: { credential: () => ({}) },
    browserLocalPersistence: {}, browserSessionPersistence: {},
  }
})

describe('ensureUser', () => {
  beforeEach(() => { vi.resetModules(); fake.current = null; fake.anon = 0; fake.fuori = 0; fake.saved = null; vi.unstubAllEnvs() })

  it('con un account salvato non crea un profilo anonimo (niente disconnessione al riavvio)', async () => {
    fake.saved = { uid: 'account', isAnonymous: false }
    const { ensureUser } = await import('./firebase')
    expect((await ensureUser()).uid).toBe('account')
    expect(fake.anon).toBe(0)
  })

  it('senza account salvato entra come anonimo', async () => {
    fake.saved = null
    const { ensureUser } = await import('./firebase')
    expect((await ensureUser()).uid).toBe('anon')
    expect(fake.anon).toBe(1)
  })

  it('prova sui dati veri: senza il suo account niente profili anonimi, e gli altri account escono subito', async () => {
    vi.stubEnv('VITE_SOLO_ACCOUNT', 'lui')
    const { ensureUser, loginAccount, registerAccount } = await import('./firebase')
    await expect(ensureUser()).rejects.toThrow('Entra col tuo account')
    expect(fake.anon).toBe(0)
    await expect(loginAccount('altro', 'segreta', true)).rejects.toThrow('solo chi è stato invitato')
    expect(fake).toMatchObject({ fuori: 1, current: null })
    await expect(registerAccount('nuovo', 'segreta', true)).rejects.toThrow('solo chi è stato invitato')
    expect((await loginAccount('lui', 'segreta', true)).uid).toBe('lui')
    expect((await ensureUser()).uid).toBe('lui')
  })

  it('prova sui dati veri con più invitati: valgono sia gli uid sia i nick', async () => {
    vi.stubEnv('VITE_SOLO_ACCOUNT', 'lui, amico@negletti.app')
    const { accettato } = await import('./firebase')
    expect(accettato({ uid: 'lui', email: null })).toBe(true)
    expect(accettato({ uid: 'x', email: 'amico@negletti.app' })).toBe(true)
    expect(accettato({ uid: 'x', email: 'altro@negletti.app' })).toBe(false)
    expect(accettato({ uid: 'anonimo', email: null })).toBe(false)
  })
})
