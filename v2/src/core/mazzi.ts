import { BRAND } from './brand'
import { useSettings } from './settings'

/**
 * I mazzi che si possono scegliere nell'Armadio. Ognuno ha due fogli già pronti (italiane e francesi, vedi fogli.ts):
 * per aggiungerne uno servono i fogli, fatti da strumenti/mazzi/componi.mjs, e una riga qui.
 * Il mazzo lo vede solo chi lo sceglie: online non viaggia.
 */
export interface Mazzo {
  id: string
  nome: string
  fogli: { it: string; fr: string }
  /** colore del bordo della carta, che sul tavolo ha un po' di spessore */
  costa: string
}

/** il primo è quello di partenza */
export const MAZZI: Mazzo[] = [
  { id: 'negletti', nome: BRAND.gruppo, fogli: { it: 'v2/carte/italiane.webp', fr: 'v2/carte/francese.webp' }, costa: '#d8cdb8' },
  { id: 'velluto', nome: 'Velluto e oro', fogli: { it: 'v2/carte/velluto-it.webp', fr: 'v2/carte/velluto-fr.webp' }, costa: '#d9a441' },
]

/** un mazzo che non c'è (tolto, o scelto con una versione più nuova) torna quello di partenza */
export const mazzoDi = (id: string | undefined) => MAZZI.find((m) => m.id === id) ?? MAZZI[0]
export const useMazzo = () => mazzoDi(useSettings((s) => s.mazzo))
/** il mazzo di partenza ha anche le illustrazioni una per una (public/decks): nelle pagine si usano quelle */
export const daFoglio = (m: Mazzo) => m !== MAZZI[0]
