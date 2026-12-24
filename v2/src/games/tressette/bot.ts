import type { BotLevel } from '../../core/brand'
import { MOOD_WEIGHT, type BotMood } from '../../core/moods'
import { fullDeck, rankOf, suitOf, type CardId, type Suit } from '../../core/cards'
import { teamOf } from '../../core/engine'
import { shuffle } from '../../core/rng'
import { T_STRENGTH, T_THIRDS, tressette, tressetteTrickWinner, type TressetteState } from './engine'

const str = (c: CardId) => T_STRENGTH[rankOf(c)]
const val = (c: CardId) => T_THIRDS[rankOf(c)]
/** costo di "dare via" una carta: punti e forza */
const cost = (c: CardId) => val(c) * 3 + str(c) * 0.3

/** carte già uscite (prese o in tavola) */
function played(s: TressetteState) {
  return new Set<CardId>([...s.taken.flat(), ...s.table.map((t) => t.card)])
}

/** la carta più alta ancora in gioco di un seme è in mano a me? */
function isMaster(c: CardId, s: TressetteState, gone: Set<CardId>) {
  const suit = suitOf(c)
  return fullDeck().every((x) => suitOf(x) !== suit || x === c || gone.has(x) || s.hands[s.turn].includes(x) || str(x) < str(c))
}

export function tressetteHeuristic(s: TressetteState): CardId {
  const moves = tressette.legalMoves(s)
  if (moves.length === 1) return moves[0]
  const me = s.turn
  const gone = played(s)

  if (!s.table.length) {
    // uscita: una carta "padrona" (vince di sicuro) se nel seme c'è ancora un Asso da catturare
    const masters = moves.filter((c) => isMaster(c, s, gone))
    const juicy = masters.filter((c) => {
      const ace = `${suitOf(c)}1` as CardId
      return ace !== c && !gone.has(ace) && !s.hands[me].includes(ace)
    })
    if (juicy.length) return juicy.sort((a, b) => val(a) - val(b) || str(a) - str(b))[0]
    if (masters.length && s.hands[me].length <= 3) return masters.sort((a, b) => val(b) - val(a))[0]
    // altrimenti una carta bassa del seme più lungo
    const bySuit = (x: Suit) => s.hands[me].filter((c) => suitOf(c) === x).length
    return moves.slice().sort((a, b) => cost(a) - cost(b) || bySuit(suitOf(b)) - bySuit(suitOf(a)))[0]
  }

  const lead = suitOf(s.table[0].card)
  const winnerNow = tressetteTrickWinner(s.table)
  const partnerWinning = s.n === 4 && teamOf(winnerNow, 4) === teamOf(me, 4)
  const last = s.table.length === s.n - 1
  const tablePts = s.table.reduce((t, x) => t + val(x.card), 0)

  if (suitOf(moves[0]) === lead) {
    const best = s.table.filter((t) => suitOf(t.card) === lead).reduce((a, b) => (str(b.card) > str(a.card) ? b : a))
    const winning = moves.filter((c) => str(c) > str(best.card))
    if (partnerWinning) {
      // il compagno prende: se sono l'ultimo gli passo punti
      if (last) return moves.slice().sort((a, b) => val(b) - val(a) || str(a) - str(b))[0]
      return moves.slice().sort((a, b) => cost(a) - cost(b))[0]
    }
    if (winning.length && (last || tablePts > 0 || winning.some((c) => isMaster(c, s, gone)))) {
      // prendo con la carta che costa meno tra quelle che vincono
      return winning.sort((a, b) => str(a) - str(b))[0]
    }
    // non prendo: butto la carta più povera (mai l'Asso se posso evitarlo)
    return moves.slice().sort((a, b) => cost(a) - cost(b))[0]
  }

  // non ho il seme: scarto
  if (partnerWinning) return moves.slice().sort((a, b) => val(b) - val(a) || str(a) - str(b))[0]
  return moves.slice().sort((a, b) => cost(a) - cost(b))[0]
}

/** la carta che piace al carattere (niente = quella del livello) */
function moodCard(s: TressetteState, base: CardId, mood: BotMood, level: BotLevel, rand: () => number): CardId {
  const moves = tressette.legalMoves(s)
  if (moves.length === 1) return base
  const w = MOOD_WEIGHT[level]
  const cheap = moves.slice().sort((a, b) => cost(a) - cost(b))[0]
  if (!s.table.length) {
    if (mood === 'prudente') return rand() < 0.4 * w ? cheap : base
    // lo spericolato apre con la carta più forte
    if (mood === 'spericolato') return rand() < 0.6 * w ? moves.slice().sort((a, b) => str(b) - str(a))[0] : base
    // il bugiardo esce basso proprio nel seme dove ha il tre o il due
    const strong = moves.filter((c) => str(c) < 8 && val(c) === 0 && s.hands[s.turn].some((x) => suitOf(x) === suitOf(c) && (rankOf(x) === 3 || rankOf(x) === 2)))
    return strong.length && rand() < 0.7 * w ? strong[0] : base
  }
  const winner = tressetteTrickWinner(s.table)
  if (s.n === 4 && teamOf(winner, 4) === teamOf(s.turn, 4)) return base
  const takes = moves.filter((c) => tressetteTrickWinner([...s.table, { player: s.turn, card: c }]) === s.turn).sort((a, b) => str(a) - str(b))
  const pot = s.table.reduce((t, x) => t + val(x.card), 0)
  // il prudente tiene le carte forti per le prese che valgono
  if (mood === 'prudente') return takes.includes(base) && pot < 2 && rand() < 0.5 * w ? cheap : base
  // lo spericolato prende sempre
  if (mood === 'spericolato') return !takes.includes(base) && takes.length && rand() < 0.9 * w ? takes[takes.length - 1] : base
  // il bugiardo ogni tanto lascia andare una presa che era sua
  return takes.includes(base) && pot < 3 && rand() < 0.4 * w ? cheap : base
}

