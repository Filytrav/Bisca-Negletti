import type { MatchConfig } from '../play/useMatch'
import { RULES, withRules } from './replays'

/** Partita contro i bot o "passa il telefono" lasciata a metà: si salva a ogni mossa e si riprende dalla Home. */
export interface SavedGame {
  cfg: MatchConfig
  /** mosse giocate, in JSON */
  moves: string[]
  /** serie al meglio di N: vittorie e partita corrente */
  series?: { wins: number[]; game: number }
  t: number
  /** regole dei poteri (2 = costi nuovi, dalla v73); assente = partita salvata coi costi vecchi */
  rules?: number
}

const KEY = 'bisca-negletti:partita'
/** dopo 7 giorni una partita lasciata lì non si propone più */
const MAX_AGE = 7 * 86_400_000

export function loadSaved(): SavedGame | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedGame | null
    if (!s || !s.cfg || !Array.isArray(s.moves) || Date.now() - s.t > MAX_AGE) return null
    // salvata prima dei costi nuovi dei poteri: si riprende coi costi di allora
    return { ...s, cfg: withRules(s.cfg, s.rules), rules: RULES }
  } catch {
    return null
  }
}

export function saveGame(g: Omit<SavedGame, 't'>) {
  try {
    const prev = loadSaved()
    // la serie la scrive GameView, le mosse useMatch: si tengono insieme
    const series = g.series ?? (prev && prev.cfg.seed === g.cfg.seed ? prev.series : undefined)
    localStorage.setItem(KEY, JSON.stringify({ ...g, series, t: Date.now(), rules: RULES }))
    // sfida del giorno: da qui in poi il tentativo è iniziato davvero
    const daily = g.cfg.opts?.daily
    if (daily) {
      const a = JSON.parse(localStorage.getItem('bisca-negletti:sfida') ?? 'null')
      if (a && a.date === daily && !a.done && !a.started) {
        localStorage.setItem('bisca-negletti:sfida', JSON.stringify({ ...a, started: true }))
        // e lo sa anche l'account: da un altro dispositivo non si rigioca
        Promise.all([import('../online/profiles'), import('../online/sync')])
          .then(([p, s]) => p.markDailyStarted(String(daily), s.deviceId()))
          .catch(() => {})
      }
    }
  } catch {
    /* spazio pieno o modalità privata: pazienza */
  }
}

export function saveSeries(seed: number, series: { wins: number[]; game: number }) {
  const prev = loadSaved()
  if (prev && prev.cfg.seed === seed) saveGame({ ...prev, series })
}

export function clearSaved() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* niente */
  }
}
