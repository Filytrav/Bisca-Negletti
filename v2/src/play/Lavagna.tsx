import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect } from 'react'
import { sfx } from '../core/fx'
import { useSettings } from '../core/settings'
import { suono } from '../tre/momenti/suoni'

/** La lavagna del bar: scende dal soffitto appesa alle catenelle, dondola, e i punti ci si scrivono col gesso. */
export function Lavagna({ children, titolo }: { children: React.ReactNode; titolo: string }) {
  const lite = useSettings((s) => s.lite)
  useEffect(() => {
    if (lite) return
    sfx('whoosh', 0.6)
    const t = [setTimeout(() => sfx('stamp', 0.5), 420), setTimeout(() => suono('gessetto'), 700), setTimeout(() => suono('gessetto'), 860)]
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <motion.div
      className="lavagna-appesa relative m-auto w-full max-w-sm pt-3"
      style={{ transformOrigin: '50% -40vh' }}
      initial={lite ? false : { y: '-105vh', rotate: 0 }}
      animate={lite ? {} : { y: 0, rotate: [0, 0, 1.5, -1, 0.5, 0] }}
      transition={{ y: { type: 'spring', stiffness: 150, damping: 17 }, rotate: { duration: 2, times: [0, 0.18, 0.34, 0.55, 0.77, 1] } }}
    >
      {/* catenelle fino al soffitto */}
      <i aria-hidden className="lavagna-catena left-[17%]" />
      <i aria-hidden className="lavagna-catena right-[17%]" />
      <div className="lavagna-legno">
        <div className="lavagna">
          <h2 className={clsx('mb-3 text-center', !lite && 'gesso-scrive')} style={{ animationDelay: '.6s' }}>
            {titolo}
            <svg aria-hidden viewBox="0 0 200 10" preserveAspectRatio="none" className="mx-auto -mt-0.5 h-2 w-44 max-w-full"><path d="M3 6 C40 2 70 8 104 5 S170 3 197 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </h2>
          {children}
        </div>
        {/* il bordo coi gessetti e il cancellino */}
        <div aria-hidden className="lavagna-bordo"><b /><b /><b /><u /></div>
      </div>
    </motion.div>
  )
}
/** un cerchio fatto a mano attorno al numero di chi è avanti */
export const Cerchiato = ({ si, children }: { si: boolean; children: React.ReactNode }) => (
  <span className="relative inline-block">
    {children}
    {si && (
      <svg aria-hidden viewBox="0 0 60 40" preserveAspectRatio="none" className="pointer-events-none absolute -inset-x-3 -inset-y-1 h-[calc(100%+0.5rem)] w-[calc(100%+1.5rem)] overflow-visible">
        <motion.path d="M44 5 C22 -1 3 8 4 21 C5 36 30 39 45 34 C61 28 60 8 36 4 C30 3 25 4 21 6" fill="none" stroke="#ffe08a" strokeWidth="2.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.15 }} />
      </svg>
    )}
  </span>
)
