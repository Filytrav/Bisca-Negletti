import type { MatchConfig } from '../play/useMatch'

/** La partita aperta adesso su questo schermo, con le mosse già giocate: la legge il tasto Segnala. */
export interface LiveMatch {
  cfg: MatchConfig
  moves: unknown[]
}
let live: LiveMatch | null = null
export const setLiveMatch = (m: LiveMatch | null) => {
  live = m
}
export const getLiveMatch = () => live
