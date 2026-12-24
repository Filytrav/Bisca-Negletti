import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { sfx } from '../core/fx'
import { announceMedals, useMedalNews } from '../core/nataleUi'
import { achievementOf, useStats } from '../core/stats'
import { Medal } from '../play/common'

/** Avviso per le medaglie assegnate fuori da una partita, sommando i progressi dei dispositivi. */
export default function MedalToast() {
  const news = useMedalNews((s) => s.news)
  const navigate = useNavigate()
  const a = news[0] ? achievementOf(news[0]) : undefined
  useEffect(() => {
    announceMedals(useStats.getState().claimOwed())
  }, [])
  useEffect(() => {
    if (!news.length) return
    sfx('medal')
    const t = setTimeout(() => useMedalNews.setState((s) => ({ news: s.news.slice(1) })), 4500)
    return () => clearTimeout(t)
  }, [news])
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[74] flex justify-center px-3">
      <AnimatePresence mode="wait">
        {a && (
          <motion.button
            key={a.id}
            onClick={() => {
              useMedalNews.setState({ news: [] })
              navigate('/profilo?scheda=trofei')
            }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-neon-gold/70 bg-night-900/95 px-3 py-2.5 text-left shadow-[0_0_24px_rgb(255_209_102/0.35)]"
            initial={{ y: -90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          >
            <Medal id={a.id} size={48} />
            <span className="min-w-0 flex-1">
              <span className="block font-tech text-[10px] uppercase tracking-widest text-neon-gold">Medaglia sbloccata{news.length > 1 && (news.length === 2 ? ' · e un’altra' : ` · altre ${news.length - 1}`)}</span>
              <span className="block truncate font-display">{a.title}</span>
              <span className="block truncate text-xs text-muted">{a.text}</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
