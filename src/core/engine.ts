export type GameId = 'briscola' | 'scopa' | 'tressette' | 'settemezzo' | 'dama' | 'forza4' | 'dadi' | 'bugie' | 'rubamazzo' | 'chiamata' | 'navale' | 'memory'

export const GAME_IDS: GameId[] = ['briscola', 'scopa', 'tressette', 'settemezzo', 'dama', 'forza4', 'dadi', 'bugie', 'rubamazzo', 'chiamata', 'navale', 'memory']

/** Sette e mezzo si gioca ognuno per sé; gli altri giochi di carte in 4 sono a coppie. */
/** giochi in cui ognuno gioca per sé, anche in 4 o più */
export const SOLO_GAMES: GameId[] = ['settemezzo', 'dadi', 'bugie', 'rubamazzo', 'chiamata', 'memory']
export const teamOfIn = (game: GameId, player: number, numPlayers: number) => (SOLO_GAMES.includes(game) ? player : teamOf(player, numPlayers))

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
