import { createUserWithEmailAndPassword, updateProfile, type User } from 'firebase/auth'
import { get, onValue, ref, remove, set, update } from 'firebase/database'
import { connectFirestoreEmulator, deleteDoc, doc, getFirestore, setDoc } from 'firebase/firestore'
import { useBar } from '../core/bar'
import { CAPO } from './capo'
import { SOLO } from './config'
import { inDisparte } from './disparte'
import { accountEmail, authError, getFs, getRtdb } from './firebase'
import { segna } from './registro'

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
  /** l'account serve solo per il bancone: aperto il gioco si finisce lì, e fuori non si vede da nessuna parte */
  solo?: boolean
}
export interface ConChiavi extends Chiave {
  uid: string
}

let smetti: (() => void)[] = []
/** a ogni cambio di account: ho le chiavi? sono bloccato? il bancone mi ha cambiato nick? */
export function guardaChiavi(u: User | null) {
  smetti.forEach((f) => f())
  smetti = []
  const primo = !!CAPO && u?.uid === CAPO
  useBar.setState({ primo, capo: primo, bloccato: false })
  if (!u || u.isAnonymous) useBar.setState({ solo: false })
  if (!u) return
  // con le regole vecchie le letture sono rifiutate: resta solo il primo, come sempre
  const guarda = (dove: string, cosa: (v: unknown) => void) => smetti.push(onValue(ref(getRtdb(), `${dove}/${u.uid}`), (s) => cosa(s.val()), () => {}))
  guarda('bar/bloccati', (v) => useBar.setState({ bloccato: !!v }))
  guarda('bar/imposti', (v) => {
    const nome = (v as { nome?: string } | null)?.nome
    if (nome) import('./nick').then((m) => m.prendiImposto(u, nome)).catch(console.error)
  })
  if (u.isAnonymous) return
  guarda('capi', (v) => {
    const x = v as Chiave | null, solo = !primo && !!x?.da && !!x.solo
    // chi serve solo al bancone sparisce da classifiche e ricerche, e ci torna se cambia
    if (solo || useBar.getState().solo) void setDoc(doc(getFs(), 'users', u.uid), { nascosto: solo }, { merge: true }).catch(() => {})
    useBar.setState({ capo: primo ? !x?.spento : !!x?.da, solo })
  })
}

export async function conChiavi(): Promise<ConChiavi[]> {
  const v = ((await get(ref(getRtdb(), 'capi'))).val() ?? {}) as Record<string, Chiave>
  return Object.entries(v).filter(([, x]) => x.da).map(([uid, x]) => ({ ...x, uid }))
}
/** Dove si entra solo su invito, chi ha le chiavi è anche invitato. */
export async function daiChiavi(uid: string, nome: string, solo = false) {
  await setDoc(doc(getFs(), 'capi', uid), { da: Date.now() })
  await set(ref(getRtdb(), `capi/${uid}`), { nome, da: Date.now(), ...(solo ? { solo } : {}) })
  await segna(`Chiavi del bancone a ${nome}${solo ? ', solo per il bancone' : ''}`)
  if (SOLO) await update(ref(getRtdb(), `bar/invitati/${uid}`), { nome, at: Date.now() })
}
export async function togliChiavi(uid: string, nome: string) {
  await remove(ref(getRtdb(), `capi/${uid}`))
  await deleteDoc(doc(getFs(), 'capi', uid))
  await segna(`Chiavi del bancone tolte a ${nome}`)
}
/** Un account nuovo fatto apposta per il bancone: nasce già nascosto e con le chiavi. L'account aperto adesso resta quello. Dice cosa non va, o niente. */
export async function creaAdmin(nick: string, password: string): Promise<string | null> {
  const nome = nick.trim()
  const { nickPreso } = await import('./nick')
  const preso = await nickPreso(nome, null)
  if (preso) return preso
  const nato = await inDisparte(async (auth, app) => {
    try {
      const { user } = await createUserWithEmailAndPassword(auth, accountEmail(nome), password)
      await updateProfile(user, { displayName: nome })
      const fs = getFirestore(app), emu = import.meta.env.VITE_EMULATORI as string | undefined
      if (emu) connectFirestoreEmulator(fs, emu, 8085)
      await setDoc(doc(fs, 'users', user.uid), { name: nome, nascosto: true })
      return user
    } catch (e) {
      return authError(e).message
    }
  })
  if (typeof nato === 'string') return nato
  await daiChiavi(nato.uid, nome, true)
  return null
}
/** solo il primo, sul suo account */
export const spegniBancone = (si: boolean) => set(ref(getRtdb(), `capi/${CAPO}`), si ? { spento: true } : null)
