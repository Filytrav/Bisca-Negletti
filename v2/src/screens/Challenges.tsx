import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useVetrina } from '../core/vetrina'
import { Screen } from '../ui/Screen'
import { DailyBanner } from './Daily'
import { NataleBanner } from './NataleBanner'
import { ThemedCard, WeeklyCard } from './Weekly'

/** Tutte le sfide in un posto: quella di oggi, quelle della settimana e gli eventi in corso. */
export default function Challenges() {
  const [params] = useSearchParams()
  const themed = useRef<HTMLDivElement>(null)
  const { acceso } = useVetrina()
  const toEvent = params.has('evento')
  // dalla fascia eventi della Home si arriva dritti all'evento a tema
  useEffect(() => {
    if (toEvent) themed.current?.scrollIntoView({ block: 'start' })
  }, [toEvent])
  return (
    <Screen title="Sfide" back="/">
      <div className="mx-auto grid w-full max-w-xl items-start gap-3 md:max-w-none md:grid-cols-2">
        {/* dal tablet in su due colonne che si riempiono da sole; sul telefono una sola, nell'ordine dei numeri */}
        <div className="contents md:flex md:flex-col md:gap-3">
          <div className="order-1 empty:hidden">{acceso('giorno') && <DailyBanner intro={!toEvent} />}</div>
          <div ref={themed} className="order-3 scroll-mt-4 empty:hidden"><ThemedCard /></div>
        </div>
        <div className="contents md:flex md:flex-col md:gap-3">
          <div className="order-2 empty:hidden">{acceso('settimana') && <WeeklyCard />}</div>
          <div className="order-4 empty:hidden"><NataleBanner /></div>
        </div>
      </div>
    </Screen>
  )
}
