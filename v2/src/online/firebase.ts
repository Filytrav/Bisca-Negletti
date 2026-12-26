import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  connectAuthEmulator,
  browserLocalPersistence,
  browserSessionPersistence,
  EmailAuthProvider,
  getAuth,
  linkWithCredential,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  GoogleAuthProvider,
  type Auth,
  type User,
} from 'firebase/auth'
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'

import { firebaseConfig as config, firebaseEnabled } from './config'

export { firebaseEnabled }

let app: FirebaseApp | null = null
let auth: Auth | null = null
let rtdb: Database | null = null
let fs: Firestore | null = null

function init() {
  if (!firebaseEnabled) throw new Error('Firebase non configurato')
  if (!app) {
    app = initializeApp(config)
    auth = getAuth(app)
    rtdb = getDatabase(app)
    fs = getFirestore(app)
    // prove: tutto l'online su emulatori locali, mai sui dati veri
    const emu = import.meta.env.VITE_EMULATORI as string | undefined
    if (emu) {
      connectAuthEmulator(auth, `http://${emu}:9099`, { disableWarnings: true })
      connectDatabaseEmulator(rtdb, emu, 9000)
      connectFirestoreEmulator(fs, emu, 8085)
    }
  }
}

export const getRtdb = () => (init(), rtdb!)
export const getFs = () => (init(), fs!)
export const getFbAuth = () => (init(), auth!)

let userPromise: Promise<User> | null = null

/**
 * Prova sui dati veri: l'app costruita con VITE_SOLO_ACCOUNT=<uid> accetta solo quell'account.
 * Niente profili anonimi e niente account nuovi: finché non entra lui, online non si scrive niente.
 */
const SOLO = import.meta.env.VITE_SOLO_ACCOUNT as string | undefined
const SOLO_TESTO = 'Questa è una prova: per ora entra solo l’account del proprietario'
/** chi non è accettato passa di qui un attimo, prima di uscire: nessuno deve salvare niente a suo nome */
export const accettato = (u: User) => !SOLO || u.uid === SOLO
/** chi è entrato va bene? se no lo si fa uscire subito, prima che si salvi qualcosa */
async function soloLui(u: User) {
  if (accettato(u)) return u
  await signOut(getFbAuth())
  userPromise = null
  throw new Error(SOLO_TESTO)
}

/**
 * Utente corrente; se non c'è, accesso anonimo.
 * Prima si aspetta che Firebase ricarichi l'utente salvato ("Resta collegato"): prima l'accesso anonimo
 * partiva subito e prendeva il posto dell'account, così la stanza aveva un utente e Firebase un altro
 * (avatar grigio come disconnesso, mosse rifiutate, stanze pubbliche invisibili).
 */
export function ensureUser(): Promise<User> {
  if (!userPromise) {
    const a = getFbAuth()
    userPromise = (async () => {
      await a.authStateReady()
      if (a.currentUser) return soloLui(a.currentUser)
      try {
        if (SOLO) throw new Error('Entra col tuo account, dal Profilo')
        return (await signInAnonymously(a)).user
      } catch (e) {
        userPromise = null
        throw e
      }
    })()
    // se l'utente cambia (accesso, uscita) la prossima richiesta legge quello nuovo
    onAuthStateChanged(a, (u) => {
      if (u && accettato(u)) userPromise = Promise.resolve(u)
    })
  }
  return userPromise
}

/** Collega l'account anonimo a Google, così profilo e classifica seguono su altri dispositivi. */
export async function signInWithGoogle() {
  const a = getFbAuth()
  const provider = new GoogleAuthProvider()
  if (a.currentUser?.isAnonymous) {
    try {
      return (await linkWithPopup(a.currentUser, provider)).user
    } catch {
      // account Google già usato altrove: si entra con quello
    }
  }
  try {
    const u = await soloLui((await signInWithPopup(a, provider)).user)
    userPromise = Promise.resolve(u)
    return u
  } catch (e) {
    // app installata su iPhone e browser che bloccano i popup: si passa al reindirizzamento
    const code = (e as { code?: string }).code ?? ''
    if (code.includes('popup') || code.includes('operation-not-supported')) {
      await signInWithRedirect(a, provider)
      return new Promise<User>(() => {})
    }
    throw e
  }
}

/* ---------- Account Negletti: nick + password ----------
 * Sotto c'è l'accesso email/password di Firebase con un'email inventata a partire dal nick
 * (nessuna email vera, nessuna finestra o reindirizzamento: funziona anche con l'app installata su iPhone).
 * Il nick è unico perché l'email lo è. */
const ACCOUNT_DOMAIN = 'negletti.app'

/** nick → parte prima della @ (minuscolo, senza accenti; i caratteri strani diventano codici) */
export function nickKey(nick: string) {
  const base = nick
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  return Array.from(base)
    .map((ch) => (/[a-z0-9]/.test(ch) ? ch : ch === ' ' ? '_' : /[._-]/.test(ch) ? ch : `x${ch.codePointAt(0)!.toString(16)}`))
    .join('')
}
export const accountEmail = (nick: string) => `${nickKey(nick)}@${ACCOUNT_DOMAIN}`
/** l'email inventata dell'account: chi è entrato con Google e poi ha aggiunto nick e password ce l'ha tra i modi di entrare */
export const accountMail = (u: User | null) => [u?.email, ...(u?.providerData ?? []).map((p) => (p.providerId === 'password' ? p.email : null))].find((m) => m?.endsWith(`@${ACCOUNT_DOMAIN}`)) ?? null
export const isAccountUser = (u: User | null) => !!accountMail(u)

