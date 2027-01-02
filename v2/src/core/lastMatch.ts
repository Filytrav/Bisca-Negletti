import type { GameId } from './engine'
import type { MatchConfig } from '../play/useMatch'

/** L'ultima partita giocata, per il tasto "Rigioca" in Home: stesse regole e stessi avversari. */
export type LastMatch =
  | { online?: false; cfg: Pick<MatchConfig, 'game' | 'seats' | 'opts' | 'mode' | 'mySeat'> }
  | { online: true; game: GameId; n: number; opts: Record<string, unknown> }

const KEY = 'bisca-negletti:ultima-partita'

export function saveLast(m: LastMatch) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m))
  } catch {
    /* spazio pieno: pazienza */
  }
}
export function loadLast(): LastMatch | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as LastMatch) : null
  } catch {
    return null
  }
}

/** opzioni da non ripetere (sfida del giorno, partita guidata, stato del torneo, sfida di un amico) */
export function cleanOpts(opts: Record<string, unknown> = {}) {
  const { daily: _d, guida: _g, first: _f, picks: _p, costi: _c, maniLibere: _m, batti: _b, ...rest } = opts
  return rest
}
