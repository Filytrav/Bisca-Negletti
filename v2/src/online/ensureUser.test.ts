import { beforeEach, describe, expect, it, vi } from 'vitest'

// Firebase finto: l'account salvato arriva solo dopo un po' (come nel browser vero)
const fake = vi.hoisted(() => ({ current: null as null | { uid: string; isAnonymous: boolean }, saved: null as null | { uid: string; isAnonymous: boolean }, anon: 0 }))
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
    signInAnonymously: async () => { fake.anon++; fake.current = { uid: 'anon', isAnonymous: true }; return { user: fake.current } },
    GoogleAuthProvider: class {}, EmailAuthProvider: { credential: () => ({}) },
    browserLocalPersistence: {}, browserSessionPersistence: {},
  }
})

describe('ensureUser', () => {
  beforeEach(() => { vi.resetModules(); fake.current = null; fake.anon = 0 })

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
})
