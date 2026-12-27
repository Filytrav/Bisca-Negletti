import { useEffect, useState } from 'react'

/**
 * Scala dell'interfaccia di gioco: su telefono 1, su PC grande fino a ~1.5.
 * In partita la pagina ha la classe `in-game` e la dimensione del testo cresce con lo schermo (vedi index.css);
 * le misure in pixel (avatar, dadi, carte) la seguono con questo fattore.
 */
export const uiScale = () => (typeof window === 'undefined' ? 1 : parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1)

export function useUiScale() {
  const [s, setS] = useState(uiScale)
  useEffect(() => {
    const on = () => setS(uiScale())
    window.addEventListener('resize', on)
    window.addEventListener('bisca:scale', on)
    return () => {
      window.removeEventListener('resize', on)
      window.removeEventListener('bisca:scale', on)
    }
  }, [])
  return s
}

/** attiva la scala di gioco finché il componente è montato */
export function useInGameScale() {
  useEffect(() => {
    document.documentElement.classList.add('in-game')
    window.dispatchEvent(new Event('bisca:scale'))
    return () => {
      document.documentElement.classList.remove('in-game')
      window.dispatchEvent(new Event('bisca:scale'))
    }
  }, [])
}
