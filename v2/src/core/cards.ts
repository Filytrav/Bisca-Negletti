/** Mazzo italiano da 40 carte. Rank: 1 = Asso ... 7, 8 = Fante, 9 = Cavallo, 10 = Re. */
export type Suit = 'C' | 'D' | 'S' | 'B' // Coppe, Denari, Spade, Bastoni
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
export type CardId = `${Suit}${Rank}`

export const SUITS: Suit[] = ['C', 'D', 'S', 'B']
export const RANKS: Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

export const SUIT_NAMES: Record<Suit, string> = { C: 'Coppe', D: 'Denari', S: 'Spade', B: 'Bastoni' }
export const RANK_NAMES: Record<Rank, string> = {
  1: 'Asso', 2: 'Due', 3: 'Tre', 4: 'Quattro', 5: 'Cinque', 6: 'Sei', 7: 'Sette', 8: 'Fante', 9: 'Cavallo', 10: 'Re',
}

export const suitOf = (c: CardId) => c[0] as Suit
export const rankOf = (c: CardId) => Number(c.slice(1)) as Rank
export const cardName = (c: CardId) => `${RANK_NAMES[rankOf(c)]} di ${SUIT_NAMES[suitOf(c)]}`

export const fullDeck = (): CardId[] => SUITS.flatMap((s) => RANKS.map((r) => `${s}${r}` as CardId))

/** ordine dei semi nella mano: Denari, Coppe, Spade, Bastoni */
const SUIT_ORDER: Record<Suit, number> = { D: 0, C: 1, S: 2, B: 3 }
/** La mano in ordine: per seme, e dentro il seme dalla più piccola alla più grande (Asso … Re). */
export const sortHand = (cards: readonly CardId[]) => [...cards].sort((a, b) => SUIT_ORDER[suitOf(a)] - SUIT_ORDER[suitOf(b)] || rankOf(a) - rankOf(b))
