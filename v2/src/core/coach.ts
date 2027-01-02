import { blackjack, cardPoints, totalOf, type BJMove, type BlackjackState } from '../games/blackjack/engine'
import { valoriBlackjack, type ValoriMano } from '../games/blackjack/valori'
import { rateSetteMezzo } from '../games/settemezzo/bot'
import { cardValue, fmt, MATTA, scoreOf, settemezzo, type SetteMezzoState, type SMove } from '../games/settemezzo/engine'
import { briscola, POINTS, trickWinner, type BriscolaState } from '../games/briscola/engine'
import { rateBriscola } from '../games/briscola/bot'
import { dama, type DamaMove, type DamaState } from '../games/dama/engine'
import { rateDama } from '../games/dama/bot'
import { forza4, type Forza4State } from '../games/forza4/engine'
import { rateForza4 } from '../games/forza4/bot'
import { rateScopa } from '../games/scopa/bot'
import { scopa, type ScopaPlay, type ScopaState } from '../games/scopa/engine'
import { rateTressette } from '../games/tressette/bot'
import { T_THIRDS, tressette, tressetteTrickWinner, type TressetteState } from '../games/tressette/engine'
import { cardName, rankOf, SUIT_NAMES, suitOf, type CardId } from './cards'
import { COACH_GAMES, type CoachGame } from './coachGames'
import { teamOf, type Engine, type GameId } from './engine'
import { createRng } from './rng'

/**
 * Allenatore: riguarda le mosse di un giocatore e trova i momenti in cui poteva fare molto meglio.
 * Giudica solo con quello che il giocatore poteva sapere: le carte nascoste vengono rimescolate ogni volta.
 */
export interface CoachMatch {
  game: GameId
  seed: number
  players: number
  opts?: Record<string, unknown>
  moves: string[]
  me: number
}

export interface CoachMoment {
  /** numero della mossa nella partita (da 0) */
  at: number
  /** il tavolo prima della mossa */
  state: unknown
  played: unknown
  best: unknown
  /** perché l'altra era meglio */
  text: string
  /** quanto è costata, a parole */
  cost: string
  /** gravità: 1 = appena da dire */
  weight: number
}

export interface CoachReport {
  /** mosse in cui c'era davvero da scegliere */
  judged: number
  /** quante di queste andavano bene */
  good: number
  moments: CoachMoment[]
}

const MAX_MOMENTS = 3
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ENGINES: Record<CoachGame, Engine<any, any>> = { briscola, scopa, tressette, dama, forza4, blackjack, settemezzo }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const num = (x: number) => (x >= 3 ? String(Math.round(x)) : String(Math.round(x * 2) / 2).replace('.', ','))
const points = (x: number) => (num(x) === '1' ? '1 punto' : num(x) === '0,5' ? 'mezzo punto' : `${num(x)} punti`)

/** da quanti punti di differenza (media) vale la pena dirlo. Briscola e Tressette: il distacco vale doppio, si divide. */
const CARDS = {
  briscola: { unit: 2, least: 4, first: 24, second: 160 },
  tressette: { unit: 6, least: 0.6, first: 14, second: 70 },
  scopa: { unit: 1, least: 0.5, first: 24, second: 160 },
}
type CardGame = keyof typeof CARDS

/** carte in mano in tutto entro cui si può calcolare il finale mossa per mossa */
const EXACT = { briscola: 6, scopa: 6, tressette: 10 }

/** distacco della squadra 0 a fine smazzata (a fine partita per la Briscola), o null se non è finita */
function finalGap(game: CardGame, s: unknown, round: number): number | null {
  if (game === 'briscola') {
    if (!briscola.isOver(s as BriscolaState)) return null
    const r = briscola.result(s as BriscolaState).teamScores
    return r[0] - r[1]
  }
  const w = s as ScopaState & TressetteState
  if (w.round === round && !w.over) return null
  if (game === 'scopa') return w.totals[0] - w.totals[1]
  const r = (s as TressetteState).lastRound!
  return r.thirds[0] - r.thirds[1] + (r.ultima === 0 ? 3 : -3)
}

