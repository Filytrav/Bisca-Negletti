import { collection, deleteDoc, deleteField, doc, onSnapshot, orderBy, query, runTransaction, setDoc, updateDoc, where, limit } from 'firebase/firestore'
import { controllaBlocco } from '../core/bar'
import { makeBracket, report, sizeFor, championOf, type Bracket } from '../core/bracket'
import { hashString } from '../core/rng'
import type { TrophyColor } from '../core/stats'
import type { TourMatch } from '../core/tournament'
import { ensureUser, getFs } from './firebase'

/**
 * Eventi: tornei fissati a un giorno e un'ora, a cui ci si iscrive.
 * All'ora di inizio il primo iscritto che apre l'evento crea il tabellone a eliminazione diretta;
 * ogni sfida si gioca in una stanza online (torneo uno contro uno sulla scaletta dell'evento)
 * e chi la ospita scrive qui il vincitore.
 */
export interface EventPrize {
  color: TrophyColor
  /** emblema del medaglione (vedi ui/Emblem) */
  emblem: string
  emblemBg?: string
  /** il vincitore riceve anche una cornice dell'avatar dell'evento */
  frame: boolean
  /** Coppa di Natale: premi fissi (coppa, cornice, medaglia, retro, targhe natalizie) */
  natale?: boolean
}
export interface EventPlayer {
  name: string
  avatar?: string
  at: number
}
export interface NegEvent {
  id: string
  name: string
  createdBy: string
  createdByName: string
  createdAt: number
  startAt: number
  maxPlayers: number
  seq: TourMatch[]
  prize: EventPrize
  participants: Record<string, EventPlayer>
  status: 'open' | 'running' | 'done'
  size?: number
  bracket?: Bracket
  champion?: string | null
}

const col = () => collection(getFs(), 'events')
const ref = (id: string) => doc(getFs(), 'events', id)

export async function createEvent(e: Omit<NegEvent, 'id' | 'createdBy' | 'createdAt' | 'participants' | 'status'>, me: EventPlayer) {
  controllaBlocco()
  const u = await ensureUser()
  const r = doc(col())
  await setDoc(r, { ...e, createdBy: u.uid, createdAt: Date.now(), participants: { [u.uid]: me }, status: 'open' })
  return r.id
}

/** Eventi in arrivo e quelli finiti da poco (ultimi 3 giorni). */
export function subscribeEvents(cb: (list: NegEvent[]) => void) {
  const q = query(col(), where('startAt', '>=', Date.now() - 3 * 86400000), orderBy('startAt'), limit(30))
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({ ...(d.data() as Omit<NegEvent, 'id'>), id: d.id }))), () => cb([]))
}

export function subscribeEvent(id: string, cb: (e: NegEvent | null) => void) {
  return onSnapshot(ref(id), (s) => cb(s.exists() ? { ...(s.data() as Omit<NegEvent, 'id'>), id: s.id } : null), () => cb(null))
}

export async function joinEvent(id: string, me: EventPlayer) {
  controllaBlocco()
  const u = await ensureUser()
  await runTransaction(getFs(), async (t) => {
    const s = await t.get(ref(id))
    const e = s.data() as NegEvent | undefined
    if (!e) throw new Error('Torneo non trovato')
    if (e.status !== 'open') throw new Error('Le iscrizioni sono chiuse')
    if (Object.keys(e.participants ?? {}).length >= e.maxPlayers && !e.participants?.[u.uid]) throw new Error('Posti esauriti')
    t.update(ref(id), { [`participants.${u.uid}`]: me })
  })
}

export async function leaveEvent(id: string) {
  const u = await ensureUser()
  await updateDoc(ref(id), { [`participants.${u.uid}`]: deleteField() })
}

export const deleteEvent = (id: string) => deleteDoc(ref(id))

/** All'ora di inizio: chiude le iscrizioni e crea il tabellone (una volta sola, chiunque lo faccia). */
export async function startEvent(id: string) {
  await runTransaction(getFs(), async (t) => {
    const s = await t.get(ref(id))
    const e = s.data() as NegEvent | undefined
    if (!e || e.status !== 'open' || Date.now() < e.startAt) return
    const uids = Object.keys(e.participants ?? {})
    if (uids.length < 2) return
    const size = sizeFor(uids.length)
    const bracket = makeBracket(uids, hashString(id))
    const champion = championOf(bracket, size)
    t.update(ref(id), { status: champion ? 'done' : 'running', size, bracket, champion: champion ?? null })
  })
}

/** Lega una stanza a una sfida: se qualcuno l'ha già creata, restituisce quella. */
export async function claimMatchRoom(id: string, key: string, code: string): Promise<string> {
  return runTransaction(getFs(), async (t) => {
    const s = await t.get(ref(id))
    const e = s.data() as NegEvent | undefined
    const existing = e?.bracket?.[key]?.room
    if (existing) return existing
    t.update(ref(id), { [`bracket.${key}.room`]: code })
    return code
  })
}

/** Risultato di una sfida (lo scrive chi ospita la stanza a fine torneo). */
export async function reportEventMatch(id: string, key: string, winner: string, pointsBy?: Record<string, number>) {
  await runTransaction(getFs(), async (t) => {
    const s = await t.get(ref(id))
    const e = s.data() as NegEvent | undefined
    if (!e?.bracket || !e.size || e.bracket[key]?.winner !== undefined) return
    const m = e.bracket[key]
    // punti torneo nell'ordine dei due posti del tabellone
    const scores = pointsBy && m ? [pointsBy[m.a ?? ''] ?? 0, pointsBy[m.b ?? ''] ?? 0] : undefined
    const bracket = report(e.bracket, e.size, key, winner, scores)
    const champion = championOf(bracket, e.size)
    t.update(ref(id), { bracket, ...(champion ? { status: 'done', champion } : {}) })
  })
}
