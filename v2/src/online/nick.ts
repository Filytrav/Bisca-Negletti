import { createUserWithEmailAndPassword, deleteUser, updateProfile, type User } from 'firebase/auth'
import { get, ref, remove, serverTimestamp, update } from 'firebase/database'
import { useSettings } from '../core/settings'
import { NICK_OGNI } from '../core/vetrina'
import { useBar } from '../core/bar'
import { serverNow } from './clock'
import { inDisparte } from './disparte'
import { accountEmail, accountMail, authError, chiaveInvito, getFbAuth, getRtdb, nickKey, validNick } from './firebase'
import { refreshAccount } from './sync'

/**
 * Cambiare nick. L'account resta quello: l'indirizzo interno (nick@dominio) non cambia, perché Firebase per cambiarlo vuole
 * un'email vera. Si salvano invece
 *   nomi/<nick nuovo> = { uid, entra: <nick dell'iscrizione>, nome }   per entrare anche col nome nuovo (chiaviPer in firebase.ts)
 *   nick/<uid>        = { nome, at, chiave }                            quando l'ho cambiato: le regole contano i giorni
 * Il nick dell'iscrizione resta riservato a chi l'ha scelto, quelli di mezzo tornano liberi.
 */
interface Cambio {
  nome: string
  at: number
  chiave: string
}
const GIORNO = 86_400_000
export const ogniQuanto = () => useBar.getState().nickOgni ?? NICK_OGNI
/** da quando si può ricambiare (ms); 0 = da subito */
export const daQuando = (ultimo: Pick<Cambio, 'at'> | null, giorni = ogniQuanto()) => (ultimo ? ultimo.at + giorni * GIORNO : 0)

const mio = async (uid: string) => (await get(ref(getRtdb(), `nick/${uid}`))).val() as Cambio | null
const io = () => {
  const u = getFbAuth().currentUser, mail = accountMail(u)
  if (!u || !mail) throw new Error('Prima serve un account con nick e password')
  return { u, mia: mail.split('@')[0] }
}
/** quando potrò cambiarlo; null = subito */
export async function prossimoCambio(): Promise<number | null> {
  const quando = daQuando(await mio(io().u.uid))
  return quando > serverNow() ? quando : null
}

/**
 * C'è già un account iscritto con questo nick? Firebase non lo dice a chi chiede e basta: si prova a crearlo, in disparte,
 * e se riesce si cancella subito.
 */
async function giaIscritto(chiave: string) {
  return inDisparte(async (auth) => {
    try {
      const { user } = await createUserWithEmailAndPassword(auth, accountEmail(chiave), crypto.randomUUID())
      await deleteUser(user)
      return false
    } catch (e) {
      if ((e as { code?: string }).code === 'auth/email-already-in-use') return true
      throw authError(e)
    }
  })
}
/** questo nick lo può prendere `uid`? Dice cosa non va, o niente */
export async function nickPreso(nome: string, uid: string | null, mia = ''): Promise<string | null> {
  const di = (await get(ref(getRtdb(), `nomi/${chiaveInvito(nome)}/uid`))).val() as string | null
  return validNick(nome) ?? ((di && di !== uid) || (!di && nickKey(nome) !== mia && (await giaIscritto(nickKey(nome)))) ? 'Questo nick è già preso' : null)
}

export async function cambiaNick(nuovo: string) {
  const nome = nuovo.trim()
  const male = validNick(nome)
  if (male) throw new Error(male)
  const { u, mia } = io()
  if (nome === u.displayName) throw new Error('È già il tuo nick')
  const db = getRtdb(), chiave = chiaveInvito(nome)
  try {
    const prima = await mio(u.uid)
    // la volta scorsa si è fermato a metà: il nome è già mio, manca solo di scriverlo sull'account
    if (prima?.nome !== nome) {
      if (daQuando(prima) > serverNow()) throw new Error('Non è ancora passato abbastanza tempo dall’ultimo cambio')
      const preso = await nickPreso(nome, u.uid, mia)
      if (preso) throw new Error(preso)
      await update(ref(db), {
        [`nomi/${chiave}`]: { uid: u.uid, entra: mia, nome },
        ...(prima && prima.chiave !== chiave ? { [`nomi/${prima.chiave}`]: null } : {}),
        [`nick/${u.uid}`]: { nome, at: serverTimestamp(), chiave },
      })
    }
    await updateProfile(u, { displayName: nome })
  } catch (e) {
    if (/permission/i.test(`${(e as { code?: string }).code} ${(e as Error).message}`)) throw new Error('Per ora il nick non si può cambiare: riprova più avanti')
    throw e
  }
  // il nome nuovo va subito nel profilo e agli amici in linea
  void refreshAccount().catch(console.error)
  void update(ref(db, `online/${u.uid}`), { name: nome }).catch(() => {})
}

/**
 * Il bancone ha cambiato un nick brutto (`bar/imposti/<uid>`): lo si prende appena il gioco si apre, poi il biglietto si butta.
 * Per l'account è un cambio come gli altri, quindi per ricambiarlo si aspetta. Ospiti e chi ha solo Google cambiano solo il nome scritto.
 */
export async function prendiImposto(u: User, nome: string) {
  if (accountMail(u)) {
    if (u.displayName !== nome) await cambiaNick(nome)
  } else {
    if (!u.isAnonymous) await updateProfile(u, { displayName: nome })
    useSettings.getState().set({ nickname: nome })
  }
  await remove(ref(getRtdb(), `bar/imposti/${u.uid}`))
}

/** con "Cancella tutto" il nome torna libero */
export async function togliNick(uid: string) {
  const x = await mio(uid).catch(() => null)
  if (x) await update(ref(getRtdb()), { [`nomi/${x.chiave}`]: null, [`nick/${uid}`]: null })
}
