import type { GameId, GameResult } from './engine'
import { createRng, shuffle } from './rng'

import { GAME_IDS, teamOfIn } from './engine'
import { PLAYERS } from './playlist'
import { acceso, siGioca } from './vetrina'

/**
 * Giochi del torneo uno contro uno: tutti quelli che si giocano in due.
 * Fuori solo i giochi che richiedono più giocatori (Briscola chiamata, sempre in 5).
 * Quando si aggiunge un gioco, TypeScript obbliga a dargli opzioni e bonus qui sotto
 * (oppure ad aggiungerlo a NOT_IN_TOUR), così il torneo resta sempre aggiornato.
 */
export const NOT_IN_TOUR = ['chiamata', 'intesa', 'blackjack', 'tombola'] as const
export type TourGame = Exclude<GameId, (typeof NOT_IN_TOUR)[number]>
export const isTourGame = (g: GameId): g is TourGame => !(NOT_IN_TOUR as readonly string[]).includes(g)
export const TOUR_GAMES = GAME_IDS.filter(isTourGame)

/** opzioni delle singole partite: versioni "da torneo", più corte */
export const TOUR_OPTS: Record<TourGame, Record<string, unknown>> = {
  briscola: { segnali: 0, poteri: 0 },
  scopa: { target: 11, variant: 'classica', poteri: 0 },
  tressette: { target: 11 },
  settemezzo: { giri: 2 },
  dama: { poteri: 0 },
  forza4: { poteri: 0 },
  dadi: { poteri: 0 },
  bugie: {},
  rubamazzo: {},
  navale: { poteri: 0 },
  memory: { pairs: 8, poteri: 0 },
}

export interface TourMatch {
  game: TourGame
  opts: Record<string, unknown>
}

export interface TourResult {
  /** posti dei vincitori (in coppia sono due); vuoto = pareggio */
  winners: number[]
  /** punteggio di ogni posto */
  scores: number[]
  bonus: boolean
}

/**
 * Voci della scaletta: ogni gioco, più la versione coi poteri dove esiste ("briscola+p").
 * Così nello stesso torneo ci stanno una Briscola normale e una coi poteri.
 */
export const POWER_TOUR = ['briscola', 'scopa', 'dama', 'forza4', 'dadi', 'navale', 'memory'] as const satisfies readonly TourGame[]
export type TourKey = TourGame | `${(typeof POWER_TOUR)[number]}+p`
export const hasPowers = (g: GameId): g is (typeof POWER_TOUR)[number] => (POWER_TOUR as readonly string[]).includes(g)
export const TOUR_KEYS: TourKey[] = TOUR_GAMES.flatMap((g): TourKey[] => (hasPowers(g) ? [g, `${g}+p`] : [g]))
export const gameOfKey = (k: TourKey) => k.split('+')[0] as TourGame
export const isPowerKey = (k: TourKey) => k.endsWith('+p')
export type TourOpts = Partial<Record<TourKey, Record<string, unknown>>>
/** regole di una voce: base da torneo, scelte dell'utente e poteri sì/no secondo la voce */
export const optsOfKey = (k: TourKey, opts?: TourOpts): Record<string, unknown> => ({ ...TOUR_OPTS[gameOfKey(k)], ...(opts?.[k] ?? {}), ...(hasPowers(gameOfKey(k)) ? { poteri: isPowerKey(k) ? 1 : 0 } : {}) })

export type TourCounts = Record<TourKey, number>
export const totalMatches = (c: TourCounts) => TOUR_KEYS.reduce((t, k) => t + c[k], 0)

/** conteggi a zero per tutti i giochi, più quelli indicati */
export const tourCounts = (c: Partial<TourCounts> = {}): TourCounts => Object.fromEntries(TOUR_KEYS.map((k) => [k, c[k] ?? 0])) as TourCounts

