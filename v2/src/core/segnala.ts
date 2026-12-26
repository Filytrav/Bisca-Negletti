import { create } from 'zustand'

/** Chi tocca "Segnala un problema" fa partire il riquadro (ui/Segnala), che sta sopra a tutto. */
export const useSegnala = create<{ chiamate: number }>(() => ({ chiamate: 0 }))

/** `dopo`: il tempo che si chiuda il menu da cui si chiama, così nella segnalazione finisce il tavolo e non il menu */
export const segnala = (dopo = 0) => void setTimeout(() => useSegnala.setState((x) => ({ chiamate: x.chiamate + 1 })), dopo)
