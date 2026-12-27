import { BRAND } from './brand'
import { GAME_IDS, siVede, type GameId } from './engine'
import type { Achievement, HistoryEntry, MatchSummary, Progress, StatsSnapshot } from './stats'

/**
 * Le medaglie quasi impossibili: fuori da ogni platino, una sfida e basta.
 * Tra parentesi quante partite ci vogliono in media, misurate facendo giocare i bot tra loro.
 */
interface Impossibile {
  id: string
  title: string
  text: string
  goal: number
  unit: string
  /** meno è meglio */
  basso?: boolean
  /** se è di un gioco che una versione può nascondere */
  game?: GameId
  /** il risultato di questa partita, se conta */
  vale?: (m: MatchSummary) => number | undefined | false
}
const vinta = (m: MatchSummary) => m.outcome === 'win'
const colProf = (m: MatchSummary) => vinta(m) && m.vsBotLevel === 'difficile'

const LISTA: Impossibile[] = [
  // 1 su 430 contro il facile, col Professore molto meno
  { id: 'imp-cappotto', title: 'Professore a zero', text: 'Fai cappotto a Briscola contro il Professore', goal: 0, unit: 'punti concessi', basso: true, vale: (m) => m.game === 'briscola' && colProf(m) && m.opponentPoints },
  // 1 su 270
  { id: 'imp-scopa', title: 'Impresa di pulizie', text: 'Fai 7 scope in una partita a 11 punti', goal: 7, unit: 'scope', vale: (m) => m.game === 'scopa' && !!m.flags?.includes('a-11') && m.scope },
  // da 1 su 220 (3 banchi a testa) a 1 su 100 (5 banchi)
  { id: 'imp-reali', game: 'settemezzo', title: 'Casa reale', text: 'Fai 3 sette e mezzo reali nella stessa partita', goal: 3, unit: 'reali', vale: (m) => m.game === 'settemezzo' && m.reali },
  // 1 su 1200 in 10 mani, 1 su 240 in 15
  { id: 'imp-blackjack', game: 'blackjack', title: 'Contava le carte', text: 'Fai 4 blackjack nella stessa partita', goal: 4, unit: 'blackjack', vale: (m) => m.game === 'blackjack' && m.blackjack },
  // 1 su 700
  { id: 'imp-rubamazzo', title: 'Tutto mio', text: 'Finisci una partita di Rubamazzo con tutte e 40 le carte', goal: 40, unit: 'carte', vale: (m) => m.game === 'rubamazzo' && m.myScore },
  // 1 su 150
  { id: 'imp-dadi', title: 'Macchina della verità', text: 'Smaschera 8 bugiardi in una partita ai Dadi', goal: 8, unit: 'bugiardi', vale: (m) => m.game === 'dadi' && m.caught },
  // 1 su 27, ma per chi ricorda ogni carta
  { id: 'imp-memory', title: 'Memoria totale', text: 'A Memory trova 10 coppie di fila nello stesso turno', goal: 10, unit: 'coppie', vale: (m) => m.game === 'memory' && m.fila },
  // 1 su 140
  { id: 'imp-navale', title: 'Vista a raggi X', text: 'Vinci a Battaglia navale con al massimo 28 colpi', goal: 28, unit: 'colpi', basso: true, vale: (m) => m.game === 'navale' && vinta(m) && m.colpi },
  { id: 'imp-dama', title: 'Quasi intatti', text: 'Batti il Professore a Dama perdendo al massimo 4 pezzi', goal: 4, unit: 'pezzi persi', basso: true, vale: (m) => m.game === 'dama' && colProf(m) && m.persi },
  // 1 su 65
  { id: 'imp-bugie', title: 'Nessuno mi ha visto', text: 'Vinci a Carte bugiarde contro tre Professori senza perdere una vita', goal: 1, unit: '', vale: (m) => m.game === 'bugie' && vinta(m) && !!m.flags?.includes('vite-intatte') && !!m.flags.includes('tre-prof') && 1 },
  // 1 su 256 per chi vince una volta su due
  { id: 'imp-giro', title: 'Giro del bar', text: 'Batti il Professore in 8 giochi diversi, uno dopo l’altro, senza mai perdere', goal: 8, unit: 'giochi' },
  { id: 'imp-platini', title: BRAND.definitivo, text: 'Vinci la coppa d’oro di tutti i giochi. La Tombola no: c’è solo a Natale', goal: GAME_IDS.length - 1, unit: 'coppe d’oro' },
]

export const IMPOSSIBILI: Achievement[] = LISTA.filter((x) => !x.game || siVede(x.game)).map(({ id, title, text }) => ({ id, title, text, kind: 'impossibile' }))
export const PIU_BASSO = LISTA.filter((x) => x.basso).map((x) => x.id)

/** quanto si è fatto in questa partita per ognuna (la Sala dei poteri non conta) */
export function meglioImpossibili(m: MatchSummary): Record<string, number> {
  if (m.powers) return {}
  return Object.fromEntries(LISTA.map((x) => [x.id, x.vale?.(m)] as const).filter((x): x is [string, number] => typeof x[1] === 'number'))
}

/** undefined = non è una di queste; null = non c'è ancora niente da mostrare */
export function progressoImpossibile(id: string, t: StatsSnapshot): Progress | null | undefined {
  const x = LISTA.find((y) => y.id === id)
  if (!x) return undefined
  if (id === 'imp-platini') return { cur: GAME_IDS.filter((g) => g !== 'tombola' && t.unlocked[`${g}-platino`]).length, goal: x.goal, unit: x.unit }
  const cur = t.records?.[id]
  if (cur === undefined && (x.basso || !x.unit)) return null
  return { cur: cur ?? 0, goal: x.goal, record: !!x.unit, unit: x.unit || undefined, lower: x.basso }
}

/** giochi diversi vinti di fila col Professore, dall'ultima partita indietro. Le altre partite non contano e non rovinano */
export function giroDelBar(storia: HistoryEntry[]) {
  const visti = new Set<string>()
  for (const e of storia) {
    if (e.bot !== 'difficile' || e.p || e.l) continue
    if (e.o !== 'win' || visti.has(e.g)) break
    visti.add(e.g)
  }
  return visti.size
}
