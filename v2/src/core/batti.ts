import { GAME_IDS, type GameId } from './engine'
import { cleanOpts } from './lastMatch'
import { PLAYERS } from './playlist'
import { hashString } from './rng'
import { ALL_MOODS, chiDa } from './moods'
import type { Seat } from '../play/useMatch'

/**
 * "Batti la mia mano": una partita coi bot da far rigiocare uguale a un amico. Sta tutta nel link, così non serve salvare niente online:
 * gioco, seme, regole, avversari e com'è andata a chi la manda.
 */
export interface Sfida {
  /** chi la manda */
  nome: string
  game: GameId
  seed: number
  opts: Record<string, unknown>
  /** il posto di chi gioca, e gli altri nell'ordine del tavolo */
  io: number
  bots: Pick<Seat, 'name' | 'avatar' | 'level' | 'mood'>[]
  esito: Esito
}
/** punti e vincitori per squadra, e qual è la mia */
export interface Esito {
  scores: number[]
  winners: number[]
  team: number
}

/** la Tombola è solo fortuna, l'Intesa vuole il compagno vero */
const SENZA: GameId[] = ['tombola', 'intesa']
export const siSfida = (game: GameId, opts: Record<string, unknown> | undefined, seats: Pick<Seat, 'kind'>[]) =>
  !SENZA.includes(game) && !opts?.daily && !opts?.guida && !opts?.tour && !opts?.costi && seats.filter((s) => s.kind === 'human').length === 1 && seats.length > 0

export function preparaSfida(nome: string, game: GameId, seed: number, opts: Record<string, unknown> | undefined, seats: Seat[], esito: Esito): Sfida {
  const { bestOf: _serie, batti: _b, ...o } = cleanOpts(opts)
  // chi cominciava e i poteri fanno parte della partita
  for (const k of ['first', 'picks']) if (opts?.[k] !== undefined) o[k] = opts[k]
  return { nome, game, seed, opts: o, io: seats.findIndex((s) => s.kind === 'human'), bots: seats.filter((s) => s.kind === 'bot').map(({ name, avatar, level, mood }) => ({ name, avatar, level, mood })), esito }
}

const inBase = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const daBase = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))

export const inCodice = (s: Sfida) => inBase(JSON.stringify([1, s.nome, s.game, s.seed, s.opts, s.io, s.bots.map((b) => [b.name, b.avatar ?? '', b.level ?? 'medio', b.mood ?? '']), s.esito.scores, s.esito.winners, s.esito.team]))

/** sfida del giorno, guidata e torneo non passano da un link: se no si vincerebbero premi con un indirizzo scritto a mano */
const pulite = (o: Record<string, unknown>) => {
  const { bestOf: _serie, tour: _t, ...resto } = cleanOpts(o)
  for (const k of ['first', 'picks']) if (o[k] !== undefined) resto[k] = o[k]
  return resto
}

const numeri = (x: unknown): x is number[] => Array.isArray(x) && x.length > 0 && x.length <= 6 && x.every((n) => Number.isFinite(n))
/** il link lo può scrivere chiunque: si prende solo quello che torna */
export function daCodice(c: string): Sfida | null {
  try {
    const v = JSON.parse(daBase(c)) as unknown[]
    const [vers, nome, game, seed, opts, io, bots, scores, winners, team] = v
    if (vers !== 1 || typeof nome !== 'string' || !GAME_IDS.includes(game as GameId) || SENZA.includes(game as GameId) || !Number.isSafeInteger(seed) || !opts || typeof opts !== 'object' || Array.isArray(opts)) return null
    if (!Array.isArray(bots) || !PLAYERS[game as GameId].includes(bots.length + 1) || !Number.isInteger(io) || (io as number) < 0 || (io as number) > bots.length) return null
    if (!numeri(scores) || !Array.isArray(winners) || !winners.every(Number.isInteger) || !Number.isInteger(team) || scores[team as number] === undefined) return null
    return {
      nome: nome.slice(0, 20) || 'Un amico', game: game as GameId, seed: seed as number, opts: pulite(opts as Record<string, unknown>), io: io as number,
      bots: bots.map(([name, avatar, level, mood]: string[]) => ({
        name: String(name).slice(0, 24),
        avatar: chiDa(avatar) ? avatar : 'bot-medio',
        level: (['facile', 'medio', 'difficile'].includes(level) ? level : 'medio') as Seat['level'],
        ...(ALL_MOODS.includes(mood as never) ? { mood: mood as Seat['mood'] } : {}),
      })),
      esito: { scores, winners: winners as number[], team: team as number },
    }
  } catch {
    return null
  }
}
export const chiaveSfida = (codice: string) => hashString(codice).toString(36)

/** com'è andata: prima conta vincere, poi lo stacco dagli altri. > 0 = ho fatto meglio io */
export function confronta(mio: Esito, suo: Esito) {
  const voto = (e: Esito) => (e.winners.length === 0 ? 1 : e.winners.includes(e.team) ? 2 : 0)
  return voto(mio) - voto(suo) || stacco(mio) - stacco(suo)
}
const stacco = (e: Esito) => e.scores[e.team] - Math.max(0, ...e.scores.filter((_, i) => i !== e.team))
/** "78 a 42", o solo "130" quando si gioca contro il banco o in tanti */
export const punti = (e: Esito) => (e.scores.length === 2 ? `${e.scores[e.team]}\u00a0a\u00a0${e.scores[1 - e.team]}` : `${e.scores[e.team]}`)

/* i tentativi: uno a testa per ogni sfida, su questo dispositivo */
export interface Tentativo { iniziata?: boolean; esito?: Esito; t: number }
const KEY = 'bisca-negletti:batti'
const tutti = (): Record<string, Tentativo> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
export const tentativo = (k: string): Tentativo | null => tutti()[k] ?? null
export function segnaTentativo(k: string, x: Omit<Tentativo, 't'>) {
  const t = tutti()
  if (t[k]?.esito) return
  const nuovi = Object.entries({ ...t, [k]: { ...t[k], ...x, t: Date.now() } }).sort((a, b) => b[1].t - a[1].t).slice(0, 40)
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(nuovi)))
  } catch {
    /* spazio pieno: pazienza */
  }
}
