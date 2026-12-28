import { hashString } from './rng'
import type { GameId } from './engine'
import { siGioca } from './vetrina'

/**
 * Sfida del giorno: stessa partita per tutti (stesso gioco, stesse carte, stesso avversario: il Professore),
 * un solo tentativo valido al giorno, classifica del giorno.
 */
export interface DailyChallenge {
  date: string
  game: GameId
  seed: number
  opts: Record<string, unknown>
  /** cosa conta in classifica */
  scoreLabel: string
}

/** giorno di Roma, es. 2026-12-15 */
export function todayKey(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

const ROTATION: { game: GameId; opts: Record<string, unknown>; scoreLabel: string }[] = [
  { game: 'briscola', opts: {}, scoreLabel: 'punti' },
  { game: 'forza4', opts: {}, scoreLabel: 'gettoni avanzati' },
  { game: 'memory', opts: { pairs: 12 }, scoreLabel: 'coppie' },
  { game: 'scopa', opts: { target: 11, variant: 'classica' }, scoreLabel: 'punti' },
  { game: 'navale', opts: {}, scoreLabel: 'pezzi colpiti' },
  { game: 'dama', opts: {}, scoreLabel: 'pezzi rimasti' },
  { game: 'tressette', opts: { target: 21 }, scoreLabel: 'punti' },
]

/** dal 20/12/2026 entra anche l'Intesa (Allenamento da 60 secondi, stesse parole per tutti) */
const ROTATION_2: typeof ROTATION = [...ROTATION, { game: 'intesa', opts: { bot: true, manche: 1, raddoppio: false }, scoreLabel: 'parole' }]
const ROTATION_2_FROM = '2026-12-20'

const hash = hashString

export function dailyChallenge(date = todayKey()): DailyChallenge {
  const day = Math.floor(Date.parse(`${date}T12:00:00Z`) / 86_400_000)
  const rot = date >= ROTATION_2_FROM ? ROTATION_2 : ROTATION
  const primo = ((day % rot.length) + rot.length) % rot.length
  // se il gioco di turno è stato tolto dal bancone tocca al prossimo che c'è
  const r = [...rot.slice(primo), ...rot.slice(0, primo)].find((x) => siGioca(x.game)) ?? rot[primo]
  return { date, game: r.game, seed: hash(`negletti-${date}`), opts: { ...r.opts, bestOf: 1, first: 0, daily: date }, scoreLabel: r.scoreLabel }
}

/** il tentativo di oggi su questo dispositivo */
export interface DailyAttempt {
  date: string
  done: boolean
  /** almeno una mossa giocata */
  started?: boolean
  won?: boolean
  score?: number
}
const KEY = 'bisca-negletti:sfida'

export function getAttempt(date = todayKey()): DailyAttempt | null {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) ?? 'null') as DailyAttempt | null
    return a && a.date === date ? a : null
  } catch {
    return null
  }
}
export function clearAttempt() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* niente */
  }
}
export function setAttempt(a: DailyAttempt) {
  try {
    localStorage.setItem(KEY, JSON.stringify(a))
  } catch {
    /* niente */
  }
}

/** ordine della classifica: prima chi ha vinto, poi il punteggio */
export const dailyRank = (a: { won: boolean; score: number }, b: { won: boolean; score: number }) => Number(b.won) - Number(a.won) || b.score - a.score

/** il tentativo di oggi come lo vede l'account (vale su tutti i dispositivi) */
export interface DailyTry {
  date: string
  /** dispositivo su cui è iniziato */
  device?: string
  started: boolean
  done: boolean
  won?: boolean
  score?: number
}

/**
 * Mette insieme il tentativo del dispositivo e quello dell'account.
 * - finito sull'account: vale quel risultato, anche qui
 * - iniziato su un altro dispositivo e non finito: qui non si gioca (elsewhere)
 * - finito qui ma l'account non lo sa (salvataggio non riuscito): va ricaricato (push)
 */
export function reconcileAttempt(local: DailyAttempt | null, remote: DailyTry | null, myDevice: string, date = todayKey()): { attempt: DailyAttempt | null; elsewhere: boolean; push: boolean } {
  if (remote && remote.date === date && remote.done) return { attempt: { date, done: true, won: !!remote.won, score: remote.score ?? 0 }, elsewhere: false, push: false }
  if (local?.done) return { attempt: local, elsewhere: false, push: true }
  if (remote && remote.date === date && remote.started && remote.device && remote.device !== myDevice) return { attempt: local, elsewhere: true, push: false }
  return { attempt: local, elsewhere: false, push: false }
}
