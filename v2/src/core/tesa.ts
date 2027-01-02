import { cardPoints } from '../games/briscola/engine'
import type { BriscolaState } from '../games/briscola/engine'
import type { ScopaState } from '../games/scopa/engine'
import type { TressetteState } from '../games/tressette/engine'
import type { SetteMezzoState } from '../games/settemezzo/engine'
import type { BlackjackState } from '../games/blackjack/engine'
import type { TombolaState } from '../games/tombola/engine'
import type { DamaState } from '../games/dama/engine'
import type { Forza4State } from '../games/forza4/engine'
import type { DadiState } from '../games/dadi/engine'
import type { BugieState } from '../games/bugie/engine'
import type { RubaState } from '../games/rubamazzo/engine'
import type { ChiamataState } from '../games/chiamata/engine'
import { teamPoints } from '../games/chiamata/engine'
import type { NavaleState } from '../games/navale/engine'
import type { MemoryState } from '../games/memory/engine'
import type { IntesaState } from '../games/intesa/engine'
import type { GameId } from './engine'

/** quanto stacco c'è tra il primo e il secondo */
const stacco = (v: number[]) => {
  const [a, b] = [...v].sort((x, y) => y - x)
  return a - (b ?? -Infinity)
}

/**
 * L'ultimo tratto di una partita punto a punto: la musica si fa più piena (core/music.ts), poi torna normale.
 * Guarda solo cose che al tavolo si sanno già, così la musica non fa la spia.
 */
export const TESA: Record<GameId, (s: never) => boolean> = {
  briscola: (s: BriscolaState) => {
    const p = s.taken.map(cardPoints)
    return !s.deck.length && Math.max(...p) <= 60 && stacco(p) <= 20
  },
  scopa: (s: ScopaState) => Math.max(...s.totals) >= s.target - 4 && stacco(s.totals) <= 2,
  tressette: (s: TressetteState) => Math.max(...s.totals) >= s.target - 6 && stacco(s.totals) <= 4,
  settemezzo: (s: SetteMezzoState) => s.hand >= s.hands - 2 && stacco(s.chips) <= 25,
  blackjack: (s: BlackjackState) => s.hand >= s.hands - 2 && (s.n === 1 ? Math.abs(s.chips[0] - 100) <= 25 : stacco(s.chips) <= 25),
  tombola: (s: TombolaState) => s.phase === 'draw' && s.cards.filter((c) => c.some((x) => x.filter((k) => k && !s.drawn.includes(k)).length <= 2)).length >= 2,
  dama: (s: DamaState) => {
    const forza = [1, -1].map((v) => s.board.reduce((t, x) => t + (Math.sign(x) === v ? (Math.abs(x) > 1 ? 2 : 1) : 0), 0))
    return s.board.filter(Boolean).length <= 8 && stacco(forza) <= 1
  },
  forza4: (s: Forza4State) => s.board.filter(Boolean).length >= 26,
  dadi: (s: DadiState) => {
    const vivi = s.count.filter((x) => x > 0)
    return vivi.length === 2 && vivi[0] + vivi[1] <= 5 && stacco(vivi) <= 1
  },
  bugie: (s: BugieState) => {
    const vivi = s.lives.filter((x) => x > 0)
    return vivi.length === 2 && vivi.every((x) => x === 1)
  },
  rubamazzo: (s: RubaState) => !s.deck.length && stacco(s.piles.map((p) => p.length)) <= 5,
  // finché non si sa chi è il socio non si può dire chi è avanti
  chiamata: (s: ChiamataState) => s.phase === 'play' && s.revealed && s.tricks >= 5 && Math.max(...teamPoints(s)) <= 60 && stacco(teamPoints(s)) <= 24,
  navale: (s: NavaleState) => {
    if (s.phase !== 'battle') return false
    // quanto manca a ognuno: si conta da quello che ha colpito lui
    const manca = s.ships.map((n, p) => (n ?? []).flat().length - s.shots[1 - p].filter((x) => x.hit).length)
    return Math.max(...manca) <= 6 && stacco(manca) <= 2
  },
  memory: (s: MemoryState) => {
    const coppie = s.taken.filter((x) => x === null).length / 2
    return s.n > 1 && coppie <= 5 && stacco(s.scores) <= Math.min(2, coppie)
  },
  intesa: (s: IntesaState) => !s.coop && s.manches.length > (s.manchePerSquadra - 1) * 2 && stacco(s.scores) <= 2,
}

export const eTesa = (game: GameId, s: unknown) => {
  try {
    return TESA[game](s as never)
  } catch {
    return false
  }
}
