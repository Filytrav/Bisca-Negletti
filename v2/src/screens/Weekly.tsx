import clsx from 'clsx'
import { Check, Play } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { sfx } from '../core/fx'
import { useWeeklyNews, useXmasNews } from '../core/nataleUi'
import { totalsOf, useStats } from '../core/stats'
import { WEEKLY_POOL, weekChallenges, weekDaysLeft, weeklyCount, weeklyDone, weeksFull } from '../core/weekly'
import { eventDaysLeft, liveEvent, THEMED_EVENTS, themedCount, themedDone } from '../core/themed'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { GAME_IDS } from '../core/engine'
import { guidedMatch } from '../play/guide'
import { GAME_NAMES } from '../core/brand'
import { loadLast } from '../core/lastMatch'
import { randomSeed } from '../core/rng'
import { myAvatarId, useSettings } from '../core/settings'
import { Crown, RotateCcw } from 'lucide-react'
import { firebaseEnabled } from '../online/config'
import { PlayerProfileModal } from './ProfileStats'
import { useState } from 'react'
import { useScenaLibera } from '../ui/useScenaLibera'

/** "Rigioca": riapre l'ultima partita con le stesse regole e gli stessi avversari (online: stanza nuova, stesso gioco). */
export function ReplayLastCard() {
  const navigate = useNavigate()
  const [last] = useState(loadLast)
  const [busy, setBusy] = useState(false)
  if (!last) return null
  const game = last.online ? last.game : last.cfg.game
  const powers = !!(last.online ? last.opts : last.cfg.opts)?.poteri
  const name = `${GAME_NAMES[game].classic}${powers ? ' coi poteri' : ''}`
  const who = last.online ? 'online con gli amici' : last.cfg.mode === 'bot' ? `contro ${last.cfg.seats.filter((x) => x.kind === 'bot').map((x) => x.name).join(', ') || 'il banco'}` : 'passa il telefono'
  const go = async () => {
    if (!last.online) return navigate('/partita', { state: { ...last.cfg, seed: randomSeed() } })
    setBusy(true)
    try {
      const { createRoom } = await import('../online/rooms')
      const st = useSettings.getState()
      navigate(`/stanza/${await createRoom(last.game, last.n, st.nickname, last.opts, myAvatarId(st))}`)
    } catch {
      setBusy(false)
      navigate(`/gioco/${last.game}`)
    }
  }
  return (
    <div className="pannello flex items-center gap-3 rounded-3xl p-3">
      <span className="text-2xl" aria-hidden>🔁</span>
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-display text-base leading-tight">{name}</h3>
        <p className="line-clamp-2 text-[11px] leading-tight text-muted lg:text-xs">Ultima partita, {who}</p>
      </div>
      <Button size="sm" icon={<RotateCcw size={12} />} disabled={busy} onClick={go}>
        Rigioca
      </Button>
    </div>
  )
}

/** Per chi non ha ancora giocato: una Briscola contro il bot facile con i consigli sopra la mano. */
export function GuidedCard() {
  const navigate = useNavigate()
  const t = totalsOf(useStats())
  if (loadLast() || GAME_IDS.some((g) => (t.games[g]?.played ?? 0) > 0)) return null
  return (
    <motion.div className="guidata pannello flex items-center gap-3 rounded-3xl p-3" style={{ borderColor: 'color-mix(in srgb,var(--mio) 60%,transparent)' }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
      <span className="text-3xl" aria-hidden>🎓</span>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-base leading-tight">Prima partita guidata</h3>
        <p className="text-[11px] leading-snug text-muted">Una Briscola facile: ti spieghiamo cosa fare mentre giochi.</p>
      </div>
      <Button size="sm" icon={<Play size={12} />} onClick={() => navigate('/partita', { state: guidedMatch() })}>
        Inizia
      </Button>
    </motion.div>
  )
}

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
      <div className="mb-2 flex items-center gap-3">
        <span className="pt-3">
          <Avatar name="Tu" avatar={`${avatar.split('~')[0]}~~${e.accessory.id}`} size={46} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base leading-tight sm:text-lg">{e.name}</h3>
          <p className="text-[11px] text-muted">{won ? `Hai vinto: ${e.accessory.name}. Lo trovi nel Profilo` : `Vinci ${e.need} sfide su ${e.challenges.length}: ${e.accessory.name}`}</p>
        </div>
        <span className="shrink-0 font-cifre text-[11px] uppercase tracking-widest text-suo">{left === 1 ? 'Ultimo giorno' : `Ancora ${left} giorni`}</span>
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
