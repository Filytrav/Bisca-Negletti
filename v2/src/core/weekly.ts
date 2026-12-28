import { todayKey } from './daily'
import { siVede, type GameId } from './engine'
import { hashString } from './rng'
import { acceso, siGioca } from './vetrina'
import type { MatchSummary, StatsSnapshot } from './stats'

/**
 * Sfide della settimana: 3 a settimana (da lunedì a domenica, ora di Roma), uguali per tutti.
 * Funzionano come quelle dell'Albero: la partita appena finita le controlla, i progressi stanno in
 * StatsSnapshot.weekly ("lunedì:id" → data in ms) e si sommano tra i dispositivi.
 */
export interface WeeklyChallenge {
  id: string
  icon: string
  title: string
  text: string
  game: GameId
  to: string
  test: (m: MatchSummary) => boolean
}

const win = (m: MatchSummary) => m.outcome === 'win'
const flag = (m: MatchSummary, f: string) => !!m.flags?.includes(f)
const tough = (m: MatchSummary) => m.online || m.vsBotLevel === 'medio' || m.vsBotLevel === 'difficile'

export const WEEKLY_POOL: WeeklyChallenge[] = [
  { id: 'briscola-70', icon: '🃏', title: 'Mano pesante', text: 'Fai almeno 70 punti in una partita a Briscola', game: 'briscola', to: '/gioco/briscola', test: (m) => m.game === 'briscola' && !m.powers && (m.briscolaPoints ?? 0) >= 70 },
  { id: 'briscola-medio', icon: '🎓', title: 'Ripetizioni', text: 'Vinci a Briscola contro un bot medio o difficile, o online', game: 'briscola', to: '/gioco/briscola', test: (m) => m.game === 'briscola' && !m.powers && win(m) && !!tough(m) },
  { id: 'scopa-2', icon: '🧹', title: 'Doppia pulizia', text: 'Fai almeno 2 scope in una partita a Scopa', game: 'scopa', to: '/gioco/scopa', test: (m) => m.game === 'scopa' && (m.scope ?? 0) >= 2 },
  { id: 'scopa-bello', icon: '💛', title: 'Col bello', text: 'Vinci a Scopa prendendo il settebello', game: 'scopa', to: '/gioco/scopa', test: (m) => m.game === 'scopa' && win(m) && !!(m.settebello || m.settebelli) },
  { id: 'tressette-win', icon: '🂡', title: 'Busso e volo', text: 'Vinci una partita a Tressette', game: 'tressette', to: '/gioco/tressette', test: (m) => m.game === 'tressette' && win(m) },
  { id: 'tressette-6', icon: '🎯', title: 'Smazzata buona', text: 'Fai almeno 6 punti in una smazzata a Tressette', game: 'tressette', to: '/gioco/tressette', test: (m) => m.game === 'tressette' && (m.bestRound ?? 0) >= 6 },
  { id: 'settemezzo-win', icon: '🎰', title: 'Banco saltato', text: 'Vinci una partita a Sette e mezzo', game: 'settemezzo', to: '/gioco/settemezzo', test: (m) => m.game === 'settemezzo' && win(m) },
  { id: 'dama-re', icon: '👑', title: 'Incoronazione', text: 'Vinci a Dama dopo aver fatto almeno una dama', game: 'dama', to: '/gioco/dama', test: (m) => m.game === 'dama' && !m.powers && win(m) && (m.kingsMade ?? 0) >= 1 },
  { id: 'dama-2', icon: '⚔️', title: 'Due in un colpo', text: 'Mangia 2 pezzi in una mossa sola a Dama', game: 'dama', to: '/gioco/dama', test: (m) => m.game === 'dama' && (m.bestCapture ?? 0) >= 2 },
  { id: 'forza4-12', icon: '⚡', title: 'Senza perdere tempo', text: 'Vinci a Forza 4 usando al massimo 12 gettoni', game: 'forza4', to: '/gioco/forza4', test: (m) => m.game === 'forza4' && !m.powers && win(m) && (m.discsUsed ?? 99) <= 12 },
  { id: 'forza4-medio', icon: '🔴', title: 'Quattro di fila', text: 'Vinci a Forza 4 contro un bot medio o difficile, o online', game: 'forza4', to: '/gioco/forza4', test: (m) => m.game === 'forza4' && !m.powers && win(m) && !!tough(m) },
  { id: 'dadi-win', icon: '🎲', title: 'Dadi truccati', text: 'Vinci una partita a Dadi bugiardi', game: 'dadi', to: '/gioco/dadi', test: (m) => m.game === 'dadi' && win(m) },
  { id: 'dadi-2', icon: '🔍', title: 'Naso fino', text: 'Smaschera 2 bugiardi in una partita a Dadi bugiardi', game: 'dadi', to: '/gioco/dadi', test: (m) => m.game === 'dadi' && (m.caught ?? 0) >= 2 },
  { id: 'bugie-2', icon: '🤥', title: 'Faccia tosta', text: 'Bluffa 2 volte senza farti scoprire a Carte bugiarde', game: 'bugie', to: '/gioco/bugie', test: (m) => m.game === 'bugie' && (m.bluffs ?? 0) >= 2 },
  { id: 'bugie-win', icon: '🎭', title: 'L’ultimo onesto', text: 'Vinci una partita a Carte bugiarde', game: 'bugie', to: '/gioco/bugie', test: (m) => m.game === 'bugie' && win(m) },
  { id: 'rubamazzo-win', icon: '🧺', title: 'Mazzetto pieno', text: 'Vinci una partita a Rubamazzo', game: 'rubamazzo', to: '/gioco/rubamazzo', test: (m) => m.game === 'rubamazzo' && win(m) },
  { id: 'chiamata-win', icon: '📣', title: 'Chiamata giusta', text: 'Vinci una partita a Briscola chiamata', game: 'chiamata', to: '/gioco/chiamata', test: (m) => m.game === 'chiamata' && win(m) },
  { id: 'navale-win', icon: '🚢', title: 'Ammiraglio', text: 'Vinci una partita a Battaglia navale', game: 'navale', to: '/gioco/navale', test: (m) => m.game === 'navale' && win(m) },
  { id: 'navale-poteri', icon: '💥', title: 'Fuoco a volontà', text: 'Vinci a Battaglia navale coi poteri', game: 'navale', to: '/poteri/navale', test: (m) => m.game === 'navale' && !!m.powers && win(m) },
  { id: 'memory-3', icon: '🧠', title: 'Memoria lunga', text: 'Trova 3 coppie di fila a Memory', game: 'memory', to: '/gioco/memory', test: (m) => m.game === 'memory' && flag(m, 'tre-di-fila') },
  { id: 'memory-win', icon: '🃎', title: 'Tutte a posto', text: 'Vinci una partita a Memory', game: 'memory', to: '/gioco/memory', test: (m) => m.game === 'memory' && win(m) },
  { id: 'briscola-poteri', icon: '✨', title: 'Mago della Briscola', text: 'Vinci a Briscola coi poteri', game: 'briscola', to: '/poteri/briscola', test: (m) => m.game === 'briscola' && !!m.powers && win(m) },
  { id: 'dama-poteri', icon: '🛡️', title: 'Dama corazzata', text: 'Vinci a Dama coi poteri', game: 'dama', to: '/poteri/dama', test: (m) => m.game === 'dama' && !!m.powers && win(m) },
]

