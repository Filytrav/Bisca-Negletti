import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GameId } from './engine'
import { DORSI } from './fogli'

export type AnimSpeed = 'lenta' | 'normale' | 'veloce'
/** i dorsi (core/fogli.ts): logo = l'insegna, quello di partenza */
export type CardBack = (typeof DORSI)[number]

export const SPEED_FACTOR: Record<AnimSpeed, number> = { lenta: 1.5, normale: 1, veloce: 0.55 }

export interface Friend {
  uid: string
  name: string
  avatar?: string
}

interface SettingsState {
  nickname: string
  avatar: number
  animSpeed: AnimSpeed
  soundOn: boolean
  musicOn: boolean
  /** brusio del bar in sottofondo (solo su questo dispositivo) */
  brusioOn: boolean
  brusioVolume: number
  /** tutto zitto, senza perdere i volumi scelti (solo su questo dispositivo) */
  muto: boolean
  /** volumi da 0 a 1 */
  musicVolume: number
  sfxVolume: number
  vibrationOn: boolean
  /** meno coriandoli e bagliori: non si sceglie a parte, segue la grafica (vedi leggeraPer) */
  lite: boolean
  /** due tocchi per giocare una carta: il primo la alza, il secondo la gioca (solo su questo dispositivo) */
  conferma: boolean
  /** il numero grande sulle carte: solo sui telefoni (core/mazzi.ts), su tablet e computer non cambia niente */
  numeriGrandi: boolean
  /** giochi con la stella, per primi in "I tuoi" */
  preferiti: GameId[]
  /** le reazioni tenute pronte in partita (vuoto = quelle di partenza, core/reazioni.ts) */
  reazioni: string[]
  /** i bot ogni tanto dicono una frase (solo su questo dispositivo) */
  frasi: boolean
  /** su Discord si vede a cosa sto giocando */
  statoDiscord: boolean
  /** grafica: auto = scelta dal dispositivo, alta = Bella, bassa = Leggera (non si salva sull'account) */
  qualita: 'auto' | 'alta' | 'bassa'
  cardBack: CardBack
  /** le carte con cui gioco: le vedo solo io (core/mazzi.ts) */
  mazzo: string
  /** cornice dell'avatar (gioco platinato) */
  frame: string | null
  /** accessorio sopra l'avatar (es. cappello di Natale) */
  hat: string | null
  /** il gioco del titolo da mostrare (core/titles.ts); null = lo sceglie il gioco */
  titolo: GameId | null
  /** neve sul tavolo durante le partite (chi ha aperto il regalo di Natale) */
  snow: boolean
  /** tavolo sbloccato al posto di quello del tema (null = del tema) */
  table: string | null
  /** partite con calma aperte: codice → seme dell'ultima già contata (online/calma.ts) */
  calme: Record<string, number>
  /** amici salvati (uid dell'account, nome e avatar visti l'ultima volta) */
  friends: Friend[]
  /** ultima modifica, per decidere quale versione tenere tra più dispositivi */
  updatedAt: number
  /** ultima modifica di ogni scelta: così un dispositivo non cancella quelle fatte su un altro (vuoto = mai segnate, vale updatedAt) */
  at: Record<string, number>
  set: (patch: Partial<Omit<SettingsState, 'set' | 'at'>>) => void
}

/** stima grezza: pochi core o poca memoria = telefono lento */
function slowDevice() {
  if (typeof navigator === 'undefined') return false
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  // iPhone e molti telefoni dichiarano 4 core anche se sono veloci: si considera lento solo sotto i 4
  return (navigator.hardwareConcurrency ?? 8) < 4 || (mem !== undefined && mem <= 2)
}

/** gli effetti leggeri vanno insieme alla grafica: con Automatica solo sui telefoni davvero lenti */
export const leggeraPer = (q: SettingsState['qualita']) => (q === 'auto' ? slowDevice() : q === 'bassa')

/**
 * Dorsi e tavoli che non ci sono più: chi li aveva addosso si ritrova quello che adesso si vince nello stesso modo.
 * Nell'account ci possono tornare finché si gioca anche alla 1.
 */
const TOLTI: Record<string, Record<string, string>> = {
  cardBack: { oro: 'slot', arcade: 'biliardo', galassia: 'scheletro', leggenda: 'lazo', natale: 'pupazzo', 're-natale': 'gatto' },
  table: { pixel: 'banco', spazio: 'saloon' },
}
function diAdesso(k: string, v: unknown) {
  if (k === 'table') return TOLTI.table[v as string] ?? v ?? null
  if (k !== 'cardBack') return v
  const id = TOLTI.cardBack[v as string] ?? v
  return (DORSI as readonly unknown[]).includes(id) ? id : 'logo'
}

/** il volume di partenza del brusio del bar: appena un sottofondo */
const BRUSIO = 0.2

/** quanti avatar si possono scegliere: a1…a16 */
export const AVATAR = 16
export const avatarId = (n: number) => `a${(((n % AVATAR) + AVATAR) % AVATAR) + 1}`

