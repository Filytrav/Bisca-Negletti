import { onAuthStateChanged } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { create } from 'zustand'
import { myAvatarId, useSettings } from '../core/settings'
import { announceMedals, useSyncReady } from '../core/nataleUi'
import { snapshotOf, useStats, type StatsSnapshot } from '../core/stats'
import { STATS_EPOCH } from '../resetEpoch'
import { ensureUser, getFbAuth, getFs, isAccountUser } from './firebase'

/**
 * Salvataggio online dei progressi.
 * Ogni dispositivo salva le sue statistiche in users/<uid>.progress.devices.<id>: così le partite
 * di tutti i dispositivi si sommano senza sovrascriversi. Le impostazioni seguono l'ultima modifica.
 * Con lo stesso account Google su più dispositivi l'uid è lo stesso e i progressi si uniscono.
 */

const DEVICE_KEY = 'bisca-negletti:device'
export function deviceId() {
  let id = localStorage.getItem(DEVICE_KEY)
  if (!id) {
    id = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)
    localStorage.setItem(DEVICE_KEY, id)
  }
  return id
}

const SYNCED = ['nickname', 'avatar', 'frame', 'hat', 'snow', 'table', 'theme', 'cardStyle', 'artLayout', 'animSpeed', 'soundOn', 'musicOn', 'musicVolume', 'sfxVolume', 'vibrationOn', 'cardBack', 'deckId', 'friends'] as const

export const useSyncStatus = create<{ state: 'off' | 'syncing' | 'ok' | 'error'; at: number | null; email: string | null; /** nick dell'account Negletti, se collegato */ account: string | null }>(() => ({ state: 'off', at: null, email: null, account: null }))

let uid: string | null = null
let applyingRemote = false
/** dopo un cambio di account le impostazioni online valgono più di quelle del dispositivo */
let preferRemote = false

async function pull() {
  if (!uid) return
  const snap = await getDoc(doc(getFs(), 'users', uid))
  const progress = snap.exists() ? (snap.data().progress as { devices?: Record<string, StatsSnapshot>; settings?: Record<string, unknown> & { updatedAt?: number } } | undefined) : undefined
  const me = deviceId()
  // i dispositivi con statistiche di prima dell'ultimo azzeramento non contano
  const remote = Object.fromEntries(Object.entries(progress?.devices ?? {}).filter(([id, d]) => id !== me && (d as { epoch?: string }).epoch === STATS_EPOCH))
  applyingRemote = true
  useStats.setState({ remote })
  // con i progressi degli altri dispositivi una medaglia può essere già raggiunta
  announceMedals(useStats.getState().claimOwed())
  const rs = progress?.settings
  if (rs && (preferRemote || (rs.updatedAt ?? 0) > useSettings.getState().updatedAt)) {
    const patch = Object.fromEntries(SYNCED.filter((k) => k in rs).map((k) => [k, rs[k]]))
    useSettings.setState({ ...patch, updatedAt: Math.max(rs.updatedAt ?? 0, useSettings.getState().updatedAt) })
  }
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
  const settings = Object.fromEntries(SYNCED.map((k) => [k, se[k] ?? null]))
  await setDoc(
    doc(getFs(), 'users', uid),
    {
      name: se.nickname || 'Negletto',
      avatar: myAvatarId(se),
      progress: { devices: { [deviceId()]: { ...snapshotOf(st), epoch: STATS_EPOCH, updatedAt: Date.now() } }, settings: { ...settings, updatedAt: se.updatedAt } },
    },
    { merge: true },
  )
}

export async function syncNow() {
  if (!uid) return
  useSyncStatus.setState({ state: 'syncing' })
  try {
    await pull()
    await push()
    useSyncStatus.setState({ state: 'ok', at: Date.now() })
  } catch (e) {
    console.error(e)
    useSyncStatus.setState({ state: 'error' })
  } finally {
    useSyncReady.setState({ ready: true })
  }
}

let started = false
export async function startSync() {
  if (started) return
  started = true
  await ensureUser()
  // quando cambia account (es. accesso con Google) si riallinea tutto
  onAuthStateChanged(getFbAuth(), (u) => {
    if (!u || u.uid === uid) return
    // passaggio a un account già esistente (altro dispositivo): valgono le sue impostazioni
    if (uid !== null && !u.isAnonymous) preferRemote = true
    uid = u.uid
    const account = isAccountUser(u) ? (u.displayName ?? u.email!.split('@')[0]) : null
    useSyncStatus.setState({ email: u.isAnonymous || account ? null : (u.email ?? 'Google'), account })
    void syncNow()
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
  const account = u && isAccountUser(u) ? (u.displayName ?? u.email!.split('@')[0]) : null
  useSyncStatus.setState({ account, email: u && !u.isAnonymous && !account ? (u.email ?? 'Google') : null })
  if (account) useSettings.setState({ nickname: account })
  await syncNow()
}
