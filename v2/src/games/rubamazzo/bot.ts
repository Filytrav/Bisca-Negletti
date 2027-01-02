import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { fullDeck, rankOf, type CardId } from '../../core/cards'
import { shuffle } from '../../core/rng'
import { pickByStyle } from '../style'
import { rubamazzo, type RubaMove, type RubaState } from './engine'

/** valore di una mossa: carte guadagnate, carte tolte agli altri, rischio di farsi rubare dopo */
function score(s: RubaState, m: RubaMove, level: BotLevel): number {
  const me = s.turn
  let v = 0
  if (m.take.kind === 'steal') v += s.piles[m.take.from].length * 1.6 + 1
  else if (m.take.kind === 'table') v += s.table.filter((c) => rankOf(c) === rankOf(m.card)).length + 1
  else v -= 0.5
  if (level === 'facile') return v
  // se prendo, la mia carta in cima diventa m.card: quante carte di quel valore possono ancora uscire?
  const myPile = s.piles[me].length + (m.take.kind === 'steal' ? s.piles[m.take.from].length + 1 : m.take.kind === 'table' ? 2 : 0)
  if (m.take.kind !== 'none') {
    const r = rankOf(m.card)
    const visible = [...s.seen, ...s.hands[me]].filter((c: CardId) => rankOf(c) === r).length
    const left = Math.max(0, 4 - visible)
    v -= (left / 4) * myPile * 0.25
  } else {
    // lasciare in tavola una carta che un altro potrebbe prendere
    v -= 0.3
  }
  return v
}

/** prudente: mazzo piccolo e al sicuro. Spericolato: ruba appena può, e pensa dopo. */
function moodScore(s: RubaState, m: RubaMove, mood: BotMood): number {
  if (mood === 'spericolato') return m.take.kind === 'steal' ? 4 : m.take.kind === 'table' ? 1 : 0
  if (m.take.kind === 'none') return 0
  const r = rankOf(m.card)
  const visible = [...s.seen, ...s.hands[s.turn]].filter((c: CardId) => rankOf(c) === r).length
  return (-Math.max(0, 4 - visible) / 4) * (s.piles[s.turn].length + 2) * 0.5
}

/** il difficile prova ogni mossa in tanti finali possibili: le carte che non ha visto si rimescolano, gli altri giocano da medio */
function monteCarlo(s: RubaState, moves: RubaMove[], rand: () => number, mood?: BotMood, samples = 60): RubaMove {
  const me = s.turn
  const gone = new Set<CardId>([...s.seen, ...s.hands[me]])
  const hidden = fullDeck().filter((c) => !gone.has(c))
  const totals = moves.map(() => 0)
  for (let i = 0; i < samples; i++) {
    const pool = shuffle(hidden, rand)
    const hands = s.hands.map((h, p) => (p === me ? h : pool.splice(0, h.length)))
    moves.forEach((m, k) => {
      let w = rubamazzo.apply({ ...s, hands, deck: pool }, m)
      while (!w.over) w = rubamazzo.apply(w, rubamazzoBot(w, 'medio', rand))
      const others = Math.max(...w.piles.map((p, q) => (q === me ? 0 : p.length)))
      const diff = w.piles[me].length - others
      // conta soprattutto vincere, poi di quanto
      totals[k] += (diff > 0 ? 1 : diff === 0 ? 0.5 : 0) + diff / 200
    })
  }
  // il carattere sceglie solo tra mosse che valgono quasi uguale
  const like = (m: RubaMove) => (mood ? moodScore(s, m, mood) * 0.02 : 0)
  const value = moves.map((m, k) => totals[k] / samples + like(m))
  return moves[value.indexOf(Math.max(...value))]
}

export function rubamazzoBot(s: RubaState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): RubaMove {
  const moves = rubamazzo.legalMoves(s)
  if (level === 'facile' && rand() < 0.35) return mood ? pickByStyle(moves, (m) => moodScore(s, m, mood), rand) : moves[Math.floor(rand() * moves.length)]
  if (level === 'difficile') return moves.length === 1 ? moves[0] : monteCarlo(s, moves, rand, mood)
  let best = moves[0]
  let bv = -Infinity
  for (const m of moves) {
    const v = score(s, m, level) + rand() * 0.01 + (mood ? moodScore(s, m, mood) * MOOD_WEIGHT[level] : 0)
    if (v > bv) {
      bv = v
      best = m
    }
  }
  return best
}
