import { onAuthStateChanged, type User } from 'firebase/auth'
import { doc, FieldPath, getDoc, setDoc } from 'firebase/firestore'
import { create } from 'zustand'
import { BRAND } from '../core/brand'
import { useBar } from '../core/bar'
import { mergeSettings, myAvatarId, SYNCED, timesOf, useSettings } from '../core/settings'
import { announceMedals, useSyncReady } from '../core/nataleUi'
import { buttaSospese } from '../core/savedGame'
import { snapshotOf, useStats, type StatsSnapshot } from '../core/stats'
import { STATS_EPOCH } from '../resetEpoch'
import { CAPO } from './capo'
import { salvaCronologia } from './cronologia'
import { accountMail, ammesso, ensureUser, getFbAuth, getFs, logout } from './firebase'

/**
 * Salvataggio online dei progressi.
 * Ogni dispositivo salva le sue statistiche in users/<uid>.progress.devices.<id>: così le partite
 * di tutti i dispositivi si sommano senza sovrascriversi. Le impostazioni seguono l'ultima modifica.
 * Con lo stesso account Google su più dispositivi l'uid è lo stesso e i progressi si uniscono.
 */

/** la voce del bancone tra i dispositivi di un giocatore: medaglie date e tolte a mano (online/bancone.ts). La z la mette in fondo */
export const BANCO = 'zbanco'

const DEVICE_KEY = 'bisca-negletti:device'
export function deviceId() {
  let id = localStorage.getItem(DEVICE_KEY)
  if (!id) {
    id = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)
    localStorage.setItem(DEVICE_KEY, id)
  }
  return id
}

export const useSyncStatus = create<{ state: 'off' | 'syncing' | 'ok' | 'error'; at: number | null; email: string | null; /** nick dell'account Negletti, se collegato */ account: string | null }>(() => ({ state: 'off', at: null, email: null, account: null }))

let uid: string | null = null
/** il nick dell'account Negletti, o niente per ospiti e chi ha solo Google */
const nickOf = (u: User | null) => {
  const mail = accountMail(u)
  return mail ? (u!.displayName ?? mail.split('@')[0]) : null
}
let applyingRemote = false
/** dopo un cambio di account le impostazioni online valgono più di quelle del dispositivo */
let preferRemote = false
/** nessuno era collegato: chi entra adesso trova le sue scelte, non quelle provate qui da ospite */
let fuori = false
/** account in cancellazione: non si salva più niente, se no il profilo rinasce */
let fermo = false
export const fermaSync = (si = true) => void (fermo = si)

async function pull() {
  if (!uid) return
  const snap = await getDoc(doc(getFs(), 'users', uid))
  const progress = snap.exists() ? (snap.data().progress as { devices?: Record<string, StatsSnapshot>; settings?: Record<string, unknown> & { updatedAt?: number; at?: Record<string, number> } } | undefined) : undefined
  const me = deviceId()
  // i dispositivi con statistiche di prima dell'ultimo azzeramento non contano
  const remote = Object.fromEntries(Object.entries(progress?.devices ?? {}).filter(([id, d]) => id !== me && (d as { epoch?: string }).epoch === STATS_EPOCH))
  applyingRemote = true
  // medaglie date da dietro al bancone mentre non c'ero: si annunciano, ma non la prima volta su un dispositivo nuovo
  const prima = useStats.getState().remote
  const date = Object.keys(remote[BANCO]?.unlocked ?? {}).filter((id) => !prima[BANCO]?.unlocked?.[id])
  useStats.setState({ remote })
  if (Object.keys(prima).length) announceMedals(date)
  // con i progressi degli altri dispositivi una medaglia può essere già raggiunta
  announceMedals(useStats.getState().claimOwed())
  const rs = progress?.settings
  const patch = rs && mergeSettings(useSettings.getState(), rs, preferRemote)
  if (patch) useSettings.setState(patch)
  preferRemote = false
  // con un account Negletti il nick è quello dell'account, sempre
  const account = useSyncStatus.getState().account
  if (account && useSettings.getState().nickname !== account) useSettings.setState({ nickname: account })
  applyingRemote = false
}

