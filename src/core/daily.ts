import type { GameId } from './engine'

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

function hash(s: string) {
  let h = 2166136261
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  return h
}

export function dailyChallenge(date = todayKey()): DailyChallenge {
  const day = Math.floor(Date.parse(`${date}T12:00:00Z`) / 86_400_000)
  const r = ROTATION[((day % ROTATION.length) + ROTATION.length) % ROTATION.length]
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
