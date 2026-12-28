import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth'
import { firebaseConfig } from './config'

/** Un secondo collegamento a Firebase, che dura il tempo di una cosa: l'account aperto nel gioco non si tocca. */
export async function inDisparte<T>(fai: (auth: Auth, app: FirebaseApp) => Promise<T>): Promise<T> {
  const app = initializeApp(firebaseConfig, `in-disparte-${Date.now()}`)
  const auth = getAuth(app)
  const emu = import.meta.env.VITE_EMULATORI as string | undefined
  if (emu) connectAuthEmulator(auth, `http://${emu}:9099`, { disableWarnings: true })
  try {
    return await fai(auth, app)
  } finally {
    await deleteApp(app).catch(() => {})
  }
}
