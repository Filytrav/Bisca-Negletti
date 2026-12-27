import { teamOfIn, type Engine, type GameId, type GameResult } from './engine'
import { matchFacts } from './matchFacts'

/**
 * Momenti della serata: i colpi migliori di ogni partita, rifatti dalle mosse giocate.
 * Li calcola l'host a fine partita e li salva nella stanza, così tutti vedono gli stessi.
 */
export type MomentKind = 'scope' | 'settebello' | 'smazzata' | 'presa' | 'reale' | 'damone' | 'bugiardi' | 'bluff' | 'ladro' | 'bomba' | 'filotto' | 'blackjack' | 'tombola' | 'lampo' | 'rimonta' | 'dominio'

export interface Moment {
  k: MomentKind
  /** numero del colpo (scope fatte, punti recuperati…) */
  v: number
  /** posti di chi l'ha fatto (in coppia sono due) */
  s: number[]
}

interface Rule {
  title: string
  /** sotto questo numero non è un momento da ricordare */
  min: number
  /** quanto vale, per scegliere i migliori della serata */
  weight: (v: number) => number
  text: (v: number) => string
}

const plural = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`

export const MOMENTS: Record<MomentKind, Rule> = {
  tombola: { title: 'Tombola!', min: 1, weight: () => 80, text: () => 'cartella piena' },
  rimonta: { title: 'Rimonta', min: 1, weight: (v) => 60 + Math.min(v, 30), text: (v) => `sotto di ${v}, poi la vittoria` },
  bomba: { title: 'Bomba a segno', min: 1, weight: () => 60, text: () => 'nave affondata con la bomba' },
  reale: { title: 'Sette e mezzo reale', min: 1, weight: () => 58, text: () => 'sette e mezzo con due carte' },
  lampo: { title: 'Vittoria lampo', min: 1, weight: () => 55, text: (v) => `chiusa in ${plural(v, 'mossa', 'mosse')}` },
  blackjack: { title: 'Blackjack!', min: 1, weight: (v) => 45 + v * 12, text: (v) => (v === 1 ? 'ventuno con due carte' : `${v} blackjack nella stessa partita`) },
  scope: { title: 'Pioggia di scope', min: 2, weight: (v) => 40 + v * 7, text: (v) => plural(v, 'scopa', 'scope') },
  presa: { title: 'Presa d’oro', min: 21, weight: (v) => 25 + v, text: (v) => `${v} punti in una mano sola` },
  damone: { title: 'Presa multipla', min: 2, weight: (v) => 30 + v * 12, text: (v) => `${v} pedine mangiate in un colpo` },
  filotto: { title: 'Memoria di ferro', min: 3, weight: (v) => 30 + v * 8, text: (v) => `${v} coppie di fila` },
  ladro: { title: 'Mani lunghe', min: 2, weight: (v) => 35 + v * 7, text: (v) => plural(v, 'mazzetto rubato', 'mazzetti rubati') },
  bugiardi: { title: 'Occhio di falco', min: 2, weight: (v) => 35 + v * 7, text: (v) => plural(v, 'bugiardo smascherato', 'bugiardi smascherati') },
  bluff: { title: 'Faccia di bronzo', min: 2, weight: (v) => 32 + v * 6, text: (v) => plural(v, 'bluff passato liscio', 'bluff passati lisci') },
  smazzata: { title: 'Smazzata perfetta', min: 9, weight: (v) => 30 + v * 2, text: (v) => `${v} punti in una smazzata` },
  settebello: { title: 'Settebello', min: 1, weight: (v) => 25 + v * 5, text: (v) => (v === 1 ? 'preso' : `preso ${v} volte`) },
  dominio: { title: 'Dominio totale', min: 1, weight: () => 50, text: (v) => `${v} a 0` },
}

/** punteggio parziale per squadra, per accorgersi delle rimonte (null = gioco senza parziale) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function partial(game: GameId, s: any, engine: Engine<any, any>): number[] | null {
  switch (game) {
    case 'scopa':
    case 'tressette':
      return s.totals
    case 'settemezzo':
      return s.chips
    case 'briscola':
    case 'rubamazzo':
    case 'dama':
      return engine.result(s).teamScores
    case 'memory':
      return s.scores
    default:
      return null
  }
}
/** di quanto bisogna essere stati sotto perché sia una rimonta */
const COMEBACK: Partial<Record<GameId, number>> = { scopa: 4, tressette: 6, settemezzo: 30, briscola: 25, rubamazzo: 8, dama: 3, memory: 3 }

export interface MomentsInput {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  engine: Engine<any, any>
  game: GameId
  seed: number
  seats: number
  opts?: Record<string, unknown>
  moves: unknown[]
  result: GameResult
}

/** I momenti di una partita, dal migliore. I posti sono quelli della partita. */
export function momentsOf({ engine, game, seed, seats, opts, moves, result }: MomentsInput): Moment[] {
  const out: Moment[] = []
  const add = (k: MomentKind, v: number, s: number[]) => {
    if (v >= MOMENTS[k].min && s.length) out.push({ k, v, s })
  }
  const all = Array.from({ length: seats }, (_, i) => i)
  const team = (t: number) => all.filter((i) => teamOfIn(game, i, seats) === t)

  // si rigioca la partita: chi muove, prese e parziali
  let s = engine.create(seed, seats, opts)
  const played: { player: number; move: unknown }[] = []
  const behind = result.teamScores.map(() => 0)
  const bestTrick = { points: 0, by: -1 }
  const naturals = all.map(() => 0)
  for (const move of moves) {
    const player = engine.current(s)
    let next
    try {
      next = engine.apply(s, move)
    } catch {
      break
    }
    played.push({ player, move })
    if ((game === 'briscola' || game === 'chiamata') && next.lastTrick && next.lastTrick !== s.lastTrick && next.lastTrick.points > bestTrick.points) {
      bestTrick.points = next.lastTrick.points
      bestTrick.by = next.lastTrick.winner
    }
    if (game === 'blackjack' && next.lastHand && next.lastHand !== s.lastHand) (next.lastHand.outcomes as string[][]).forEach((o, i) => o.includes('blackjack') && naturals[i]++)
    const p = partial(game, next, engine)
    p?.forEach((mine, t) => {
      const rival = Math.max(...p.filter((_, x) => x !== t))
      behind[t] = Math.max(behind[t], rival - mine)
    })
    s = next
  }

  const facts = (viewer: number) => matchFacts({ game, seed, seats, opts, moves: played, viewer })
  if (game === 'scopa' || game === 'tressette')
    for (const t of [0, 1]) {
      const f = facts(t)
      add('scope', f.scope, team(t))
      add('settebello', f.settebelli, team(t))
      add('smazzata', f.bestRound, team(t))
    }
  else
    for (const i of all) {
      const f = facts(i)
      add('reale', f.reale ? 1 : 0, [i])
      add('damone', f.bestCapture, [i])
      add('bugiardi', f.caught, [i])
      add('bluff', f.bluffs, [i])
      add('ladro', f.steals, [i])
      add('bomba', f.bombSunk ? 1 : 0, [i])
      add('filotto', f.bestRun, [i])
      add('blackjack', naturals[i], [i])
    }
  if (bestTrick.by >= 0) add('presa', bestTrick.points, [bestTrick.by])
  if (game === 'tombola') {
    const w = (s.won as { prize: string; winners: [number, number][] }[]).find((x) => x.prize === 'tombola')
    if (w) add('tombola', 1, [...new Set(w.winners.map(([p]) => p))])
  }
  if (result.winners.length === 1) {
    const w = result.winners[0]
    const need = COMEBACK[game]
    if (need && behind[w] >= need) add('rimonta', behind[w], team(w))
    if (game === 'forza4' && played.length <= 13) add('lampo', played.filter((x) => x.player === w).length, team(w))
    const others = result.teamScores.filter((_, t) => t !== w)
    if (['briscola', 'scopa', 'tressette', 'memory'].includes(game) && others.every((x) => x === 0)) add('dominio', result.teamScores[w], team(w))
  }
  return out.sort(byWeight)
}

const weight = (m: Moment) => MOMENTS[m.k].weight(m.v)
const byWeight = (a: Moment, b: Moment) => weight(b) - weight(a)

/** I migliori della serata: al massimo n, senza ripetere lo stesso tipo di colpo finché si può. */
export function bestMoments(games: { game: GameId; moments?: Moment[] | null }[], n = 5): (Moment & { game: GameId; idx: number })[] {
  const list = games.flatMap((g, idx) => (g.moments ?? []).map((m) => ({ ...m, game: g.game, idx }))).sort(byWeight)
  const first = list.filter((m, i) => list.findIndex((x) => x.k === m.k) === i)
  const rest = list.filter((m) => !first.includes(m))
  return [...first, ...rest].slice(0, n).sort(byWeight)
}
