import { initializeApp, type FirebaseApp, type FirebaseError } from 'firebase/app'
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
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  GoogleAuthProvider,
  type Auth,
  type User,
} from 'firebase/auth'
import { connectDatabaseEmulator, get, getDatabase, ref, type Database } from 'firebase/database'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'

import { BRAND } from '../core/brand'
import { acceso } from '../core/vetrina'
import { firebaseConfig as config, firebaseEnabled, SOLO } from './config'

export { firebaseEnabled }

let app: FirebaseApp | null = null
let auth: Auth | null = null
let rtdb: Database | null = null
let fs: Firestore | null = null

function init() {
  if (!firebaseEnabled) throw new Error('Firebase non configurato')
  if (!app) {
    // la pagina di prova sta accanto alla 1: con un altro nome il suo accesso non butta fuori chi gioca lì
    app = initializeApp(config, import.meta.env.VITE_PROVA ? 'prova' : undefined)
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

const SOLO_TESTO = 'Questa è una prova: per ora entra solo chi è stato invitato'
/** chi non è accettato passa di qui un attimo, prima di uscire: nessuno deve salvare niente a suo nome */
export const accettato = (u: Pick<User, 'uid' | 'email'>) => !SOLO || SOLO.has(u.uid) || (!!u.email && SOLO.has(u.email))
/** come si scrive un nick nell'elenco degli invitati del bancone: nelle chiavi del database il punto non si può usare */
export const chiaveInvito = (nick: string) => nickKey(nick).replaceAll('.', ',')

/** l'ultimo entrato grazie all'elenco del bancone: senza rete lo si fa entrare lo stesso */
const INVITATO = 'bisca-negletti:invitato'
const chiesti = new Map<string, Promise<boolean>>()
/**
 * Tra gli invitati di questa versione, o in quelli aggiunti da dietro al bancone (`bar/invitati`, per nick o per uid)?
 * Chi viene tolto dall'elenco resta fuori dalla volta dopo che apre il gioco.
 */
export function ammesso(u: User): Promise<boolean> {
  if (accettato(u)) return Promise.resolve(true)
  if (u.isAnonymous) return Promise.resolve(false)
  if (!chiesti.has(u.uid)) chiesti.set(u.uid, chiedi(u).finally(() => chiesti.delete(u.uid)))
  return chiesti.get(u.uid)!
}
async function chiedi(u: User) {
  const mail = accountMail(u)
  let si: boolean
  try {
    // chi ha cambiato nick può essere stato invitato col nome nuovo: quello scritto nel suo posto, che le regole controllano
    const nuovo = get(ref(getRtdb(), `nick/${u.uid}/chiave`)).then((s) => s.val() as string | null, () => null)
    const nomi = [u.uid, ...(mail ? [mail.split('@')[0].replaceAll('.', ',')] : [])]
    const cerca = nuovo.then((n) => Promise.all([...new Set([...nomi, ...(n ? [n] : [])])].map((n) => get(ref(getRtdb(), `bar/invitati/${n}`))))).then((l) => l.some((s) => s.exists()))
    si = await Promise.race([cerca, new Promise<never>((_, no) => setTimeout(() => no(new Error('senza rete')), 6000))])
    if (si) localStorage.setItem(INVITATO, u.uid)
    else if (localStorage.getItem(INVITATO) === u.uid) localStorage.removeItem(INVITATO)
  } catch {
    si = globalThis.localStorage?.getItem(INVITATO) === u.uid
  }
  if (si) SOLO?.add(u.uid)
  return si
}

/** chi è entrato va bene? se no lo si fa uscire subito, prima che si salvi qualcosa */
async function soloInvitati(u: User) {
  if (await ammesso(u)) return u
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
      if (a.currentUser) return soloInvitati(a.currentUser)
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

/**
 * Chi giocava da ospite ed entra in un account che aveva già: il profilo da ospite si cancella, se no in classifica ci sta due volte.
 * Firebase ha già cambiato utente, quindi si scrive col permesso che l'ospite aveva ancora in mano.
 */
async function togliOspite(ospite: User | null, entrato: User) {
  if (!ospite?.isAnonymous || ospite.uid === entrato.uid) return
  try {
    const emu = import.meta.env.VITE_EMULATORI as string | undefined
    const posto = `${emu ? `http://${emu}:8085` : 'https://firestore.googleapis.com'}/v1/projects/${config.projectId}/databases/(default)/documents/users/${ospite.uid}`
    const headers = { Authorization: `Bearer ${await ospite.getIdToken()}` }
    await Promise.all(['', '/privato/diario', '/privato/cronologia'].map((p) => fetch(posto + p, { method: 'DELETE', headers })))
  } catch (e) {
    console.error(e) // resta un profilo in più in classifica: non è un buon motivo per non far entrare
  }
}

/** Collega l'account anonimo a Google, così profilo e classifica seguono su altri dispositivi. */
export async function signInWithGoogle() {
  const a = getFbAuth()
  const provider = new GoogleAuthProvider()
  const ospite = a.currentUser?.isAnonymous ? a.currentUser : null
  try {
    const u = ospite ? (await linkWithPopup(ospite, provider)).user : await soloInvitati((await signInWithPopup(a, provider)).user)
    userPromise = Promise.resolve(u)
    return u
  } catch (e) {
    const code = (e as { code?: string }).code ?? ''
    // account Google già usato altrove: si entra con quello, senza riaprire la finestra
    if (ospite && /credential-already-in-use|email-already-in-use/.test(code)) {
      const cred = GoogleAuthProvider.credentialFromError(e as FirebaseError)
      if (cred) {
        const u = await soloInvitati((await signInWithCredential(a, cred)).user)
        void togliOspite(ospite, u)
        userPromise = Promise.resolve(u)
        return u
      }
    }
    // app installata su iPhone e browser che bloccano le finestre: si passa al reindirizzamento.
    // Se invece l'ha chiusa la persona non si insiste
    if (/popup-blocked|operation-not-supported/.test(code)) {
      await signInWithRedirect(a, provider)
      return new Promise<User>(() => {})
    }
    throw code ? authError(e) : e
  }
}

/* ---------- Account Negletti: nick + password ----------
 * Sotto c'è l'accesso email/password di Firebase con un'email inventata a partire dal nick
 * (nessuna email vera, nessuna finestra o reindirizzamento: funziona anche con l'app installata su iPhone).
 * Il nick è unico perché l'email lo è. */
const ACCOUNT_DOMAIN = BRAND.dominio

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

/**
 * Con che nomi provare a entrare. Chi cambia nick (online/nick.ts) tiene l'indirizzo interno di quando si è iscritto:
 * `nomi/<nick nuovo>` dice qual è. Si prova quello, poi il nick così com'è scritto. Senza rete, o con le regole vecchie, solo il secondo.
 */
export async function chiaviPer(nick: string): Promise<string[]> {
  const mia = nickKey(nick)
  if (!mia) return []
  const cerca = get(ref(getRtdb(), `nomi/${chiaveInvito(nick)}/entra`)).then((s) => (typeof s.val() === 'string' ? (s.val() as string) : null), () => null)
  const altra = await Promise.race([cerca, new Promise<null>((ok) => setTimeout(() => ok(null), 4000))])
  return [...new Set([...(altra ? [altra] : []), mia])]
}
/** il nick è di uno che ce l'ha preso cambiandolo? Chi si iscrive non lo può usare */
async function nickOccupato(nick: string) {
  const chiavi = await chiaviPer(nick)
  if (chiavi.some((k) => k !== nickKey(nick))) throw new Error('Questo nick è già preso')
}

export function validNick(nick: string): string | null {
  const n = nick.trim()
  if (n.length < 3) return 'Il nick deve avere almeno 3 caratteri'
  if (n.length > 16) return 'Il nick può avere al massimo 16 caratteri'
  return null
}

export function authError(e: unknown): Error {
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
    'auth/requires-recent-login': 'È passato troppo tempo: esci, rientra e riprova',
    'auth/popup-closed-by-user': 'Finestra di Google chiusa',
    'auth/cancelled-popup-request': 'Finestra di Google chiusa',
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
  if (!acceso('nuovi')) throw new Error('Per ora non si creano account nuovi')
  const bad = validNick(nick)
  if (bad) throw new Error(bad)
  const a = getFbAuth()
  try {
    await setPersistence(a, stay ? browserLocalPersistence : browserSessionPersistence)
    await ensureUser()
    await nickOccupato(nick)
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

const SBAGLIATI = new Set(['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'])
/** Entra con nick e password (anche da un altro dispositivo). Va bene il nick di adesso, e anche quello con cui ci si è iscritti. */
export async function loginAccount(nick: string, password: string, stay: boolean) {
  const a = getFbAuth()
  const ospite = a.currentUser
  try {
    await setPersistence(a, stay ? browserLocalPersistence : browserSessionPersistence)
    const chiavi = await chiaviPer(nick)
    let dentro: User | null = null
    for (const [i, k] of chiavi.entries()) {
      try {
        dentro = (await signInWithEmailAndPassword(a, accountEmail(k), password)).user
        break
      } catch (e) {
        if (i === chiavi.length - 1 || !SBAGLIATI.has((e as { code?: string }).code ?? '')) throw e
      }
    }
    if (!dentro) throw Object.assign(new Error(), { code: 'auth/user-not-found' })
    const u = await soloInvitati(dentro)
    void togliOspite(ospite, u)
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
    await nickOccupato(nick)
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

/** Esce dall'account e torna a un profilo anonimo nuovo. `uscito`: da fare tra i due. */
export async function logout(uscito?: () => void) {
  const a = getFbAuth()
  await signOut(a)
  uscito?.()
  userPromise = null
  return SOLO ? null : ensureUser()
}
