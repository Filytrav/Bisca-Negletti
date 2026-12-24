import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { sfx } from '../core/fx'
import { speedFactor, useSettings } from '../core/settings'

/** ultimo giorno in cui il foglio è stato strappato su questo dispositivo */
const KEY = 'bisca-negletti:foglio'
const at = (date: string) => new Date(`${date}T12:00:00Z`)
const say = (date: string, o: Intl.DateTimeFormatOptions) => at(date).toLocaleDateString('it-IT', { timeZone: 'UTC', ...o })
const dayBefore = (date: string) => new Date(at(date).getTime() - 86_400_000).toISOString().slice(0, 10)

/** Foglio di calendario con mese, numero e giorno; small = quello accanto alla sfida */
export function CalendarPage({ date, small }: { date: string; small?: boolean }) {
  return (
    <div className={clsx('overflow-hidden bg-[#f6f1e4] text-center text-[#1a1230]', small ? 'w-14 rounded-xl' : 'w-48 rounded-2xl shadow-[0_10px_26px_rgb(0_0_0/0.6)]')}>
      <p className={clsx('bg-[#d61f69] font-display uppercase text-white', small ? 'py-0.5 text-[11px]' : 'py-2 text-xl')}>{say(date, { month: small ? 'short' : 'long' })}</p>
      <p className={clsx('font-display leading-none', small ? 'py-1.5 text-2xl' : 'pb-1 pt-4 text-8xl')}>{Number(date.slice(8))}</p>
      {!small && <p className="pb-4 text-lg font-semibold">{say(date, { weekday: 'long' })}</p>}
    </div>
  )
}

/** La prima volta che si aprono le Sfide in una giornata si strappa il foglio di ieri e si scopre il gioco di oggi. Un tocco e si salta. */
export function CalendarTear({ date, game, skip }: { date: string; game: string; skip?: boolean }) {
  const lite = useSettings((x) => x.lite)
  const [open, setOpen] = useState(() => {
    if (skip || lite || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    try {
      return localStorage.getItem(KEY) !== date
    } catch {
      return false
    }
  })
  const f = speedFactor()
  useEffect(() => {
    if (!open) return
    try {
      localStorage.setItem(KEY, date)
    } catch {
      /* memoria piena: al massimo si rivede */
    }
    const t = [setTimeout(() => sfx('whoosh'), 700 * f), setTimeout(() => sfx('reveal'), 1700 * f), setTimeout(() => setOpen(false), 3600 * f)]
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.button className="fixed inset-0 z-50 flex w-full flex-col items-center justify-center gap-8 overflow-hidden bg-night-950/90 backdrop-blur-sm" aria-label="Chiudi il calendario" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          <span className="relative block">
            <motion.span className="block" animate={{ scale: [1, 1.1, 1] }} transition={{ delay: 1.75 * f, duration: 0.45 * f }}>
              <CalendarPage date={date} />
            </motion.span>
            {/* il foglio di ieri: si scolla dall'alto e vola via */}
            <motion.span
              className="absolute inset-0 block"
              style={{ transformOrigin: '15% 0%' }}
              initial={{ rotate: 0, x: 0, y: 0, opacity: 1 }}
              animate={{ rotate: [0, 5, 14, 70], x: [0, 0, 30, 380], y: [0, 4, 40, 330], opacity: [1, 1, 1, 0] }}
              transition={{ delay: 0.6 * f, duration: 1.3 * f, times: [0, 0.28, 0.5, 1], ease: 'easeIn' }}
            >
              <CalendarPage date={dayBefore(date)} />
            </motion.span>
          </span>
          <motion.span className="px-6 text-center" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.9 * f, type: 'spring', stiffness: 260, damping: 18 }}>
            <span className="block text-base text-muted">Oggi si gioca a</span>
            <span className="block font-display text-3xl neon-text">{game}</span>
          </motion.span>
        </motion.button>
      )}
    </AnimatePresence>,
    document.body,
  )
}
