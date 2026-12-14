import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, signInAnonymously, GoogleAuthProvider, signInWithPopup, signInWithRedirect, linkWithPopup, type Auth, type User } from 'firebase/auth'
import { getDatabase, type Database } from 'firebase/database'
import { getFirestore, type Firestore } from 'firebase/firestore'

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
  }
}

export const getRtdb = () => (init(), rtdb!)
export const getFs = () => (init(), fs!)
export const getFbAuth = () => (init(), auth!)

let userPromise: Promise<User> | null = null

/** Utente corrente; se non c'è, accesso anonimo. */
export function ensureUser(): Promise<User> {
  if (!userPromise) {
    const a = getFbAuth()
    userPromise = new Promise<User>((resolve, reject) => {
      const off = onAuthStateChanged(a, (u) => {
        if (u) {
          off()
          resolve(u)
        }
      })
      if (!a.currentUser) signInAnonymously(a).catch((e) => {
        userPromise = null
        reject(e)
      })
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
    const u = (await signInWithPopup(a, provider)).user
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
