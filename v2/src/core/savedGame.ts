import type { MatchConfig } from '../play/useMatch'
import { RULES, withRules } from './replays'
import { segnaTentativo } from './batti'
import { buttaTorneo } from './torneoSospeso'

/**
 * Partite contro i bot o "passa il telefono" lasciate a metà: si salvano a ogni mossa e si riprendono dalla Home.
 * Ce n'è una per gioco (e per modo di giocarlo): iniziare una Scopa non cancella più la Briscola in sospeso, né la sfida del giorno.
 */
export interface SavedGame {
  cfg: MatchConfig
  /** mosse giocate, in JSON */
  moves: string[]
  /** serie al meglio di N: vittorie e partita corrente */
  series?: { wins: number[]; game: number }
  t: number
  /** regole dei poteri (vedi RULES); assente = partita salvata coi costi di prima della v73 */
  rules?: number
}

/** dove stava l'unica partita in sospeso, fino alla 2.9 */
const VECCHIA = 'bisca-negletti:partita'
const KEY = 'bisca-negletti:partite'
/** dopo 7 giorni una partita lasciata lì non si propone più */
const MAX_AGE = 7 * 86_400_000

/** il posto di una partita: una nuova dello stesso tipo prende quello della vecchia */
export function postoDi({ game, mode, opts, torneo }: Pick<MatchConfig, 'game' | 'mode' | 'opts' | 'torneo'>) {
  if (torneo) return 'torneo'
  if (opts?.daily) return 'sfida'
  if (opts?.batti) return 'batti'
  return [game, mode, opts?.poteri ? 'poteri' : '', opts?.guida ? 'guida' : ''].filter(Boolean).join(':')
}

const buona = (s: SavedGame | null | undefined): s is SavedGame => !!s?.cfg && Array.isArray(s.moves) && Date.now() - s.t <= MAX_AGE

function leggi(): Record<string, SavedGame> {
  try {
    const tutte = (JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}) as Record<string, SavedGame>
    const prima = JSON.parse(localStorage.getItem(VECCHIA) ?? 'null') as SavedGame | null
    if (buona(prima)) tutte[postoDi(prima.cfg)] ??= prima
    // salvata prima dei costi nuovi dei poteri: si riprende coi costi di allora
    return Object.fromEntries(Object.entries(tutte).filter(([, s]) => buona(s)).map(([k, s]) => [k, { ...s, cfg: withRules(s.cfg, s.rules), rules: RULES }]))
  } catch {
    return {}
  }
}

function scrivi(tutte: Record<string, SavedGame>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(tutte))
    localStorage.removeItem(VECCHIA)
  } catch {
    /* spazio pieno o modalità privata: pazienza */
  }
}

/** tutte quelle da riprendere, dall'ultima toccata. Quella di un torneo si riprende dal suo tabellone */
export const partiteSospese = () => Object.values(leggi()).filter((s) => !s.cfg.torneo).sort((a, b) => b.t - a.t)

export const partitaColSeme = (seed: number) => Object.values(leggi()).find((s) => s.cfg.seed === seed) ?? null
export const partitaAlPosto = (cfg: Pick<MatchConfig, 'game' | 'mode' | 'opts' | 'torneo'>) => leggi()[postoDi(cfg)] ?? null
export const sfidaSospesa = (date: string) => {
  const s = leggi().sfida
  return s?.cfg.opts?.daily === date ? s : null
}

/** al meglio di N: il conto arriva prima della prima mossa, quando la partita non è ancora salvata */
const serie = new Map<number, SavedGame['series']>()

export function saveGame(g: Omit<SavedGame, 't'>) {
  const tutte = leggi(), posto = postoDi(g.cfg), prev = tutte[posto]
  // la serie la scrive GameView, le mosse useMatch: si tengono insieme
  const series = g.series ?? serie.get(g.cfg.seed) ?? (prev?.cfg.seed === g.cfg.seed ? prev.series : undefined)
  scrivi({ ...tutte, [posto]: { ...g, series, t: Date.now(), rules: RULES } })
  // la mano di un amico si prova una volta sola
  if (g.cfg.opts?.batti) segnaTentativo(String(g.cfg.opts.batti), { iniziata: true })
  // sfida del giorno: da qui in poi il tentativo è iniziato davvero
  const daily = g.cfg.opts?.daily
  if (!daily) return
  try {
    const a = JSON.parse(localStorage.getItem('bisca-negletti:sfida') ?? 'null')
    if (a && a.date === daily && !a.done && !a.started) {
      localStorage.setItem('bisca-negletti:sfida', JSON.stringify({ ...a, started: true }))
      // e lo sa anche l'account: da un altro dispositivo non si rigioca
      Promise.all([import('../online/profiles'), import('../online/sync')])
        .then(([p, s]) => p.markDailyStarted(String(daily), s.deviceId()))
        .catch(() => {})
    }
  } catch {
    /* modalità privata: pazienza */
  }
}

export function saveSeries(seed: number, series: { wins: number[]; game: number }) {
  serie.set(seed, series)
  const prev = partitaColSeme(seed)
  if (prev) saveGame({ ...prev, series })
}

/** chi esce dall'account non lascia le sue partite a metà a chi entra dopo */
export function buttaSospese() {
  try {
    for (const k of [KEY, VECCHIA]) localStorage.removeItem(k)
  } catch {
    /* modalità privata: non c'era niente */
  }
  buttaTorneo()
}

/** partita finita o buttata: le altre restano */
export function clearSaved(seed: number) {
  serie.delete(seed)
  const tutte = leggi()
  const resto = Object.fromEntries(Object.entries(tutte).filter(([, s]) => s.cfg.seed !== seed))
  if (Object.keys(resto).length < Object.keys(tutte).length) scrivi(resto)
}
