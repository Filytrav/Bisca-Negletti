import { create } from 'zustand'

/** il tavolo com'è adesso, scritto da useMatch solo nelle partite guidate */
export const useTavoloGuida = create<{ stato: unknown; tocca: boolean; mosse: number }>(() => ({ stato: null, tocca: false, mosse: 0 }))
