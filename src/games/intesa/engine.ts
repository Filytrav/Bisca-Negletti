import type { Engine, GameResult } from '../../core/engine'
import { createRng, shuffle } from '../../core/rng'
import { normalizza, radice, rispostaGiusta } from './forme'
import { PAROLE_BOT } from './indizi'
import { PAROLE, type Difficolta } from './parole'

/**
 * Intesa dei Negletti: due suggeritori (una parola a testa) guidano l'indovino alla parola segreta.
 * Il tempo scorre per tutti insieme: ogni mossa porta la sua ora (del server, online) e il motore
 * ripercorre le mosse per sapere parola in corso, tempo rimasto e punti. Una mossa arrivata
 * a tempo scaduto chiude la manche e non conta.
 */
export const MANCHE_MS = 60_000
export const SPAREGGIO_MS = 15_000
/** modalità scritta: manche più lunga, spareggio più lungo, 10 s per indizio e per rispondere */
export const SCRITTA_MS = 90_000
export const SPAREGGIO_SCRITTA_MS = 20_000
export const INDIZIO_MS = 10_000
export const RISPOSTA_MS = 10_000
export const VIA_MS = 3000
export const PASSO_MS = 2000
export const GIUDIZIO_MS = 5000
export const MANCHE_PER_SQUADRA = 3
export const PASSI = 3
export const RADDOPPI = 2

export type IntesaMove =
  /** parte la manche (dopo 3 secondi di conto alla rovescia) */
  | { t: 'via'; at: number }
  /** l'indovino prenota: il tempo si ferma */
  | { t: 'prenoto'; at: number }
  /** i suggeritori giudicano la risposta */
  | { t: 'esito'; ok: boolean; at: number }
  | { t: 'passo'; at: number }
  /** la prossima parola vale doppio */
  | { t: 'raddoppio'; at: number }
  /** gli avversari segnalano un indizio irregolare */
  | { t: 'irregolare'; at: number }
  /** tempo scaduto: chiude la manche */
  | { t: 'tempo'; at: number }
  /** scritta e Allenamento: la risposta scritta, la controlla il gioco */
  | { t: 'risposta'; w: string; at: number }
  /** scritta: un indizio di una parola sola, del suggeritore di turno */
  | { t: 'indizio'; w: string; by: number; at: number }
  /** scritta: il suggeritore di turno non ha scritto in tempo, tocca all'altro */
  | { t: 'salta'; at: number }

export type Esito = 'giusta' | 'sbagliata' | 'passo' | 'irregolare'

export interface Manche {
  team: number
  guesser: number
  spareggio?: boolean
  /** ms: tempo di gioco servito per la parola (per la Telepatia) */
  parole: { w: string; esito: Esito; doppia?: boolean; ms?: number }[]
  punti: number
  /** spareggio: ms usati per indovinare (null = non indovinata) */
  ms?: number | null
}

export interface IntesaState {
  n: number
  seed: number
  raddoppio: boolean
  durMs: number
  spMs: number
  scritta: boolean
  manchePerSquadra: number
  /** scritta: indizi dati per la parola in corso e di chi è il turno */
  clues: { by: number; w: string }[]
  clueTurn: number
  /** ora da cui conta il turno dell'indizio */
  clueFrom: number
  teams: number[][]
  coop: boolean
  words: string[]
  next: number
  /** manche giocate e quella in corso (l'ultima) */
  manches: Manche[]
  phase: 'pronti' | 'via' | 'gioco' | 'prenotato' | 'fine'
  word: string | null
  /** ora da cui il tempo scorre (dopo il conto alla rovescia o una pausa) */
  runFrom: number
  usedMs: number
  /** usedMs quando è uscita la parola in corso */
  wordStart: number
  /** ora del Prenoto (per i 5 secondi di giudizio) */
  bookedAt: number | null
  double: boolean
  doubles: number[]
  passes: number
  scores: number[]
  moveCount: number
}

/** squadre per numero di giocatori: in 2 e 3 si gioca insieme contro il record */
export function teamsFor(n: number): number[][] {
  if (n <= 3) return [Array.from({ length: n }, (_, i) => i)]
  return [Array.from({ length: Math.ceil(n / 2) }, (_, i) => i * 2), Array.from({ length: Math.floor(n / 2) }, (_, i) => i * 2 + 1)]
}

/** chi indovina nella k-esima manche di una squadra: si gira, così indovinano tutti */
const guesserOf = (team: number[], k: number) => team[k % team.length]

export function wordsFor(seed: number, diff?: string, bot = false): string[] {
  if (bot) return shuffle([...PAROLE_BOT], createRng(seed ^ 0x1a7e5a))
  const pool = PAROLE.filter((p) => !diff || diff === 'tutte' || p.diff === (diff as Difficolta)).map((p) => p.parola)
  return shuffle(pool, createRng(seed ^ 0x1a7e5a))
}

