import { useEffect, useState } from 'react'

/** Larghezza carta in base allo schermo: grande su desktop, compatta su telefono. */
export function useCardSize(base = 6.2, min = 54, max = 104) {
  const calc = () => {
    const w = window.innerWidth
    const h = window.innerHeight
    return Math.round(Math.max(min, Math.min(max, w / base, h / 8.4)))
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
