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
  /** regole dei poteri con cui è stata giocata (2 = dalla v73, 3 = v99, 4 = v100, 5 = dalla v105, 6 = v124); assente = costi di prima */
  rules?: number
}

/** versione delle regole di oggi: costi e limiti dei poteri, primo gettone di Forza 4, mani di Carte bugiarde */
export const RULES = 6
/** partite nate prima dei costi di oggi: si rigiocano coi costi di allora (se sono già segnati non si toccano) */
export const withRules = <T extends { opts?: Record<string, unknown> }>(x: T, rules?: number): T => {
  if (x.opts?.costi || (rules && rules >= RULES)) return x
  // la 6 cambia solo le mani di Carte bugiarde: costi e limiti dei poteri sono quelli della 5
  const old = rules === 5 ? { maniLibere: 1 } : { costi: rules && rules >= 2 ? rules : 1 }
  return { ...x, opts: { ...(x.opts ?? {}), ...old } }
}

const KEY = 'bisca-negletti:replays'
const MAX = 15

export function loadReplays(): Replay[] {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as Replay[]).map((r) => withRules(r, r.rules))
  } catch {
    return []
  }
}

export function saveReplay(r: Replay) {
  try {
    const list = loadReplays().filter((x) => x.id !== r.id)
    // i replay vecchi, riletti, hanno già i loro costi nelle regole: da qui in poi valgono come nuovi
    localStorage.setItem(KEY, JSON.stringify([{ ...r, rules: RULES }, ...list.map((x) => ({ ...x, rules: RULES }))].slice(0, MAX)))
  } catch {
    /* spazio pieno: pazienza */
  }
}

/** stato del replay in corso: la schermata del replay dà le mosse una alla volta quando il tavolo è fermo */
export const useReplayRun = create<{ active: boolean; busy: boolean; applied: number }>(() => ({ active: false, busy: false, applied: 0 }))