export function validNick(nick: string): string | null {
  const n = nick.trim()
  if (n.length < 3) return 'Il nick deve avere almeno 3 caratteri'
  if (n.length > 16) return 'Il nick può avere al massimo 16 caratteri'
  return null
}

function authError(e: unknown): Error {
  const code = (e as { code?: string }).code ?? ''
  const msg: Record<string, string> = {
    'auth/email-already-in-use': 'Questo nick è già preso',
    'auth/credential-already-in-use': 'Questo nick è già preso',
    'auth/invalid-credential': 'Nick o password sbagliati',
    'auth/wrong-password': 'Nick o password sbagliati',
    'auth/user-not-found': 'Nick o password sbagliati',
    'auth/invalid-login-credentials': 'Nick o password sbagliati',
    'auth/weak-password': 'La password deve avere almeno 6 caratteri',
    'auth/too-many-requests': 'Troppi tentativi: riprova tra qualche minuto',
    'auth/network-request-failed': 'Connessione assente',
    'auth/popup-closed-by-user': 'Finestra di Google chiusa',
    'auth/popup-blocked': 'Il browser ha bloccato la finestra di Google: usa nick e password',
    'auth/internal-error': 'Google non risponde: riprova, o usa nick e password',
    'auth/provider-already-linked': 'Questo account ha già nick e password',
    'auth/operation-not-allowed': 'Gli account non sono ancora attivi (va acceso Email/Password in Firebase)',
  }
  return new Error(msg[code] ?? (e as Error).message ?? 'Errore')
}

/** Crea l'account. Se stai già giocando (profilo anonimo), i tuoi progressi passano all'account. */
export async function registerAccount(nick: string, password: string, stay: boolean) {
  if (SOLO) throw new Error(SOLO_TESTO)
  const bad = validNick(nick)
  if (bad) throw new Error(bad)
  const a = getFbAuth()
  try {
    await setPersistence(a, stay ? browserLocalPersistence : browserSessionPersistence)
    await ensureUser()
    const cred = EmailAuthProvider.credential(accountEmail(nick), password)
    const u = a.currentUser?.isAnonymous ? (await linkWithCredential(a.currentUser, cred)).user : null
    if (!u) throw Object.assign(new Error(), { code: 'auth/already-logged' })
    await updateProfile(u, { displayName: nick.trim() })
    userPromise = Promise.resolve(u)
    return u
  } catch (e) {
    if ((e as { code?: string }).code === 'auth/already-logged') throw new Error('Esci prima dall’account in uso')
    throw authError(e)
  }
}

/** Entra con nick e password (anche da un altro dispositivo). */
export async function loginAccount(nick: string, password: string, stay: boolean) {
  const a = getFbAuth()
  try {
    await setPersistence(a, stay ? browserLocalPersistence : browserSessionPersistence)
    const u = await soloLui((await signInWithEmailAndPassword(a, accountEmail(nick), password)).user)
    userPromise = Promise.resolve(u)
    return u
  } catch (e) {
    throw authError(e)
  }
}

/** Chi entra con Google aggiunge nick e password allo stesso account: serve dove Google non si apre (app per Windows, Discord). */
export async function aggiungiPassword(nick: string, password: string) {
  const bad = validNick(nick)
  if (bad) throw new Error(bad)
  const u = getFbAuth().currentUser
  if (!u || u.isAnonymous) throw new Error('Prima entra con Google')
  try {
    const { user } = await linkWithCredential(u, EmailAuthProvider.credential(accountEmail(nick), password))
    await updateProfile(user, { displayName: nick.trim() })
    return user
  } catch (e) {
    throw authError(e)
  }
}

/** Di nuovo la password (o la finestra di Google) prima di un passo delicato: Firebase lo pretende, ed evita scherzi col telefono altrui. */
export async function confermaIdentita(password: string) {
  const u = getFbAuth().currentUser
  if (!u || u.isAnonymous) return
  try {
    const mail = accountMail(u)
    if (mail) await reauthenticateWithCredential(u, EmailAuthProvider.credential(mail, password))
    else await reauthenticateWithPopup(u, new GoogleAuthProvider())
  } catch (e) {
    const code = (e as { code?: string }).code ?? ''
    if (code.includes('wrong-password') || code.includes('invalid')) throw new Error('Password sbagliata')
    throw authError(e)
  }
}

export async function cambiaPassword(password: string) {
  try {
    await updatePassword(getFbAuth().currentUser!, password)
  } catch (e) {
    throw authError(e)
  }
}

/** Esce dall'account e torna a un profilo anonimo nuovo. */
export async function logout() {
  const a = getFbAuth()
  await signOut(a)
  userPromise = null
  return SOLO ? null : ensureUser()
}
