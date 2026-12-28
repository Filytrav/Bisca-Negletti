import type { ListBets } from './bets'
import type { GameId } from './engine'
import { giochiAperti, siGioca } from './vetrina'
import type { Moment } from './moments'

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
  /** i colpi migliori della partita (posti della stanza) */
  moments?: Moment[]
}
export interface RoomPlaylist {
  name: string
  seq: ListMatch[]
  /** ordine casuale: rifacendo la serata si rimescola */
  random?: boolean
  idx: number
  phase: 'board' | 'match'
  /** chi gioca il gioco in corso: posti della stanza, -1 = bot aggiunto per arrivare al numero giusto */
  lineup?: number[]
  results?: Record<number, ListResult>
  /** scommesse di chi guarda: le registra l'host */
  bets?: ListBets
}

/** con quanti giocatori si può fare ogni gioco */
export const PLAYERS: Record<GameId, number[]> = {
  briscola: [2, 4],
  scopa: [2, 4],
  tressette: [2, 4],
  settemezzo: [2, 3, 4],
  blackjack: [1, 2, 3, 4, 5, 6],
  tombola: [2, 3, 4, 5, 6],
  dama: [2],
  forza4: [2],
  dadi: [2, 3, 4, 5, 6],
  bugie: [2, 3, 4, 5, 6],
  rubamazzo: [2, 3, 4],
  chiamata: [5],
  navale: [2],
  memory: [2, 3, 4],
  intesa: [4, 5, 6],
}

export const gamesFor = (n: number) => giochiAperti().filter((g) => PLAYERS[g].includes(n))

/** vittorie di ogni posto nella serata e chi è in testa (null = parità) */
export function listStandings(results: (ListResult | null | undefined)[], n: number) {
  const wins = Array.from({ length: n }, () => 0)
  for (const r of results) r?.winners.forEach((w) => (wins[w] += 1))
  const best = Math.max(...wins)
  const leaders = wins.flatMap((w, i) => (w === best && best > 0 ? [i] : []))
  return { wins, leaders }
}

/**
 * Chi gioca il gioco numero idx in una stanza da n: tutti se il gioco va bene in n;
 * se ne servono meno (Dama, Battaglia navale…) si gioca a turno e gli altri guardano;
 * se ne servono di più (Briscola chiamata in 5) si aggiungono dei bot.
 */
export function lineupFor(game: GameId, n: number, idx: number): number[] {
  const ok = PLAYERS[game]
  if (ok.includes(n)) return Array.from({ length: n }, (_, i) => i)
  const fewer = ok.filter((k) => k < n)
  if (fewer.length) {
    const k = Math.max(...fewer)
    // a rotazione: ogni gioco parte da un posto diverso
    const start = (idx * k) % n
    return Array.from({ length: k }, (_, j) => (start + j) % n)
  }
  const k = Math.min(...ok)
  return [...Array.from({ length: n }, (_, i) => i), ...Array.from({ length: k - n }, () => -1)]
}

/** perché un gioco non si può mettere in una serata da n (null = si può) */
export function whyNotInList(game: GameId, n: number, tombola: boolean): string | null {
  // Intesa si gioca parlando: i bot non possono suggerire al posto degli amici
  if (game === 'intesa' && n < 4) return 'serve essere almeno in 4'
  if (!siGioca(game)) return 'adesso non c’è'
  if (game === 'tombola' && !tombola) return 'c’è solo durante la Tombolata'
  return null
}

/** come si gioca un gioco in n: tutti, a turno in k, oppure con k−n bot in più */
export function lineupText(game: GameId, n: number): string | null {
  const ok = PLAYERS[game]
  if (ok.includes(n)) return null
  const fewer = ok.filter((k) => k < n)
  if (fewer.length) return `in ${Math.max(...fewer)} a turno, gli altri guardano`
  const k = Math.min(...ok)
  return `si gioca in ${k}: +${k - n} bot`
}
