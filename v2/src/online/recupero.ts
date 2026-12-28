import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore'
import { DISCORD } from './conDiscord'
import { accountMail, cambiaPassword, chiaviPer, ensureUser, getFbAuth, getFs, loginAccount, nickKey } from './firebase'

/**
 * Codice di recupero: chi perde la password rientra con nick e codice, senza email e senza un server nostro.
 * La password sta in recuperi/<id> chiusa con una chiave che esce solo dal codice (80 bit, mai salvato da nessuna parte):
 * chi legge il database vede un pacchetto che non può aprire. Anche l'id esce dal codice, così non si può nemmeno cercare.
 */
const LETTERE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const LUNGO = 16

/** come si scrive: a gruppi di quattro */
export const scriviCodice = (c: string) => c.match(/.{1,4}/g)?.join('-') ?? ''
/** come lo riscrive chi lo ha segnato a mano: minuscole, spazi e trattini non contano */
export const leggiCodice = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LUNGO)

const generaCodice = () => Array.from(crypto.getRandomValues(new Uint8Array(LUNGO)), (b) => LETTERE[b % LETTERE.length]).join('')

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
const base64 = (b: Uint8Array) => btoa(String.fromCharCode(...b))
const daBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const testo = new TextEncoder()

/** dal nick e dal codice: dove sta il pacchetto e la chiave che lo apre */
async function serratura(nick: string, codice: string) {
  const base = await crypto.subtle.importKey('raw', testo.encode(codice), 'PBKDF2', false, ['deriveBits'])
  const bit = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: testo.encode(`bisca-recupero:${nickKey(nick)}`), iterations: 200_000 }, base, 384))
  return { id: hex(bit.slice(0, 16)), chiave: await crypto.subtle.importKey('raw', bit.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) }
}

export async function chiudi(nick: string, codice: string, password: string) {
  const { id, chiave } = await serratura(nick, codice)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const dati = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chiave, testo.encode(password)))
  return { id, iv: base64(iv), dati: base64(dati) }
}

export async function apri(nick: string, codice: string, leggi: (id: string) => Promise<{ iv: string; dati: string } | null>) {
  const { id, chiave } = await serratura(nick, codice)
  const p = await leggi(id)
  if (!p) return null
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: daBase64(p.iv) }, chiave, daBase64(p.dati)))
}

const pacchetti = () => collection(getFs(), 'recuperi')
const miei = async (uid: string) => (await getDocs(query(pacchetti(), where('uid', '==', uid)))).docs

/** toglie i pacchetti dell'account (tutti, o tutti tranne quello nuovo). La password non è cambiata: Discord resta collegato */
export async function togliCodici(uid: string, tranne?: string, stessaPassword = false) {
  await Promise.all((await miei(uid)).filter((d) => d.id !== tranne && !(stessaPassword && diDiscord(d))).map((d) => deleteDoc(d.ref)))
}

const diDiscord = (d: { id: string }) => d.id.startsWith(DISCORD)
export const haCodice = async (uid: string) => (await miei(uid)).some((d) => !diDiscord(d))
export const haDiscord = async (uid: string) => (await miei(uid)).some(diDiscord)
export const scollegaDiscord = async (uid: string) => void (await Promise.all((await miei(uid)).filter(diDiscord).map((d) => deleteDoc(d.ref))))

async function deposita(password: string) {
  const u = getFbAuth().currentUser
  const mail = accountMail(u)
  if (!u || !mail) throw new Error('Il codice vale solo per gli account con nick e password')
  const codice = generaCodice()
  const { id, ...pacchetto } = await chiudi(mail.split('@')[0], codice, password)
  await setDoc(doc(pacchetti(), id), { uid: u.uid, ...pacchetto, at: Date.now() })
  return { uid: u.uid, id, codice }
}

/** Codice nuovo per l'account in uso: quello di prima smette di valere. */
export async function nuovoCodice(password: string): Promise<string> {
  const { uid, id, codice } = await deposita(password)
  await togliCodici(uid, id, true)
  return scriviCodice(codice)
}

/** Rientra con nick e codice, mette la password nuova e dà un codice nuovo. */
export async function rientra(nick: string, codice: string, nuova: string, stay: boolean): Promise<string> {
  if (nuova.length < 6) throw new Error('La password deve avere almeno 6 caratteri')
  await ensureUser()
  // il codice è legato al nick dell'iscrizione: chi l'ha cambiato può scrivere quello nuovo
  let vecchia: string | null = null, chi = nick
  for (const k of await chiaviPer(nick)) {
    vecchia = await apri(k, leggiCodice(codice), async (id) => {
      const s = await getDoc(doc(pacchetti(), id))
      return s.exists() ? (s.data() as { iv: string; dati: string }) : null
    })
    chi = k
    if (vecchia !== null) break
  }
  if (vecchia === null) throw new Error('Nick o codice sbagliati')
  await loginAccount(chi, vecchia, stay)
  // prima si mette al sicuro la password nuova: se qualcosa si ferma a metà, il codice che hai in mano vale ancora
  const { uid, id, codice: fresco } = await deposita(nuova)
  await cambiaPassword(nuova)
  await togliCodici(uid, id)
  return scriviCodice(fresco)
}
