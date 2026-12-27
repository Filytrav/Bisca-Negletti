import { BRAND } from '../core/brand'
import clsx from 'clsx'
import { Check, Gift, Lock, Play } from 'lucide-react'
import { motion } from 'motion/react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { sfx, xmasBall } from '../core/fx'
import { setMusicScene } from '../core/music'
import { giftWaiting, isXmas, XMAS_CHALLENGES, XMAS_REWARDS, xmasCount, xmasDate, xmasDaysLeft, xmasDone } from '../core/natale'
import { useGift } from '../core/nataleUi'
import type { CardBack } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { Medal } from '../play/common'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { Albero } from '../ui/Albero'
import { PrizeBox } from '../ui/PrizeBox'
import { Panel, Screen } from '../ui/Screen'

const XmasCupLine = lazy(() => import('./Events').then((m) => ({ default: m.XmasCupLine })))

/** L'Albero dei Negletti: le 12 sfide, i premi e la Coppa di Natale. */
export default function Natale() {
  const navigate = useNavigate()
  const t = totalsOf(useStats())
  const avatar = useMyAvatar()
  const n = xmasCount(t)
  const live = isXmas()
  const [sel, setSel] = useState<string | null>(null)
  const list = useRef<HTMLUListElement>(null)
  // il suo suono d'ingresso e la sua musica, poi si torna a quella del menu
  useEffect(() => {
    sfx('natale')
    setMusicScene('natale')
    return () => setMusicScene('menu')
  }, [])
  const pick = (id: string) => {
    xmasBall(XMAS_CHALLENGES.findIndex((c) => c.id === id))
    setSel(id)
    list.current?.querySelector(`[data-c="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  const left = xmasDaysLeft()
  return (
    <Screen title={`Natale ${BRAND.dei}`} back="/">
      <p className="-mt-4 mb-5 text-sm text-muted">
        {live ? `12 sfide, nell’ordine che vuoi. ${left === 1 ? 'Ultimo giorno!' : `Fino al ${new Date(`${xmasDate().to}T12:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}: ancora ${left} giorni.`}` : 'L’evento è finito. Quello che hai vinto resta tuo.'}
      </p>
      {giftWaiting(t) && (
        <Button className="mb-5 w-full" icon={<Gift size={18} />} onClick={() => useGift.setState({ open: true })}>
          Apri il tuo regalo
        </Button>
      )}
      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="flex flex-col items-center lg:sticky lg:top-4 lg:self-start">
          <Albero done={(id) => xmasDone(t, id)} width={290} onPick={pick} picked={sel} />
          <p className="mt-1 font-display text-2xl">
            <span className="text-oro">{n}</span>/12 palline
          </p>
          <p className="text-xs text-muted">{n === 12 ? 'Albero completo: la stella è accesa!' : 'Con tutte e 12 si accende la stella'}</p>
        </div>
        <div>
          <h2 className="mb-2 font-display text-xl insegna">Premi</h2>
          <ul className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {XMAS_REWARDS.map((r) => {
              const ok = n >= r.at
              return (
                <li key={r.id} className={clsx('flex flex-col items-center gap-1 rounded-2xl border p-2.5 text-center', ok ? 'border-oro/70 bg-oro/10' : 'border-white/10 bg-fondo-950/50')}>
                  <div className={clsx('flex h-20 items-center justify-center gap-1', !ok && 'opacity-60')}>
                    {r.kind === 'frame' && <Avatar name="Tu" avatar={`${avatar.split('~')[0]}~${r.id}`} size={46} />}
                    {r.kind === 'back' && <CardView faceUp={false} back={r.id as CardBack} width={46} />}
                    {r.kind === 'table' && <div data-table-preview={r.id} className="table-swatch panno felt h-14 w-24 rounded-xl" />}
                    {r.at === 12 && <Medal id="natale-albero" size={46} />}
                  </div>
                  <span className="text-xs font-semibold leading-tight">{r.name}{r.at === 12 && ' e medaglia'}</span>
                  <span className={clsx('flex items-center gap-1 text-[11px]', ok ? 'text-mio' : 'text-muted')}>
                    {ok ? <Check size={12} /> : <Lock size={11} />}
                    {ok ? `In ${r.where}` : `${r.at} ${r.at === 1 ? 'sfida' : 'sfide'}`}
                  </span>
                </li>
              )
            })}
          </ul>

          <h2 className="mb-2 font-display text-xl insegna">Le 12 sfide</h2>
          <ul ref={list} className="space-y-2">
            {XMAS_CHALLENGES.map((c) => {
              const ok = xmasDone(t, c.id)
              return (
                <li key={c.id} data-c={c.id} className={clsx('flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition', ok ? 'border-oro/50 bg-oro/10' : 'border-white/10 bg-fondo-900/60', sel === c.id && 'ring-2 ring-mio')}>
                  <span className="w-10 shrink-0 text-center text-2xl" aria-hidden>{c.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className={clsx('font-display leading-tight', ok && 'text-oro')}>{c.title}</p>
                    <p className="text-xs text-muted">{c.text}</p>
                  </div>
                  {ok ? (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="shrink-0 rounded-full bg-oro p-1.5 text-fondo-950" aria-label="Fatta">
                      <Check size={16} />
                    </motion.span>
                  ) : (
                    live && (
                      <Button size="sm" icon={<Play size={13} />} onClick={() => navigate(c.to)}>
                        Gioca
                      </Button>
                    )
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      {live && (
        <Panel className="mt-8">
          <h2 className="font-display text-xl insegna">Coppa di Natale</h2>
          <Suspense fallback={<p className="mt-1 text-sm text-muted">Cerco la data…</p>}>
            <XmasCupLine />
          </Suspense>
          <PrizeBox className="mt-4" prize={{ color: 'oro', emblem: 'logo', natale: true }} avatar={avatar} />
        </Panel>
      )}
    </Screen>
  )
}
