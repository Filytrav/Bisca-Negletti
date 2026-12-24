import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Screen } from '../ui/Screen'
import { DailyBanner } from './Daily'
import { NataleBanner } from './NataleBanner'
import { ThemedCard, WeeklyCard } from './Weekly'

/** Tutte le sfide in un posto: quella di oggi, quelle della settimana e gli eventi in corso. */
export default function Challenges() {
  const [params] = useSearchParams()
  const themed = useRef<HTMLDivElement>(null)
  const toEvent = params.has('evento')
  // dalla fascia eventi della Home si arriva dritti all'evento a tema
  useEffect(() => {
    if (toEvent) themed.current?.scrollIntoView({ block: 'start' })
  }, [toEvent])
  return (
    <Screen title="Sfide" back="/">
      <div className="mx-auto grid w-full max-w-xl gap-3">
        <DailyBanner intro={!toEvent} />
        <WeeklyCard />
        <div ref={themed} className="scroll-mt-4 empty:hidden">
          <ThemedCard />
        </div>
        <NataleBanner />
      </div>
    </Screen>
  )
}
