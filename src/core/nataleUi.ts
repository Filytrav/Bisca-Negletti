import { create } from 'zustand'

/** Sfide appena vinte, da annunciare con l'avviso della pallina. */
export const useXmasNews = create<{ news: string[] }>(() => ({ news: [] }))
export const announceXmas = (ids: string[]) => ids.length && useXmasNews.setState((s) => ({ news: [...s.news, ...ids] }))

/** Sfide della settimana appena vinte ("lunedì:id"), per l'avviso in alto. */
export const useWeeklyNews = create<{ news: string[] }>(() => ({ news: [] }))
export const announceWeekly = (ids: string[]) => ids.length && useWeeklyNews.setState((s) => ({ news: [...s.news, ...ids] }))

/** Medaglie assegnate fuori da una partita (progressi sommati tra i dispositivi): le annuncia MedalToast. */
export const useMedalNews = create<{ news: string[] }>(() => ({ news: [] }))
export const announceMedals = (ids: string[]) => ids.length && useMedalNews.setState((s) => ({ news: [...s.news, ...ids] }))

/** Il pacco del 25 dicembre: aperto dalla Home o dalla pagina di Natale. */
export const useGift = create<{ open: boolean }>(() => ({ open: false }))

/** Vero dopo il primo allineamento online: prima non si sa cosa è già successo sugli altri dispositivi. */
export const useSyncReady = create<{ ready: boolean }>(() => ({ ready: false }))
