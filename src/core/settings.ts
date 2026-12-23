import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'soft' | 'neon' | 'bar' | 'light'
export const THEMES: [Theme, string][] = [['soft', 'Neon leggero'], ['neon', 'Neon pieno'], ['bar', 'Sera da bar'], ['light', 'Chiaro']]

export type CardStyleSetting = 'pop' | 'retro'
export const CARD_STYLES: [CardStyleSetting, string][] = [['pop', 'Fumetto'], ['retro', 'Retrò']]

export type ArtLayout = 'full' | 'frame'

export type AnimSpeed = 'lenta' | 'normale' | 'veloce'
/** negletti = retro illustrato, logo = logo del Discord, neon = disegnato dal codice, deck = retro del mazzo scelto */
export type CardBack = 'neon' | 'negletti' | 'logo' | 'deck' | 'oro' | 'arcade' | 'galassia' | 'leggenda' | 'natale' | 'maglione' | 're-natale'

export const SPEED_FACTOR: Record<AnimSpeed, number> = { lenta: 1.5, normale: 1, veloce: 0.55 }

export interface Friend {
  uid: string
  name: string
  avatar?: string
}

interface SettingsState {
  nickname: string
  avatar: number
  theme: Theme
  cardStyle: CardStyleSetting
  artLayout: ArtLayout
  animSpeed: AnimSpeed
  soundOn: boolean
  musicOn: boolean
  /** volumi da 0 a 1 */
  musicVolume: number
  sfxVolume: number
  vibrationOn: boolean
  /** effetti leggeri: meno coriandoli e bagliori (telefoni lenti) */
  lite: boolean
  /** tasto Segnala sul bordo dello schermo (solo su questo dispositivo) */
  report: boolean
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
  /** amici salvati (uid dell'account, nome e avatar visti l'ultima volta) */
  friends: Friend[]
  /** ultima modifica, per decidere quale versione tenere tra più dispositivi */
  updatedAt: number
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void
}

/** stima grezza: pochi core o poca memoria = telefono lento */
function slowDevice() {
  if (typeof navigator === 'undefined') return false
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  // iPhone e molti telefoni dichiarano 4 core anche se sono veloci: si considera lento solo sotto i 4
  return (navigator.hardwareConcurrency ?? 8) < 4 || (mem !== undefined && mem <= 2)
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
      theme: 'soft',
      cardStyle: 'pop',
      artLayout: 'full',
      animSpeed: 'normale',
      soundOn: true,
      musicOn: false,
      musicVolume: 0.5,
      sfxVolume: 0.8,
      vibrationOn: true,
      lite: slowDevice(),
      report: false,
      cardBack: 'negletti',
      deckId: 'negletti',
      friends: [],
      updatedAt: 0,
      set: (patch) => set({ ...patch, updatedAt: Date.now() }),
    }),
    { name: 'bisca-negletti:settings', version: 6, migrate: (s) => ({ friends: [], theme: 'soft', cardStyle: 'pop', artLayout: 'full', musicVolume: 0.5, sfxVolume: 0.8, ...(s as object), cardBack: 'negletti', deckId: 'negletti' }) as unknown as SettingsState },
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