/** il lunedì della settimana, es. 2026-12-14 */
export function weekKey(d = new Date()) {
  const day = new Date(`${todayKey(d)}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7))
  return day.toISOString().slice(0, 10)
}

/** le 3 sfide della settimana: tre giochi diversi, uguali per tutti */
export function weekChallenges(week = weekKey()): WeeklyChallenge[] {
  let h = hashString(`settimana-${week}`)
  // quelle dei giochi tolti dal bancone si saltano mentre si pesca: le altre della settimana restano le stesse
  const buona = (c: WeeklyChallenge) => siGioca(c.game) && (acceso('poteri') || !c.to.startsWith('/poteri'))
  const left = WEEKLY_POOL.filter((c) => siVede(c.game))
  const out: WeeklyChallenge[] = []
  while (out.length < 3 && left.length) {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0
    const c = left.splice(h % left.length, 1)[0]
    if (buona(c) && !out.some((x) => x.game === c.game)) out.push(c)
  }
  return out
}

/** giorni che mancano a domenica, oggi compreso */
export const weekDaysLeft = (d = new Date()) => 7 - Math.round((Date.parse(todayKey(d)) - Date.parse(weekKey(d))) / 86_400_000)

type Snap = Pick<StatsSnapshot, 'weekly'> | null | undefined
export const weeklyId = (week: string, id: string) => `${week}:${id}`
export const weeklyDone = (t: Snap, id: string, week = weekKey()) => !!t?.weekly?.[weeklyId(week, id)]
export const weeklyCount = (t: Snap, week = weekKey()) => weekChallenges(week).filter((c) => weeklyDone(t, c.id, week)).length
/** settimane con tutte e 3 le sfide vinte */
export function weeksFull(t: Snap) {
  // si contano quelle segnate, non quelle in elenco: togliendo un gioco dal bancone l'elenco delle settimane passate cambia
  const fatte = new Map<string, number>()
  for (const k of Object.keys(t?.weekly ?? {})) fatte.set(k.split(':')[0], (fatte.get(k.split(':')[0]) ?? 0) + 1)
  return [...fatte.values()].filter((n) => n >= 3).length
}
/** le sfide di questa settimana che la partita completa (id da salvare) */
export const weeklyHits = (m: MatchSummary, week = weekKey()) => weekChallenges(week).filter((c) => c.test(m)).map((c) => weeklyId(week, c.id))
