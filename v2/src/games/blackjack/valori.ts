import { blackjack, cardPoints, makeDeck, rankOf, totalOf, type BJCard, type BJMove, type BlackjackState } from './engine'

/** quante carte di ogni valore non si sono ancora viste: indice 1 = assi, 10 = dieci e figure */
function restano(s: BlackjackState): number[] {
  const viste = new Set<BJCard>([...s.seats.flatMap((hs) => hs.flatMap((h) => h.cards)), s.dealer[0]])
  const c = Array(11).fill(0)
  for (const x of makeDeck()) if (!viste.has(x)) c[cardPoints(x)]++
  return c
}

const VALORI = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
type Mano = { base: number; asso: boolean }
const migliore = (m: Mano) => (m.asso && m.base + 10 <= 21 ? m.base + 10 : m.base)
const piu = (m: Mano, v: number): Mano => ({ base: m.base + v, asso: m.asso || v === 1 })

export interface ValoriMano {
  mosse: BJMove[]
  /** quanto rende in media ogni mossa, in puntate */
  resa: number[]
  /** probabilità che il banco sballi */
  bancoSballa: number
  /** probabilità di sballare con una carta in più */
  sballo: number
}

/**
 * Per l'allenatore: quanto rende in media ogni mossa del Blackjack, contando solo le carte non ancora viste.
 * È un conto, non una simulazione: ogni carta esce con la probabilità che ha adesso (il mazzo è di 104, cambia pochissimo).
 */
export function valoriBlackjack(s: BlackjackState): ValoriMano | null {
  if (s.phase !== 'play') return null
  const h = s.seats[s.turn]?.[s.sub]
  if (!h || h.done) return null
  const conta = restano(s)
  const tot = conta.reduce((a, b) => a + b, 0)
  const p = conta.map((x) => x / tot)

  // come può finire il banco: indice = totale, 22 = sballato
  const fine = Array(23).fill(0)
  const tira = (m: Mano, q: number) => {
    const t = migliore(m)
    if (t > 21) return void (fine[22] += q)
    if (t >= 17) return void (fine[t] += q)
    for (const v of VALORI) if (p[v]) tira(piu(m, v), q * p[v])
  }
  // la seconda carta del banco è coperta, ma un blackjack si sarebbe già scoperto
  const su = cardPoints(s.dealer[0])
  const vieta = su === 1 ? 10 : su === 10 ? 1 : 0
  const libero = 1 - (vieta ? p[vieta] : 0)
  const inizio: Mano = { base: su, asso: su === 1 }
  for (const v of VALORI) if (v !== vieta && p[v]) tira(piu(inizio, v), p[v] / libero)

  const sto = (t: number) => {
    if (t > 21) return -1
    let e = fine[22]
    for (let d = 17; d <= 21; d++) e += d < t ? fine[d] : d > t ? -fine[d] : 0
    return e
  }
  const memo = new Map<string, number>()
  const carta = (m: Mano): number => {
    const k = `${m.base}${m.asso}`
    const gia = memo.get(k)
    if (gia !== undefined) return gia
    const e = VALORI.reduce((a, v) => a + p[v] * gioca(piu(m, v)), 0)
    memo.set(k, e)
    return e
  }
  const gioca = (m: Mano): number => {
    const t = migliore(m)
    return t >= 21 ? sto(t) : Math.max(sto(t), carta(m))
  }
  const doppio = (m: Mano) => 2 * VALORI.reduce((a, v) => a + p[v] * sto(migliore(piu(m, v))), 0)

  const mia: Mano = { base: h.cards.reduce((t, c) => t + cardPoints(c), 0), asso: h.cards.some((c) => rankOf(c) === 'A') }
  const impegnate = s.seats[s.turn].reduce((t, x) => t + x.bet, 0)
  // dopo aver diviso resta da raddoppiare solo se avanzano altre fiches
  const avanza = s.chips[s.turn] - impegnate - h.bet >= h.bet
  const dividi = () => {
    const v = cardPoints(h.cards[0])
    const una: Mano = { base: v, asso: v === 1 }
    return 2 * VALORI.reduce((a, x) => {
      const m = piu(una, x)
      return a + p[x] * (v === 1 ? sto(migliore(m)) : Math.max(gioca(m), avanza && migliore(m) < 21 ? doppio(m) : -9))
    }, 0)
  }
  const mosse = blackjack.legalMoves(s)
  const resa = mosse.map((m) => (m.t === 'hit' ? carta(mia) : m.t === 'double' ? doppio(mia) : m.t === 'split' ? dividi() : sto(totalOf(h.cards).total)))
  const sballo = VALORI.reduce((a, v) => a + (migliore(piu(mia, v)) > 21 ? p[v] : 0), 0)
  return { mosse, resa, bancoSballa: fine[22], sballo }
}