export const PRESETS: { id: string; name: string; text: string; counts: TourCounts }[] = [
  { id: 'classica', name: 'Classica', text: 'Briscola, Scopa e Tressette', counts: tourCounts({ briscola: 1, scopa: 1, tressette: 1 }) },
  { id: 'bar', name: 'Tutto il bar', text: 'Due Briscole e un po’ di tutto', counts: tourCounts({ briscola: 2, scopa: 1, tressette: 1, dama: 1, forza4: 1, dadi: 1 }) },
  { id: 'giochi', name: 'Sala giochi', text: 'Forza 4, Battaglia navale, Memory e Dadi', counts: tourCounts({ forza4: 1, navale: 1, memory: 1, dadi: 1 }) },
  { id: 'lampo', name: 'Lampo', text: 'Tre Briscole veloci', counts: tourCounts({ briscola: 3 }) },
  { id: 'tavolata', name: 'Tavolata', text: 'Sette e mezzo, Dadi, Rubamazzo e Memory: va bene da 2 a 4', counts: tourCounts({ settemezzo: 1, dadi: 1, rubamazzo: 1, memory: 1 }) },
]

/** Il torneo si fa da 2 a 4: in più di due entrano solo i giochi che si giocano tutti insieme in quel numero. */
export const TOUR_SIZES = [2, 3, 4] as const
export const tourGamesFor = (n: number) => TOUR_GAMES.filter((g) => siGioca(g) && PLAYERS[g].includes(n))
/** le voci tra cui scegliere adesso: senza quelle tolte dal bancone */
export const tourKeysFor = (n: number) => TOUR_KEYS.filter((k) => tourGamesFor(n).includes(gameOfKey(k)) && (acceso('poteri') || !isPowerKey(k)))
/** il preset va bene per n giocatori? */
export const presetFits = (p: { counts: TourCounts }, n: number) => TOUR_KEYS.every((k) => !p.counts[k] || tourGamesFor(n).includes(gameOfKey(k)))

/** la scaletta con cui si parte: la prima pronta che va bene, o un gioco a caso tra quelli che ci sono */
export const primaScaletta = (n: number) => PRESETS.find((p) => presetFits(p, n))?.counts ?? tourCounts(Object.fromEntries(tourKeysFor(n).slice(0, 1).map((k) => [k, 1])))

export function buildSequence(counts: TourCounts, shuffled: boolean, seed: number, opts?: TourOpts): TourMatch[] {
  const list = TOUR_KEYS.flatMap((k) => Array.from({ length: counts[k] }, () => ({ game: gameOfKey(k), opts: optsOfKey(k, opts) })))
  return shuffled ? shuffle(list, createRng(seed ^ 0x70)) : list
}

/** Rivincita: le stesse partite con le stesse regole (poteri compresi); se l'ordine era a sorpresa si rimescola. */
export function rematchSequence(seq: TourMatch[], seed: number): TourMatch[] {
  const ordered = seq.every((m, i) => !i || TOUR_GAMES.indexOf(seq[i - 1].game) <= TOUR_GAMES.indexOf(m.game))
  return ordered ? seq : shuffle(seq, createRng(seed ^ 0x70))
}

/** Vittoria schiacciante: +1 punto torneo. */
export function isCrushing(game: GameId, r: GameResult): boolean {
  if (r.winners.length !== 1) return false
  const w = r.winners[0]
  const win = r.teamScores[w]
  // con più avversari conta il migliore di loro
  const lose = Math.max(...r.teamScores.filter((_, i) => i !== w))
  if (game === 'briscola') return win >= 91
  if (game === 'scopa') return lose <= 2
  if (game === 'tressette') return lose <= 3
  if (game === 'dama') return win >= 8
  if (game === 'forza4') return win >= 12
  if (game === 'rubamazzo') return lose <= 8
  if (game === 'navale') return lose <= 8
  if (game === 'settemezzo') return win >= 150
  if (game === 'dadi') return win >= 3
  if (game === 'bugie') return win >= 3
  // Memory: almeno tre quarti delle coppie (6 su 8, 9 su 12, 14 su 18)
  if (game === 'memory') return win >= Math.ceil(r.teamScores.reduce((a, b) => a + b, 0) * 0.75)
  return false
}

