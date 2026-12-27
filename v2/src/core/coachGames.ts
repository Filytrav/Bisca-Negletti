import type { GameId } from './engine'
import type { Replay } from './replays'

/** giochi in cui si sa dire quanto vale ogni mossa */
export const COACH_GAMES = ['briscola', 'scopa', 'tressette', 'dama', 'forza4', 'blackjack', 'settemezzo'] as const satisfies readonly GameId[]
export type CoachGame = (typeof COACH_GAMES)[number]

/** l'allenatore guarda le partite classiche: con i poteri i conti non tornerebbero */
export const canCoach = (r: Pick<Replay, 'game' | 'opts'>) => (COACH_GAMES as readonly GameId[]).includes(r.game) && !r.opts?.poteri
