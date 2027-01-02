import { GAME_IDS } from './engine'
import { progressOf, type StatsSnapshot } from './stats'
import { PENE } from './penitenza'
import { tolto } from './vetrina'
import { THEMED_EVENTS, type Accessory } from './themed'

/**
 * Accessori che si vincono tutto l'anno, giocando (quelli degli eventi stanno in core/themed.ts).
 * I disegni stanno in public/art/accessori/<id>.webp; la misura sui personaggi del tavolo in CALZA (tre/giocatori.tsx).
 */
export interface PremioAnno {
  accessory: Accessory
  /** cosa serve per vincerlo */
  text: string
  need: (t: StatsSnapshot) => number
  target: number
}

export const PREMI_ANNO: PremioAnno[] = [
  {
    accessory: { id: 'visiera', name: 'Visiera da mazziere', emoji: '🎩', art: true, place: { top: -0.02, left: 0.22, size: 0.56 } },
    text: 'Vinci 50 partite', need: (t) => GAME_IDS.reduce((s, g) => s + (t.games?.[g]?.won ?? 0), 0), target: 50,
  },
  {
    accessory: { id: 'occhiali', name: 'Occhiali da baro', emoji: '🕶️', art: true, suOcchi: true, place: { top: 0.34, left: 0.29, size: 0.42 } },
    text: 'Vinci 10 partite a Dadi o Carte bugiarde con almeno un bluff passato liscio', need: (t) => t.bluffWins ?? 0, target: 10,
  },
  {
    accessory: { id: 'corona', name: 'Corona di latta', emoji: '👑', art: true, place: { top: -0.15, left: 0.25, size: 0.5 } },
    // stesso conto della medaglia "In serie"
    text: 'Vinci 7 partite di fila', need: (t) => progressOf('streak-5', t)?.cur ?? 0, target: 7,
  },
]

/** gli accessori dell'anno già vinti: restano anche se la serie si rompe, perché conta il record */
export const premiVinti = (t: StatsSnapshot) => PREMI_ANNO.filter((p) => p.need(t) >= p.target && !tolto('accessori', p.accessory.id)).map((p) => p.accessory.id)
export const premioAnno = (id: string) => PREMI_ANNO.find((p) => p.accessory.id === id)

/** tutti gli accessori che si possono vedere addosso a qualcuno */
export const ACCESSORIES: Record<string, Accessory> = { ...Object.fromEntries([...THEMED_EVENTS, ...PREMI_ANNO].map((e) => [e.accessory.id, e.accessory])), ...PENE }
