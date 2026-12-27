import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * La freccia indietro torna alla pagina da cui si è arrivati. Si tiene l'elenco delle pagine aperte, nello stesso
 * ordine della cronologia del browser: se quella prima è una pagina dove ha senso tornare si torna lì, se no a quella di sempre.
 */
const CHIAVE = 'bisca-negletti:pagine-aperte'
const leggi = (): Record<number, string> => {
  try {
    return JSON.parse(sessionStorage.getItem(CHIAVE) ?? '{}')
  } catch {
    return {}
  }
}
const posto = () => (window.history.state as { idx?: number } | null)?.idx ?? 0

/** partite, stanze e moduli già compilati: tornarci dentro farebbe ripartire qualcosa */
const NO = /^\/(partita|stanza|torneo\/gioco|replay\/.|allenatore|evento\/nuovo)/
export const siTorna = (prima: string | undefined, qui: string) => !!prima && !NO.test(prima) && prima !== qui

/** una volta sola, in App: segna ogni pagina che si apre */
export function useSegnaPagine() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    try {
      const i = posto()
      const v = leggi()
      // quelle più avanti non esistono più appena si prende un'altra strada
      sessionStorage.setItem(CHIAVE, JSON.stringify({ ...Object.fromEntries(Object.entries(v).filter(([k]) => +k < i)), [i]: pathname + search }))
    } catch {
      /* senza memoria si torna alla pagina di sempre */
    }
  }, [pathname, search])
}

/** true se è tornato indietro lui; false se deve pensarci chi chiama */
export function useIndietro() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  return () => {
    const i = posto()
    if (!i || !siTorna(leggi()[i - 1], pathname + search)) return false
    navigate(-1)
    return true
  }
}
