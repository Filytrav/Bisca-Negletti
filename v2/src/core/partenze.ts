import { useBar, type Scelta } from './bar'
import type { GameId } from './engine'
import type { OptField } from './gameOptions'

/**
 * Come si apre la scheda di un gioco per chi non ha ancora scelto niente: lo decide il bancone (BanconeVetrina, "Partenza").
 * Chi ha già giocato ritrova le sue ultime scelte (core/scelte.ts). Le stesse valgono per il gioco appena scelto in stanza e in serata.
 */
export interface Partenza {
  /** il nome che ha in GameSetup */
  chiave: string
  label: string
  /** quella del gioco, se il bancone non dice altro */
  base: Scelta
  scelte: [Scelta, string][]
  /** il nome della stessa regola nelle stanze (core/gameOptions.ts), se c'è */
  stanza?: string
}

const LIVELLO: Partenza = { chiave: 'level', label: 'Livello dei bot', base: 'medio', scelte: [['facile', 'Facile'], ['medio', 'Medio'], ['difficile', 'Difficile']] }
const MEGLIO: Partenza = { chiave: 'bestOf', label: 'Partita', base: 1, scelte: [[1, 'Singola'], [3, 'Al meglio di 3']] }

export const PARTENZE: Partial<Record<GameId, Partenza[]>> = {
  briscola: [LIVELLO, MEGLIO, { chiave: 'segnali', stanza: 'segnali', label: 'Segnali in 4', base: false, scelte: [[false, 'No'], [true, 'Sì']] }],
  scopa: [
    LIVELLO,
    { chiave: 'target', stanza: 'target', label: 'Si gioca a', base: 11, scelte: [[11, '11'], [21, '21']] },
    { chiave: 'variant', stanza: 'variant', label: 'Variante', base: 'classica', scelte: [['classica', 'Classica'], ['assi', 'D’assi']] },
  ],
  tressette: [LIVELLO, { chiave: 'tTarget', stanza: 'target', label: 'Si gioca a', base: 21, scelte: [[21, '21'], [31, '31']] }],
  settemezzo: [LIVELLO, { chiave: 'giri', stanza: 'giri', label: 'Banco a testa', base: 3, scelte: [[2, '2 volte'], [3, '3 volte'], [5, '5 volte']] }],
  blackjack: [{ chiave: 'mani', stanza: 'mani', label: 'Mani', base: 10, scelte: [[5, '5'], [10, '10'], [15, '15']] }],
  dama: [LIVELLO, MEGLIO, { chiave: 'clock', stanza: 'clock', label: 'Tempo a testa', base: 0, scelte: [[0, 'Senza'], [5, '5 min'], [10, '10 min']] }],
  forza4: [LIVELLO, MEGLIO],
  navale: [LIVELLO, MEGLIO],
  dadi: [LIVELLO],
  bugie: [LIVELLO],
  rubamazzo: [LIVELLO],
  chiamata: [LIVELLO],
  memory: [LIVELLO, { chiave: 'pairs', stanza: 'pairs', label: 'Coppie', base: 12, scelte: [[8, '8'], [12, '12'], [18, '18']] }],
  intesa: [
    { chiave: 'diff', stanza: 'diff', label: 'Parole', base: 'tutte', scelte: [['tutte', 'Tutte'], ['facile', 'Facili'], ['media', 'Medie'], ['difficile', 'Difficili']] },
    { chiave: 'raddoppio', label: 'Raddoppio', base: true, scelte: [[true, 'Sì'], [false, 'No']] },
  ],
}

/** quella decisa dal bancone, se è ancora tra quelle possibili */
export const partenzaDi = (g: GameId, p: Partenza): Scelta | undefined => {
  const v = useBar.getState().partenze[g]?.[p.chiave]
  return p.scelte.some(([x]) => x === v) ? v : undefined
}
/** le regole decise dal bancone, coi nomi e i valori delle stanze */
export function partenzeInStanza(g: GameId, campi: OptField[]): Record<string, string | number> {
  return Object.fromEntries((PARTENZE[g] ?? []).flatMap((p) => {
    const v = partenzaDi(g, p), n = typeof v === 'boolean' ? Number(v) : v
    return n !== undefined && campi.some((c) => c.key === p.stanza && c.choices.some(([x]) => x === n)) ? [[p.stanza!, n]] : []
  }))
}
