import type { BotLevel } from '../../core/brand'
import { fullDeck, rankOf, suitOf, type CardId } from '../../core/cards'
import { teamOf } from '../../core/engine'
import { hasPower } from '../../core/picks'
import { shuffle } from '../../core/rng'
import { availableSigns, signsFor } from './signs'
import { briscolaCost, briscola, POINTS, STRENGTH, trickWinner, type BriscolaMove, type BriscolaPower, type BriscolaState } from './engine'

const pts = (c: CardId) => POINTS[rankOf(c)]
const str = (c: CardId) => STRENGTH[rankOf(c)]
/** costo di "buttare" una carta: punti + valore delle briscole */
const cost = (c: CardId, trump: string) => pts(c) * 2 + (suitOf(c) === trump ? 8 + str(c) : 0) + str(c) * 0.1

function cheapest(cards: CardId[], trump: string) {
  return cards.slice().sort((a, b) => cost(a, trump) - cost(b, trump))[0]
}

/** Euristica "da bar": usata dal livello medio e come politica nelle simulazioni del difficile. */
export function heuristicMove(s: BriscolaState): CardId {
  const me = s.turn
  const hand = s.hands[me]
  if (hand.length === 1) return hand[0]
  const trump = s.trump

  if (s.table.length === 0) return cheapest(hand, trump)

  const tablePts = s.table.reduce((t, x) => t + pts(x.card), 0)
  const currentWinner = trickWinner(s.table, trump)
  const partnerWinning = s.n === 4 && teamOf(currentWinner, 4) === teamOf(me, 4)
  const lastToPlay = s.table.length === s.n - 1

  // il compagno gioca per ultimo e ha segnalato l'Asso o il Tre di briscola: gli si lascia un carico
  if (s.signs && !partnerWinning && s.table.length === 1) {
    const mate = (me + 2) % 4
    const load = hand.filter((c) => suitOf(c) !== trump && pts(c) >= 10)
    if (load.length && signsFor(s, me).some((x) => x.by === mate && (x.sign === 'ace' || x.sign === 'three'))) return load[0]
  }

  if (partnerWinning && lastToPlay) {
    // il compagno prende: gli diamo punti senza sprecare briscole
    const nonTrump = hand.filter((c) => suitOf(c) !== trump)
    if (nonTrump.length) return nonTrump.sort((a, b) => pts(b) - pts(a))[0]
    return cheapest(hand, trump)
  }

  const winning = hand.filter((c) => trickWinner([...s.table, { player: me, card: c }], trump) === me)
  const nonTrumpWin = winning.filter((c) => suitOf(c) !== trump)
  const trumpWin = winning.filter((c) => suitOf(c) === trump)

  // si vince "gratis" con un carico dello stesso seme (strozzo)
  if (nonTrumpWin.length) return nonTrumpWin.sort((a, b) => pts(b) - pts(a) || str(b) - str(a))[0]
  // carico sul tavolo: si prende con la briscola più bassa
  if (tablePts >= 10 && trumpWin.length) return trumpWin.sort((a, b) => str(a) - str(b))[0]
  // un po' di punti e una briscola bassa disponibile
  if (tablePts >= 4 && trumpWin.length) {
    const low = trumpWin.filter((c) => pts(c) === 0)
    if (low.length) return low.sort((a, b) => str(a) - str(b))[0]
  }
  return cheapest(hand, trump)
}

/** Carte che il giocatore `me` non può vedere. */
function unknownCards(s: BriscolaState, me: number): CardId[] {
  const seen = new Set<CardId>([...s.hands[me], ...s.table.map((t) => t.card), ...s.taken.flat()])
  if (s.deck.length) seen.add(s.briscolaCard)
  return fullDeck().filter((c) => !seen.has(c))
}

/** Crea un mondo plausibile: carte ignote ridistribuite a caso tra mani avversarie e mazzo. */
function determinize(s: BriscolaState, me: number, rand: () => number): BriscolaState {
  // carte note dai segnali: restano in mano a chi le ha
  const known = signsFor(s, me).flatMap((x) => (x.card && x.by !== me ? [{ by: x.by, card: x.card }] : []))
  const pool = shuffle(unknownCards(s, me).filter((c) => !known.some((k) => k.card === c)), rand)
  const hands = s.hands.map((h, p) => {
    if (p === me) return h.slice()
    const sure = known.filter((k) => k.by === p).map((k) => k.card)
    return [...sure, ...pool.splice(0, h.length - sure.length)]
  })
  const deck = s.deck.length ? [...pool, s.briscolaCard] : []
  return { ...s, hands, deck }
}

