import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'soft' | 'neon' | 'bar' | 'light'
export const THEMES: [Theme, string][] = [['soft', 'Neon leggero'], ['neon', 'Neon pieno'], ['bar', 'Sera da bar'], ['light', 'Chiaro']]

export type CardStyleSetting = 'pop' | 'retro'
export const CARD_STYLES: [CardStyleSetting, string][] = [['pop', 'Fumetto'], ['retro', 'Retrò']]

export type ArtLayout = 'full' | 'frame'

export type AnimSpeed = 'lenta' | 'normale' | 'veloce'
/** negletti = retro illustrato, logo = logo del Discord, neon = disegnato dal codice, deck = retro del mazzo scelto */
export type CardBack = 'neon' | 'negletti' | 'logo' | 'deck'

export const SPEED_FACTOR: Record<AnimSpeed, number> = { lenta: 1.5, normale: 1, veloce: 0.55 }

interface SettingsState {
  nickname: string
  avatar: number
  theme: Theme
  cardStyle: CardStyleSetting
  artLayout: ArtLayout
  animSpeed: AnimSpeed
  soundOn: boolean
  musicOn: boolean
  vibrationOn: boolean
  cardBack: CardBack
  deckId: string
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      nickname: '',
      avatar: 0,
      theme: 'soft',
      cardStyle: 'pop',
      artLayout: 'full',
      animSpeed: 'normale',
      soundOn: true,
      musicOn: false,
      vibrationOn: true,
      cardBack: 'negletti',
      deckId: 'negletti',
      set: (patch) => set(patch),
    }),
    { name: 'bisca-negletti:settings', version: 5, migrate: (s) => ({ theme: 'soft', cardStyle: 'pop', ...(s as object), artLayout: 'full', cardBack: 'negletti', deckId: 'negletti' }) as SettingsState },
  ),
)

export const speedFactor = () => SPEED_FACTOR[useSettings.getState().animSpeed]

/** Durata in secondi scalata con la velocità scelta. Usare sempre questa per le animazioni. */
export function useDuration() {
  const speed = useSettings((s) => s.animSpeed)
  return (seconds: number) => seconds * SPEED_FACTOR[speed]
}
