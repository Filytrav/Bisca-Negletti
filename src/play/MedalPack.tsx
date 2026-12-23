import { motion } from 'motion/react'
import { useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'

/** Pacchetto a sorpresa: medaglie e oggetti nuovi arrivano chiusi. Un tocco, trema, scoppia e si vede cosa c'è dentro. */
export function MedalPack({ count, onOpen }: { count: number; onOpen: () => void }) {
  const [going, setGoing] = useState(false)
  const open = (e: React.MouseEvent) => {
    if (going) return
    setGoing(true)
    sfx('diceShake')
    vibrate([20, 40, 20, 40, 40])
    const r = e.currentTarget.getBoundingClientRect()
    setTimeout(() => {
      sfx('boom')
      vibrate(80)
      burst((r.left + r.width / 2) / window.innerWidth, (r.top + 60) / window.innerHeight, 70)
      onOpen()
    }, 750)
  }
  return (
    <motion.button onClick={open} className="mx-auto mt-4 flex items-center gap-4 rounded-2xl border border-neon-gold/60 bg-neon-gold/10 px-5 py-3 text-left" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1, type: 'spring', stiffness: 260, damping: 16 }}>
      <motion.span
        className="relative flex h-24 w-[4.4rem] shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-white/60 shadow-[0_0_18px_#ff2bd6]"
        style={{ background: 'linear-gradient(135deg, #9b30ff, #ff2bd6 50%, #2f7bff)' }}
        animate={going ? { rotate: [0, -5, 6, -8, 9, -11, 12, 0], scale: [1, 1.03, 1.06, 1.1, 1.14, 1.2, 1.28, 1.45], filter: 'brightness(2.2)' } : { rotate: [0, -4, 4, -3, 0], y: [0, -4, 0] }}
        transition={going ? { duration: 0.75 } : { duration: 0.9, repeat: Infinity, repeatDelay: 1.1 }}
      >
        <span className="absolute inset-x-0 top-2.5 border-t-2 border-dashed border-white/70" />
        <img src={`${import.meta.env.BASE_URL}art/gettone.webp`} alt="" className="mt-2 h-12 w-12 drop-shadow-[0_2px_6px_#000]" />
      </motion.span>
      <span>
        <span className="block font-display text-base text-neon-gold">{count === 1 ? 'Hai una sorpresa' : `Hai ${count} sorprese`}</span>
        <span className="block text-sm text-text">Tocca il pacchetto per aprirlo</span>
      </span>
    </motion.button>
  )
}