/** finale in due a mazzo finito: le carte dell'altro si sanno (sono quelle non ancora uscite), quindi si calcola tutto */
function rateEnding(game: CardGame, s: unknown): { moves: unknown[]; runs: number[][] } | null {
  const w = s as { n: number; deck: unknown[]; hands: unknown[][]; turn: number; round?: number }
  if (w.n !== 2 || w.deck.length || w.hands[0].length + w.hands[1].length > EXACT[game]) return null
  const engine = ENGINES[game]
  const round = w.round ?? 0
  const solve = (x: unknown, alpha: number, beta: number): number => {
    const end = finalGap(game, x, round)
    if (end !== null) return end
    const max = engine.current(x) === 0
    let best = max ? -Infinity : Infinity
    for (const m of engine.legalMoves(x)) {
      const v = solve(engine.apply(x, m), alpha, beta)
      if (max) alpha = Math.max(alpha, (best = Math.max(best, v)))
      else beta = Math.min(beta, (best = Math.min(best, v)))
      if (alpha >= beta) break
    }
    return best
  }
  const sign = w.turn === 0 ? 1 : -1
  const moves = engine.legalMoves(s) as unknown[]
  return { moves, runs: moves.map((m) => [sign * solve(engine.apply(s, m), -Infinity, Infinity)]) }
}

function rateCards(game: CardGame, s: unknown, samples: number, rand: () => number): { moves: unknown[]; runs: number[][] } {
  const ending = rateEnding(game, s)
  if (ending) return ending
  if (game === 'briscola') return rateBriscola(s as BriscolaState, samples, rand)
  if (game === 'tressette') return rateTressette(s as TressetteState, samples, rand)
  return rateScopa(s as ScopaState, samples, rand)
}

const mean = (l: number[]) => l.reduce((t, x) => t + x, 0) / l.length

/** quanto rende in più la mossa migliore, e quanto ne siamo sicuri (il minimo credibile) */
function gap(runs: number[][], best: number, played: number, unit: number) {
  const d = runs[best].map((x, i) => (x - runs[played][i]) / unit)
  const m = mean(d)
  const sd = Math.sqrt(mean(d.map((x) => (x - m) ** 2)))
  return { mean: m, sure: m - (2 * sd) / Math.sqrt(d.length) }
}

function judgeCards(game: CardGame, s: unknown, move: unknown, samples: number, rand: () => number) {
  const { moves, runs } = rateCards(game, s, samples, rand)
  const played = moves.findIndex((m) => same(m, move))
  if (played < 0) return null
  const avg = runs.map(mean)
  const best = avg.reduce((b, v, i) => (v > avg[b] ? i : b), 0)
  return { best: moves[best], ...gap(runs, best, played, CARDS[game].unit) }
}

/** la carta con l'articolo: "il Tre di Coppe", "l’Asso di Spade" */
const the = (c: CardId) => (rankOf(c) === 1 ? `l’${cardName(c)}` : `il ${cardName(c)}`)

