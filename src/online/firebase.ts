import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, signInAnonymously, GoogleAuthProvider, signInWithPopup, linkWithPopup, type Auth, type User } from 'firebase/auth'
import { getDatabase, type Database } from 'firebase/database'
import { getFirestore, type Firestore } from 'firebase/firestore'

const env = import.meta.env
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

/** L'online si attiva solo se la config Firebase è presente (.env.local o GitHub Secrets). */
export const firebaseEnabled = Boolean(config.apiKey && config.databaseURL && config.projectId)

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
  const u = (await signInWithPopup(a, provider)).user
  userPromise = Promise.resolve(u)
  return u
}
