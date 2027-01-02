import { useBar, type StatoBar } from './bar'
import { BRAND } from './brand'
import { dispositivo, suTelefono } from './installa'
import { useSettings } from './settings'
import { BANCONE, useStats } from './stats'

/**
 * I mazzi di carte. Il primo ce l'hanno tutti; gli altri li dà a mano chi sta dietro al bancone (screens/BanconePersone.tsx),
 * e finché uno non ne riceve non sa nemmeno che ci sono.
 * Dalla vetrina del bancone un mazzo si può anche dare a tutti, o toglierlo. Ognuno ha due fogli già pronti (italiane e francesi, vedi fogli.ts):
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
/** su un telefono, non su un tablet: lì le carte si leggono già bene */
export const schermoPiccolo = () => typeof navigator !== 'undefined' && suTelefono(dispositivo()) && Math.min(screen.width, screen.height) < 600
/** lo stesso mazzo coi numeri grandi (i fogli "-g"). Il classico non li ha: i suoi numeri stanno già in una targa */
const GRANDI = new Map(MAZZI.filter((m) => m.id !== 'classico').map((m) => [m.id, { ...m, fogli: { it: `v2/carte/${m.id}-it-g.webp`, fr: `v2/carte/${m.id}-fr-g.webp` } }]))
const vestito = (m: Mazzo, grandi: boolean) => (grandi && schermoPiccolo() && GRANDI.get(m.id)) || m
/** quelli da dare a mano */
export const DA_DARE = MAZZI.slice(1)

type Dati = Record<string, number> | undefined
type Regole = StatoBar['mazzi']
/** dal bancone un mazzo si può dare a tutti, o togliere anche a chi l'aveva avuto */
export const mazzoMio = (m: Mazzo, dati: Dati, capo: boolean, regole: Regole = {}) => m === MAZZI[0] || (regole[m.id] !== 'nessuno' && (regole[m.id] === 'tutti' || capo || !!dati?.[m.id]))
/** un mazzo che non c'è, o che non è mio, torna quello di partenza */
export const mazzoDi = (id: string | undefined, dati: Dati, capo: boolean, regole?: Regole) => MAZZI.find((m) => m.id === id && mazzoMio(m, dati, capo, regole)) ?? MAZZI[0]

/** quelli che ho: di solito uno solo */
export function useMieiMazzi() {
  const dati = useStats((s) => s.remote[BANCONE]?.mazzi)
  const capo = useBar((s) => s.capo)
  const regole = useBar((s) => s.mazzi)
  return MAZZI.filter((m) => mazzoMio(m, dati, capo, regole))
}
export function useMazzo() {
  const id = useSettings((s) => s.mazzo)
  const grandi = useSettings((s) => s.numeriGrandi)
  const dati = useStats((s) => s.remote[BANCONE]?.mazzi)
  const capo = useBar((s) => s.capo)
  const regole = useBar((s) => s.mazzi)
  return vestito(mazzoDi(id, dati, capo, regole), grandi)
}
export const mazzoOra = () => mazzoDi(useSettings.getState().mazzo, useStats.getState().remote[BANCONE]?.mazzi, useBar.getState().capo, useBar.getState().mazzi)
/** il mazzo classico ha anche le illustrazioni una per una (public/decks): nelle pagine si usano quelle */
export const daFoglio = (m: Mazzo) => m.id !== 'classico'
