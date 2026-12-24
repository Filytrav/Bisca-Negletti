import type { BotLevel } from '../../core/brand'
import type { TMove, TombolaState } from './engine'

/** Nella Tombola il bot sceglie solo quante cartelle comprare; i numeri li estrae Don Fiches. */
export function tombolaBot(s: TombolaState, _level: BotLevel, rand: () => number = Math.random): TMove {
  if (s.phase === 'draw') return { t: 'draw' }
  return { t: 'buy', n: 1 + Math.floor(rand() * 3) }
}
