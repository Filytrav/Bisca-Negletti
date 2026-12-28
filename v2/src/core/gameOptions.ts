import type { GameId } from './engine'
import { partenzeInStanza } from './partenze'
import { isTourGame, TOUR_OPTS } from './tournament'

/** Un'opzione di gioco scegliibile (nel torneo e negli eventi), con le scelte possibili. */
export interface OptField {
  key: string
  label: string
  choices: [string | number, string][]
}

/**
 * Le regole personalizzabili dei giochi a due. Sono le stesse della schermata di gioco normale
 * (tranne «al meglio di 3» e il numero di giocatori, che nel torneo non hanno senso).
 */
/** Sala dei poteri: si può giocare coi poteri anche nel torneo e nella serata */
const POTERI: OptField = { key: 'poteri', label: 'Poteri', choices: [[0, 'No'], [1, '⚡ Sì']] }

/** tutti i giochi, anche quelli che non vanno nel torneo: la serata li può avere tutti */
export const OPTION_FIELDS: Record<GameId, OptField[]> = {
  briscola: [{ key: 'segnali', label: 'Segnali (in 4)', choices: [[0, 'No'], [1, 'Sì']] }, POTERI],
  scopa: [
    { key: 'variant', label: 'Variante', choices: [['classica', 'Classica'], ['assi', 'D’assi']] },
    { key: 'target', label: 'Si gioca a', choices: [[11, '11'], [21, '21']] },
    POTERI,
  ],
  tressette: [{ key: 'target', label: 'Si gioca a', choices: [[11, '11'], [21, '21'], [31, '31']] }],
  settemezzo: [{ key: 'giri', label: 'Banco a testa', choices: [[2, '2 volte'], [3, '3 volte'], [5, '5 volte']] }],
  dama: [{ key: 'clock', label: 'Tempo a testa', choices: [[0, 'Senza'], [5, '5 min'], [10, '10 min']] }, POTERI],
  forza4: [POTERI],
  dadi: [POTERI],
  bugie: [],
  rubamazzo: [],
  navale: [POTERI],
  memory: [{ key: 'pairs', label: 'Coppie', choices: [[8, '8'], [12, '12'], [18, '18']] }, POTERI],
  blackjack: [{ key: 'mani', label: 'Mani', choices: [[5, '5'], [10, '10'], [15, '15']] }],
  tombola: [],
  chiamata: [],
  intesa: [{ key: 'diff', label: 'Parole', choices: [['tutte', 'Tutte'], ['facile', 'Facili'], ['media', 'Medie'], ['difficile', 'Difficili']] }],
}

/** Regole di partenza di un gioco in una serata o quando si cambia gioco: quelle del bancone, se le ha cambiate */
export function baseOpts(game: GameId): Record<string, unknown> {
  const base = isTourGame(game) ? TOUR_OPTS[game] : game === 'blackjack' ? { mani: 10 } : game === 'intesa' ? { diff: 'tutte' } : {}
  return { ...base, ...partenzeInStanza(game, OPTION_FIELDS[game]) }
}

/** Riassunto leggibile delle regole scelte, es. «D’assi · a 21». Vuoto se sono quelle base. */
export function describeOpts(game: GameId, opts: Record<string, unknown> = {}): string {
  return OPTION_FIELDS[game]
    .map((f) => {
      const v = opts[f.key]
      const c = f.choices.find(([x]) => x === v)
      if (!c) return null
      if (f.key === 'target') return `a ${c[1]}`
      if (f.key === 'clock') return v ? `${c[1]} a testa` : null
      if (f.key === 'giri') return `banco ${c[1]}`
      if (f.key === 'pairs') return `${c[1]} coppie`
      if (f.key === 'mani') return `${c[1]} mani`
      if (f.key === 'diff') return v === 'tutte' ? null : `parole ${c[1].toLowerCase()}`
      if (f.key === 'segnali') return v && !opts.poteri ? 'coi segnali' : null
      if (f.key === 'poteri') return v ? '⚡ poteri' : null
      return c[1]
    })
    .filter(Boolean)
    .join(' · ')
}
