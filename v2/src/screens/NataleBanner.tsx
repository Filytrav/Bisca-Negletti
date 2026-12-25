import { BRAND } from '../core/brand'
import { motion } from 'motion/react'
import { lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import { giftWaiting, isXmas, XMAS_ART, XMAS_REWARDS, xmasCount, xmasDone } from '../core/natale'
import { useGift } from '../core/nataleUi'
import { totalsOf, useStats } from '../core/stats'
import { Button } from '../ui/Button'
import { Albero } from '../ui/Albero'

const XmasCupButton = lazy(() => import('./Events').then((m) => ({ default: m.XmasCupButton })))

/** Banner in cima a "In evidenza": albero con le palline vinte, sfide e Coppa. Sparisce dopo il 6 gennaio. */
export function NataleBanner() {
  const navigate = useNavigate()
  const t = totalsOf(useStats())
  if (!isXmas()) return null
  const n = xmasCount(t)
  const next = XMAS_REWARDS.find((r) => r.at > n)
  return (
    <motion.div className="pannello relative overflow-hidden rounded-3xl sm:col-span-2 lg:col-span-1" style={{ borderColor: 'rgb(255 209 102 / 0.6)' }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
      <button onClick={() => navigate('/natale')} className="relative block aspect-[3/1] w-full overflow-hidden text-left sm:aspect-[4/1] lg:aspect-[3/1]" aria-label={`Natale ${BRAND.dei}: apri l’albero`}>
        <img src={XMAS_ART.banner} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute inset-0 bg-gradient-to-r from-fondo-950/80 via-fondo-950/20 to-transparent" />
        <span className="absolute inset-y-0 left-3 flex w-[42%] flex-col justify-center">
          <span className="font-cifre text-[11px] uppercase tracking-widest text-oro">Fino al 6 gennaio</span>
          <span className="font-display text-lg leading-tight sm:text-2xl lg:text-lg">Natale {BRAND.dei}</span>
        </span>
      </button>
      <div className="flex items-center gap-3 p-3">
        <button onClick={() => navigate('/natale')} aria-label={`Albero: ${n} palline su 12`}>
          <Albero done={(id) => xmasDone(t, id)} width={62} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-display leading-tight">{n === 12 ? 'Albero completo!' : `${n}/12 sfide vinte`}</p>
          <p className="text-xs text-muted">{next ? `A ${next.at}: ${next.name}` : 'La stella è accesa'}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {giftWaiting(t) ? (
              <Button size="sm" onClick={() => useGift.setState({ open: true })}>Apri il regalo</Button>
            ) : (
              <Button size="sm" onClick={() => navigate('/natale')}>Albero</Button>
            )}
            <Suspense fallback={<Button size="sm" variant="ghost" onClick={() => navigate('/eventi')}>Coppa</Button>}>
              <XmasCupButton />
            </Suspense>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
