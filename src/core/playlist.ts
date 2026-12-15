import { GAME_IDS, type GameId } from './engine'

/**
 * Serata: una lista di partite da giocare una dopo l'altra nella stessa stanza online.
 * Niente punti torneo né coppe: alla fine si vede solo chi ha vinto più giochi.
 */
export interface ListMatch {
  game: GameId
  opts: Record<string, unknown>
}
export interface ListResult {
  /** posti dei vincitori (in coppia sono due) */
  winners: number[]
  /** punteggio di ogni posto */
  scores: number[]
}
export interface RoomPlaylist {
  name: string
  seq: ListMatch[]
  idx: number
  phase: 'board' | 'match'
  results?: Record<number, ListResult>
}

/** con quanti giocatori si può fare ogni gioco */
export const PLAYERS: Record<GameId, number[]> = {
  briscola: [2, 4],
  scopa: [2, 4],
  tressette: [2, 4],
  settemezzo: [2, 3, 4],
  dama: [2],
  forza4: [2],
  dadi: [2, 3, 4, 5, 6],
  bugie: [2, 3, 4, 5, 6],
  rubamazzo: [2, 3, 4],
  chiamata: [5],
  navale: [2],
  memory: [2, 3, 4],
}

export const gamesFor = (n: number) => GAME_IDS.filter((g) => PLAYERS[g].includes(n))

/** vittorie di ogni posto nella serata e chi è in testa (null = parità) */
export function listStandings(results: (ListResult | null | undefined)[], n: number) {
  const wins = Array.from({ length: n }, () => 0)
  for (const r of results) r?.winners.forEach((w) => (wins[w] += 1))
  const best = Math.max(...wins)
  const leaders = wins.flatMap((w, i) => (w === best && best > 0 ? [i] : []))
  return { wins, leaders }
}
