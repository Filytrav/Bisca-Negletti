import type { GameId } from '../core/engine'

/** L'ultima stanza online in cui eri seduto: in Home compare "Torna al tavolo" se la partita è ancora aperta. */
export interface LastRoom {
  code: string
  game: GameId
  label: string
  at: number
}
const KEY = 'bisca-negletti:last-room'
/** dopo 6 ore non lo proponiamo più */
const MAX_AGE = 6 * 3600_000

export function saveLastRoom(r: LastRoom) {
  try {
    localStorage.setItem(KEY, JSON.stringify(r))
  } catch {
    /* niente spazio o modalità privata: pazienza */
  }
}
export function loadLastRoom(): LastRoom | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as LastRoom | null
    return r && Date.now() - r.at < MAX_AGE ? r : null
  } catch {
    return null
  }
}
export function clearLastRoom(code?: string) {
  try {
    if (!code || loadLastRoom()?.code === code) localStorage.removeItem(KEY)
  } catch {
    /* ignora */
  }
}
