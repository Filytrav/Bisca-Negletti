import { BRAND } from '../core/brand'
import { ChevronRight, Coffee, Megaphone, X } from 'lucide-react'
import { motion } from 'motion/react'
import { lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import { giftWaiting, isXmas, XMAS_ART, XMAS_CHALLENGES, xmasCount, xmasDaysLeft, xmasDone } from '../core/natale'
import { avvisoVivo, useBar } from '../core/bar'
import { useGift } from '../core/nataleUi'
import { totalsOf, useStats } from '../core/stats'
import { accessoryUrl, eventDaysLeft, liveEvent, themedCount } from '../core/themed'
import { Albero } from '../ui/Albero'

// i tornei arrivano da Firebase: si caricano dopo, senza rallentare la Home
const TourLine = lazy(() => import('./Events').then((m) => ({ default: m.TourLine })))

const daysLeft = (n: number) => (n === 1 ? 'ultimo giorno' : `ancora ${n} giorni`)

/**
 * Fascia degli eventi in cima alla Home: la festa in corso con la sua grafica, l'evento a tema
 * e il torneo a cui ci si può iscrivere, tutto in un riquadro solo. Se non c'è niente non si vede.
 */
export function EventBand() {
  const navigate = useNavigate()
  const t = totalsOf(useStats())
  const themed = liveEvent()
  const chiuso = useBar((s) => !!s.chiuso)
  const avviso = useBar((s) => avvisoVivo(s))
  const n = xmasCount(t)
  const won = themed ? themedCount(t, themed) : 0
  return (
    <div data-event-band className="pannello relative mb-4 divide-y largo:mb-3 divide-white/10 overflow-hidden rounded-3xl empty:hidden" style={{ borderColor: 'rgb(255 209 102 / 0.6)' }}>
      {chiuso && (
        <p className="flex items-center gap-3 bg-suo/15 px-3 py-2 text-sm leading-tight">
          <Coffee size={20} className="w-9 shrink-0 text-suo" aria-hidden />
          <span><b className="block font-display font-normal">Torniamo tra poco</b><span className="text-[11px] text-muted">Aggiorniamo il gioco: niente stanze nuove. Coi bot si gioca.</span></span>
        </p>
      )}
      {avviso && (
        <div className="flex items-center gap-3 py-1 pl-3 pr-1 text-sm">
          <Megaphone size={20} className="w-9 shrink-0 text-oro" aria-hidden />
          <p className="min-w-0 flex-1 py-1 font-semibold leading-tight [overflow-wrap:anywhere]">{avviso.testo}</p>
          <button onClick={() => useBar.setState({ visto: avviso.id })} aria-label="Chiudi l’avviso" className="flex h-10 w-10 shrink-0 items-center justify-center text-muted"><X size={18} /></button>
        </div>
      )}
      {isXmas() && (
        <motion.button onClick={() => (giftWaiting(t) ? useGift.setState({ open: true }) : navigate('/natale'))} whileTap={{ scale: 0.98 }} className="relative block aspect-[4.6/1] w-full overflow-hidden text-left sm:aspect-[5/1] largo:aspect-[3.3/1]">
          <img src={XMAS_ART.banner} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0 bg-gradient-to-r from-fondo-950/95 from-15% via-fondo-950/60 via-45% to-transparent" />
          <span className="absolute inset-y-0 left-3 flex items-center gap-2.5">
            <Albero done={(id) => xmasDone(t, id)} width={50} />
            <span className="flex max-w-36 flex-col sm:max-w-none largo:max-w-36">
              <span className="font-display text-base leading-tight sm:text-2xl largo:text-base">Natale {BRAND.dei}</span>
              <span className="mt-0.5 text-[11px] text-oro">{giftWaiting(t) ? '🎁 Apri il regalo' : `${n}/${XMAS_CHALLENGES.length} · ${xmasDaysLeft() === 1 ? 'ultimo giorno' : `${xmasDaysLeft()} giorni`}`}</span>
            </span>
          </span>
        </motion.button>
      )}
      {themed && (
        <button onClick={() => navigate('/sfide?evento')} className="flex w-full items-center gap-3 px-3 py-2 text-left">
          <span className="flex w-9 shrink-0 justify-center text-2xl" aria-hidden>
            {themed.accessory.art ? <img src={accessoryUrl(themed.accessory.id)} alt="" className="h-8 w-9 object-contain" /> : themed.icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-sm leading-tight">{themed.name}</span>
            <span className="block text-[11px] text-muted">{won}/{themed.challenges.length} sfide · {daysLeft(eventDaysLeft(themed))}</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-oro" />
        </button>
      )}
      <Suspense fallback={null}>
        <TourLine />
      </Suspense>
    </div>
  )
}