/** tempo rimasto nella manche all'ora `now` */
export function timeLeft(s: IntesaState, now: number) {
  const dur = current(s)?.spareggio ? s.spMs : s.durMs
  if (s.phase === 'pronti' || s.phase === 'fine') return dur
  const running = s.phase === 'gioco' || s.phase === 'via' ? Math.max(0, now - s.runFrom) : 0
  return Math.max(0, dur - s.usedMs - running)
}

export const current = (s: IntesaState): Manche | undefined => s.manches[s.manches.length - 1]

/** chi gioca adesso: indovino e suggeritori della squadra di turno, avversari gli altri */
export function roleOf(s: IntesaState, seat: number): 'indovino' | 'suggeritore' | 'avversario' {
  const m = current(s)
  if (!m) return 'avversario'
  if (m.guesser === seat) return 'indovino'
  return s.teams[m.team].includes(seat) ? 'suggeritore' : 'avversario'
}

/** scritta: i suggeritori della manche in corso, nell'ordine dei turni */
export const suggeritori = (s: IntesaState) => {
  const m = current(s)
  return m ? s.teams[m.team].filter((p) => p !== m.guesser) : []
}
/** scritta: chi deve scrivere l'indizio adesso */
export const diTurno = (s: IntesaState) => {
  const sg = suggeritori(s)
  return sg.length ? sg[s.clueTurn % sg.length] : -1
}
/** un indizio è valido se è una parola sola e non ha la radice della parola segreta */
export function indizioValido(parola: string, w: string) {
  const x = normalizza(w)
  if (!x || x.includes(' ')) return false
  const r = radice(parola)
  const p = normalizza(parola)
  return !x.startsWith(r) && !(p.length >= 3 && x.includes(p))
}

function nextWord(s: IntesaState) {
  s.clues = []
  s.clueFrom = Math.max(s.runFrom, s.clueFrom)
  s.word = s.words[s.next % s.words.length]
  s.wordStart = s.usedMs
  s.next++
}

function plan(s: IntesaState): Manche | null {
  const played = s.manches.filter((m) => !m.spareggio)
  const total = s.teams.length * s.manchePerSquadra
  if (played.length < total) {
    const team = played.length % s.teams.length
    const k = Math.floor(played.length / s.teams.length)
    return { team, guesser: guesserOf(s.teams[team], k), parole: [], punti: 0 }
  }
  if (s.coop) return null
  // spareggio a coppie di manche finché una squadra non vince
  const sp = s.manches.filter((m) => m.spareggio)
  if (sp.length % 2 === 1) {
    const team = 1
    return { team, guesser: guesserOf(s.teams[team], sp.length), parole: [], punti: 0, spareggio: true, ms: null }
  }
  if (s.scores[0] !== s.scores[1]) return null
  if (sp.length && spareggioWinner(sp.slice(-2)) !== null) return null
  return { team: 0, guesser: guesserOf(s.teams[0], sp.length), parole: [], punti: 0, spareggio: true, ms: null }
}

function spareggioWinner(pair: Manche[]): number | null {
  const [a, b] = pair.map((m) => m.ms ?? null)
  if (a === null && b === null) return null
  if (a === null) return 1
  if (b === null) return 0
  return a < b ? 0 : b < a ? 1 : null
}

function score(s: IntesaState, esito: Esito) {
  const m = current(s)!
  const w = s.word!
  const mult = s.double && (esito === 'giusta' || esito === 'sbagliata') ? 2 : 1
  const pts = esito === 'giusta' ? mult : esito === 'passo' ? 0 : -mult
  m.parole.push({ w, esito, ...(mult === 2 ? { doppia: true } : {}), ...(esito === 'giusta' ? { ms: s.usedMs - s.wordStart } : {}) })
  if (!m.spareggio) {
    m.punti += pts
    s.scores[m.team] += pts
  }
  if (mult === 2) s.double = false
}

function endManche(s: IntesaState) {
  s.phase = 'pronti'
  s.word = null
  s.bookedAt = null
  s.double = false
  if (!plan(s)) s.phase = 'fine'
}

