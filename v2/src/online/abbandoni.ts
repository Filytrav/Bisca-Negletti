import { onValue, ref, remove, set } from 'firebase/database'
import { teamOfIn, type GameId } from '../core/engine'
import { useStats } from '../core/stats'
import { serverNow } from './clock'
import { ensureUser, getRtdb } from './firebase'
import { recordOnlineResult } from './profiles'
import { markCounted, wasCounted } from './rematch'
import type { Room, RoomSeat } from './rooms'

/**
 * Chi lascia una partita online e non torna prima della fine l'ha persa.
 * La classifica di uno la può scrivere solo lui: chi arriva in fondo gli lascia un biglietto nella casella degli inviti,
 * e il suo gioco lo legge appena riapre.
 */
export interface Biglietto {
  persa: true
  from: string
  code: string
  seed: number
  game: GameId
  poteri?: boolean
  contro: { uid: string; name: string }[]
  quando: number
  /** le versioni di prima leggono qui l'ora dell'invito: così vecchia lo saltano */
  at: 1
}

/** chi mancava alla fine, e contro chi giocava. Chi è rimasto fuori da una rivincita (idle) non ha lasciato niente. */
export function chiManca(room: Pick<Room, 'seats' | 'presence' | 'game'>, lineup: number[], me: string) {
  const via = (s: RoomSeat | null) => (s?.kind === 'bot' ? (s.idle ? undefined : s.was) : s?.uid && s.uid !== me && !room.presence[s.uid] ? s.uid : undefined)
  const posti = lineup.map((ri, i) => ({ s: ri >= 0 ? room.seats[ri] : null, team: teamOfIn(room.game, i, lineup.length) }))
  const presenti = posti.filter(({ s }) => s?.kind === 'human' && s.uid && !via(s))
  return posti.flatMap(({ s, team }) => {
    const uid = via(s)
    const contro = presenti.filter((x) => x.team !== team).map((x) => ({ uid: x.s!.uid!, name: x.s!.name }))
    return uid && contro.length ? [{ uid, contro }] : []
  })
}

/** a fine partita: un biglietto a testa. Se l'ha già lasciato un altro, resta quello. */
export async function lasciaBiglietti(room: Room, lineup: number[]) {
  const me = (await ensureUser()).uid
  await Promise.all(
    chiManca(room, lineup, me).map(({ uid, contro }) => {
      const b: Biglietto = { persa: true, from: me, code: room.code, seed: room.seed, game: room.game, ...(room.opts?.poteri ? { poteri: true } : {}), contro, quando: serverNow(), at: 1 }
      return set(ref(getRtdb(), `invites/${uid}/persa-${room.code}-${room.seed}`), b).catch(() => {})
    }),
  )
}

/* le partite in cui mi sono seduto su questo dispositivo: un biglietto per una partita mai giocata non vale */
const KEY = 'bisca-negletti:sedute'
const sedute = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
/** la partita che ho davanti adesso, e da quando: se ci sono fino in fondo la conto io */
let davanti: { k: string; da: number } | null = null
export function miSiedo(code: string, seed: number) {
  const k = `${code}:${seed}`
  davanti = { k, da: serverNow() }
  try {
    localStorage.setItem(KEY, JSON.stringify([k, ...sedute().filter((x) => x !== k)].slice(0, 30)))
  } catch {
    /* spazio pieno: pazienza */
  }
  return () => {
    if (davanti?.k === k) davanti = null
  }
}

const SCADE_MS = 14 * 86_400_000
/** che fare di un biglietto: contarlo, buttarlo, o lasciarlo lì (era un altro dispositivo) */
export function esito(b: Pick<Biglietto, 'code' | 'seed' | 'quando'>, ora: number, c: { contata: boolean; seduto: boolean; davantiDa: number | null }): 'conta' | 'butta' | 'aspetta' {
  if (c.contata || ora - b.quando > SCADE_MS) return 'butta'
  if (!c.seduto) return 'aspetta'
  // ero tornato prima della fine: il risultato vero lo scrive il tavolo
  return c.davantiDa !== null && c.davantiDa < b.quando ? 'aspetta' : 'conta'
}

/** Ascolta i biglietti per me. `dillo` avvisa di una sconfitta appena contata. */
export function ascoltaBiglietti(uid: string, dillo: (b: Biglietto) => void) {
  const fatti = new Set<string>()
  const guarda = (id: string, b: Biglietto) => {
    const k = `${b.code}:${b.seed}`
    const che = esito(b, serverNow(), { contata: wasCounted(b.code, b.seed), seduto: sedute().includes(k), davantiDa: davanti?.k === k ? davanti.da : null })
    if (che === 'aspetta') return
    if (che === 'conta') {
      if (fatti.has(k)) return
      fatti.add(k)
      markCounted(b.code, b.seed)
      const contro = Object.values(b.contro ?? {})
      useStats.getState().recordH2H(contro, b.game, 'lose')
      if (!b.poteri && contro.length) recordOnlineResult(b.game, contro, 0).catch(console.error)
      dillo(b)
    }
    remove(ref(getRtdb(), `invites/${uid}/${id}`)).catch(() => {})
  }
  return onValue(
    ref(getRtdb(), `invites/${uid}`),
    (snap) => {
      for (const [id, x] of Object.entries((snap.val() ?? {}) as Record<string, Biglietto>)) if (x?.persa) guarda(id, x)
    },
    () => {},
  )
}
