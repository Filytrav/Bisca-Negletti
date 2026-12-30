import * as nostri from '../../../tema/bar/crediti.ts'

/** Nella demo (strumenti/sito.mjs) niente nomi di persone né email: la vede chiunque abbia il link, anche le IA. */
const DEMO = !!import.meta.env.VITE_DEMO

export const GRAZIE: typeof nostri.GRAZIE = DEMO ? [] : nostri.GRAZIE
export const AUTORE: string = DEMO ? 'chi ha fatto la demo' : nostri.AUTORE
export const CONTATTO: string = DEMO ? 'demo@esempio.invalid' : nostri.CONTATTO
