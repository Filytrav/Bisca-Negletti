import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type CardStyleSetting = 'pop' | 'retro'
export const CARD_STYLES: [CardStyleSetting, string][] = [['pop', 'Fumetto'], ['retro', 'Retrò']]

export type ArtLayout = 'full' | 'frame'

export type AnimSpeed = 'lenta' | 'normale' | 'veloce'
/** negletti = retro illustrato, logo = l'insegna, deck = retro del mazzo scelto */
export type CardBack = 'negletti' | 'logo' | 'deck' | 'oro' | 'arcade' | 'galassia' | 'leggenda' | 'natale' | 'maglione' | 're-natale'

export const SPEED_FACTOR: Record<AnimSpeed, number> = { lenta: 1.5, normale: 1, veloce: 0.55 }

export interface Friend {
  uid: string
  name: string
  avatar?: string
}

interface SettingsState {
  nickname: string
  avatar: number
  cardStyle: CardStyleSetting
  artLayout: ArtLayout
  animSpeed: AnimSpeed
  soundOn: boolean
  musicOn: boolean
  /** brusio del bar in sottofondo (solo su questo dispositivo) */
  brusioOn: boolean
  /** volumi da 0 a 1 */
  musicVolume: number
  sfxVolume: number
  vibrationOn: boolean
  /** effetti leggeri: meno coriandoli e bagliori (telefoni lenti) */
  lite: boolean
  /** i bot ogni tanto dicono una frase (solo su questo dispositivo) */
  frasi: boolean
  /** su Discord si vede a cosa sto giocando */
  statoDiscord: boolean
  /** grafica 3D: auto = scelta dal dispositivo (non si salva sull'account) */
  qualita: 'auto' | 'alta' | 'bassa'
  cardBack: CardBack
  deckId: string
  /** cornice dell'avatar (gioco platinato) */
  frame: string | null
  /** accessorio sopra l'avatar (es. cappello di Natale) */
  hat: string | null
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

/** impostazioni salvate sull'account */
export const SYNCED = ['nickname', 'avatar', 'frame', 'hat', 'snow', 'table', 'cardStyle', 'artLayout', 'animSpeed', 'soundOn', 'musicOn', 'musicVolume', 'sfxVolume', 'vibrationOn', 'cardBack', 'deckId', 'friends', 'calme'] as const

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
    ...Object.fromEntries(keys.map((k) => [k, k === 'cardBack' && remote[k] === 'neon' ? 'negletti' : remote[k]])),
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
      snow: true,
      table: null,
      cardStyle: 'pop',
      artLayout: 'full',
      animSpeed: 'normale',
      soundOn: true,
      musicOn: true,
      brusioOn: true,
      musicVolume: 0.25,
      sfxVolume: 0.8,
      vibrationOn: true,
      lite: slowDevice(),
      frasi: true,
      statoDiscord: true,
      qualita: 'auto',
      cardBack: 'negletti',
      deckId: 'negletti',
      friends: [],
      calme: {},
      updatedAt: 0,
      at: {},
      set: (patch) =>
        set((s) => {
          const now = Date.now()
          return { ...patch, updatedAt: now, at: { ...timesOf(s, SYNCED), ...Object.fromEntries(Object.keys(patch).map((k) => [k, now])) } }
        }),
    }),
    {
      name: 'bisca-negletti:settings',
      version: 8,
      migrate: (vecchio, v) => {
        // dalla 7 c'è un aspetto solo: chi aveva un altro tema o il retro Neon si ritrova quello di tutti
        const { theme: _via, ...s } = vecchio as Record<string, unknown>
        const base = { friends: [], cardStyle: 'pop', artLayout: 'full', musicVolume: 0.5, sfxVolume: 0.8, ...s }
        // dalla 8 la musica parte accesa e bassa: si accende anche a chi non aveva mai toccato quell'interruttore
        const at = (s.at ?? {}) as Record<string, number>
        const musica = v < 8 && !at.musicOn ? { musicOn: true, ...(at.musicVolume ? {} : { musicVolume: 0.25 }) } : {}
        return { ...base, ...musica, ...(v < 6 || s.cardBack === 'neon' ? { cardBack: 'negletti' } : {}), ...(v < 6 || s.deckId === 'neon' ? { deckId: 'negletti' } : {}) } as unknown as SettingsState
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
export const myAvatarId = (s: { avatar: number; frame: string | null; hat?: string | null } = useSettings.getState()) => `a${(((s.avatar % 12) + 12) % 12) + 1}` + (s.frame || s.hat ? `~${s.frame ?? ''}` : '') + (s.hat ? `~${s.hat}` : '')
