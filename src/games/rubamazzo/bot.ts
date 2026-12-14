import type { BotLevel } from '../../core/brand'
import { rankOf, type CardId } from '../../core/cards'
import { rubamazzo, type RubaMove, type RubaState } from './engine'

/** valore di una mossa: carte guadagnate, carte tolte agli altri, rischio di farsi rubare dopo */
function score(s: RubaState, m: RubaMove, level: BotLevel): number {
  const me = s.turn
  let v = 0
  if (m.take.kind === 'steal') v += s.piles[m.take.from].length * 1.6 + 1
  else if (m.take.kind === 'table') v += s.table.filter((c) => rankOf(c) === rankOf(m.card)).length + 1
  else v -= 0.5 + (level === 'difficile' ? s.table.length * 0.05 : 0)
  if (level === 'facile') return v
  // se prendo, la mia carta in cima diventa m.card: quante carte di quel valore possono ancora uscire?
  const myPile = s.piles[me].length + (m.take.kind === 'steal' ? s.piles[m.take.from].length + 1 : m.take.kind === 'table' ? 2 : 0)
  if (m.take.kind !== 'none') {
    const r = rankOf(m.card)
    const visible = [...s.seen, ...s.hands[me]].filter((c: CardId) => rankOf(c) === r).length
    const left = Math.max(0, 4 - visible)
    v -= (left / 4) * myPile * (level === 'difficile' ? 0.45 : 0.25)
  } else {
    // lasciare in tavola una carta che un altro potrebbe prendere
    v -= 0.3
  }
  return v
}

export function rubamazzoBot(s: RubaState, level: BotLevel, rand: () => number = Math.random): RubaMove {
  const moves = rubamazzo.legalMoves(s)
  if (level === 'facile' && rand() < 0.35) return moves[Math.floor(rand() * moves.length)]
  let best = moves[0]
  let bv = -Infinity
  for (const m of moves) {
    const v = score(s, m, level) + rand() * 0.01
    if (v > bv) {
      bv = v
      best = m
    }
  }
  return best
}
