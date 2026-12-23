import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'

/** copertina della bustina: verticale, il bordo alto (fino a TEAR) è quello che si strappa */
const PACK_ART = `${import.meta.env.BASE_URL}art/loading.webp`
const TEAR = 17
const RAGGED = `0% ${TEAR}%, 8% ${TEAR - 2}%, 17% ${TEAR + 1}%, 27% ${TEAR - 1}%, 38% ${TEAR + 2}%, 49% ${TEAR - 1}%, 60% ${TEAR + 1}%, 71% ${TEAR - 2}%, 82% ${TEAR + 1}%, 91% ${TEAR - 1}%, 100% ${TEAR}%`
const reversed = RAGGED.split(', ').reverse().join(', ')

function Art() {
  return (
    <span className="absolute inset-0 overflow-hidden rounded-lg" style={{ background: `linear-gradient(115deg, transparent 35%, rgb(255 255 255 / 0.28) 47%, transparent 58%), url(${PACK_ART}) 50% 22% / 128% auto, #0a0a1f`, boxShadow: 'inset 0 0 0 2px rgb(255 209 102 / 0.9), inset 0 0 14px rgb(255 43 214 / 0.8)' }}>
      {/* saldature della bustina, sopra e sotto */}
      <span className="absolute inset-x-0 top-0 h-[9%]" style={{ background: 'repeating-linear-gradient(90deg, #ffe9a8 0 2px, #c8891a 2px 5px)' }} />
      <span className="absolute inset-x-0 bottom-0 h-[7%]" style={{ background: 'repeating-linear-gradient(90deg, #ffe9a8 0 2px, #c8891a 2px 5px)' }} />
    </span>
  )
}

/** Pacchetto a sorpresa: medaglie e oggetti nuovi arrivano in una bustina. Un tocco, trema, si strappa e si vede cosa c'è dentro. */
export function MedalPack({ count, onOpen }: { count: number; onOpen: () => void }) {
  const [step, setStep] = useState<'wait' | 'shake' | 'torn'>('wait')
  // su schermi bassi il riepilogo scorre: la bustina deve vedersi tutta
  const box = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const t = setTimeout(() => box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 1600)
    return () => clearTimeout(t)
  }, [])
  const open = (e: React.MouseEvent) => {
    if (step !== 'wait') return
    setStep('shake')
    sfx('diceShake')
    vibrate([20, 40, 20, 40, 40])
    const r = e.currentTarget.getBoundingClientRect()
    setTimeout(() => {
      setStep('torn')
      sfx('whoosh')
      sfx('unlock')
      vibrate(80)
      burst((r.left + r.width / 2) / window.innerWidth, (r.top + 40) / window.innerHeight, 70)
    }, 600)
    setTimeout(onOpen, 1500)
  }
  const torn = step === 'torn'
  return (
    <motion.button ref={box} onClick={open} className="mx-auto mt-4 flex flex-col items-center gap-2" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1, type: 'spring', stiffness: 260, damping: 16 }}>
      <motion.span
        className="relative block h-36 w-[5.7rem] drop-shadow-[0_0_16px_rgb(155_48_255/0.9)]"
        animate={step === 'wait' ? { rotate: [0, -4, 4, -3, 0], y: [0, -5, 0] } : step === 'shake' ? { rotate: [0, -6, 7, -9, 9, -6, 0], scale: [1, 1.04, 1.08, 1.12] } : { rotate: 0, scale: 1.12 }}
        transition={step === 'wait' ? { duration: 0.9, repeat: Infinity, repeatDelay: 1.1 } : { duration: step === 'shake' ? 0.6 : 0.2 }}
      >
        {torn && (
          <motion.span className="absolute -top-20 left-1/2 h-32 w-40" style={{ x: '-50%', transformOrigin: '50% 100%', background: 'radial-gradient(ellipse at 50% 100%, #fff 0%, #ffd166 30%, transparent 70%)' }} initial={{ scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: [0, 1, 0.85] }} transition={{ duration: 0.35 }} />
        )}
        <motion.span className="absolute inset-0" style={{ clipPath: `polygon(${RAGGED}, 100% 100%, 0% 100%)` }} animate={torn ? { y: [0, 0, 60], opacity: [1, 1, 0] } : {}} transition={{ duration: 0.9, times: [0, 0.55, 1] }}>
          <Art />
        </motion.span>
        <motion.span className="absolute inset-0" style={{ clipPath: `polygon(0% 0%, 100% 0%, ${reversed})`, transformOrigin: '100% 15%' }} animate={torn ? { x: 70, y: -50, rotate: 75, opacity: [1, 1, 0] } : {}} transition={{ duration: 0.6, ease: 'easeOut' }}>
          <Art />
        </motion.span>
      </motion.span>
      <motion.span className="flex flex-col" animate={{ opacity: torn ? 0 : 1 }}>
        <span className="font-display text-base text-neon-gold">{count === 1 ? 'Hai una sorpresa' : `Hai ${count} sorprese`}</span>
        <span className="text-sm text-text">Tocca il pacchetto per aprirlo</span>
      </motion.span>
    </motion.button>
  )
}
