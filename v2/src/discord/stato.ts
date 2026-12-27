/**
 * Lo stato sotto al nome su Discord: a cosa si gioca e in quanti si è. Va dentro Discord (SDK) e nell'app per Windows
 * (che parla col programma di Discord aperto sul computer, vedi desktop/discord.cjs). Dal sito Discord non lo permette.
 */
import { useEffect } from 'react'
import { BRAND, GAME_NAMES } from '../core/brand'
import type { GameId } from '../core/engine'
import { useSettings } from '../core/settings'
import { CLIENT } from './accesso'
import { inDiscord } from './dove'

export interface Stato {
  game?: GameId
  poteri?: boolean
  /** torneo o serata: "gioco 2 di 5" */
  passo?: string
  /** con chi: 'bot', 'online', 'attesa' (sala d'attesa), 'guarda' */
  come: 'bot' | 'online' | 'local' | 'attesa' | 'guarda'
  /** persone al tavolo e posti */
  gente?: [number, number]
  stanza?: string
  da?: number
}

const COME: Record<Stato['come'], string> = { bot: 'Contro i bot', online: 'Online con gli amici', local: 'Sullo stesso telefono', attesa: 'Aspetta gli amici', guarda: 'Guarda la partita' }

/** quello che si vede su Discord */
export interface Scheda {
  type: number
  details: string
  state: string
  party?: { id: string; size: [number, number] }
  timestamps?: { start: number }
  assets: Record<string, string>
}
export function scheda(s: Stato | null): Scheda {
  if (!s) return { type: 0, details: 'Al bancone', state: 'Sceglie a cosa giocare', assets: { large_image: `${BRAND.sito}${BRAND.logo}`, large_text: BRAND.siteName } }
  return {
    type: 0,
    details: s.game ? `${GAME_NAMES[s.game].classic}${s.poteri ? ' coi poteri' : ''}${s.passo ? `, ${s.passo}` : ''}` : 'Sceglie il gioco',
    state: COME[s.come],
    ...(s.gente ? { party: { id: s.stanza ?? 'bisca', size: s.gente } } : {}),
    ...(s.da ? { timestamps: { start: Math.floor(s.da / 1000) } } : {}),
    assets: { large_image: `${BRAND.sito}${s.game ? `art/covers/${s.game}.webp` : BRAND.logo}`, large_text: s.game ? GAME_NAMES[s.game].name : BRAND.siteName, ...(s.game ? { small_image: `${BRAND.sito}${BRAND.logo}`, small_text: BRAND.siteName } : {}) },
  }
}

/** ponte dell'app per Windows (desktop/ponte.cjs) */
declare global {
  interface Window {
    bisca?: {
      stato: (client: string, scheda: Scheda | null) => void
      aggiornamento?: (avvisa: (versione: string) => void) => void
      riavvia?: () => void
    }
  }
}
export const statoPossibile = !!CLIENT && (inDiscord || (typeof window !== 'undefined' && !!window.bisca))

let voluto: Stato | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let scritto = ''
/** Discord accetta pochi cambi al minuto: si manda solo l'ultimo, e solo se è diverso */
function manda() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    const s = useSettings.getState().statoDiscord ? scheda(voluto) : null
    const json = JSON.stringify(s)
    if (json === scritto) return
    scritto = json
    if (inDiscord) import('./attivita').then((m) => m.statoInDiscord(s && { ...s })).catch(() => {})
    else window.bisca?.stato(CLIENT!, s)
  }, 1500)
}
if (statoPossibile) {
  manda()
  useSettings.subscribe((a, b) => a.statoDiscord !== b.statoDiscord && manda())
}

/** Finché la schermata è aperta lo stato è questo; quando si chiude si torna al bancone. */
export function useStatoDiscord(s: Stato | null) {
  const chiave = JSON.stringify(s)
  useEffect(() => {
    if (!statoPossibile || chiave === 'null') return
    voluto = JSON.parse(chiave)
    manda()
    return () => {
      voluto = null
      manda()
    }
  }, [chiave])
}
