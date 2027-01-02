import { SETTIMANA } from '../core/calendario'
import clsx from 'clsx'
import { Check, Play } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { totalsOf, useStats } from '../core/stats'
import { weekChallenges, weekDaysLeft, weeklyCount, weeklyDone, weeksFull } from '../core/weekly'
import { eventDaysLeft, liveEvent, themedCount, themedDone } from '../core/themed'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Crown } from 'lucide-react'
import { firebaseEnabled } from '../online/config'
import { PlayerProfileModal } from './ProfileStats'
import { useState } from 'react'

/** Riquadro in Home con le 3 sfide della settimana. */
export function WeeklyCard() {
  const navigate = useNavigate()
  const t = totalsOf(useStats())
  const list = weekChallenges()
  const n = weeklyCount(t)
  const left = weekDaysLeft()
  const full = weeksFull(t)
  return (
    <motion.div className="pannello rounded-3xl p-3" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-base leading-tight sm:text-lg">Sfide della settimana</h3>
        <span className="shrink-0 font-cifre text-[11px] uppercase tracking-widest text-mio">{n === 3 ? 'Fatte!' : left === 1 ? 'Ultimo giorno' : `Ancora ${left} giorni`}</span>
      </div>
      <ul className="space-y-1.5">
        {list.map((c) => {
          const ok = weeklyDone(t, c.id)
          return (
            <li key={c.id} className={clsx('flex items-center gap-2 rounded-2xl border px-2.5 py-1.5', ok ? 'border-oro/50 bg-oro/10' : 'border-white/10 bg-fondo-900/60')}>
              <span className="w-9 shrink-0 text-center text-xl" aria-hidden>{c.icon}</span>
              <span className="min-w-0 flex-1">
                <span className={clsx('block text-sm font-semibold leading-tight', ok && 'text-oro')}>{c.title}</span>
                <span className="block text-[11px] leading-snug text-muted">{c.text}</span>
              </span>
              {ok ? (
                <span className="shrink-0 rounded-full bg-oro p-1 text-fondo-950" aria-label="Fatta">
                  <Check size={14} />
                </span>
              ) : (
                <Button size="sm" icon={<Play size={12} />} onClick={() => navigate(c.to)} aria-label={`Gioca: ${c.title}`}>
                  Gioca
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-[11px] text-muted">
        {n}/3 questa settimana · {full === 0 ? 'Fai tutte e 3 per la medaglia Settimana piena' : full < 4 ? `Settimane piene: ${full}/4 per la medaglia Un mese di fila` : `Settimane piene: ${full}`}
      </p>
    </motion.div>
  )
}

/** Riquadro in Home durante un evento a tema: 5 sfide e l'accessorio da vincere. */
export function ThemedCard() {
  const navigate = useNavigate()
  const t = totalsOf(useStats())
  const avatar = useMyAvatar()
  const e = liveEvent()
  if (!e) return null
  const n = themedCount(t, e)
  const won = n >= e.need
  const left = eventDaysLeft(e)
  return (
    <motion.div className="pannello rounded-3xl p-3" style={{ borderColor: 'color-mix(in srgb,var(--suo) 55%,transparent)' }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
      {e.striscia && (
        <div className="relative -mx-3 -mt-3 mb-2 aspect-[40/13] overflow-hidden rounded-t-[1.35rem] sm:max-md:aspect-[5/1]">
          <img src={`${import.meta.env.BASE_URL}art/eventi/${e.striscia}.webp`} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_40%]" />
          <div className="absolute inset-y-0 left-3 flex w-[38%] flex-col justify-center drop-shadow-[0_1px_3px_rgb(0_0_0/0.9)] sm:left-5">
            <h3 className="font-display text-base leading-tight sm:text-xl">{e.name}</h3>
            <p className="mt-1 text-xs font-semibold text-oro">{e.ogni !== undefined ? `Ogni ${SETTIMANA[e.ogni]}` : left === 1 ? 'Ultimo giorno' : `Ancora ${left} giorni`}</p>
          </div>
        </div>
      )}
      <div className="mb-2 flex items-center gap-3">
        <span className="pt-3">
          <Avatar name="Tu" avatar={`${avatar.split('~')[0]}~~${e.accessory.id}`} size={46} />
        </span>
        <div className="min-w-0 flex-1">
          {!e.striscia && <h3 className="font-display text-base leading-tight sm:text-lg">{e.name}</h3>}
          <p className={clsx('text-muted', e.striscia ? 'text-sm' : 'text-[11px]')}>{won ? `Hai vinto: ${e.accessory.name}. Lo trovi nel Profilo` : `Vinci ${e.need} sfide su ${e.challenges.length}: ${e.accessory.name}`}</p>
        </div>
        {!e.striscia && <span className="shrink-0 font-cifre text-[11px] uppercase tracking-widest text-suo">{e.ogni !== undefined ? `Ogni ${SETTIMANA[e.ogni]}` : left === 1 ? 'Ultimo giorno' : `Ancora ${left} giorni`}</span>}
      </div>
      <ul className="space-y-1.5">
        {e.challenges.map((c) => {
          const ok = themedDone(t, e, c.id)
          return (
            <li key={c.id} className={clsx('flex items-center gap-2 rounded-2xl border px-2.5 py-1.5', ok ? 'border-oro/50 bg-oro/10' : 'border-white/10 bg-fondo-900/60')}>
              <span className="w-9 shrink-0 text-center text-xl" aria-hidden>{c.icon}</span>
              <span className="min-w-0 flex-1">
                <span className={clsx('block text-sm font-semibold leading-tight', ok && 'text-oro')}>{c.title}</span>
                <span className="block text-[11px] leading-snug text-muted">{c.text}</span>
              </span>
              {ok ? (
                <span className="shrink-0 rounded-full bg-oro p-1 text-fondo-950" aria-label="Fatta">
                  <Check size={14} />
                </span>
              ) : (
                <Button size="sm" icon={<Play size={12} />} onClick={() => navigate(c.to)} aria-label={`Gioca: ${c.title}`}>
                  Gioca
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-[11px] text-muted">{n}/{e.challenges.length} sfide vinte</p>
    </motion.div>
  )
}

/** Campione della settimana appena finita (più vittorie online): resta in Home per tutta la settimana dopo. */
export function ChampionCard() {
  const [champ, setChamp] = useState<{ uid: string; name: string; avatar?: string; wins: number } | null>(null)
  const [peek, setPeek] = useState(false)
  useEffect(() => {
    if (!firebaseEnabled) return
    let alive = true
    import('../online/profiles')
      .then(async ({ lastWeekKey, topThisWeek }) => {
        const [top] = await topThisWeek(1, `w_${lastWeekKey()}`)
        if (alive && top && top.wins > 0) setChamp({ uid: top.uid, name: top.name, avatar: top.avatar, wins: top.wins })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  if (!champ) return null
  return (
    <>
      <motion.button onClick={() => setPeek(true)} className="pannello flex items-center gap-3 rounded-3xl border-oro/50 p-3 text-left" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <span className="relative shrink-0 rounded-full p-0.5" style={{ background: 'conic-gradient(var(--oro), var(--suo), var(--mio), var(--oro))', boxShadow: '0 0 16px rgb(255 209 102 / 0.5)' }}>
          <Avatar name={champ.name} avatar={champ.avatar} size={46} />
          <Crown size={18} fill="currentColor" className="absolute -top-3 left-1/2 -translate-x-1/2 -rotate-12 text-oro drop-shadow-[0_2px_3px_rgb(0_0_0/0.55)]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-cifre text-[11px] uppercase tracking-widest text-oro">Campione della settimana</span>
          <span className="block truncate font-display text-lg leading-tight">{champ.name}</span>
          <span className="block text-[11px] text-muted">{champ.wins} vittorie online la settimana scorsa</span>
        </span>
      </motion.button>
      {peek && <PlayerProfileModal uid={champ.uid} me={null} onClose={() => setPeek(false)} />}
    </>
  )
}
