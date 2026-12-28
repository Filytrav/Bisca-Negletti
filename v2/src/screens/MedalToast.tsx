import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { sfx } from '../core/fx'
import { announceMedals, useMedalNews } from '../core/nataleUi'
import { MAZZI } from '../core/mazzi'
import { achievementOf, useStats } from '../core/stats'
import { Medal } from '../play/common'
import { CartaDalFoglio } from '../ui/CartaDalFoglio'
import { useScenaLibera } from '../ui/useScenaLibera'

/** Avviso per le medaglie assegnate fuori da una partita, sommando i progressi dei dispositivi. */
export default function MedalToast() {
  const news = useMedalNews((s) => s.news)
  const navigate = useNavigate()
  const libera = useScenaLibera(news.length > 0)
  // un mazzo di carte dato da dietro al bancone arriva come "mazzo:<id>"
  const mazzo = MAZZI.find((m) => news[0] === `mazzo:${m.id}`)
  const a = !libera || !news[0] ? undefined : mazzo ? { id: news[0], title: `Mazzo ${mazzo.nome}`, text: 'Te lo ha dato chi tiene il bar: è nell’Armadio' } : achievementOf(news[0])
  useEffect(() => {
    announceMedals(useStats.getState().claimOwed())
  }, [])
  useEffect(() => {
    if (!news.length || !libera) return
    sfx('medal')
    const t = setTimeout(() => useMedalNews.setState((s) => ({ news: s.news.slice(1) })), 4500)
    return () => clearTimeout(t)
  }, [news, libera])
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[74] flex justify-center px-3">
      <AnimatePresence mode="wait">
        {a && (
          <motion.button
            key={a.id}
            onClick={() => {
              useMedalNews.setState({ news: [] })
              navigate(mazzo ? '/armadio?scheda=carte' : '/profilo?scheda=trofei')
            }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-oro/70 bg-fondo-900/95 px-3 py-2.5 text-left shadow-[0_6px_16px_rgb(0_0_0/0.45)]"
            initial={{ y: -90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          >
            {mazzo ? <span className="h-13 w-8 shrink-0"><CartaDalFoglio mazzo={mazzo} faccia="D10" /></span> : <Medal id={a.id} size={48} />}
            <span className="min-w-0 flex-1">
              <span className="block font-cifre text-[11px] uppercase tracking-widest text-oro">{mazzo ? 'Carte nuove' : 'Medaglia sbloccata'}{news.length > 1 && (news.length === 2 ? ' · e un’altra' : ` · altre ${news.length - 1}`)}</span>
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