export const intesa: Engine<IntesaState, IntesaMove> = {
  id: 'intesa',
  create(seed, numPlayers, opts) {
    const teams = teamsFor(numPlayers)
    const s: IntesaState = {
      n: numPlayers,
      seed,
      raddoppio: opts?.raddoppio !== false,
      durMs: Number(opts?.durata) > 0 ? Number(opts?.durata) * 1000 : opts?.scritta ? SCRITTA_MS : MANCHE_MS,
      spMs: opts?.scritta ? SPAREGGIO_SCRITTA_MS : SPAREGGIO_MS,
      scritta: !!opts?.scritta,
      manchePerSquadra: Number(opts?.manche) > 0 ? Number(opts?.manche) : MANCHE_PER_SQUADRA,
      clues: [],
      clueTurn: 0,
      clueFrom: 0,
      teams,
      coop: teams.length === 1,
      words: wordsFor(seed, opts?.diff as string | undefined, opts?.bot === true),
      next: 0,
      manches: [],
      phase: 'pronti',
      word: null,
      runFrom: 0,
      usedMs: 0,
      wordStart: 0,
      bookedAt: null,
      double: false,
      doubles: teams.map(() => RADDOPPI),
      passes: PASSI,
      scores: teams.map(() => 0),
      moveCount: 0,
    }
    return s
  },
  current(s) {
    if (s.phase === 'pronti') return plan(s)?.guesser ?? 0
    return current(s)?.guesser ?? 0
  },
  legalMoves() {
    return []
  },
  apply(prev, m) {
    const s: IntesaState = { ...prev, clues: [...prev.clues], manches: prev.manches.map((x) => ({ ...x, parole: [...x.parole] })), scores: [...prev.scores], doubles: [...prev.doubles], moveCount: prev.moveCount + 1 }
    const man = current(s)
    // a tempo scaduto la manche si chiude prima di guardare la mossa (che non conta)
    if ((s.phase === 'gioco' || s.phase === 'via') && timeLeft(s, m.at) <= 0) {
      if (man?.spareggio) man.ms = null
      endManche(s)
      return s
    }
    switch (m.t) {
      case 'via': {
        if (s.phase !== 'pronti') return s
        const p = plan(s)
        if (!p) return s
        s.manches.push(p)
        s.phase = 'gioco'
        s.runFrom = m.at + VIA_MS
        s.clueFrom = s.runFrom
        s.clueTurn = 0
        s.usedMs = 0
        s.passes = PASSI
        nextWord(s)
        return s
      }
      case 'prenoto':
        if (s.phase !== 'gioco' || m.at < s.runFrom) return s
        s.usedMs += m.at - s.runFrom
        s.phase = 'prenotato'
        s.bookedAt = m.at
        return s
      case 'esito':
      case 'risposta': {
        if (s.phase !== 'prenotato') return s
        const ok = m.t === 'esito' ? m.ok : rispostaGiusta(s.word ?? '', m.w)
        score(s, ok ? 'giusta' : 'sbagliata')
        if (man?.spareggio) {
          if (ok) man.ms = s.usedMs
          endManche(s)
          return s
        }
        s.clueFrom = m.at
        s.phase = 'gioco'
        s.bookedAt = null
        s.runFrom = m.at
        nextWord(s)
        return s
      }
      case 'passo':
        if (s.phase !== 'gioco' || s.passes <= 0 || man?.spareggio || m.at < s.runFrom) return s
        s.usedMs += m.at - s.runFrom
        s.passes--
        score(s, 'passo')
        s.runFrom = m.at + PASSO_MS
        s.clueFrom = s.runFrom
        nextWord(s)
        return s
      case 'indizio':
        if (!s.scritta || s.phase !== 'gioco' || m.at < s.runFrom || m.by !== diTurno(s) || !indizioValido(s.word ?? '', m.w)) return s
        s.clues.push({ by: m.by, w: m.w.trim() })
        s.clueTurn++
        s.clueFrom = m.at
        return s
      case 'salta':
        if (!s.scritta || s.phase !== 'gioco' || m.at - Math.max(s.clueFrom, s.runFrom) < INDIZIO_MS) return s
        s.clueTurn++
        s.clueFrom = m.at
        return s
      case 'irregolare':
        if ((s.phase !== 'gioco' && s.phase !== 'prenotato') || s.coop) return s
        if (s.phase === 'gioco') s.usedMs += Math.max(0, m.at - s.runFrom)
        score(s, 'irregolare')
        if (man?.spareggio) {
          endManche(s)
          return s
        }
        s.phase = 'gioco'
        s.bookedAt = null
        s.runFrom = Math.max(m.at, s.runFrom)
        nextWord(s)
        return s
      case 'raddoppio': {
        if (!s.raddoppio || s.double || (s.phase !== 'gioco' && s.phase !== 'pronti')) return s
        const team = s.phase === 'pronti' ? plan(s)?.team : man?.team
        if (team === undefined || s.doubles[team] <= 0) return s
        s.doubles[team]--
        s.double = true
        return s
      }
      case 'tempo':
        // arrivata prima della fine: non vale (l'ora la controlla il controllo in cima)
        return s
    }
  },
  isOver(s) {
    return s.phase === 'fine'
  },
  result(s): GameResult {
    if (s.coop) return { teamScores: s.scores, winners: s.scores[0] > 0 ? [0] : [] }
    const [a, b] = s.scores
    if (a !== b) return { teamScores: s.scores, winners: [a > b ? 0 : 1] }
    const sp = s.manches.filter((m) => m.spareggio)
    const w = sp.length >= 2 ? spareggioWinner(sp.slice(-2)) : null
    return { teamScores: s.scores, winners: w === null ? [] : [w] }
  },
  numPlayers(s) {
    return s.n
  },
}

/** "Telepatia": parole indovinate (per le medaglie) */
export const giuste = (s: IntesaState, team?: number) => s.manches.filter((m) => team === undefined || m.team === team).reduce((t, m) => t + m.parole.filter((p) => p.esito === 'giusta').length, 0)
export const migliorManche = (s: IntesaState, team?: number) => Math.max(0, ...s.manches.filter((m) => !m.spareggio && (team === undefined || m.team === team)).map((m) => m.parole.filter((p) => p.esito === 'giusta').length))