/** una frase che spiega la differenza, nei giochi a prese */
export function trickText(game: 'briscola' | 'tressette', state: unknown, played: CardId, best: CardId): string {
  const s = state as { table: { player: number; card: CardId }[]; turn: number; n: number }
  const me = s.turn
  const value = (c: CardId) => (game === 'briscola' ? POINTS[rankOf(c)] : T_THIRDS[rankOf(c)])
  const B = the(best)
  const P = the(played)
  const winner = (table: { player: number; card: CardId }[]) => (game === 'briscola' ? trickWinner(table, (state as BriscolaState).trump) : tressetteTrickWinner(table))
  if (!s.table.length && game === 'tressette' && s.n === 2) {
    // a mazzo finito si sa che cosa ha in mano l'altro: aprire in un seme che non ha vuol dire prendere di sicuro
    const w = state as TressetteState
    const none = (c: CardId) => !w.deck.length && !w.hands[1 - me].some((x) => suitOf(x) === suitOf(c))
    if (none(best) && !none(played)) return `L’altro non ha più ${SUIT_NAMES[suitOf(best)]}: aprendo con ${B} la presa era tua di sicuro.`
  }
  if (!s.table.length) return value(played) > value(best) ? `Aprire con ${P} metteva a rischio una carta che vale. Meglio cominciare con ${B}.` : `Per aprire era meglio ${B}, tenendo ${P} per dopo.`
  const now = winner(s.table)
  if (now !== me && teamOf(now, s.n) === teamOf(me, s.n) && s.n === 4) return value(best) > value(played) ? `Stava vincendo il tuo compagno: potevi dargli più punti con ${B}.` : `Stava già vincendo il tuo compagno: bastava ${B}.`
  const takes = (c: CardId) => winner([...s.table, { player: me, card: c }]) === me
  const last = s.table.length === s.n - 1
  if (takes(best) && !takes(played)) return `${last ? 'Questa presa era tua' : 'Potevi passare in vantaggio nella presa'} con ${B}.`
  if (!takes(best) && takes(played)) return `Meglio lasciar andare questa presa: giocando ${B} tenevi ${P} per dopo.`
  if (takes(best)) return value(best) > value(played) ? `Prendevi lo stesso con ${B}, portando a casa più punti.` : `Per prendere bastava ${B}, senza spendere ${P}.`
  return value(played) > value(best) ? `La presa era persa e ci hai messo punti. Meglio buttare ${B}.` : `Meglio dare via ${B} e tenere ${P}.`
}

const list = (l: CardId[]) => l.map(the).join(' e ')

export function scopaText(state: unknown, played: ScopaPlay, best: ScopaPlay): string {
  const s = state as ScopaState
  const left = (m: ScopaPlay) => (m.take.length ? s.table.filter((c) => !m.take.includes(c)) : [...s.table, m.card])
  const sum = (l: CardId[]) => l.reduce((t, c) => t + rankOf(c), 0)
  const gets = (m: ScopaPlay) => (m.take.length ? [m.card, ...m.take] : [])
  const open = (m: ScopaPlay) => left(m).length > 0 && sum(left(m)) <= 10
  const aceSweep = (m: ScopaPlay) => s.variant === 'assi' && rankOf(m.card) === 1
  const how = best.take.length ? `con ${the(best.card)} prendevi ${list(best.take)}` : `era meglio calare ${the(best.card)}`
  if (best.take.length && !left(best).length && !aceSweep(best) && left(played).length) return `Qui c’era una scopa: ${how}.`
  if (gets(best).includes('D7') && !gets(played).includes('D7')) return `Potevi prenderti il settebello: ${how}.`
  if (played.card === 'D7' && !played.take.length) return `Hai lasciato il settebello sul tavolo: ${how}.`
  if (open(played) && !open(best)) return `Hai lasciato ${sum(left(played))} sul tavolo, cioè una possibile scopa per chi veniva dopo: ${how}.`
  if (best.take.length > played.take.length) return `Potevi raccogliere di più: ${how}.`
  return `Qui ${how}.`
}

type Found = { best: unknown; text: string; cost: string; weight: number }
const times = (n: number) => (n <= 1 ? 'subito' : `in ${n} mosse`)

