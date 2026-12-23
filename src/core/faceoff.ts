import type { CardId } from './cards'
import { teamOfIn, type GameId } from './engine'
import { MOMENTS, momentsOf, type MomentKind, type MomentsInput } from './moments'
import { thirdsOf } from '../games/tressette/engine'

/**
 * Testa a testa più ricco: ultime partite, vittoria più larga, carta migliore e colpi di tutti e due.
 * Si rifà dalle mosse a fine partita online, quindi vale solo per le partite giocate dalla v116.
 */
export type Outcome = 'win' | 'lose' | 'draw'

export interface Duel {
  t: number
  g: GameId
  o: Outcome
  /** punti miei e suoi, solo nei giochi dove hanno senso */
  me?: number
  opp?: number
}
export type BestShots = Partial<Record<MomentKind, { v: number; g: GameId }>>
/** giochi dove una carta "porta punti"; il Tressette si conta in terzi */
export type CardGame = 'briscola' | 'chiamata' | 'tressette'

export interface FaceOffDetail {
  /** dalla più nuova, al massimo KEEP */
  last?: Duel[]
  /** vittorie più larghe, mia e sua */
  wide?: { me?: Duel; opp?: Duel }
  /** punti presi con ogni mia carta che ha vinto la mano */
  cards?: Partial<Record<CardGame, Partial<Record<CardId, number>>>>
  shots?: { me?: BestShots; opp?: BestShots }
}

/** partite tenute per avversario: bastano per la serie in corso senza gonfiare il profilo */
export const KEEP = 20
const SCORED: GameId[] = ['briscola', 'scopa', 'tressette', 'rubamazzo', 'memory', 'dama']
const CARD_GAMES: GameId[] = ['briscola', 'chiamata', 'tressette']

/** quanto è larga una vittoria: conta il distacco rispetto ai punti in gioco, così giochi diversi si confrontano */
const width = (d: Duel) => Math.abs(d.me! - d.opp!) / Math.max(1, d.me! + d.opp!)
const wider = (a?: Duel, b?: Duel) => (!a ? b : !b ? a : width(b) > width(a) ? b : a)
/** nella vittoria lampo meno mosse è meglio, in tutto il resto conta il numero più alto */
const better = (k: MomentKind, a: number, b: number) => (k === 'lampo' ? b < a : b > a)

function mergeShots(a: BestShots = {}, b: BestShots = {}): BestShots {
  const out = { ...a }
  for (const [k, x] of Object.entries(b) as [MomentKind, { v: number; g: GameId }][]) {
    const cur = out[k]
    if (!cur || better(k, cur.v, x.v)) out[k] = x
  }
  return out
}

/** Somma due testa a testa: una partita nuova su quelle vecchie, oppure due dispositivi dello stesso account. */
export function mergeDetail(a: FaceOffDetail, b: FaceOffDetail): FaceOffDetail {
  const out: FaceOffDetail = {}
  const last = [...(a.last ?? []), ...(b.last ?? [])].sort((x, y) => y.t - x.t).slice(0, KEEP)
  if (last.length) out.last = last
  // niente campi "undefined": Firestore li rifiuta
  const me = wider(a.wide?.me, b.wide?.me)
  const opp = wider(a.wide?.opp, b.wide?.opp)
  if (me || opp) out.wide = { ...(me ? { me } : {}), ...(opp ? { opp } : {}) }
  if (a.cards || b.cards) {
    out.cards = {}
    for (const src of [a.cards, b.cards])
      for (const [g, list] of Object.entries(src ?? {}) as [CardGame, Partial<Record<CardId, number>>][]) {
        const sum = (out.cards[g] = { ...out.cards[g] })
        for (const [c, v] of Object.entries(list) as [CardId, number][]) sum[c] = (sum[c] ?? 0) + v
      }
  }
  if (a.shots || b.shots) out.shots = { me: mergeShots(a.shots?.me, b.shots?.me), opp: mergeShots(a.shots?.opp, b.shots?.opp) }
  return out
}

