import type { Engine } from '../core/engine'
import { useSettings } from '../core/settings'
import { opzioniStanza } from '../play/opzioniStanza'
import { ENGINES } from '../play/useMatch'
import { daButtare, inCalma, scordaCalma, useCalme, type Calma } from './calma'
import { serverNow } from './clock'
import { ensureUser, getRtdb } from './firebase'
import { ref, remove, set, update } from 'firebase/database'
import { APP_VERSION } from '../core/appVersion'
import { claimHost, deleteRoom, leaveSeat, subscribeRoom, type Room, type RoomSeat } from './rooms'

/** A che punto è una partita con calma, rifacendo le mosse. null = non è più roba mia */
export function situazione(room: Room, uid: string, ora: number, contata = 0): Calma | null {
  const posto = room.seats.findIndex((s) => s?.uid === uid)
  if (posto < 0 || !inCalma(room)) return null
  const creata = (room as { createdAt?: number }).createdAt ?? ora
  const ultima = room.moves[room.moves.length - 1]?.t ?? (room.status === 'lobby' ? creata : (room.startedAt ?? creata))
  const base = { code: room.code, game: room.game, poteri: !!room.opts?.poteri, con: room.seats.flatMap((s, i) => (s && i !== posto ? [s.name] : [])), ultima }
  if (room.status === 'lobby') {
    const liberi = room.seats.filter((s) => !s).length
    return { ...base, stato: 'attesa', liberi, tocca: !liberi }
  }
  const e = ENGINES[room.game] as Engine<unknown, unknown>
  let s = e.create(room.seed, room.n, opzioniStanza(room))
  for (const { m } of room.moves) {
    // una mossa che non vale si salta, come fa il tavolo
    try { s = e.apply(s, JSON.parse(m)) } catch { /* niente */ }
  }
  if (e.isOver(s)) {
    const voti = (room.rematchVotes ?? {}) as Record<string, unknown>
    const rivincita = room.seats.flatMap((x) => (x?.uid && x.uid !== uid && voti[x.uid] === true ? [x.name] : []))
    return { ...base, stato: 'finita', rivincita, tocca: contata !== room.seed || (rivincita.length > 0 && voti[uid] !== true) }
  }
  const turno = e.current(s), chi = room.seats[turno], scade = ultima + room.tempo! * 1000
  if (turno === posto) return { ...base, stato: 'tua', scade, tocca: true }
  if (chi?.kind === 'bot') return { ...base, stato: 'bot', chi: chi.name, tocca: true }
  const scaduta = ora > scade
  return { ...base, stato: scaduta ? 'scaduta' : 'altri', chi: chi?.name, scade, tocca: scaduta }
}

/** Finché il menu è aperto tiene aggiornato l'elenco. */
export function segueCalme(codici: string[]) {
  let via = false
  const offs: (() => void)[] = []
  const stanze = new Map<string, Room | null>()
  let uid = ''
  const conta = () => {
    if (via || stanze.size < codici.length) return
    const ora = serverNow()
    const lista = [...stanze.values()].flatMap((r) => {
      if (!r) return []
      const c = situazione(r, uid, ora, useSettings.getState().calme[r.code])
      if (!c) return []
      if (daButtare(c, ora)) {
        if (r.host === uid) deleteRoom(r.code).catch(() => {})
        scordaCalma(r.code)
        return []
      }
      return [c]
    })
    useCalme.setState({ lista: lista.sort((a, b) => Number(b.tocca) - Number(a.tocca) || b.ultima - a.ultima) })
  }
  ensureUser()
    .then((u) => {
      if (via) return
      uid = u.uid
      for (const code of codici)
        offs.push(subscribeRoom(code, (r) => {
          stanze.set(code, r)
          if (!r || !r.seats.some((s) => s?.uid === uid)) scordaCalma(code)
          conta()
        }))
    })
    .catch(console.error)
  // le scadenze passano anche se non succede niente
  const t = setInterval(conta, 60_000)
  return () => {
    via = true
    clearInterval(t)
    offs.forEach((o) => o())
  }
}

/** Lascio la partita per sempre: in sala d'attesa libero il posto, a partita iniziata lo prende un bot. Se resto solo la stanza sparisce. */
export async function lasciaCalma(code: string) {
  const { uid } = await ensureUser()
  const room = await new Promise<Room | null>((ok) => {
    const off = subscribeRoom(code, (r) => {
      ok(r)
      setTimeout(() => off())
    })
  })
  scordaCalma(code)
  const i = room?.seats.findIndex((s) => s?.uid === uid) ?? -1
  if (!room || i < 0) return
  const io = room.seats[i]!, erede = room.seats.find((s) => s?.kind === 'human' && s.uid && s.uid !== uid)?.uid
  if (room.status === 'lobby' && room.host !== uid) return leaveSeat(code, i)
  const qui = ref(getRtdb(), `rooms/${code}/presence/${uid}`)
  if (room.host !== uid) {
    // per mettere un bot al mio posto bisogna ospitare, e per ospitare bisogna essere nella stanza
    await set(qui, APP_VERSION)
    await claimHost(code)
  }
  if (!erede) return deleteRoom(code)
  const bot: RoomSeat = { kind: 'bot', name: `${io.name} (bot)`, level: 'medio', ...(io.avatar ? { avatar: io.avatar } : {}), ...(io.picks ? { picks: io.picks } : {}) }
  await remove(qui)
  await update(ref(getRtdb(), `rooms/${code}`), { [`seats/${i}`]: room.status === 'lobby' ? null : bot, host: erede })
}
