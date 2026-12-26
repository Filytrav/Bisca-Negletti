import { inDiscord } from '../discord/attivita'

const env = import.meta.env

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

/**
 * L'online si attiva solo se la config Firebase è presente.
 * Questo file non importa l'SDK: le schermate offline restano leggere.
 */
export const firebaseEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.databaseURL && firebaseConfig.projectId)

/** L'accesso con Google apre una finestra del sito: nell'app per Windows e dentro Discord non si può, lì si entra con nick e password. */
export const googleQui = typeof location === 'undefined' || (location.protocol.startsWith('http') && !inDiscord)
