import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { sfx } from '../core/fx'
import { useWeeklyNews, useXmasNews } from '../core/nataleUi'
import { totalsOf, useStats } from '../core/stats'
import { THEMED_EVENTS, themedCount } from '../core/themed'
import { WEEKLY_POOL, weeklyCount } from '../core/weekly'
import { useScenaLibera } from '../ui/useScenaLibera'

/** Avviso in alto quando vinci una sfida della settimana (aspetta quelli dell'Albero). */
export default function WeeklyToast() {
  const news = useWeeklyNews((s) => s.news)
  const natale = useXmasNews((s) => s.news.length > 0)
  const libera = useScenaLibera(news.length > 0)
  const xmasBusy = natale || !libera
  const navigate = useNavigate()
  const t = totalsOf(useStats())
  const [week, id] = (news[0] ?? '').split(':')
  const ev = THEMED_EVENTS.find((e) => e.id === week)
  const c = xmasBusy ? undefined : (ev ? ev.challenges : WEEKLY_POOL).find((x) => x.id === id)
  useEffect(() => {
    if (!news.length || xmasBusy) return
    sfx('medal')
    const tm = setTimeout(() => useWeeklyNews.setState((s) => ({ news: s.news.slice(1) })), 4500)
    return () => clearTimeout(tm)
  }, [news, xmasBusy])
  const n = ev ? themedCount(t, ev) : week ? weeklyCount(t, week) : 0
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[73] flex justify-center px-3">
      <AnimatePresence mode="wait">
        {c && (
          <motion.button
            key={news[0]}
            onClick={() => {
              useWeeklyNews.setState({ news: [] })
              navigate('/sfide')
            }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-mio/70 bg-fondo-900/95 px-3 py-2.5 text-left shadow-[0_6px_16px_rgb(0_0_0/0.45)]"
            initial={{ y: -90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          >
            <span className="text-3xl" aria-hidden>{c.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-cifre text-[11px] uppercase tracking-widest text-mio">{ev ? `${ev.name} · ${n}/${ev.challenges.length}` : `Sfida della settimana · ${n}/3`}</span>
              <span className="block truncate font-display">{c.title}</span>
              {ev ? n === ev.need && <span className="block text-xs text-oro">Hai vinto: {ev.accessory.name}</span> : n === 3 && <span className="block text-xs text-oro">Settimana piena!</span>}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