/** Mondo plausibile: carte ignote ridistribuite rispettando carte note e semi mancanti. */
function determinize(s: TressetteState, me: number, rand: () => number): TressetteState {
  const gone = played(s)
  const known = new Set<CardId>([...s.hands[me], ...s.shown.flat()])
  const pool = shuffle(fullDeck().filter((c) => !gone.has(c) && !known.has(c)), rand)
  const hands = s.hands.map((h, p) => (p === me ? h.slice() : s.shown[p].slice()))
  const need = s.hands.map((h, p) => (p === me ? 0 : h.length - s.shown[p].length))
  // prima chi ha più vincoli
  const order = [...hands.keys()].filter((p) => p !== me).sort((a, b) => s.voids[b].length - s.voids[a].length)
  for (const p of order) {
    for (let k = 0; k < need[p]; k++) {
      let i = pool.findIndex((c) => !s.voids[p].includes(suitOf(c)))
      if (i < 0) i = 0
      hands[p].push(pool.splice(i, 1)[0])
    }
  }
  return { ...s, hands, deck: pool.slice(0, s.deck.length) }
}

/** punteggio della smazzata in terzi (con l'ultima), per la squadra */
function playoutScore(s: TressetteState, team: number, pick: (w: TressetteState) => CardId = tressetteHeuristic) {
  const round = s.round
  let w = s
  while (!w.over && w.round === round) w = tressette.apply(w, pick(w))
  const r = w.lastRound!
  const t = r.thirds.map((x, i) => x + (r.ultima === i ? 3 : 0))
  return t[team] - t[1 - team]
}

function monteCarlo(s: TressetteState, samples: number, rand: () => number, mood?: BotMood): CardId {
  const me = s.turn
  const team = teamOf(me, s.n)
  const moves = tressette.legalMoves(s)
  if (moves.length === 1) return moves[0]
  const score = new Map<CardId, number>(moves.map((m) => [m, 0]))
  for (let i = 0; i < samples; i++) {
    const world = determinize(s, me, rand)
    for (const m of moves) score.set(m, score.get(m)! + playoutScore(tressette.apply(world, m), team))
  }
  const best = moves.reduce((a, b) => (score.get(b)! > score.get(a)! ? b : a))
  if (!mood) return best
  // il difficile segue il carattere solo se in media ci rimette un decimo di punto o meno
  const want = moodCard(s, best, mood, 'facile', rand)
  return (score.get(best)! - score.get(want)!) / samples <= 0.3 ? want : best
}

export function tressetteBot(s: TressetteState, level: BotLevel, rand: () => number = Math.random, mood?: BotMood): CardId {
  const moves = tressette.legalMoves(s)
  if (level === 'facile') {
    // a caso, ma metà delle volte ragiona
    const card = rand() < 0.5 ? tressetteHeuristic(s) : moves[Math.floor(rand() * moves.length)]
    return mood ? moodCard(s, card, mood, level, rand) : card
  }
  if (level === 'medio') return mood ? moodCard(s, tressetteHeuristic(s), mood, level, rand) : tressetteHeuristic(s)
  return monteCarlo(s, s.n === 4 ? 30 : 45, rand, mood)
}

/** ogni tanto una mossa a caso: se si gioca sempre uguale fino in fondo, un solo errore dell'altro falsa il conto */
const SLIP = 0.15

/** per l'allenatore: quanto rende ogni carta nella smazzata, in tanti mondi possibili (gli stessi per tutte), in terzi di distacco */
export function rateTressette(s: TressetteState, samples: number, rand: () => number): { moves: CardId[]; runs: number[][] } {
  const team = teamOf(s.turn, s.n)
  const moves = tressette.legalMoves(s)
  const runs = moves.map(() => [] as number[])
  const pick = (w: TressetteState) => {
    if (rand() >= SLIP) return tressetteHeuristic(w)
    const all = tressette.legalMoves(w)
    return all[Math.floor(rand() * all.length)]
  }
  for (let i = 0; i < samples; i++) {
    const world = determinize(s, s.turn, rand)
    moves.forEach((m, k) => runs[k].push(playoutScore(tressette.apply(world, m), team, pick)))
  }
  return { moves, runs }
}
