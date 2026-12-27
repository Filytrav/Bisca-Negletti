import { cardName, type CardId, type Suit } from './cards'
import { ENGINES } from '../play/useMatch'
import { teamOfIn, type GameId } from './engine'
import type { Replay } from './replays'
import { caricoTagliato } from '../games/briscola/engine'
import { thirdsOf } from '../games/tressette/engine'

/**
 * La moviola: il colpo più bello di una partita finita, ritrovato rigiocando le mosse salvate.
 * Solo nei giochi dove il colpo è una carta che cade su altre carte: lì si rivede bene.
 */
export interface Colpo {
  /** chi ha calato la carta */
  chi: number
  /** a chi ha fatto male (chi aveva la carta migliore in tavola, o il mazzetto) */
  contro: number | null
  carta: CardId
  /** le carte già in tavola che si porta via */
  sotto: CardId[]
  titolo: string
  /** bello da 0 a 100 */
  peso: number
}
/** sotto non vale la pena rivederlo */
const MINIMO = 30
/** da qui in su la moviola parte da sola */
export const COLPACCIO = 56

const maiuscola = (t: string) => t[0].toUpperCase() + t.slice(1)

export function colpoDi(r: Pick<Replay, 'game' | 'seed' | 'opts' | 'seats' | 'moves'>): Colpo | null {
  const { game } = r
  if (!GIOCHI.has(game)) return null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const engine = ENGINES[game] as any
  const n = r.seats.length
  const squadra = (p: number) => teamOfIn(game, p, n)
  let best: Colpo | null = null
  const prova = (c: Colpo) => {
    if (c.peso >= MINIMO && (!best || c.peso > best.peso)) best = { ...c, peso: Math.min(100, c.peso) }
  }
  try {
    let s = engine.create(r.seed, n, r.opts)
    for (const testo of r.moves) {
      const mossa = JSON.parse(testo), chi = engine.current(s) as number
      const dopo = engine.apply(s, mossa)
      if (game === 'scopa' && mossa.card && mossa.take?.length) {
        const sotto = mossa.take as CardId[], tutte = sotto.length === s.table.length
        const scopa = tutte && dopo.lastMove?.scopa
        const sette = mossa.card === 'D7' || sotto.includes('D7')
        const peso = (scopa ? 30 + sotto.length * 8 : 15 + sotto.length * 5) + (sette ? 15 : 0)
        prova({ chi, contro: null, carta: mossa.card, sotto, peso, titolo: scopa && sette ? 'Scopa col settebello!' : scopa ? 'Scopa!' : sette ? 'Settebello!' : `${sotto.length} carte in un colpo` })
      } else if (game === 'rubamazzo' && mossa.take?.kind === 'steal') {
        const pila = s.piles[mossa.take.from] as CardId[]
        prova({ chi, contro: mossa.take.from, carta: mossa.card, sotto: pila.slice(-8), peso: 12 + pila.length * 4, titolo: pila.length > 1 ? `${pila.length} carte rubate` : 'Mazzetto rubato' })
      } else if (dopo.lastTrick && dopo.lastTrick !== s.lastTrick) {
        const presa = dopo.lastTrick.cards as { player: number; card: CardId }[], ultima = presa.at(-1)!
        // si rivede chi chiude la mano prendendosi tutto a un avversario
        if (dopo.lastTrick.winner === ultima.player && ultima.player === chi) {
          const sotto = presa.slice(0, -1).map((x) => x.card)
          const altri = presa.slice(0, -1).filter((x) => squadra(x.player) !== squadra(chi))
          const valore = (c: CardId) => (game === 'tressette' ? thirdsOf([c]) : puntiDi(c))
          const grossa = [...altri].sort((a, b) => valore(b.card) - valore(a.card))[0]
          if (grossa && game === 'tressette') {
            const peso = altri.reduce((t, x) => t + valore(x.card), 0) * 8
            if (valore(grossa.card) === 3) prova({ chi, contro: grossa.player, carta: ultima.card, sotto, peso, titolo: `Preso ${nome(grossa.card)}` })
          } else if (grossa) {
            const punti = dopo.lastTrick.points as number, taglio = caricoTagliato(presa, s.trump as Suit)
            prova({ chi, contro: grossa.player, carta: ultima.card, sotto, peso: punti * 2.2 + (taglio ? 10 : 0), titolo: taglio ? `${maiuscola(nome(taglio.battuta))} tagliato!`.replace(/^L’asso/, 'Asso').replace(/^Il tre/, 'Tre') : `Presa da ${punti} punti` })
          }
        }
      }
      s = dopo
    }
  } catch {
    return best
  }
  return best
}
const GIOCHI = new Set<GameId>(['briscola', 'chiamata', 'tressette', 'scopa', 'rubamazzo'])
const puntiDi = (c: CardId) => ({ 1: 11, 3: 10, 10: 4, 9: 3, 8: 2 })[Number(c.slice(1))] ?? 0
/** "l’asso di coppe", "il tre di spade" */
const nome = (c: CardId) => {
  const t = cardName(c).toLowerCase()
  return `${/^[aeiou]/.test(t) ? 'l’' : 'il '}${t}`
}