/** Dama e Forza 4: si cerca a fondo da ogni mossa possibile */
function judgeBoard(game: 'dama' | 'forza4', s: unknown, move: unknown, ms: number): Found | null {
  if (game === 'forza4') {
    const { moves, values, depth } = rateForza4(s as Forza4State, 10, ms)
    const p = moves.indexOf(move as number)
    if (p < 0) return null
    const b = values.reduce((x, v, i) => (v > values[x] ? i : x), 0)
    // mosse (di tutti e due) che mancavano alla fine
    const plies = (v: number) => depth + 1 - (Math.abs(v) - 10000)
    const col = `la colonna ${moves[b] + 1}`
    if (values[b] > 9000 && values[p] < 9000) {
      const n = Math.ceil(plies(values[b]) / 2)
      if (n <= 4) return { best: moves[b], text: n <= 1 ? `Avevi la quaterna pronta: bastava ${col}.` : `Con ${col} costruivi una quaterna che l’altro non poteva più fermare.`, cost: `Vincevi ${times(n)}`, weight: 12 - n }
    }
    if (values[p] < -9000 && values[b] > -9000) {
      const n = Math.floor(plies(values[p]) / 2)
      if (n <= 4) return { best: moves[b], text: n <= 1 ? `L’altro aveva la quaterna pronta: dovevi fermarla con ${col}.` : `Da qui l’altro poteva arrivare per forza alla quaterna. Con ${col} restavi in partita.`, cost: `L’altro poteva vincere ${times(n)}`, weight: 10 - n }
    }
    return null
  }
  const { moves, values, depth } = rateDama(s as DamaState, 10, ms)
  const p = moves.findIndex((m) => same(m, move))
  if (p < 0 || depth < 3) return null
  const cap = (v: number) => Math.max(-900, Math.min(900, v))
  const b = values.reduce((x, v, i) => (v > values[x] ? i : x), 0)
  const lost = cap(values[b]) - cap(values[p])
  // se si vinceva (o si perdeva) comunque, non è un momento da rivedere
  if (lost < 90 || cap(values[p]) > 450 || cap(values[b]) < -450) return null
  const won = values[b] > 90000
  const pieces = Math.max(1, Math.round(lost / 110))
  const eaten = (moves[b] as DamaMove).captures.length > (moves[p] as DamaMove).captures.length
  return {
    best: moves[b],
    text: won ? 'Con questa mossa l’altro restava senza mosse o senza pezzi.' : eaten ? 'C’era una presa migliore.' : values[p] < values[b] && cap(values[p]) < -80 ? 'La tua mossa ha dato all’altro una presa che si poteva evitare.' : 'Con questa mossa preparavi un vantaggio nelle mosse dopo.',
    cost: won ? 'Era la mossa per vincere' : pieces === 1 ? 'Costa circa una pedina' : pieces === 2 ? 'Costa circa due pedine, o una dama' : `Costa circa ${pieces} pedine`,
    weight: lost / 90,
  }
}

/** fiches perse in media, a parole */
const fiches = (x: number) => (x < 0.75 ? 'mezza fiche' : x < 1.5 ? '1 fiche' : `${Math.round(x)} fiches`)
const inCento = (x: number) => `${Math.round(x * 100)} volte su 100`

export function blackjackText(s: BlackjackState, played: BJMove, best: BJMove, v: ValoriMano): string {
  const { total, soft } = totalOf(s.seats[s.turn][s.sub].cards)
  const su = cardPoints(s.dealer[0])
  const contro = su === 1 ? 'un asso' : su === 10 ? 'un 10' : `un ${su}`
  if (best.t === 'split') return su >= 7 || su === 1 ? `Da dividere: ${total} è una mano brutta, due mani nuove partono meglio.` : `Contro ${contro} conveniva dividere: il banco sballa ${inCento(v.bancoSballa)} e giochi due mani invece di una.`
  if (best.t === 'double') return soft ? `Con l’asso non rischi di sballare e il banco con ${contro} è messo male: conveniva raddoppiare.` : `Con ${total} contro ${contro} eri favorito: conveniva raddoppiare la puntata e prendere una carta sola.`
  const prima = played.t === 'double' ? 'Non era una mano da raddoppiare. ' : played.t === 'split' ? 'Meglio non dividere. ' : ''
  if (best.t === 'stand') {
    if (total >= 17) return `${prima}Con ${total} meglio fermarsi: ${v.sballo ? `un’altra carta ti fa sballare ${inCento(v.sballo)}` : 'è già una mano buona'}.`
    return `${prima}Con ${contro} il banco sballa ${inCento(v.bancoSballa)}. Con ${total} meglio stare e lasciar rischiare lui.`
  }
  if (!soft && total <= 11) return `${prima}Con ${total} non puoi sballare: una carta in più va sempre presa.`
  if (soft) return `${prima}Con l’asso che vale anche 1 non puoi sballare: ${total} si poteva migliorare senza rischi.`
  return `${prima}Contro ${contro} fermarsi a ${total} si perde quasi sempre: il banco sballa solo ${inCento(v.bancoSballa)}. Meglio rischiare una carta.`
}

