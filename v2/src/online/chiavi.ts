import type { User } from 'firebase/auth'
import { get, onValue, ref, remove, set, update } from 'firebase/database'
import { deleteDoc, doc, setDoc } from 'firebase/firestore'
import { useBar } from '../core/bar'
import { CAPO } from './capo'
import { SOLO } from './config'
import { getFs, getRtdb } from './firebase'

/**
 * Chi ha le chiavi del bancone. Il primo è scritto nel codice e nelle regole (capo.ts) e può darle ad altri account,
 * per esempio a uno fatto apposta per gestire il gioco. Stanno in due posti, perché i due database non si leggono tra loro:
 * `capi/<uid>` nel Realtime Database e la raccolta `capi` in Firestore. In tutti e due scrive solo il primo.
 * Il primo può spegnere il bancone sul suo account (`spento`): gioca come gli altri, e lo riaccende quando vuole.
 */
interface Chiave {
  nome?: string
  da?: number
  spento?: boolean
}
export interface ConChiavi extends Chiave {
  uid: string
}

let smetti: (() => void) | undefined
/** a ogni cambio di account: ho le chiavi? */
export function guardaChiavi(u: User | null) {
  smetti?.()
  smetti = undefined
  const primo = !!CAPO && u?.uid === CAPO
  useBar.setState({ primo, capo: primo })
  if (!u || u.isAnonymous) return
  // con le regole vecchie la lettura è rifiutata: resta solo il primo, come sempre
  smetti = onValue(ref(getRtdb(), `capi/${u.uid}`), (s) => {
    const x = s.val() as Chiave | null
    useBar.setState({ capo: primo ? !x?.spento : !!x?.da })
  }, () => {})
}

export async function conChiavi(): Promise<ConChiavi[]> {
  const v = ((await get(ref(getRtdb(), 'capi'))).val() ?? {}) as Record<string, Chiave>
  return Object.entries(v).filter(([, x]) => x.da).map(([uid, x]) => ({ ...x, uid }))
}
/** Dove si entra solo su invito, chi ha le chiavi è anche invitato. */
export async function daiChiavi(uid: string, nome: string) {
  await setDoc(doc(getFs(), 'capi', uid), { da: Date.now() })
  await set(ref(getRtdb(), `capi/${uid}`), { nome, da: Date.now() })
  if (SOLO) await update(ref(getRtdb(), `bar/invitati/${uid}`), { nome, at: Date.now() })
}
export async function togliChiavi(uid: string) {
  await remove(ref(getRtdb(), `capi/${uid}`))
  await deleteDoc(doc(getFs(), 'capi', uid))
}
/** solo il primo, sul suo account */
export const spegniBancone = (si: boolean) => set(ref(getRtdb(), `capi/${CAPO}`), si ? { spento: true } : null)
