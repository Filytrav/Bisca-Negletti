import type { BotLevel } from '../../core/brand'
import type { BotMood } from '../../core/moods'
import { fullDeck, rankOf, suitOf, type CardId } from '../../core/cards'
import { teamOf } from '../../core/engine'
import { canUse } from '../../core/picks'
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

  // se l'altro ha raddoppiato, la presa vale il doppio: conviene di più tagliarla
  const tablePts = s.table.reduce((t, x) => t + pts(x.card), 0) * (s.double != null && teamOf(s.double, s.n) !== teamOf(me, s.n) ? 2 : 1)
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

/** la carta che piace al carattere (niente = quella del livello) */
function moodCard(s: BriscolaState, base: CardId, mood: BotMood, rand: () => number): CardId {
  const me = s.turn
  const hand = s.hands[me]
  if (hand.length === 1) return base
  const isTrump = (c: CardId) => suitOf(c) === s.trump
  // il prudente non regala punti: piuttosto di una figura gioca una briscola liscia
  const stingy = () => {
    const c = cheapest(hand, s.trump)
    return pts(c) > 0 ? (hand.filter((x) => pts(x) === 0).sort((a, b) => str(a) - str(b))[0] ?? c) : c
  }
  if (!s.table.length) {
    const loads = hand.filter((c) => !isTrump(c) && pts(c) >= 10)
    const lowTrumps = hand.filter((c) => isTrump(c) && pts(c) < 10).sort((a, b) => str(a) - str(b))
    // lo spericolato apre coi carichi, il bugiardo con una briscola qualunque per far credere di averne tante
    if (mood === 'spericolato' && loads.length && rand() < 0.4) return loads[0]
    if (mood === 'bugiardo' && lowTrumps.length && rand() < 0.35) return lowTrumps[0]
    return mood === 'prudente' ? stingy() : base
  }
  const now = trickWinner(s.table, s.trump)
  if (teamOf(now, s.n) === teamOf(me, s.n)) return base
  const tablePts = s.table.reduce((t, x) => t + pts(x.card), 0)
  const takes = hand.filter((c) => trickWinner([...s.table, { player: me, card: c }], s.trump) === me)
  const trumps = takes.filter(isTrump).sort((a, b) => str(a) - str(b))
  // il prudente tiene le briscole per i carichi
  if (mood === 'prudente') return !takes.includes(base) || (isTrump(base) && tablePts < 10) ? stingy() : base
  // lo spericolato prende con la briscola appena c'è qualcosa sul tavolo
  if (mood === 'spericolato') return !takes.includes(base) && tablePts >= 2 && trumps.length ? trumps[0] : base
  // il bugiardo ogni tanto lascia una presa che poteva fare
  return takes.includes(base) && tablePts < 10 && pts(base) < 10 && rand() < 0.35 ? cheapest(hand.filter((c) => !takes.includes(c)).length ? hand.filter((c) => !takes.includes(c)) : hand, s.trump) : base
}

function monteCarlo(s: BriscolaState, samples: number, rand: () => number, mood?: BotMood): CardId {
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
  const best = moves.reduce((a, b) => (score.get(b)! > score.get(a)! ? b : a))
  if (!mood) return best
  // il difficile segue il carattere solo se in media ci rimette pochi punti
  const want = moodCard(s, best, mood, rand)
  return (score.get(best)! - score.get(want)!) / samples <= 5 ? want : best
}

/** le carte che prendono di sicuro (da solo o col compagno): chi gioca dopo non ha modo di batterle */
function sureCards(s: BriscolaState): CardId[] {
  const me = s.turn
  const after = s.table.length < s.n - 1 ? unknownCards(s, me) : []
  return s.hands[me].filter((c) => {
    const table = [...s.table, { player: me, card: c }]
    return teamOf(trickWinner(table, s.trump), s.n) === teamOf(me, s.n) && after.every((x) => trickWinner([...table, { player: -1, card: x }], s.trump) !== -1)
  })
}