function monteCarlo(s: BriscolaState, samples: number, rand: () => number): CardId {
  const me = s.turn
  const myTeam = teamOf(me, s.n)
  const moves = s.hands[s.turn].slice()
  if (moves.length === 1) return moves[0]
  const score = new Map<CardId, number>(moves.map((m) => [m, 0]))
  for (let i = 0; i < samples; i++) {
    const world = determinize(s, me, rand)
    for (const m of moves) {
      let w = briscola.apply(world, m)
      while (!briscola.isOver(w)) w = briscola.apply(w, heuristicMove(w))
      const r = briscola.result(w).teamScores
      score.set(m, score.get(m)! + r[myTeam] - r[1 - myTeam])
    }
  }
  return moves.reduce((a, b) => (score.get(b)! > score.get(a)! ? b : a))
}

/** poteri: raddoppio quando sta per prendere un carico, cambio se la briscola scoperta è un asso o un tre */
function powerMove(s: BriscolaState, level: BotLevel, rand: () => number): BriscolaMove | null {
  if (!s.powers || (level === 'facile' && rand() < 0.6)) return null
  const me = s.turn
  const can = (t: BriscolaPower) => s.energy![me] >= briscolaCost(s)[t] && hasPower('briscola', s, me, t)
  const hand = s.hands[me]
  if (can('swap') && s.deck.length > 2 && s.deck[s.deck.length - 1] === s.briscolaCard && pts(s.briscolaCard) >= 10) {
    const give = hand.filter((c) => suitOf(c) !== s.trump && pts(c) === 0)
    if (give.length) return { t: 'swap', card: give[0] }
  }
  if (can('double') && s.double == null && s.table.length) {
    const tablePts = s.table.reduce((t, x) => t + pts(x.card), 0)
    const win = hand.filter((c) => trickWinner([...s.table, { player: me, card: c }], s.trump) === me)
    if (win.length && tablePts + Math.max(...win.map(pts)) >= 10) return { t: 'double' }
  }
  // assicurazione: sta per lasciare un carico agli altri
  if (can('insure') && !s.insured?.includes(me)) {
    const card = heuristicMove(s)
    const table = [...s.table, { player: me, card }]
    if (pts(card) >= 10 && (!s.table.length || teamOf(trickWinner(table, s.trump), s.n) !== teamOf(me, s.n))) return { t: 'insure' }
  }
  // scarto: una carta che non serve a niente
  if (can('redraw') && s.deck.length > 4) {
    const junk = hand.filter((c) => suitOf(c) !== s.trump && pts(c) === 0)
    const load = hand.filter((c) => suitOf(c) !== s.trump && pts(c) >= 10)
    // in mano solo carichi scoperti, oppure niente di buono
    if (load.length >= 2) return { t: 'redraw', card: load[0] }
    if (junk.length === hand.length) return { t: 'redraw', card: junk[0] }
  }
  return null
}

export function briscolaBot(s: BriscolaState, level: BotLevel, rand: () => number = Math.random): BriscolaMove {
  const pm = powerMove(s, level, rand)
  if (pm) return pm
  // segnali: il bot avvisa il compagno quando ha una briscola che conta
  if (s.signs && level !== 'facile') {
    const strong = availableSigns(s).find((x) => x.sign === 'ace' || x.sign === 'three' || x.sign === 'king')
    if (strong && rand() < 0.7) return { t: 'sign', sign: strong.sign }
  }
  const moves = s.hands[s.turn].slice()
  if (level === 'facile') {
    // casuale, ma evita di buttare l'asso di briscola a caso
    const safe = moves.filter((c) => !(suitOf(c) === s.trump && pts(c) >= 10))
    const pool = safe.length ? safe : moves
    return pool[Math.floor(rand() * pool.length)]
  }
  if (level === 'medio') return heuristicMove(s)
  return monteCarlo(s, s.n === 4 ? 40 : 60, rand)
}
