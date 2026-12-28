import { beforeEach, describe, expect, it, vi } from 'vitest'

// Firebase finto: l'account salvato arriva solo dopo un po' (come nel browser vero)
const fake = vi.hoisted(() => ({ current: null as null | { uid: string; isAnonymous: boolean }, saved: null as null | { uid: string; isAnonymous: boolean }, anon: 0, fuori: 0, google: '' as string, invitati: {} as Record<string, unknown>, nomi: {} as Record<string, unknown>, rete: true, finestre: 0, redirect: 0 }))
vi.mock('firebase/app', () => ({ initializeApp: () => ({}), getApps: () => [], getApp: () => ({}) }))
vi.mock('firebase/database', () => ({
  getDatabase: () => ({}),
  ref: (_: unknown, dove: string) => dove,
  get: async (dove: string) => { if (!fake.rete) throw new Error('offline'); const v = dove.startsWith('bar/invitati/') ? fake.invitati[dove.slice(13)] : fake.nomi[dove]; return { exists: () => v !== undefined, val: () => v ?? null } },
}))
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
    signInWithEmailAndPassword: async (_: unknown, mail: string, pass: string) => { if (pass === `non ${mail.split('@')[0]}`) throw { code: 'auth/invalid-credential' }; fake.current = Object.assign({ uid: mail.split('@')[0], isAnonymous: false }, { email: mail }); return { user: fake.current } },
    signInAnonymously: async () => { fake.anon++; fake.current = { uid: 'anon', isAnonymous: true }; return { user: fake.current } },
    // la finestra di Google: `google` è l'errore che dà, vuoto se va bene
    linkWithPopup: async () => { fake.finestre++; if (fake.google) throw { code: fake.google }; fake.current = { uid: 'anon', isAnonymous: false }; return { user: fake.current } },
    signInWithPopup: async () => { fake.finestre++; if (fake.google) throw { code: fake.google }; fake.current = { uid: 'google', isAnonymous: false }; return { user: fake.current } },
    signInWithCredential: async () => { fake.current = { uid: 'google', isAnonymous: false }; return { user: fake.current } },
    signInWithRedirect: async () => void fake.redirect++,
    GoogleAuthProvider: class { static credentialFromError = () => ({}) }, EmailAuthProvider: { credential: () => ({}) },
    browserLocalPersistence: {}, browserSessionPersistence: {},
  }
})

describe('ensureUser', () => {
  beforeEach(() => { vi.resetModules(); fake.current = null; fake.anon = 0; fake.fuori = 0; fake.saved = null; fake.google = ''; fake.finestre = 0; fake.redirect = 0; fake.invitati = {}; fake.nomi = {}; fake.rete = true; vi.unstubAllEnvs() })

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

  it('invitato da dietro al bancone: entra col nick, e senza rete chi era già entrato resta dentro', async () => {
    const memoria = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => memoria.get(k) ?? null, setItem: (k: string, v: string) => void memoria.set(k, v), removeItem: (k: string) => void memoria.delete(k) })
    vi.stubEnv('VITE_SOLO_ACCOUNT', 'lui')
    fake.invitati = { 'gi,no': { nome: 'Gi.No' } }
    let fb = await import('./firebase')
    expect(fb.chiaveInvito('Gi.No')).toBe('gi,no')
    expect((await fb.loginAccount('Gi.No', 'segreta', true)).uid).toBe('gi.no')
    await expect(fb.loginAccount('altro', 'segreta', true)).rejects.toThrow('solo chi è stato invitato')

    const riapre = async () => {
      vi.resetModules()
      fake.saved = Object.assign({ uid: 'gi.no', isAnonymous: false }, { email: 'gi.no@negletti.app' })
      fb = await import('./firebase')
      return fb.ensureUser()
    }
    fake.rete = false
    expect((await riapre()).uid).toBe('gi.no')
    // tolto dall'elenco: la volta dopo resta fuori, anche se poi manca la rete
    fake.rete = true
    fake.invitati = {}
    await expect(riapre()).rejects.toThrow('solo chi è stato invitato')
    fake.rete = false
    await expect(riapre()).rejects.toThrow('solo chi è stato invitato')
    vi.unstubAllGlobals()
  })

  it('chi ha cambiato nick entra col nome nuovo, con quello di prima, e chi ha un nick uguale entra nel suo', async () => {
    fake.nomi = { 'nomi/don_ciccio/entra': 'ciccio' }
    const { chiaviPer, loginAccount, registerAccount } = await import('./firebase')
    expect(await chiaviPer('Don Ciccio')).toEqual(['ciccio', 'don_ciccio'])
    expect((await loginAccount('Don Ciccio', 'segreta', true)).uid).toBe('ciccio')
    expect((await loginAccount('ciccio', 'segreta', true)).uid).toBe('ciccio')
    expect((await loginAccount('Don Ciccio', 'non ciccio', true)).uid).toBe('don_ciccio')
    await expect(registerAccount('Don Ciccio', 'segreta', true)).rejects.toThrow('già preso')
    fake.rete = false
    expect(await chiaviPer('Don Ciccio')).toEqual(['don_ciccio'])
  })

  it('Google: l’ospite tiene il suo profilo, e se l’account c’è già si entra in quello senza una seconda finestra', async () => {
    const { ensureUser, signInWithGoogle } = await import('./firebase')
    await ensureUser()
    expect((await signInWithGoogle()).uid).toBe('anon')
    fake.current = { uid: 'anon', isAnonymous: true }
    fake.finestre = 0
    fake.google = 'auth/credential-already-in-use'
    expect((await signInWithGoogle()).uid).toBe('google')
    expect((await ensureUser()).uid).toBe('google')
    expect(fake.finestre).toBe(1)
  })

  it('Google: chi chiude la finestra resta dov’era, se la blocca il browser si passa alla pagina di Google', async () => {
    const { ensureUser, signInWithGoogle } = await import('./firebase')
    await ensureUser()
    fake.google = 'auth/popup-closed-by-user'
    await expect(signInWithGoogle()).rejects.toThrow('Finestra di Google chiusa')
    expect(fake).toMatchObject({ finestre: 1, redirect: 0, current: { uid: 'anon' } })
    fake.google = 'auth/popup-blocked'
    void signInWithGoogle()
    await vi.waitFor(() => expect(fake.redirect).toBe(1))
  })
})
