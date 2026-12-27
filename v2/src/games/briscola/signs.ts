import { rankOf, suitOf, type CardId, type Rank } from '../../core/cards'
import { teamOf } from '../../core/engine'
import { createRng } from '../../core/rng'
import { POINTS, type BriscolaState } from './engine'

/** Segnali al compagno nella Briscola a 4: sono sempre sinceri, uno per presa, e gli avversari ogni tanto li beccano. */
export type SignId = 'ace' | 'three' | 'king' | 'horse' | 'jack' | 'load' | 'none'

export interface Sign {
  by: number
  sign: SignId
  /** la carta segnalata; manca in "niente" */
  card?: CardId
  /** presa in cui è stato fatto */
  at: number
  /** gli avversari se ne sono accorti */
  caught: boolean
}

export const SIGN_INFO: Record<SignId, { face: string; name: string; gesture: string; text: string }> = {
  ace: { face: '😗', name: 'Asso', gesture: 'labbra strette', text: 'ho l’Asso di briscola' },
  three: { face: '😏', name: 'Tre', gesture: 'bocca storta', text: 'ho il Tre di briscola' },
  king: { face: '🙄', name: 'Re', gesture: 'occhi al cielo', text: 'ho il Re di briscola' },
  horse: { face: '🤷', name: 'Cavallo', gesture: 'spalla alzata', text: 'ho il Cavallo di briscola' },
  jack: { face: '😛', name: 'Fante', gesture: 'punta della lingua', text: 'ho il Fante di briscola' },
  load: { face: '😉', name: 'Carico', gesture: 'occhiolino', text: 'ho un Asso o un Tre che non è di briscola' },
  none: { face: '😌', name: 'Niente', gesture: 'occhi chiusi', text: 'non ho né briscole né carichi' },
}

/** un segnale su quattro viene beccato */
const CAUGHT = 0.25
const TRUMP_SIGN: Partial<Record<Rank, SignId>> = { 1: 'ace', 3: 'three', 10: 'king', 9: 'horse', 8: 'jack' }

/** segnali che il giocatore può fare senza mentire, dal più importante */
export function truthfulSigns(s: BriscolaState, p: number): { sign: SignId; card?: CardId }[] {
  const hand = s.hands[p]
  const order: SignId[] = ['ace', 'three', 'king', 'horse', 'jack', 'load']
  const out = hand.flatMap((card): { sign: SignId; card?: CardId }[] => {
    if (suitOf(card) === s.trump) {
      const sign = TRUMP_SIGN[rankOf(card)]
      return sign ? [{ sign, card }] : []
    }
    return POINTS[rankOf(card)] >= 10 ? [{ sign: 'load', card }] : []
  })
  const known = new Set(out.map((x) => x.sign))
  if (known.size) return order.filter((x) => known.has(x)).map((x) => out.find((y) => y.sign === x)!)
  return hand.length && !hand.some((c) => suitOf(c) === s.trump) ? [{ sign: 'none' }] : []
}

/** Segnali ancora veri: la carta è in mano, "niente" vale solo per la presa in cui è fatto. */
export const liveSigns = (s: BriscolaState): Sign[] => (s.signs ?? []).filter((x) => (x.card ? s.hands[x.by].includes(x.card) : x.at === s.tricksPlayed))

/** Quelli che un giocatore conosce: i suoi, del compagno e degli avversari beccati. */
export const signsFor = (s: BriscolaState, p: number): Sign[] => liveSigns(s).filter((x) => x.caught || teamOf(x.by, s.n) === teamOf(p, s.n))

/** segnali che chi è di turno può fare adesso: uno per presa e mai due volte lo stesso */
export function availableSigns(s: BriscolaState) {
  if (!s.signs || s.signs.some((x) => x.by === s.turn && x.at === s.tricksPlayed)) return []
  const mine = liveSigns(s).filter((x) => x.by === s.turn)
  return truthfulSigns(s, s.turn).filter((x) => !mine.some((y) => y.sign === x.sign))
}

export function applySign(s: BriscolaState, sign: SignId): BriscolaState {
  if (!s.signs) throw new Error('Segnali non attivi')
  const ok = availableSigns(s).find((x) => x.sign === sign)
  if (!ok) throw new Error('Segnale non valido')
  // "a caso" ma uguale per tutti: dipende dalle carte in mano a chi segnala
  const salt = s.hands[s.turn].join('').split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, s.tricksPlayed * 977 + s.turn * 131)
  return { ...s, signs: [...liveSigns(s), { by: s.turn, ...ok, at: s.tricksPlayed, caught: createRng(salt)() < CAUGHT }] }
}
