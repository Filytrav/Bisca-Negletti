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
  /**
   * quello che è stato tolto dalla vetrina: "giochi/dama", "dorsi/lazo"… (core/vetrina.ts).
   * true = tolto finché non si rimette; "da|a" = tolto solo in quei giorni, compresi (uno dei due può mancare)
   */
  via: Record<string, true | string>
  /** mazzi dati a tutti o a nessuno; gli altri si danno a mano (core/mazzi.ts) */
  mazzi: Record<string, 'tutti' | 'nessuno'>
  /** giochi della scheda "Per cominciare"; null = quelli di partenza */
  inizio: GameId[] | null
  /** ogni quanti giorni si cambia nick; null = quelli di partenza */
  nickOgni: number | null
  /** come si apre la scheda di ogni gioco: punti, livello, tempo… (core/partenze.ts) */
  partenze: Record<string, Record<string, Scelta>>
  /** eventi inventati dal bancone (core/themed.ts) */
  nuovi: Record<string, EventoNuovo>
}
export type Scelta = string | number | boolean
/** un evento fatto dal bancone: sfide e premio si prendono tra quelli che il gioco ha già */
export interface EventoNuovo {
  nome: string
  icona: string
  da: string
  a: string
  /** id dell'accessorio che si vince */
  premio: string
  /** quante sfide servono */
  need: number
  /** id delle sfide della settimana */
  sfide: string[]
  striscia?: string
  /** si ripete ogni settimana in quel giorno (0 = domenica, 5 = venerdì), dal giorno `da` in poi */
  ogni?: number
}
/** dove sta scritta la ripetizione: in coda alle sfide, che le regole del database accettano già */
export const sfideScritte = (e: Pick<EventoNuovo, 'sfide' | 'ogni'>) => [...e.sfide, ...(e.ogni === undefined ? [] : [`ogni${e.ogni}`])].join(',')
/** un evento che si ripete non ha una fine: si spegne dal bancone */
export const SENZA_FINE = '2099-12-31'
export const AVVISO_MAX = 120
export const VUOTO: StatoBar = { avviso: null, chiuso: null, eventi: {}, via: {}, mazzi: {}, inizio: null, nickOgni: null, partenze: {}, nuovi: {} }

interface Bar extends StatoBar {
  /** avviso già letto e chiuso su questo dispositivo */
  visto: string | null
  /** avvisi già usciti a gioco aperto, fuori dal menu: non si ripetono cambiando pagina */
  usciti: string[]
  /** ho le chiavi del bancone (lo dice online/chiavi.ts) */
  capo: boolean
  /** sono il primo, quello scritto nel codice: solo lui dà e toglie le chiavi */
  primo: boolean
  /** questo account serve solo per il bancone: il gioco non si vede (online/chiavi.ts) */
  solo: boolean
  /** questo account non può giocare online (online/chiavi.ts) */
  bloccato: boolean
}
export const useBar = create<Bar>()(
  persist((): Bar => ({ ...VUOTO, visto: null, usciti: [], capo: false, primo: false, solo: false, bloccato: false }), {
    name: 'bisca-negletti:bar',
    partialize: ({ capo: _c, primo: _p, bloccato: _b, ...resto }) => resto,
  }),
)

/** chi ha un account solo per il bancone sta guardando il gioco: finché non torna o non ricarica */
export const useGuarda = create<{ si: boolean }>(() => ({ si: false }))

const GIORNO = /^20\d\d-\d\d-\d\d$/
const PERIODO = /^(20\d\d-\d\d-\d\d)?\|(20\d\d-\d\d-\d\d)?$/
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
  for (const [dove, ids] of Object.entries((x.via ?? {}) as Record<string, any>)) for (const [id, si] of Object.entries((ids ?? {}) as Record<string, unknown>)) if (si === true || (typeof si === 'string' && si !== '|' && PERIODO.test(si))) via[`${dove}/${id}`] = si
  const partenze: StatoBar['partenze'] = {}
  for (const [g, v] of Object.entries((x.partenze ?? {}) as Record<string, any>)) if (v && typeof v === 'object') partenze[g] = Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, s]) => ['string', 'number', 'boolean'].includes(typeof s))) as Record<string, Scelta>
  const nuovi: StatoBar['nuovi'] = {}
  for (const [id, e] of Object.entries((x.nuovi ?? {}) as Record<string, any>)) {
    const scritte: string[] = typeof e?.sfide === 'string' ? e.sfide.split(',').filter(Boolean) : []
    const ripete = scritte.find((s) => /^ogni[0-6]$/.test(s)), sfide = scritte.filter((s) => s !== ripete)
    if (!sfide.length || typeof e.nome !== 'string' || typeof e.premio !== 'string' || !GIORNO.test(e.da) || !GIORNO.test(e.a) || e.da > e.a) continue
    nuovi[id] = { nome: e.nome, icona: typeof e.icona === 'string' ? e.icona : '🎉', da: e.da, a: e.a, premio: e.premio, sfide, need: Math.min(sfide.length, Math.max(1, Number(e.need) || sfide.length)), ...(typeof e.striscia === 'string' ? { striscia: e.striscia } : {}), ...(ripete ? { ogni: Number(ripete[4]) } : {}) }
  }
  const inizio = typeof x.inizio === 'string' ? (x.inizio.split(',').filter(Boolean) as GameId[]) : []
  return {
    avviso: a && typeof a.testo === 'string' && a.testo && typeof a.fino === 'number' ? { id: String(a.id), testo: a.testo.slice(0, AVVISO_MAX), fino: a.fino, ...(a.aperto === true ? { aperto: true } : {}) } : null,
    chiuso: typeof x.chiuso === 'number' ? x.chiuso : null,
    eventi,
    via,
    mazzi: Object.fromEntries(Object.entries((x.mazzi ?? {}) as Record<string, unknown>).filter(([, chi]) => chi === 'tutti' || chi === 'nessuno')) as StatoBar['mazzi'],
    inizio: inizio.length ? inizio : null,
    nickOgni: typeof x.nickOgni === 'number' && x.nickOgni >= 0 ? x.nickOgni : null,
    partenze,
    nuovi,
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

export const BLOCCATO = 'Con questo account non puoi giocare online. Coi bot e sullo stesso schermo si gioca come sempre'
/** prima di sedersi online, dovunque */
export function controllaBlocco() {
  if (useBar.getState().bloccato) throw new Error(BLOCCATO)
}
export const CHIUSO = 'Il bar è chiuso un attimo per un aggiornamento: torniamo tra poco'
/** prima di aprire una stanza o una partita online nuova. Chi sta giocando finisce; il capo entra sempre, per provare */
export function controllaAperto() {
  controllaBlocco()
  const { chiuso, capo } = useBar.getState()
  if (chiuso && !capo) throw new Error(CHIUSO)
}
