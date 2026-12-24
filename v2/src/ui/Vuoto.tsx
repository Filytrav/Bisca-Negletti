import { motion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import { useSettings } from '../core/settings'
import { Button } from './Button'

const BASE = import.meta.env.BASE_URL
const FACCE = { nonna: ['bot-medio', 'Nonna Ping'], don: ['bot-bugiardo', 'Don Frottola'], zio: ['bot-facile', 'Zio Lag'], prof: ['bot-difficile', 'Prof. Glitch'] } as const

/** Quando non c'è ancora niente da mostrare: uno della compagnia dice cosa comparirà qui, e un tasto porta a farlo. */
export function Vuoto({ chi, children, tasto, a, onClick }: { chi: keyof typeof FACCE; children: React.ReactNode; tasto?: string; a?: string; onClick?: () => void }) {
  const navigate = useNavigate()
  const lite = useSettings((s) => s.lite)
  const [img, nome] = FACCE[chi]
  return (
    <div className="vuoto">
      <motion.img src={`${BASE}v2/busti/${img}.webp`} alt="" className="vuoto-faccia" initial={{ y: 40, opacity: 0 }} animate={lite ? { y: 0, opacity: 1 } : { y: 0, opacity: 1, rotate: [0, -1.6, 0, 1.6, 0] }} transition={{ type: 'spring', stiffness: 220, damping: 18, rotate: { duration: 5, repeat: Infinity, ease: 'easeInOut' } }} />
      <motion.div className="vuoto-nuvola" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 340, damping: 20, delay: 0.15 }}>
        <p className="font-tech text-xs text-neon-gold">{nome}</p>
        <p className="mt-0.5 text-sm leading-snug">{children}</p>
        {tasto && <Button size="sm" className="mt-2.5" onClick={() => (onClick ? onClick() : a && navigate(a))}>{tasto}</Button>}
      </motion.div>
    </div>
  )
}
