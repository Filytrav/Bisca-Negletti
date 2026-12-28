import { create } from 'zustand'
import type { GameId } from './engine'
import { persist } from 'zustand/middleware'

/**
 * Quello che decide chi sta dietro al bancone, uguale per tutti: l'avviso, il bar chiuso, le date degli eventi
 * e quello che si vede nel gioco (core/vetrina.ts).
 * Arriva da `bar/stato` nel database (online/bar.ts) e resta sul dispositivo, così le date valgono anche senza rete.
 * Niente import di Firebase qui.
 */
export interface Avviso {
  id: string
  testo: string
  /** fino a quando si vede (ms) */
  fino: number
  /** esce anche a chi non è nel menu */
  aperto?: boolean
}
/** date cambiate di un evento: giorni di Roma, compresi. `spento`: non si vede proprio */
export interface DateEvento {
  da?: string
  a?: string
  spento?: boolean
}
export interface StatoBar {
  avviso: Avviso | null
  /** da quando è chiuso (ms) */
  chiuso: number | null
  eventi: Record<string, DateEvento>
  /** quello che è stato tolto dalla vetrina: "giochi/dama", "dorsi/lazo"… (core/vetrina.ts) */
  via: Record<string, true>
  /** mazzi dati a tutti o a nessuno; gli altri si danno a mano (core/mazzi.ts) */
  mazzi: Record<string, 'tutti' | 'nessuno'>
  /** giochi della scheda "Per cominciare"; null = quelli di partenza */
  inizio: GameId[] | null
  /** ogni quanti giorni si cambia nick; null = quelli di partenza */
  nickOgni: number | null
}
export const AVVISO_MAX = 120
export const VUOTO: StatoBar = { avviso: null, chiuso: null, eventi: {}, via: {}, mazzi: {}, inizio: null, nickOgni: null }

interface Bar extends StatoBar {
  /** avviso già letto e chiuso su questo dispositivo */
  visto: string | null
  /** avvisi già usciti a gioco aperto, fuori dal menu: non si ripetono cambiando pagina */
  usciti: string[]
  /** ho le chiavi del bancone (lo dice online/chiavi.ts) */
  capo: boolean
  /** sono il primo, quello scritto nel codice: solo lui dà e toglie le chiavi */
  primo: boolean
}
export const useBar = create<Bar>()(
  persist((): Bar => ({ ...VUOTO, visto: null, usciti: [], capo: false, primo: false }), {
    name: 'bisca-negletti:bar',
    partialize: ({ capo: _c, primo: _p, ...resto }) => resto,
  }),
)

const GIORNO = /^20\d\d-\d\d-\d\d$/
/** quello che arriva dal database si ricontrolla: una voce scritta male non deve rompere il menu */
export function leggiStato(v: unknown): StatoBar {
  const x = (v && typeof v === 'object' ? v : {}) as Record<string, any>
  const a = x.avviso
  const eventi: StatoBar['eventi'] = {}
  for (const [id, e] of Object.entries((x.eventi ?? {}) as Record<string, any>)) {
    if (!e || typeof e !== 'object') continue
    const d: DateEvento = {}
    if (GIORNO.test(e.da) && GIORNO.test(e.a) && e.da <= e.a) Object.assign(d, { da: e.da, a: e.a })
    if (e.spento === true) d.spento = true
    if (Object.keys(d).length) eventi[id] = d
  }
  const via: StatoBar['via'] = {}
  for (const [dove, ids] of Object.entries((x.via ?? {}) as Record<string, any>)) for (const [id, si] of Object.entries((ids ?? {}) as Record<string, unknown>)) if (si === true) via[`${dove}/${id}`] = true
  const inizio = typeof x.inizio === 'string' ? (x.inizio.split(',').filter(Boolean) as GameId[]) : []
  return {
    avviso: a && typeof a.testo === 'string' && a.testo && typeof a.fino === 'number' ? { id: String(a.id), testo: a.testo.slice(0, AVVISO_MAX), fino: a.fino, ...(a.aperto === true ? { aperto: true } : {}) } : null,
    chiuso: typeof x.chiuso === 'number' ? x.chiuso : null,
    eventi,
    via,
    mazzi: Object.fromEntries(Object.entries((x.mazzi ?? {}) as Record<string, unknown>).filter(([, chi]) => chi === 'tutti' || chi === 'nessuno')) as StatoBar['mazzi'],
    inizio: inizio.length ? inizio : null,
    nickOgni: typeof x.nickOgni === 'number' && x.nickOgni >= 0 ? x.nickOgni : null,
  }
}

/** le date di un evento, dopo le modifiche fatte dal bancone; spento = giorni che non arrivano mai */
export function dateDi(id: string, from: string, to: string) {
  const x = useBar.getState().eventi[id]
  if (x?.spento) return { from: '9999-12-31', to: '0000-01-01' }
  return { from: x?.da ?? from, to: x?.a ?? to }
}

/** l'avviso da mostrare adesso, se non è scaduto e non è già stato chiuso */
export const avvisoVivo = (s: Pick<Bar, 'avviso' | 'visto'>, ora = Date.now()) => (s.avviso && s.avviso.fino > ora && s.avviso.id !== s.visto ? s.avviso : null)

export const CHIUSO = 'Il bar è chiuso un attimo per un aggiornamento: torniamo tra poco'
/** prima di aprire una stanza o una partita online nuova. Chi sta giocando finisce; il capo entra sempre, per provare */
export function controllaAperto() {
  const { chiuso, capo } = useBar.getState()
  if (chiuso && !capo) throw new Error(CHIUSO)
}
