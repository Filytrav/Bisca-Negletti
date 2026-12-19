import { create } from 'zustand'

declare const __APP_VERSION__: number

/** versione di questa pagina (uguale al numero della cache del service worker) */
export const APP_VERSION: number = typeof __APP_VERSION__ === 'number' ? __APP_VERSION__ : 0

/** ultima versione pubblicata, letta da version.json */
export const useLatestVersion = create<{ latest: number | null }>(() => ({ latest: null }))

export async function fetchLatestVersion(): Promise<number | null> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return null
    const v = Number((await res.json())?.v)
    return Number.isFinite(v) && v > 0 ? v : null
  } catch {
    return null
  }
}

let watching = false
/** controlla se è uscita una versione nuova: all'avvio, ogni 10 minuti e quando si torna sulla pagina */
export function startUpdateWatch() {
  if (watching || typeof window === 'undefined' || !import.meta.env.PROD) return
  watching = true
  const check = () => fetchLatestVersion().then((v) => v && useLatestVersion.setState({ latest: v }))
  check()
  setInterval(check, 10 * 60_000)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
}

const RELOADED = 'bisca-negletti:aggiornato-a'

/**
 * Ricarica la pagina per passare alla versione v. Una volta sola per versione:
 * se dopo il ricaricamento la pagina è ancora vecchia (cache del sito) non si entra in un giro infinito.
 * Restituisce false se non ricarica.
 */
export function reloadFor(v: number): boolean {
  if (v <= APP_VERSION) return false
  try {
    if (sessionStorage.getItem(RELOADED) === String(v)) return false
    sessionStorage.setItem(RELOADED, String(v))
  } catch {
    return false
  }
  // prima si rinfresca la pagina nella cache del browser, poi si ricarica
  const sw = navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {})
  Promise.all([fetch(import.meta.env.BASE_URL, { cache: 'reload' }).catch(() => {}), sw]).finally(() => location.reload())
  return true
}

/** versione di un giocatore nella stanza: la presenza vale la sua versione (true = pagina di prima della v70) */
export const presenceVersion = (p: unknown) => (typeof p === 'number' ? p : p ? 0 : null)

export interface RoomVersions {
  /** versione più nuova tra me e i giocatori collegati */
  newest: number
  /** la mia pagina è più vecchia: va ricaricata */
  meOld: boolean
  /** giocatori collegati con una versione più vecchia (nomi) */
  old: string[]
}

/**
 * Online due versioni diverse non devono giocare insieme (regole o costi dei poteri diversi
 * mandano la partita fuori sincronia). Contano i giocatori umani seduti e collegati.
 */
export function roomVersions(seats: ({ kind: string; name: string; uid?: string } | null)[], presence: Record<string, unknown>, myUid: string, mine = APP_VERSION): RoomVersions {
  const others = seats.flatMap((s) => {
    if (!s || s.kind !== 'human' || !s.uid || s.uid === myUid) return []
    const v = presenceVersion(presence[s.uid])
    return v === null ? [] : [{ name: s.name, v }]
  })
  const newest = Math.max(mine, ...others.map((o) => o.v))
  return { newest, meOld: mine < newest, old: others.filter((o) => o.v < newest).map((o) => o.name) }
}