/** da quante puntate di differenza (media) vale la pena dirlo */
const LEAST_BET = 0.08

function judgeBlackjack(s: BlackjackState, move: BJMove): Found | null {
  const v = valoriBlackjack(s)
  if (!v) return null
  const p = v.mosse.findIndex((m) => m.t === move.t)
  if (p < 0) return null
  const b = v.resa.reduce((x, r, i) => (r > v.resa[x] ? i : x), 0)
  const lost = v.resa[b] - v.resa[p]
  if (lost < LEAST_BET) return null
  const chips = lost * s.seats[s.turn][s.sub].bet
  // prima gli errori grossi, a parità quelli con più fiches sopra
  return { best: v.mosse[b], text: blackjackText(s, move, v.mosse[b], v), cost: `Costa in media ${fiches(chips)}`, weight: lost * 10 + chips / 10 }
}

export function setteMezzoText(s: SetteMezzoState, played: SMove, best: SMove): string {
  const mie = s.cards[s.turn]
  const punti = scoreOf(mie)
  if (best.t === 'bet') {
    const alta = played.t === 'bet' && best.a > played.a
    const prima = mie[0] === MATTA ? 'la matta coperta' : cardValue(mie[0]) === 0.5 ? 'una figura coperta' : rankOf(mie[0]) === 1 ? 'un asso coperto' : `un ${rankOf(mie[0])} coperto`
    return alta ? `Avevi ${prima}: è una partenza forte, si poteva puntare di più.` : `Con ${prima} parti male: meglio puntare poco.`
  }
  const banco = s.turn === s.banco
  if (best.t === 'card') return punti <= 4 && mie.every((c) => c !== MATTA) ? `Con ${fmt(punti)} si sballa di rado e ${banco ? 'chi è rimasto ha quasi sempre di più' : 'il pari va al banco'}: meglio un’altra carta.` : banco ? `Con ${fmt(punti)} battevi troppo poco di quello che c’era sul tavolo: conveniva rischiare una carta.` : `Con ${fmt(punti)} vinci poche volte, perché il pari va al banco: conveniva rischiare una carta.`
  return banco ? `Con ${fmt(punti)} vincevi già abbastanza, e il pari è tuo: meglio fermarsi.` : `Con ${fmt(punti)} una carta ti fa sballare troppo spesso: meglio fermarsi e lasciar rischiare il banco.`
}

/** da quante fiches di differenza: un quinto di quello che c'è in gioco, e mai spiccioli */
function judgeSetteMezzo(s: SetteMezzoState, move: SMove, samples: number, rand: () => number) {
  const { moves, runs, partita } = rateSetteMezzo(s, samples, rand)
  const played = moves.findIndex((m) => same(m, move))
  if (played < 0) return null
  const avg = runs.map(mean)
  const best = avg.reduce((b, v, i) => (v > avg[b] ? i : b), 0)
  // qualche fiche in meno per difendere il vantaggio (o rischiare quando si è sotto alla fine) non è un errore
  if (partita[played] >= partita[best]) return null
  const stake = move.t === 'bet' ? 15 : s.turn === s.banco ? s.bets.reduce((t, x) => t + x, 0) : s.bets[s.turn]
  return { best: moves[best], least: Math.max(1, stake * 0.18), ...gap(runs, best, played, 1) }
}

/** tempo di ricerca per mossa: primo giro veloce su tutte, secondo giro attento solo su quelle sospette */
const FAST_MS = { dama: 250, forza4: 200 }
const SLOW_MS = { dama: 1200, forza4: 700 }

