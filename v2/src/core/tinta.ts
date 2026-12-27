import { CORIANDOLI, EFFETTI, POSTI, type Voce3D } from '../tema'

/**
 * I colori degli effetti. Nelle pagine si usano le variabili CSS con lo stesso nome (--mio, --suo, --terzo, --oro);
 * qui ci sono gli stessi valori per la scena 3D e i coriandoli, che il CSS non lo leggono.
 * Mai colori scritti a mano dentro ai giochi: si cambiano nel tema.
 */
export type Voce = Voce3D
export const tinta = (v: Voce) => EFFETTI[v]
export const ORO = EFFETTI.oro
/** il colore di ogni posto al tavolo (bicchieri dei dadi, coppie di Memory) */
export const tintaPosto = (p: number) => POSTI[p % POSTI.length]
/** i coriandoli della festa */
export const colori = () => CORIANDOLI
