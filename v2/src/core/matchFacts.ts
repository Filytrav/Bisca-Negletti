import { teamOf, type Engine, type GameId } from './engine'
import { scopa, type ScopaState } from '../games/scopa/engine'
import { tressette, type TressetteState } from '../games/tressette/engine'
import { settemezzo, type SetteMezzoState } from '../games/settemezzo/engine'
import { blackjack, type BlackjackState } from '../games/blackjack/engine'
import { dama, type DamaState } from '../games/dama/engine'
import { dadi, matches, type DadiState } from '../games/dadi/engine'
import { bugie, isTruthful, type BugieState } from '../games/bugie/engine'
import { rubamazzo, type RubaState } from '../games/rubamazzo/engine'
import { navale, type NavaleState } from '../games/navale/engine'
import { memory, type MemoryState } from '../games/memory/engine'

/**
 * Conteggi di tutta la partita per medaglie, trofei e sfide, rifatti dalle mosse giocate.
 * Così valgono tutte le smazzate (non solo l'ultima) e anche le partite riprese con "Riprendi"
 * o dopo aver ricaricato la pagina, dove i contatori dello schermo ripartono da zero.
 */
export interface MatchFacts {
  /** Scopa: scope della mia squadra in tutte le smazzate */
  scope: number
  /** Scopa: smazzate in cui la mia squadra ha preso il settebello */
  settebelli: number
  /** Tressette: punti migliori della mia squadra in una smazzata */
  bestRound: number
  /** Sette e mezzo: almeno un sette e mezzo reale non sballato */
  reale: boolean
  /** Sette e mezzo: quanti reali; Blackjack: quanti 21 con due carte */
  reali: number
  blackjack: number
  /** Dama: pedine diventate dama e presa più lunga, fatte da me */
  kingsMade: number
  bestCapture: number
  /** Dadi e Carte bugiarde: bugiardi smascherati da me */
  caught: number
  /** Carte bugiarde: miei bluff passati lisci */
  bluffs: number
  /** Dadi: mie puntate false su cui chi veniva dopo ha rialzato invece di dire Bugiardo */
  bluffDadi: number
  /** Rubamazzo: mazzetti rubati da me */
  steals: number
  /** Battaglia navale: nave affondata con la mia bomba */
  bombSunk: boolean
  /** Memory: coppie di fila più lunga */
  bestRun: number
}

const EMPTY: MatchFacts = { scope: 0, settebelli: 0, bestRound: 0, reale: false, reali: 0, blackjack: 0, kingsMade: 0, bestCapture: 0, caught: 0, bluffs: 0, bluffDadi: 0, steals: 0, bombSunk: false, bestRun: 0 }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ENGINES: Partial<Record<GameId, Engine<any, any>>> = { scopa, tressette, settemezzo, dama, dadi, bugie, rubamazzo, navale, memory, blackjack }

export interface FactsInput {
  game: GameId
  seed: number
  seats: number
  opts?: Record<string, unknown>
  /** mosse giocate, nell'ordine, con chi le ha fatte */
  moves: { player: number; move: unknown }[]
  /** giocatore di cui si contano i fatti */
  viewer: number
}

export function matchFacts({ game, seed, seats, opts, moves, viewer }: FactsInput): MatchFacts {
  const f = { ...EMPTY }
  const engine = ENGINES[game]
  if (!engine) return f
  let s = engine.create(seed, seats, opts)
  const n = seats
  let run = 0
  for (const { player, move } of moves) {
    let next
    try {
      next = engine.apply(s, move)
    } catch {
      break // mossa non valida (salvataggio rovinato): si conta fin qui
    }
    switch (game) {
      case 'scopa': {
        const a = s as ScopaState
        const b = next as ScopaState
        if (b.lastRound && b.lastRound !== a.lastRound) {
          const mine = b.lastRound.breakdown[teamOf(viewer, n)]
          f.scope += mine.scope
          if (mine.settebello) f.settebelli++
        }
        break
      }
      case 'tressette': {
        const b = next as TressetteState
        if (b.lastRound && b.lastRound !== (s as TressetteState).lastRound) f.bestRound = Math.max(f.bestRound, b.lastRound.points[teamOf(viewer, n)])
        break
      }
      case 'settemezzo': {
        const lh = (next as SetteMezzoState).lastHand
        if (lh && lh !== (s as SetteMezzoState).lastHand && lh.reale[viewer] && !lh.bust[viewer]) {
          f.reale = true
          f.reali++
        }
        break
      }
      case 'blackjack': {
        const lh = (next as BlackjackState).lastHand
        if (lh && lh !== (s as BlackjackState).lastHand && lh.outcomes[viewer]?.includes('blackjack')) f.blackjack++
        break
      }
      case 'dama': {
        const a = s as DamaState
        const b = next as DamaState
        const mv = move as { path?: number[]; captures?: number[] }
        if (!mv.path || !mv.captures) break // poteri
        const end = mv.path[mv.path.length - 1]
        const moverSeat = b.board[end] > 0 ? 0 : 1
        if (moverSeat !== viewer) break
        f.bestCapture = Math.max(f.bestCapture, mv.captures.length)
        if (Math.abs(a.board[mv.path[0]]) === 1 && Math.abs(b.board[end]) === 2) f.kingsMade++
        break
      }
      case 'dadi': {
        const a = s as DadiState
        const r = (next as DadiState).last
        const mia = a.bid
        if (mia?.by === viewer && player !== viewer && (move as { t: string }).t === 'bid' && a.dice.reduce((x, d) => x + matches(d, mia.v, a.noJoker), 0) < mia.q) f.bluffDadi++
        if (r && r !== a.last && r.caller === viewer && r.loser === r.bid.by) f.caught++
        break
      }
      case 'bugie': {
        const a = s as BugieState
        const b = next as BugieState
        const r = b.last
        if (r && r !== a.last && r.caller === viewer && r.liar) f.caught++
        // bluff passato liscio: dopo una mia giocata falsa un altro ha giocato invece di andare a vedere
        const prev = a.lastPlay
        if (prev && b.lastPlay && b.lastPlay !== prev && prev.by === viewer && player !== viewer && prev.cards.some((c) => !isTruthful(a, c))) f.bluffs++
        break
      }
      case 'rubamazzo': {
        const L = (next as RubaState).last
        if (L && L.player === viewer && L.take.kind === 'steal' && L.stolen > 0) f.steals++
        break
      }
      case 'navale': {
        const l = (next as NavaleState).last
        if (l && l !== (s as NavaleState).last && l.by === viewer && l.power === 'bomb' && (l.shots ?? [l.shot]).some((x) => x.sunk !== null)) f.bombSunk = true
        break
      }
      case 'memory': {
        const b = next as MemoryState
        const L = b.last
        if (!L || b.open !== null || L === (s as MemoryState).last || L.by !== viewer) break
        if (L.match) f.bestRun = Math.max(f.bestRun, ++run)
        else run = 0
        break
      }
    }
    s = next
  }
  return f
}
