import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { sfx, vibrate } from '../core/fx'

/** Mano decisiva: luci basse e battito finché l'ultima presa, che vale la partita, non è finita. */
export function LastTrick({ show, mine, theirs }: { show: boolean; mine: number; theirs: number }) {
  useEffect(() => {
    if (!show) return
    const beat = () => {
      sfx('heart')
      vibrate(20)
    }
    beat()
    const t = setInterval(beat, 1000)
    return () => clearInterval(t)
  }, [show])
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="pointer-events-none absolute inset-0 z-[1]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 22%, rgb(0 0 0 / 0.86) 78%)' }} />
          <motion.div className="absolute inset-0 rounded-[inherit]" style={{ boxShadow: 'inset 0 0 70px 12px #ff2b5a' }} animate={{ opacity: [0.15, 0.95, 0.3, 0.7, 0.15] }} transition={{ duration: 1, times: [0, 0.12, 0.28, 0.4, 1], repeat: Infinity }} />
          <motion.div className="absolute inset-x-0 top-[27%] text-center font-display lg:right-auto lg:left-[22%] lg:top-[36%]" initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.35 }}>
            <p className="text-lg text-[#ff8aa3]">Mano decisiva</p>
            <p className="text-3xl"><span className="text-neon-cyan">{mine}</span> <span className="text-base text-muted">a</span> <span className="text-neon-pink">{theirs}</span></p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
