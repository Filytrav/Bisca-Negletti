import { create } from 'zustand'

/** Menu di pausa aperto. Da soli o sullo stesso telefono il gioco si ferma davvero; online va avanti. */
export const usePausa = create<{ aperta: boolean }>(() => ({ aperta: false }))
