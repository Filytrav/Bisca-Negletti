import { hashString } from './rng'

/** quanto spesso scappa il gesto, su cento dichiarazioni */
export const TIC_SU_CENTO = 38
/**
 * Dopo questa dichiarazione al bot scappa il suo gesto? Dipende solo da seme e numero della mossa, mai da quello che
 * ha in mano: chi dice il vero e chi mente ce l'hanno uguale, quindi non c'è niente da imparare a memoria.
 * Online lo vedono uguale tutti.
 */
export const haIlTic = (seed: number, at: number) => hashString(`tic-${seed}-${at}`) % 100 < TIC_SU_CENTO
