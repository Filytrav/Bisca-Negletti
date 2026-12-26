import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore'
import { accountMail, ensureUser, getFbAuth, getFs, loginAccount } from './firebase'

/**
 * L'account della Bisca collegato a Discord. Come per il codice di recupero (recupero.ts) nick e password stanno in
 * recuperi/<id> chiusi con una chiave: qui la chiave la dà il nostro server, e solo a chi entra con quel Discord.
 * L'id comincia per "d-", così un codice di recupero nuovo non toglie il collegamento.
 */
const testo = new TextEncoder()
const base64 = (b: Uint8Array) => btoa(String.fromCharCode(...b))
const daBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export const DISCORD = 'd-'

async function serratura(chiave: string) {
  const base = await crypto.subtle.importKey('raw', testo.encode(chiave), 'HKDF', false, ['deriveBits'])
  const bit = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: testo.encode('bisca-discord'), info: new Uint8Array(0) }, base, 384))
  return { id: DISCORD + Array.from(bit.slice(0, 16), (x) => x.toString(16).padStart(2, '0')).join(''), chiave: await crypto.subtle.importKey('raw', bit.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) }
}

export async function chiudiAccount(chiave: string, nick: string, password: string) {
  const s = await serratura(chiave)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const dati = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, s.chiave, testo.encode(JSON.stringify([nick, password]))))
  return { id: s.id, iv: base64(iv), dati: base64(dati) }
}
export async function apriAccount(chiave: string, p: { iv: string; dati: string }) {
  const s = await serratura(chiave)
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: daBase64(p.iv) }, s.chiave, daBase64(p.dati)))) as [nick: string, password: string]
}

const pacchetto = async (chiave: string) => doc(getFs(), 'recuperi', (await serratura(chiave)).id)

/** Entra nell'account collegato a questo Discord. false = non ce n'è uno (o la password è cambiata da allora). */
export async function entraConDiscord(chiave: string) {
  await ensureUser()
  const s = await getDoc(await pacchetto(chiave))
  if (!s.exists()) return false
  try {
    const [nick, password] = await apriAccount(chiave, s.data() as { iv: string; dati: string })
    await loginAccount(nick, password, true)
    return true
  } catch (e) {
    // la password è stata cambiata: il collegamento va rifatto. Se invece manca la rete lo si dice
    if (/sbagliati/.test((e as Error).message)) return false
    throw e
  }
}

/** Collega l'account in uso a questo Discord. */
export async function collegaDiscord(chiave: string, password: string) {
  const u = getFbAuth().currentUser
  const mail = accountMail(u)
  if (!u || !mail) throw new Error('Prima serve un account con nick e password')
  const { id, ...p } = await chiudiAccount(chiave, mail.split('@')[0], password)
  const r = doc(getFs(), 'recuperi', id)
  // c'era un collegamento vecchio di questo stesso account: le regole non lasciano modificare, si rifà
  if ((await getDoc(r)).data()?.uid === u.uid) await deleteDoc(r)
  await setDoc(r, { uid: u.uid, ...p, at: Date.now() }).catch(() => {
    throw new Error('Questo Discord è già collegato a un altro account')
  })
}