export function coachMatch(m: CoachMatch, onProgress?: (done: number) => void): CoachReport {
  if (!COACH_GAMES.includes(m.game as CoachGame)) return { judged: 0, good: 0, moments: [] }
  const game = m.game as CoachGame
  const engine = ENGINES[game]
  const rand = createRng(m.seed)
  let s = engine.create(m.seed, m.players, m.opts)
  const mine: { at: number; state: unknown; move: unknown }[] = []
  m.moves.forEach((json, at) => {
    const move = JSON.parse(json)
    // le puntate del Blackjack non si giudicano: a carte coperte sono tutte uguali
    const scelta = !(game === 'blackjack' && move.t === 'bet') && engine.legalMoves(s).length > 1
    if (engine.current(s) === m.me && scelta) mine.push({ at, state: s, move })
    s = engine.apply(s, move)
  })

  const board = game === 'dama' || game === 'forza4'
  // primo giro: si cercano le mosse sospette
  const doubts: { x: (typeof mine)[number]; size: number }[] = []
  mine.forEach((x, i) => {
    if (board) {
      const f = judgeBoard(game, x.state, x.move, FAST_MS[game])
      if (f) doubts.push({ x, size: f.weight })
    } else if (game === 'blackjack') {
      const f = judgeBlackjack(x.state as BlackjackState, x.move as BJMove)
      if (f) doubts.push({ x, size: f.weight })
    } else if (game === 'settemezzo') {
      const r = judgeSetteMezzo(x.state as SetteMezzoState, x.move as SMove, 60, rand)
      if (r && r.mean > r.least * 0.7) doubts.push({ x, size: r.mean })
    } else {
      const r = judgeCards(game, x.state, x.move, CARDS[game].first, rand)
      if (r && r.mean > CARDS[game].least * 0.7) doubts.push({ x, size: r.mean })
    }
    onProgress?.(((i + 1) / mine.length) * 0.7)
  })
  // secondo giro, con mondi nuovi: così un errore non si segnala solo per sfortuna del primo giro
  doubts.sort((a, b) => b.size - a.size)
  // nel Blackjack i conti sono già esatti: si tengono tutti
  const check = game === 'blackjack' ? doubts : doubts.slice(0, 6)
  const found: CoachMoment[] = []
  check.forEach(({ x }, i) => {
    if (board) {
      const f = judgeBoard(game, x.state, x.move, SLOW_MS[game])
      if (f) found.push({ at: x.at, state: x.state, played: x.move, ...f })
    } else if (game === 'blackjack') {
      found.push({ at: x.at, state: x.state, played: x.move, ...judgeBlackjack(x.state as BlackjackState, x.move as BJMove)! })
    } else if (game === 'settemezzo') {
      const w = x.state as SetteMezzoState
      const r = judgeSetteMezzo(w, x.move as SMove, 500, rand)
      if (r && r.mean >= r.least && r.sure > r.least * 0.3)
        found.push({ at: x.at, state: w, played: x.move, best: r.best, text: setteMezzoText(w, x.move as SMove, r.best), cost: `Costa in media ${fiches(r.mean)}`, weight: r.mean })
    } else {
      const { least, second } = CARDS[game]
      const r = judgeCards(game, x.state, x.move, second, rand)
      if (r && r.mean >= least && r.sure > least * 0.3)
        found.push({
          at: x.at,
          state: x.state,
          played: x.move,
          best: r.best,
          text: game === 'scopa' ? scopaText(x.state, x.move as ScopaPlay, r.best as ScopaPlay) : trickText(game, x.state, x.move as CardId, r.best as CardId),
          cost: `Costa in media ${points(r.mean)}`,
          weight: r.mean / least,
        })
    }
    onProgress?.(0.7 + ((i + 1) / check.length) * 0.3)
  })
  onProgress?.(1)
  const moments = found.sort((a, b) => b.weight - a.weight).slice(0, MAX_MOMENTS).sort((a, b) => a.at - b.at)
  return { judged: mine.length, good: mine.length - found.length, moments }
}
