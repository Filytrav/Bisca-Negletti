import { useBar } from './bar'
import { BRAND } from './brand'
import { useSettings } from './settings'
import { BANCONE, useStats } from './stats'

/**
 * I mazzi di carte. Il primo ce l'hanno tutti; gli altri li dà a mano chi sta dietro al bancone (screens/BanconePersone.tsx),
 * e finché uno non ne riceve non sa nemmeno che ci sono. Ognuno ha due fogli già pronti (italiane e francesi, vedi fogli.ts):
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

const nuovo = (id: string, nome: string): Mazzo => ({ id, nome, fogli: { it: `v2/carte/${id}-it.webp`, fr: `v2/carte/${id}-fr.webp` }, costa: '#d9a441' })
/** il primo è quello di partenza. Il vecchio si chiama "classico" e non "negletti": così chi lo aveva scelto prima passa al Saloon */
export const MAZZI: Mazzo[] = [
  nuovo('saloon', 'Saloon'),
  nuovo('bar', 'Bar'),
  nuovo('voi', 'Voi tre'),
  { id: 'classico', nome: BRAND.gruppo, fogli: { it: 'v2/carte/italiane.webp', fr: 'v2/carte/francese.webp' }, costa: '#d8cdb8' },
]
/** quelli da dare a mano */
export const DA_DARE = MAZZI.slice(1)

type Dati = Record<string, number> | undefined
export const mazzoMio = (m: Mazzo, dati: Dati, capo: boolean) => m === MAZZI[0] || capo || !!dati?.[m.id]
/** un mazzo che non c'è, o che non è mio, torna quello di partenza */
export const mazzoDi = (id: string | undefined, dati: Dati, capo: boolean) => MAZZI.find((m) => m.id === id && mazzoMio(m, dati, capo)) ?? MAZZI[0]

/** quelli che ho: di solito uno solo */
export function useMieiMazzi() {
  const dati = useStats((s) => s.remote[BANCONE]?.mazzi)
  const capo = useBar((s) => s.capo)
  return MAZZI.filter((m) => mazzoMio(m, dati, capo))
}
export function useMazzo() {
  const id = useSettings((s) => s.mazzo)
  const dati = useStats((s) => s.remote[BANCONE]?.mazzi)
  const capo = useBar((s) => s.capo)
  return mazzoDi(id, dati, capo)
}
export const mazzoOra = () => mazzoDi(useSettings.getState().mazzo, useStats.getState().remote[BANCONE]?.mazzi, useBar.getState().capo)
/** il mazzo classico ha anche le illustrazioni una per una (public/decks): nelle pagine si usano quelle */
export const daFoglio = (m: Mazzo) => m.id !== 'classico'
