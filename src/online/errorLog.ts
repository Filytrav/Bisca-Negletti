import { doc, runTransaction } from 'firebase/firestore'
import { APP_VERSION } from '../core/appVersion'
import { ensureUser, firebaseEnabled, getFs } from './firebase'

/**
 * Registro errori: quando il gioco si rompe sul telefono di qualcuno, l'errore finisce sul suo profilo
 * (Firestore, users/<uid>.errors, gli ultimi 10). Si leggono dalla console di Firebase.
 * Al massimo 5 per sessione e mai due volte lo stesso messaggio.
 */
export interface ErrorEntry {
  at: number
  v: number
  msg: string
  stack?: string
  where: string
  ua: string
}

const sent = new Set<string>()
const MAX_PER_SESSION = 5
const KEEP = 10

export function entryOf(err: unknown, where = globalThis.location?.hash || '/'): ErrorEntry {
  const e = err as { message?: string; stack?: string } | null
  const msg = String(e?.message ?? err ?? 'errore').slice(0, 300)
  const stack = e?.stack?.split('\n').slice(0, 4).join('\n').slice(0, 600)
  return { at: Date.now(), v: APP_VERSION, msg, ...(stack ? { stack } : {}), where: where.slice(0, 80), ua: (globalThis.navigator?.userAgent ?? '').slice(0, 160) }
}

/** ultimi errori di questa sessione: il tasto Segnala li allega */
const recent: string[] = []
export const lastErrors = () => recent.slice()

export async function reportError(err: unknown) {
  recent.push(entryOf(err).msg.slice(0, 200))
  recent.splice(0, recent.length - 3)
  if (!firebaseEnabled || !import.meta.env.PROD) return
  const entry = entryOf(err)
  if (sent.has(entry.msg) || sent.size >= MAX_PER_SESSION) return
  sent.add(entry.msg)
  try {
    const u = await ensureUser()
    const ref = doc(getFs(), 'users', u.uid)
    await runTransaction(getFs(), async (tx) => {
      const cur = ((await tx.get(ref)).data()?.errors ?? []) as ErrorEntry[]
      tx.set(ref, { errors: [...cur, entry].slice(-KEEP) }, { merge: true })
    })
  } catch {
    /* senza rete o senza permessi: niente */
  }
}