export const BONUS_TEXT: Record<TourGame, string> = {
  briscola: 'almeno 91 punti',
  scopa: 'avversario fermo a 2 o meno',
  tressette: 'avversario fermo a 3 o meno',
  dama: 'almeno 8 pezzi rimasti',
  forza4: 'quaterna entro 9 gettoni',
  rubamazzo: 'avversario con 8 carte o meno',
  navale: 'avversario a 8 colpi o meno',
  settemezzo: 'almeno 150 fiches',
  dadi: 'vinci con 3 dadi o più',
  bugie: 'vinci senza perdere gettoni',
  memory: 'almeno 3/4 delle coppie (6 su 8)',
}

/** Risultato della partita per posto (n giocatori): in coppia vincono tutti e due i compagni. */
export function toResult(game: GameId, r: GameResult, n = 2): TourResult {
  const team = (i: number) => teamOfIn(game, i, n)
  return {
    winners: Array.from({ length: n }, (_, i) => i).filter((i) => r.winners.includes(team(i))),
    scores: Array.from({ length: n }, (_, i) => r.teamScores[team(i)] ?? 0),
    bonus: isCrushing(game, r),
  }
}

/** Risultati salvati con la versione a due (campo winner): si leggono ancora. */
export function normalizeResult(r: unknown): TourResult | null {
  if (!r || typeof r !== 'object') return null
  const o = r as { winner?: number | null; winners?: number[]; scores?: number[]; bonus?: boolean }
  const winners = Array.isArray(o.winners) ? o.winners : o.winner === null || o.winner === undefined ? [] : [o.winner]
  return { winners, scores: o.scores ?? [], bonus: !!o.bonus }
}

const isDraw = (r: TourResult, n: number) => r.winners.length === 0 || r.winners.length >= n

/** Vittoria 3 (+1 bonus), pareggio 1, sconfitta 0. */
export const matchPoints = (r: TourResult, seat: number, n = 2) => (isDraw(r, n) ? 1 : r.winners.includes(seat) ? 3 + (r.bonus ? 1 : 0) : 0)

/** Punti torneo della squadra/giocatore che guarda, direttamente dal risultato del gioco. */
export function teamPoints(game: GameId, r: GameResult, team: number) {
  if (!r.winners.length || r.winners.length >= r.teamScores.length) return 1
  return r.winners.includes(team) ? 3 + (isCrushing(game, r) ? 1 : 0) : 0
}

export interface Standing {
  points: number[]
  wins: number[]
  /** chi è in testa (null = pari anche agli spareggi) */
  leader: number | null
  /** posti dal primo all'ultimo */
  ranking: number[]
  /** chi vince il torneo: di solito uno, due se compagni di coppia appaiati; vuoto se sono pari tutti */
  champions: number[]
}

export function standings(results: (TourResult | null | undefined)[], n = 2): Standing {
  const points = Array.from({ length: n }, () => 0)
  const wins = Array.from({ length: n }, () => 0)
  /** ultima partita vinta da ciascuno (spareggio finale) */
  const lastWin = Array.from({ length: n }, () => -1)
  results.forEach((r, k) => {
    if (!r) return
    for (let s = 0; s < n; s++) points[s] += matchPoints(r, s, n)
    if (!isDraw(r, n)) for (const w of r.winners) if (w < n) { wins[w]++; lastWin[w] = k }
  })
  const cmp = (a: number, b: number) => points[b] - points[a] || wins[b] - wins[a] || lastWin[b] - lastWin[a]
  const ranking = Array.from({ length: n }, (_, i) => i).sort((a, b) => cmp(a, b) || a - b)
  const leader = ranking.length > 1 && cmp(ranking[0], ranking[1]) === 0 ? null : ranking[0]
  const tied = ranking.filter((s) => cmp(s, ranking[0]) === 0)
  return { points, wins, leader, ranking, champions: tied.length >= n ? [] : tied }
}
