export type GameId = 'briscola' | 'scopa' | 'tressette' | 'settemezzo' | 'blackjack' | 'tombola' | 'dama' | 'forza4' | 'dadi' | 'bugie' | 'rubamazzo' | 'chiamata' | 'navale' | 'memory' | 'intesa'

export const GAME_IDS: GameId[] = ['briscola', 'scopa', 'tressette', 'settemezzo', 'blackjack', 'tombola', 'dama', 'forza4', 'dadi', 'bugie', 'rubamazzo', 'chiamata', 'navale', 'memory', 'intesa']

/** Sette e mezzo si gioca ognuno per sé; gli altri giochi di carte in 4 sono a coppie. */
/** giochi in cui ognuno gioca per sé, anche in 4 o più */
export const SOLO_GAMES: GameId[] = ['settemezzo', 'blackjack', 'tombola', 'dadi', 'bugie', 'rubamazzo', 'chiamata', 'memory']
/** giochi a squadre fisse decise dal motore (non entrano nelle scalette da 2 o 3) */
export const TEAM_GAMES: GameId[] = ['intesa']
export const teamOfIn = (game: GameId, player: number, numPlayers: number) =>
  TEAM_GAMES.includes(game) ? (numPlayers <= 3 ? 0 : player % 2) : SOLO_GAMES.includes(game) ? player : teamOf(player, numPlayers)

export interface GameResult {
  /** punteggio per squadra (2 giocatori: squadra = giocatore; 4 giocatori: squadra = indice % 2) */
  teamScores: number[]
  /** squadre vincitrici; vuoto = pareggio */
  winners: number[]
}

/** Interfaccia comune: motori puri, senza UI, usati da bot, partite locali e online. */
export interface Engine<S, M> {
  id: GameId
  create(seed: number, numPlayers: number, opts?: Record<string, unknown>): S
  current(s: S): number
  legalMoves(s: S): M[]
  apply(s: S, m: M): S
  isOver(s: S): boolean
  result(s: S): GameResult
  /** vista della partita dal punto di vista di un giocatore (carte altrui nascoste) — per i bot */
  numPlayers(s: S): number
}

export const teamOf = (player: number, numPlayers: number) => (numPlayers === 4 ? player % 2 : player)
