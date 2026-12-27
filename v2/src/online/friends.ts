import { BRAND } from '../tema'
import { onDisconnect, onValue, push, ref, remove, serverTimestamp, set, update } from 'firebase/database'
import type { GameId } from '../core/engine'
import { myAvatarId, useSettings, type Friend } from '../core/settings'
import { ensureUser, getRtdb as getDb } from './firebase'
import { serverNow } from './clock'

/**
 * Amici e inviti.
 * - online/{uid}: chi ha l'app aperta (si cancella da solo quando chiude) e in che stanza è
 * - invites/{uid}/{id}: inviti ricevuti; li legge solo il destinatario
 */
export interface OnlineInfo {
  name: string
  avatar?: string
  at: number
  room?: string | null
  game?: GameId | null
}
export interface Invite {
  id: string
  from: string
  name: string
  avatar?: string
  code: string
  /** niente: il gioco si sceglie dentro la stanza */
  game?: GameId | null
  label: string
  at: number
  /** non è un invito nuovo: richiama chi era al tavolo (seme della partita finita) */
  rematch?: number
}

export function addFriend(f: Friend) {
  const s = useSettings.getState()
  if (s.friends.some((x) => x.uid === f.uid)) return
  s.set({ friends: [...s.friends, f] })
}
export function removeFriend(uid: string) {
  const s = useSettings.getState()
  s.set({ friends: s.friends.filter((x) => x.uid !== uid) })
}

let started = false
/** Mi segna online finché l'app è aperta. Va chiamata una volta all'avvio. */
export async function startOnline() {
  if (started) return
  started = true
  const u = await ensureUser().catch((e) => {
    started = false
    throw e
  })
  const r = ref(getDb(), `online/${u.uid}`)
  const write = () => {
    const se = useSettings.getState()
    return set(r, { name: se.nickname || BRAND.uno, avatar: myAvatarId(se), at: serverTimestamp() })
  }
  // quando cade la connessione il server toglie il segno; al ritorno lo rimettiamo
  onValue(ref(getDb(), '.info/connected'), (snap) => {
    if (snap.val() !== true) return
    onDisconnect(r).remove().then(write).catch(() => {})
  })
}

/** In che stanza sono (o null): gli amici vedono "sta giocando a…" */
export async function setOnlineRoom(code: string | null, game: GameId | null) {
  const u = await ensureUser()
  await update(ref(getDb(), `online/${u.uid}`), { room: code, game })
}

export function subscribeOnline(uids: string[], cb: (on: Record<string, OnlineInfo>) => void) {
  const state: Record<string, OnlineInfo> = {}
  const offs = uids.map((uid) =>
    onValue(
      ref(getDb(), `online/${uid}`),
      (snap) => {
        if (snap.exists()) state[uid] = snap.val() as OnlineInfo
        else delete state[uid]
        cb({ ...state })
      },
      () => {},
    ),
  )
  return () => offs.forEach((o) => o())
}

export async function sendInvite(to: string, inv: Omit<Invite, 'id' | 'from' | 'at' | 'name' | 'avatar'>) {
  const u = await ensureUser()
  const se = useSettings.getState()
  await push(ref(getDb(), `invites/${to}`), { ...inv, from: u.uid, name: se.nickname || BRAND.uno, avatar: myAvatarId(se), at: serverTimestamp() })
}

export function subscribeInvites(uid: string, cb: (list: Invite[]) => void) {
  return onValue(
    ref(getDb(), `invites/${uid}`),
    (snap) => {
      const v = (snap.val() ?? {}) as Record<string, Omit<Invite, 'id'> & { persa?: boolean }>
      // inviti più vecchi di 30 minuti non valgono più
      const now = serverNow()
      cb(Object.entries(v).filter(([, x]) => !x.persa).map(([id, x]) => ({ ...x, id })).filter((x) => now - (x.at ?? now) < 30 * 60_000).sort((a, b) => b.at - a.at))
    },
    () => cb([]),
  )
}

export async function dropInvite(id: string) {
  const u = await ensureUser()
  await remove(ref(getDb(), `invites/${u.uid}/${id}`))
}