async function push() {
  if (!uid) return
  const st = useStats.getState()
  const se = useSettings.getState()
  const settings = { ...Object.fromEntries(SYNCED.map((k) => [k, se[k] ?? null])), updatedAt: se.updatedAt }
  const at = timesOf(se, SYNCED)
  const me = deviceId()
  const mie = { ...snapshotOf(st), epoch: STATS_EPOCH, updatedAt: Date.now() }
  // ogni voce si riscrive intera: con un semplice "merge" quello che si toglie da un elenco (una partita con calma finita) online restava per sempre.
  // Le voci che questa versione non conosce non si toccano
  const voci = (dove: string[], che: object) => Object.keys(che).map((k) => new FieldPath('progress', ...dove, k))
  await setDoc(
    doc(getFs(), 'users', uid),
    { name: se.nickname || BRAND.uno, avatar: myAvatarId(se), progress: { devices: { [me]: mie }, settings: { ...settings, at } } },
    { mergeFields: ['name', 'avatar', ...voci(['devices', me], mie), ...voci(['settings'], settings), ...voci(['settings', 'at'], at)] },
  )
}

/** true = salvato */
export async function syncNow() {
  if (!uid || fermo) return false
  useSyncStatus.setState({ state: 'syncing' })
  try {
    await pull()
    await push()
    // le statistiche contano di più: se l'elenco delle partite non passa, riprova al prossimo salvataggio
    await salvaCronologia(uid).catch(console.error)
    useSyncStatus.setState({ state: 'ok', at: Date.now() })
    return true
  } catch (e) {
    console.error(e)
    useSyncStatus.setState({ state: 'error' })
    return false
  } finally {
    useSyncReady.setState({ ready: true })
  }
}

let started = false
export async function startSync() {
  if (started) return
  started = true
  // senza rete all'avvio l'accesso fallisce: si resta in ascolto lo stesso, così appena uno entra si salva
  await ensureUser().catch(() => {})
  // quando cambia account (es. accesso con Google) si riallinea tutto
  onAuthStateChanged(getFbAuth(), async (u) => {
    if (!u) {
      uid = null
      fuori = true
    }
    useBar.setState({ capo: !!CAPO && u?.uid === CAPO })
    if (!u || u.uid === uid || !(await ammesso(u))) return
    // mentre si guardava l'elenco è uscito, o è entrato un altro
    if (getFbAuth().currentUser?.uid !== u.uid || (uid as string | null) === u.uid) return
    // passaggio a un account già esistente (altro dispositivo): valgono le sue impostazioni
    if ((uid !== null || fuori) && !u.isAnonymous) preferRemote = true
    fuori = false
    uid = u.uid
    const account = nickOf(u)
    useSyncStatus.setState({ email: u.isAnonymous || account ? null : (u.email ?? 'Google'), account })
    // dopo il primo salvataggio, così si sa già quali partite con calma sono mie
    void syncNow().then(() => import('./pulizia')).then((m) => m.pulisciStanze(u.uid)).catch(() => {})
  })
  // ogni modifica locale viene salvata dopo qualche secondo
  let t: number | undefined
  const schedule = () => {
    if (applyingRemote) return
    clearTimeout(t)
    t = window.setTimeout(() => void syncNow(), 4000)
  }
  useStats.subscribe(schedule)
  useSettings.subscribe(schedule)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void syncNow()
  })
}

/** dopo aver creato l'account (stesso utente, solo collegato) si aggiorna lo stato e si salva subito */
export async function refreshAccount() {
  const u = getFbAuth().currentUser
  const account = nickOf(u)
  useSyncStatus.setState({ account, email: u && !u.isAnonymous && !account ? (u.email ?? 'Google') : null })
  if (account) useSettings.setState({ nickname: account })
  await syncNow()
}

/**
 * Esce dall'account: prima salva, poi lascia questo dispositivo pulito. Se no le statistiche di chi esce
 * finivano nell'account di chi entrava dopo. Il dispositivo prende un nome nuovo: con quello vecchio
 * le statistiche vuote coprirebbero quelle appena salvate.
 */
export async function esci() {
  // senza rete non si esce: le ultime partite andrebbero perse (l'errore si legge già sotto i tasti)
  if (!(await syncNow())) return
  fermaSync()
  try {
    // l'ospite nuovo parte da zero, appena il vecchio account è chiuso
    await logout(() => {
      localStorage.removeItem(DEVICE_KEY)
      useStats.setState(useStats.getInitialState(), true)
      useSettings.getState().set({ friends: [], calme: {} })
      // anche le partite lasciate a metà erano di chi esce
      buttaSospese()
    })
  } finally {
    fermaSync(false)
  }
  await refreshAccount()
}
