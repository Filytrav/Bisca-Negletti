import { AnimatePresence, motion } from 'motion/react'
import { Crown } from 'lucide-react'
import { useEffect } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import type { Seat } from './useMatch'
import { Avatar } from '../ui/Avatar'
import { useSettings } from '../core/settings'

interface Side {
  seats: Seat[]
  points: number
}

/**
 * Mano decisiva: testa a testa. Le due facce si guardano ai lati di una barra: in mezzo, dorati, i punti dell'ultima
 * presa. Quando la presa finisce l'oro scivola verso chi l'ha vinta: chi passa il segno a metà vince la partita.
 */
export function LastTrick({ show, over, mine, theirs, left }: { show: boolean; /** presa finita: si vede com'è andata */ over: boolean; mine: Side; theirs: Side; /** punti ancora in palio */ left: number }) {
  const lite = useSettings((s) => s.lite)
  const beating = show && !over
  useEffect(() => {
    if (!beating) return
    const beat = () => {
      sfx('heart')
      vibrate(20)
    }
    beat()
    const t = setInterval(beat, 1000)
    return () => clearInterval(t)
  }, [beating])
  const diff = mine.points - theirs.points
  useEffect(() => {
    if (!show || !over) return
    sfx('whoosh')
    const t = setTimeout(() => {
      sfx(diff > 0 ? 'unlock' : 'stamp')
      vibrate(60)
      if (diff > 0) burst(0.5, 0.42, 60)
    }, 750)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, over])
  const total = mine.points + theirs.points + left || 1
  const pct = (x: number) => `${(100 * x) / total}%`
  const face = (side: Side, won: boolean, lost: boolean, right: boolean) => (
    <motion.div className="relative flex shrink-0 -space-x-4" animate={won ? { scale: [1, 1.25, 1.08], y: [0, -10, 0] } : lost ? { scale: 0.85, opacity: 0.55, rotate: right ? 8 : -8 } : beating && !lite ? { x: right ? [0, -5, 0] : [0, 5, 0] } : {}} transition={won || lost ? { delay: 0.7, duration: 0.5 } : { duration: 1, repeat: Infinity }}>
      {side.seats.map((s) => (
        <Avatar key={s.name} name={s.name} avatar={s.avatar ?? (s.kind === 'bot' && s.level ? `bot-${s.level}` : undefined)} size={side.seats.length > 1 ? 38 : 50} />
      ))}
      {won && (
        <motion.span className="absolute -top-7 left-1/2 text-neon-gold drop-shadow-[0_0_8px_#ffd166]" initial={{ x: '-50%', y: -40, opacity: 0 }} animate={{ x: '-50%', y: 0, opacity: 1 }} transition={{ delay: 0.85, type: 'spring', stiffness: 300, damping: 14 }}>
          <Crown size={28} fill="currentColor" />
        </motion.span>
      )}
    </motion.div>
  )
  return (
    <AnimatePresence>
      {show && (
        <motion.div className={`pointer-events-none absolute inset-0 ${over ? 'z-20' : 'z-[1]'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 24%, rgb(0 0 0 / 0.82) 80%)' }} />
          <motion.div
            className={`absolute left-1/2 w-[min(94%,23rem)] rounded-3xl border bg-night-950/90 px-4 pb-3 pt-2 ${over ? 'border-neon-gold shadow-[0_0_34px_rgb(255_209_102/0.5)]' : 'border-white/20'} lg:left-[max(12.5rem,19%)]`}
            style={{ x: '-50%' }}
            initial={{ y: -50, opacity: 0, top: '6.4rem' }}
            animate={over ? { y: '-50%', opacity: 1, top: '48%', left: '50%', scale: 1.06 } : { y: 0, opacity: 1, top: '6.4rem' }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          >
            <p className="mb-1 text-center font-display text-base text-neon-gold">{over ? (diff > 0 ? 'Vinta all’ultima carta!' : diff < 0 ? 'Persa all’ultima carta' : 'Pari all’ultima carta!') : 'Si decide tutto qui'}</p>
            <div className="flex items-center gap-4">
              {face(mine, over && diff > 0, over && diff < 0, false)}
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-end justify-between px-2.5 font-display text-2xl leading-none">
                  <span className="text-[var(--mio)]">{mine.points}</span>
                  {!over && <span className="whitespace-nowrap text-xs text-neon-gold">{left} in palio</span>}
                  <span className="text-[var(--suo)]">{theirs.points}</span>
                </div>
                <div className="relative h-5 overflow-hidden rounded-full bg-night-800">
                  <motion.div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #fff3c4, #ffd166 45%, #d98e04)' }} animate={beating && !lite ? { opacity: [0.65, 1, 0.65] } : { opacity: 1 }} transition={{ duration: 1, repeat: beating ? Infinity : 0 }} />
                  <motion.div className="absolute inset-y-0 left-0 bg-gradient-to-r from-[color-mix(in_srgb,var(--mio)_55%,#000)] to-[var(--mio)]" initial={false} animate={{ width: pct(mine.points) }} transition={{ delay: 0.25, duration: 0.55, ease: 'easeInOut' }} />
                  <motion.div className="absolute inset-y-0 right-0 bg-gradient-to-l from-[color-mix(in_srgb,var(--suo)_55%,#000)] to-[var(--suo)]" initial={false} animate={{ width: pct(theirs.points) }} transition={{ delay: 0.25, duration: 0.55, ease: 'easeInOut' }} />
                  {/* il traguardo: metà dei punti */}
                  <span className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-white shadow-[0_0_6px_#000]" />
                </div>
              </div>
              {face(theirs, over && diff < 0, over && diff > 0, true)}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
