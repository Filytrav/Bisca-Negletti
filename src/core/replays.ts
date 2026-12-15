import { create } from 'zustand'
import type { GameId } from './engine'

/**
 * Replay: le ultime partite finite si salvano (seme, regole, giocatori e mosse) su questo dispositivo.
 * Rigiocando le stesse mosse dallo stesso seme si rivede la partita identica, mossa per mossa.
 */
export interface ReplaySeat {
  name: string
  avatar?: string
  bot?: boolean
}
export interface Replay {
  id: string
  at: number
  game: GameId
  seed: number
  opts?: Record<string, unknown>
  seats: ReplaySeat[]
  /** dal punto di vista di chi */
  mySeat: number
  moves: string[]
  /** punteggi finali per squadra/giocatore e vincitori */
  scores: number[]
  winners: number[]
  online?: boolean
}

const KEY = 'bisca-negletti:replays'
const MAX = 15

export function loadReplays(): Replay[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Replay[]
  } catch {
    return []
  }
}

export function saveReplay(r: Replay) {
  try {
    const list = loadReplays().filter((x) => x.id !== r.id)
    localStorage.setItem(KEY, JSON.stringify([r, ...list].slice(0, MAX)))
  } catch {
    /* spazio pieno: pazienza */
  }
}

/** stato del replay in corso: la schermata del replay dà le mosse una alla volta quando il tavolo è fermo */
export const useReplayRun = create<{ active: boolean; busy: boolean; applied: number }>(() => ({ active: false, busy: false, applied: 0 }))