/** Cosa aggiunge una partita appena finita, visto da `me` contro `opp` (posti della partita). */
export function detailOf(input: MomentsInput, me: number, opp: number, t = Date.now()): FaceOffDetail {
  const { engine, game, seed, seats, opts, moves, result } = input
  const mine = teamOfIn(game, me, seats)
  const theirs = teamOfIn(game, opp, seats)
  const o: Outcome = result.winners.length === 0 ? 'draw' : result.winners.includes(mine) ? 'win' : 'lose'
  const scored = SCORED.includes(game)
  const duel: Duel = { t, g: game, o, ...(scored ? { me: result.teamScores[mine] ?? 0, opp: result.teamScores[theirs] ?? 0 } : {}) }
  const out: FaceOffDetail = { last: [duel] }
  if (scored && duel.me! > duel.opp! && o === 'win') out.wide = { me: duel }
  // in tanti a perdere: la vittoria larga è sua solo se ha vinto davvero lui
  if (scored && duel.opp! > duel.me! && result.winners.includes(theirs)) out.wide = { opp: duel }

  if (CARD_GAMES.includes(game)) {
    const sum: Partial<Record<CardId, number>> = {}
    let s = engine.create(seed, seats, opts)
    for (const move of moves) {
      let next
      try {
        next = engine.apply(s, move)
      } catch {
        break
      }
      const L = next.lastTrick as { cards: { player: number; card: CardId }[]; winner: number; points?: number; saved?: { points: number }[] } | null
      if (L && L !== s.lastTrick && L.winner === me) {
        const card = L.cards.find((x) => x.player === me)?.card
        const pts = game === 'tressette' ? thirdsOf(L.cards.map((x) => x.card)) : (L.points ?? 0) - (L.saved ?? []).reduce((a, x) => a + x.points, 0)
        if (card && pts > 0) sum[card] = (sum[card] ?? 0) + pts
      }
      s = next
    }
    if (Object.keys(sum).length) out.cards = { [game]: sum }
  }

  const shots = { me: {} as BestShots, opp: {} as BestShots }
  for (const m of momentsOf(input)) {
    if (m.s.includes(me)) shots.me = mergeShots(shots.me, { [m.k]: { v: m.v, g: game } })
    if (m.s.includes(opp)) shots.opp = mergeShots(shots.opp, { [m.k]: { v: m.v, g: game } })
  }
  if (Object.keys(shots.me).length || Object.keys(shots.opp).length) out.shots = shots
  return out
}

/** Serie in corso: quante partite di fila con lo stesso esito (null se l'ultima è un pari). */
export function currentRun(last: Duel[] = []): { o: 'win' | 'lose'; n: number } | null {
  const o = last[0]?.o
  if (!o || o === 'draw') return null
  const stop = last.findIndex((d) => d.o !== o)
  return { o, n: stop < 0 ? last.length : stop }
}

/** La carta che ha portato più punti, tra tutti i giochi. */
export function topCard(cards: FaceOffDetail['cards'] = {}): { g: CardGame; card: CardId; points: number } | null {
  let best: { g: CardGame; card: CardId; points: number } | null = null
  for (const [g, list] of Object.entries(cards) as [CardGame, Partial<Record<CardId, number>>][])
    for (const [card, v] of Object.entries(list) as [CardId, number][]) {
      const points = g === 'tressette' ? Math.floor(v / 3) : v
      if (points > 0 && (!best || points > best.points)) best = { g, card, points }
    }
  return best
}

/** I colpi migliori da mostrare, dal più bello. */
export const topShots = (s: BestShots = {}, n = 3) =>
  (Object.entries(s) as [MomentKind, { v: number; g: GameId }][])
    .filter(([k]) => MOMENTS[k])
    .map(([k, x]) => ({ k, ...x }))
    .sort((a, b) => MOMENTS[b.k].weight(b.v) - MOMENTS[a.k].weight(a.v))
    .slice(0, n)