/** impostazioni salvate sull'account */
export const SYNCED = ['nickname', 'avatar', 'frame', 'hat', 'titolo', 'snow', 'table', 'animSpeed', 'soundOn', 'musicOn', 'musicVolume', 'sfxVolume', 'vibrationOn', 'cardBack', 'mazzo', 'friends', 'calme', 'preferiti', 'reazioni'] as const

type Times = { at?: Record<string, number>; updatedAt?: number }
/** quando è stata cambiata ogni scelta; prima della v124 c'era una data sola per tutte */
export const timesOf = (s: Times, keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, s.at?.[k] ?? s.updatedAt ?? 0]))

/** le scelte dell'account più recenti di quelle di qui (o tutte, se si è appena entrati in un altro account) */
export function mergeSettings(local: Times, remote: Record<string, unknown> & Times, all = false) {
  const mine = timesOf(local, SYNCED)
  const theirs = timesOf(remote, SYNCED)
  const keys = SYNCED.filter((k) => k in remote && (all || theirs[k] > mine[k]))
  if (!keys.length) return null
  return {
    ...Object.fromEntries(keys.map((k) => [k, diAdesso(k, remote[k])])),
    at: { ...mine, ...Object.fromEntries(keys.map((k) => [k, theirs[k]])) },
    updatedAt: Math.max(remote.updatedAt ?? 0, local.updatedAt ?? 0),
  }
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      nickname: '',
      avatar: 0,
      frame: null,
      hat: null,
      titolo: null,
      snow: true,
      table: null,
      animSpeed: 'normale',
      soundOn: true,
      musicOn: true,
      brusioOn: true,
      brusioVolume: BRUSIO,
      muto: false,
      musicVolume: 0.25,
      sfxVolume: 0.8,
      vibrationOn: true,
      lite: slowDevice(),
      conferma: false,
      numeriGrandi: false,
      preferiti: [],
      reazioni: [],
      frasi: true,
      statoDiscord: true,
      qualita: 'auto',
      cardBack: 'logo',
      mazzo: 'saloon',
      friends: [],
      calme: {},
      updatedAt: 0,
      at: {},
      set: (patch) =>
        set((s) => {
          const now = Date.now()
          return { ...patch, ...(patch.qualita ? { lite: leggeraPer(patch.qualita) } : {}), updatedAt: now, at: { ...timesOf(s, SYNCED), ...Object.fromEntries(Object.keys(patch).map((k) => [k, now])) } }
        }),
    }),
    {
      name: 'bisca-negletti:settings',
      version: 11,
      migrate: (vecchio, v) => {
        // dalla 7 c'è un aspetto solo: chi aveva un altro tema o il retro Neon si ritrova quello di tutti
        // dalla 9 c'è anche un mazzo solo, a tutta carta
        const { theme: _via, cardStyle: _stile, artLayout: _figure, deckId: _mazzo, ...s } = vecchio as Record<string, unknown>
        const base = { friends: [], musicVolume: 0.5, sfxVolume: 0.8, ...s }
        // dalla 8 la musica parte accesa e bassa: si accende anche a chi non aveva mai toccato quell'interruttore
        const at = (s.at ?? {}) as Record<string, number>
        const musica = v < 8 && !at.musicOn ? { musicOn: true, ...(at.musicVolume ? {} : { musicVolume: 0.25 }) } : {}
        // dalla 10 la grafica è una scelta sola: chi aveva acceso "Effetti leggeri" a mano passa a Leggera
        const qualita = (s.qualita ?? 'auto') as SettingsState['qualita']
        const grafica = v < 10 ? { qualita: s.lite && !slowDevice() ? ('bassa' as const) : qualita } : {}
        // dalla 10 il brusio ha il suo volume, dalla 11 parte molto basso per tutti: chi lo vuole più forte lo rialza
        const brusio = { ...(v < 10 ? { brusioOn: s.brusioOn !== false && s.soundOn !== false } : {}), ...(v < 11 ? { brusioVolume: Math.min(BRUSIO, (s.brusioVolume as number | undefined) ?? BRUSIO) } : {}) }
        return { ...base, ...musica, ...grafica, ...(v < 10 ? { lite: leggeraPer(grafica.qualita ?? qualita) } : {}), ...brusio, cardBack: diAdesso('cardBack', v < 6 ? '' : s.cardBack), table: diAdesso('table', s.table) } as unknown as SettingsState
      },
    },
  ),
)

export const speedFactor = () => SPEED_FACTOR[useSettings.getState().animSpeed]

/** Durata in secondi scalata con la velocità scelta. Usare sempre questa per le animazioni. */
export function useDuration() {
  const speed = useSettings((s) => s.animSpeed)
  return (seconds: number) => seconds * SPEED_FACTOR[speed]
}

/** il mio avatar con cornice e accessorio: "a3~dama", "a3~dama~natale26", "a3~~natale26" (viaggiano con l'avatar ovunque) */
export const myAvatarId = (s: { avatar: number; frame: string | null; hat?: string | null } = useSettings.getState()) => avatarId(s.avatar) + (s.frame || s.hat ? `~${s.frame ?? ''}` : '') + (s.hat ? `~${s.hat}` : '')
