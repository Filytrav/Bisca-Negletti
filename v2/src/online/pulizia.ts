import { get, ref, remove, set } from 'firebase/database'
import { APP_VERSION } from '../core/appVersion'
import { useSettings } from '../core/settings'
import { serverNow } from './clock'
import { getRtdb } from './firebase'
import { claimHost, deleteRoom, LAST_ROOM, unpublishRoom, type Room } from './rooms'

/**
 * Le stanze finite spariscono dal database dopo un giorno.
 * L'elenco di tutte le stanze non lo può leggere nessuno, quindi ogni dispositivo si segna quelle in cui si è seduto
 * e all'avvio butta le sue. Le partite con calma hanno i loro tempi (vedi segueCalme.ts).
 */
const KEY = 'bisca-negletti:stanze'
const GIORNO = 86_400_000
/** torneo o serata lasciati a metà: si può riprendere anche nei giorni dopo */
const LISTA_MS = 7 * GIORNO
/** più di così non si segna */
const MAX = 60

/** codice → ultima volta che ci sono stato */
export function stanzeMie(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
function salva(s: Record<string, number>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(s).sort((a, b) => b[1] - a[1]).slice(0, MAX))))
  } catch {
    /* niente spazio: pazienza */
  }
}
export const segnaStanza = (code: string) => salva({ ...stanzeMie(), [code]: Date.now() })

/** la stanza com'è scritta nel database */
type Cruda = Partial<Omit<Room, 'moves' | 'seats'>> & { createdAt?: number; moves?: Record<string, { t?: number }>; seats?: Record<string, { uid?: string; was?: string } | null> }

/** Si può buttare? `resta` = non ancora, `lascia` = non è roba mia, `butta` = via. */
export function destino(r: Cruda, uid: string, ora: number): 'resta' | 'lascia' | 'butta' {
  const mia = r.host === uid || Object.values(r.seats ?? {}).some((s) => s?.uid === uid || s?.was === uid)
  if (!mia) return 'lascia'
  // c'è qualcuno dentro adesso
  if (Object.keys(r.presence ?? {}).length) return 'resta'
  const ultima = Math.max(r.createdAt ?? 0, r.startedAt ?? 0, ...Object.values(r.moves ?? {}).map((m) => m?.t ?? 0))
  const lista = r.tour ?? r.playlist
  const aMeta = !!lista && r.status !== 'finished' && Object.keys(lista.results ?? {}).length < lista.seq.length
  return ora - ultima > (aMeta ? LISTA_MS : GIORNO) ? 'butta' : 'resta'
}

let inCorso = false
/** Guarda le mie stanze più vecchie di un giorno e cancella quelle dove non succede più niente. */
export async function pulisciStanze(uid: string) {
  if (inCorso) return
  inCorso = true
  try {
    const ultima = localStorage.getItem(LAST_ROOM)
    const mie = { ...(ultima ? { [ultima]: 0 } : {}), ...stanzeMie() }
    const { calme } = useSettings.getState()
    const via: string[] = []
    for (const [code, at] of Object.entries(mie)) {
      if (code in calme || Date.now() - at < GIORNO) continue
      try {
        const r = (await get(ref(getRtdb(), `rooms/${code}`))).val() as Cruda | null
        const che = r ? destino(r, uid, serverNow()) : 'lascia'
        if (che === 'resta') continue
        if (che === 'butta') {
          if (r!.host !== uid) {
            // cancella solo chi ospita, e per ospitare bisogna essere nella stanza
            await set(ref(getRtdb(), `rooms/${code}/presence/${uid}`), APP_VERSION)
            await claimHost(code)
          }
          await unpublishRoom(code)
          await deleteRoom(code)
        }
        via.push(code)
      } catch (e) {
        // senza rete, o l'ha appena buttata un altro: si riprova la prossima volta
        console.warn('pulizia stanze', e)
      }
    }
    if (via.length) salva(Object.fromEntries(Object.entries(stanzeMie()).filter(([c]) => !via.includes(c))))
  } finally {
    inCorso = false
  }
}

/** Account cancellato: via subito le stanze che ospito io, tranne le partite con calma degli altri. */
export async function buttaTutte() {
  const { calme } = useSettings.getState()
  await Promise.all(Object.keys(stanzeMie()).filter((c) => !(c in calme)).map((c) => remove(ref(getRtdb(), `rooms/${c}`)).catch(() => {})))
}