/** la carta da giocare col Raddoppio: prende di sicuro e porta più punti, senza buttare asso e tre di briscola finché c'è mazzo */
function doubleCard(s: BriscolaState): CardId | undefined {
  const worth = (c: CardId) => pts(c) - (suitOf(c) === s.trump ? 2 + str(c) * 0.3 + (pts(c) >= 10 && s.deck.length ? 12 : 0) : 0)
  return sureCards(s).sort((a, b) => worth(b) - worth(a))[0]
}

/** il potere appena usato dice che carta giocare: se no il Raddoppio finisce su una presa persa */
function afterPower(s: BriscolaState): CardId | undefined {
  if (s.double === s.turn) return doubleCard(s)
  if (s.insured?.includes(s.turn)) return heuristicMove(s)
  return undefined
}

/** poteri: raddoppio solo su una presa ricca che è già sua, cambio se la briscola scoperta è un asso o un tre */
function powerMove(s: BriscolaState, level: BotLevel, rand: () => number): BriscolaMove | null {
  if (!s.powers || (level === 'facile' && rand() < 0.6)) return null
  const me = s.turn
  const can = (t: BriscolaPower) => s.energy![me] >= briscolaCost(s)[t] && canUse('briscola', s, me, t)
  const hand = s.hands[me]
  if (can('swap') && s.deck.length > 2 && s.deck[s.deck.length - 1] === s.briscolaCard && pts(s.briscolaCard) >= 10) {
    const give = hand.filter((c) => suitOf(c) !== s.trump && pts(c) === 0)
    if (give.length) return { t: 'swap', card: give[0] }
  }
  if (can('double') && s.double == null) {
    const card = doubleCard(s)
    const won = card ? s.table.reduce((t, x) => t + pts(x.card), pts(card)) : 0
    // nelle ultime due mani l'energia non serve più ad altro
    if (won >= (!s.deck.length && hand.length <= 2 ? 3 : 10)) return { t: 'double' }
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
    // in mano solo carichi scoperti (e nessuno che prenda adesso), oppure niente di buono
    if (load.length >= 2 && !(s.table.length && sureCards(s).some((c) => load.includes(c)))) return { t: 'redraw', card: load[0] }
    if (junk.length === hand.length) return { t: 'redraw', card: junk[0] }
  }
  return null
}

export function briscolaBot(s: BriscolaState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): BriscolaMove {
  const due = afterPower(s)
  if (due) return due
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
    const card = pool[Math.floor(rand() * pool.length)]
    return mood ? moodCard(s, card, mood, rand) : card
  }
  if (level === 'medio') return mood ? moodCard(s, heuristicMove(s), mood, rand) : heuristicMove(s)
  return monteCarlo(s, s.n === 4 ? 40 : 60, rand, mood)
}

/** ogni tanto una mossa a caso: se si gioca sempre uguale fino in fondo, un solo errore dell'altro falsa il conto */
const SLIP = 0.15
/** per l'allenatore: quanto rende ogni carta in tanti mondi possibili (gli stessi per tutte), in punti di distacco */
export function rateBriscola(s: BriscolaState, samples: number, rand: () => number): { moves: CardId[]; runs: number[][] } {
  const team = teamOf(s.turn, s.n)
  const moves = s.hands[s.turn].slice()
  const runs = moves.map(() => [] as number[])
  const any = (w: BriscolaState) => w.hands[w.turn][Math.floor(rand() * w.hands[w.turn].length)]
  for (let i = 0; i < samples; i++) {
    const world = determinize(s, s.turn, rand)
    moves.forEach((m, k) => {
      let w = briscola.apply(world, m)
      while (!briscola.isOver(w)) w = briscola.apply(w, rand() < SLIP ? any(w) : heuristicMove(w))
      const r = briscola.result(w).teamScores
      runs[k].push(r[team] - r[1 - team])
    })
  }
  return { moves, runs }
}
