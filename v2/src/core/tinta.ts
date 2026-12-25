import { useSettings } from './settings'

/**
 * I colori degli effetti, tema per tema. Nelle pagine si usano le variabili CSS con lo stesso nome (--mio, --suo, --viola,
 * --seme-c... in index.css); qui ci sono gli stessi valori per la scena 3D e i coriandoli, che il CSS non lo leggono.
 * mio = quello che va bene a chi guarda, suo = l'avversario. Mai colori al neon scritti a mano dentro ai giochi.
 */
export type Voce = 'mio' | 'suo' | 'viola' | 'oro'
const NEON: Record<Voce, string> = { mio: '#3ff0ff', suo: '#ff2bd6', viola: '#9b30ff', oro: '#ffd166' }
const TINTE: Partial<Record<string, Record<Voce, string>>> = {
  bar: { mio: '#8fd6b4', suo: '#f07a55', viola: '#c08a55', oro: '#ffc765' },
}
export const tinta = (v: Voce) => (TINTE[useSettings.getState().theme] ?? NEON)[v]
const POSTI: Partial<Record<string, string[]>> = { bar: ['#8fd6b4', '#f07a55', '#ffc765', '#b99ad6', '#9cc46a', '#e0862a'] }
/** il colore di ogni posto al tavolo (bicchieri dei dadi, coppie di Memory) */
export const tintaPosto = (p: number) => {
  const l = POSTI[useSettings.getState().theme] ?? ['#3ff0ff', '#ff2bd6', '#ffd166', '#9b30ff', '#4dff88', '#ff8a3d']
  return l[p % l.length]
}
/** i coriandoli della festa: ottone, panno e velluto nel bar, neon negli altri temi */
export const colori = () => (useSettings.getState().theme === 'bar' ? ['#ffc765', '#e0862a', '#c43d2c', '#4f9a63', '#fff0d0'] : ['#ff2bd6', '#2f7bff', '#3ff0ff', '#9b30ff', '#ffd166'])
