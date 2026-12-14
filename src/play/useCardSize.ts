import { useEffect, useState } from 'react'

/** Larghezza carta in base allo schermo: grande su desktop, compatta su telefono. */
export function useCardSize(base = 6.2, min = 54, max = 104) {
  const calc = () => {
    const w = window.innerWidth
    const h = window.innerHeight
    // su PC (schermo largo e alto) le carte crescono con l'altezza dello schermo
    const desktop = w >= 1024 && h >= 700
    const top = desktop ? max * Math.min(2.3, h / 720) : max
    return Math.round(Math.max(min, Math.min(top, w / base, h / (desktop ? (h < 900 ? 7.6 : 6.6) : 8.4))))
  }
  const [size, setSize] = useState(calc)
  useEffect(() => {
    const on = () => setSize(calc())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return size
}
