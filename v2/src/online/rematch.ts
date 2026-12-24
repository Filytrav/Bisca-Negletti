import type { GameId } from '../core/engine'
import { gamesFor } from '../core/playlist'
import { POWER_GAMES } from '../core/powers'
import type { Room } from './rooms'

/**
 * Rivincita: chi c'è, chi manca e quando si può partire lo stesso con un bot al suo posto.
 * Chi se n'è andato ma ha ancora il gioco aperto riceve un avviso e ha 30 secondi per tornare;
 * chi ha chiuso il gioco non si aspetta.
 */
export const REMATCH_WAIT_MS = 30_000

export interface RematchSeat {
  seat: number
  uid: string
  name: string
  avatar?: string
  /** ha detto sì ed è nella stanza */
  ok: boolean
  /** è nella stanza */
  here: boolean
  /** ha il gioco aperto, anche se altrove */
  open: boolean
}
export interface RematchState {
  list: RematchSeat[]
  missing: RematchSeat[]
  /** qualcuno ha chiesto la rivincita */
  asked: boolean
  allReady: boolean
  /** si può partire senza aspettare oltre */
  canForce: boolean
  /** chi ha il tasto per partire: l'host se ha detto sì, altrimenti il primo che l'ha detto */
  starter: string | null
  /** secondi che mancano al tasto */
  left: number
}

type RoomBits = Pick<Room, 'seats' | 'presence' | 'host'> & { rematchVotes?: Record<string, unknown> }

/** online: chi ha il gioco aperto (null = non lo so ancora, quindi si aspetta) */
export function rematchState(room: RoomBits, online: Record<string, unknown> | null, askedAt: number | null, now: number): RematchState {
  const votes = room.rematchVotes ?? {}
  const list = room.seats.flatMap((s, seat): RematchSeat[] => {
    const uid = s?.kind === 'human' ? s.uid : s?.was
    if (!s || !uid) return []
    const here = !!room.presence[uid]
    const open = here || !online || !!online[uid]
    // un bot tiene il posto di chi non può più rispondere: gioca lui, senza aspettare
    if (s.kind === 'bot' && (here || !open || !online)) return []
    return [{ seat, uid, name: s.kind === 'bot' ? (s.wasName ?? s.name) : s.name, ...(s.avatar ? { avatar: s.avatar } : {}), ok: s.kind === 'human' && here && votes[uid] === true, here, open }]
  })
  const missing = list.filter((x) => !x.ok)
  const ready = list.filter((x) => x.ok)
  const asked = ready.length > 0
  const waited = asked && askedAt !== null ? now - askedAt : 0
  const starter = ready.find((x) => x.uid === room.host)?.uid ?? ready[0]?.uid ?? null
  return {
    list,
    missing,
    asked,
    allReady: asked && !missing.length,
    canForce: asked && missing.length > 0 && (waited >= REMATCH_WAIT_MS || missing.every((x) => !x.open)),
    starter,
    left: Math.max(0, Math.ceil((REMATCH_WAIT_MS - waited) / 1000)),
  }
}

/** giochi tra cui cambiare con le stesse persone (Intesa ha le sue squadre e la sua stanza) */
export function swapGames(n: number, tombola: boolean): GameId[] {
  return gamesFor(n).filter((g) => g !== 'intesa' && (g !== 'tombola' || tombola))
}
/** nella Sala dei poteri si resta coi poteri, se il gioco nuovo li ha */
export const keepPowers = (opts: Record<string, unknown> | undefined, game: GameId, n: number) => !!opts?.poteri && n === 2 && POWER_GAMES.includes(game)

/* partite già contate su questo dispositivo: chi riapre la stanza a partita finita non la rivede e non la riconta */
const KEY = 'bisca-negletti:partite-contate'
const load = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}
export const wasCounted = (code: string, seed: number) => load().includes(`${code}:${seed}`)
export function markCounted(code: string, seed: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify([`${code}:${seed}`, ...load()].slice(0, 30)))
  } catch {
    /* spazio pieno: pazienza */
  }
}
