import clsx from 'clsx'
import { clearSaved, loadSaved } from '../core/savedGame'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { BookOpen, CalendarDays, Globe, KeyRound, ListMusic, Play, Settings, Trophy, User, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { BOTS, BRAND, GAME_NAMES } from '../core/brand'
import { clearAttempt, dailyChallenge, dailyRank, getAttempt, setAttempt } from '../core/daily'
import { firebaseEnabled } from '../online/config'
import type { GameId } from '../core/engine'
import { useDuration, useSettings } from '../core/settings'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { Cup, Die } from '../ui/Dice'
import { Modal } from '../ui/Modal'
import { WelcomeModal } from './WelcomeModal'
import { lazy, Suspense } from 'react'
// il riquadro eventi si carica a parte (con Firebase), dopo che la Home è già pronta
const EventsBanner = lazy(() => import('./Events').then((m) => ({ default: m.EventsBanner })))
import { ACHIEVEMENTS, progressOf, progressRatio, totalsOf, useStats } from '../core/stats'
import { Medal } from '../play/common'
import { POWER_GAMES } from '../core/powers'
import { clearLastRoom, loadLastRoom } from '../online/lastRoom'
import { MedalModal, MedalProgress } from './MedalModal'
import { Screen } from '../ui/Screen'

const GAMES: { id: GameId; players: string }[] = [
  { id: 'briscola', players: '2 o 4' },
  { id: 'scopa', players: '2 o 4' },
  { id: 'tressette', players: '2 o 4' },
  { id: 'settemezzo', players: '2-4' },
  { id: 'dama', players: '2' },
  { id: 'forza4', players: '2' },
  { id: 'dadi', players: '2-6' },
  { id: 'bugie', players: '2-6' },
  { id: 'rubamazzo', players: '2-4' },
  { id: 'chiamata', players: '5' },
  { id: 'navale', players: '2' },
  { id: 'memory', players: '2-4' },
]

export default function Home() {
  const nickname = useSettings((s) => s.nickname)
  const avatar = useMyAvatar()
  const [askName, setAskName] = useState(!nickname)
  const [join, setJoin] = useState(false)
  const [pub, setPub] = useState(false)

  return (
    <Screen>
      <nav className="flex items-center justify-between">
        <Link to="/profilo" className="flex items-center gap-2 rounded-full border border-neon-blue/40 bg-night-900/60 py-1 pl-1 pr-4 text-sm hover:shadow-[var(--shadow-neon-blue)]">
          <Avatar name={nickname || 'Ospite'} avatar={avatar} size={30} />
          {nickname || 'Ospite'}
        </Link>
        <div className="flex gap-2">
          <IconLink to="/regole" label="Regolamento"><BookOpen size={20} /></IconLink>
          <IconLink to="/classifiche" label="Classifiche"><Trophy size={20} /></IconLink>
          <IconLink to="/profilo" label="Profilo"><User size={20} /></IconLink>
          <IconLink to="/impostazioni" label="Impostazioni"><Settings size={20} /></IconLink>
        </div>
      </nav>

      <Hero />

      {/* online a portata di mano: codice o stanze pubbliche */}
      <motion.div className="mb-4 grid grid-cols-2 gap-3" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <QuickButton icon={<KeyRound size={22} />} title="Entra con codice" text="Hai un codice?" onClick={() => setJoin(true)} />
        <QuickButton icon={<Globe size={22} />} title="Stanze pubbliche" text="Chi cerca gente" onClick={() => setPub(true)} pink />
      </motion.div>

      <RoomResumeBanner />

      <ResumeBanner />

      <DailyBanner />

      <Suspense fallback={null}>
        <EventsBanner />
      </Suspense>

      <TournamentBanner />

      <SerataBanner />

      <PowerHall />

      <NearMedals />

      <section aria-label="Scegli un gioco" className="grid flex-1 grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-6">
        {GAMES.map((g, i) => (
          <Cabinet key={g.id} id={g.id} players={g.players} index={i} />
        ))}
      </section>

      <p className="mt-8 text-center font-tech text-[10px] tracking-widest text-muted/70">{BRAND.siteName.toUpperCase()} · v1.0</p>

      <WelcomeModal open={askName} onClose={() => setAskName(false)} />
      <JoinModal open={join} onClose={() => setJoin(false)} />
      <PublicRoomsModal open={pub} onClose={() => setPub(false)} />
    </Screen>
  )
}

/** Sala dei poteri: i giochi con i superpoteri, a parte dai classici */
const POWER_HALL: { id: GameId; text: string }[] = [
  { id: 'navale', text: 'Radar, scudo, bomba, siluro' },
  { id: 'forza4', text: 'Blocco, bomba, jolly' },
  { id: 'dama', text: 'Corazza, scambio, doppio passo' },
  { id: 'briscola', text: 'Sbircia, cambio, raddoppio' },
]
function PowerHall() {
  const navigate = useNavigate()
  return (
    <motion.section aria-label="Sala dei poteri" className="power-panel mb-6 rounded-3xl p-4" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38 }}>
      <div className="mb-3 flex items-end justify-between gap-2">
        <div>
          <p className="font-tech text-[10px] uppercase tracking-widest text-neon-gold">Novità</p>
          <h2 className="flex items-center gap-2 font-display text-2xl text-text">
            <Zap size={22} className="text-neon-gold drop-shadow-[0_0_8px_#ffd166]" /> Sala dei poteri
          </h2>
        </div>
        <p className="max-w-[11rem] text-right text-[11px] leading-tight text-muted">Carichi energia, scateni poteri. Non conta per le medaglie classiche.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {POWER_HALL.map(({ id, text }) => {
          const ready = POWER_GAMES.includes(id)
          return (
            <motion.button key={id} disabled={!ready} onClick={() => navigate(`/poteri/${id}`)} whileTap={ready ? { scale: 0.96 } : undefined} className={clsx('rounded-2xl text-left', ready ? 'power-cover' : 'opacity-50 grayscale')}>
              <div className="relative overflow-hidden rounded-2xl">
                <img src={coverUrl(id)} alt="" className="aspect-[4/3] w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-night-950 via-night-950/30 to-transparent" />
                {ready && <span className="absolute right-1.5 top-1.5 rounded-full bg-neon-gold px-2 py-0.5 font-tech text-[9px] font-bold text-night-950 shadow-[0_0_10px_#ffd166]">⚡ POTERI</span>}
                <div className="absolute inset-x-2 bottom-1.5">
                  <p className="font-display text-sm leading-tight">{GAME_NAMES[id].classic}</p>
                  <p className="truncate text-[10px] text-muted">{text}</p>
                </div>
              </div>
            </motion.button>
          )
        })}
      </div>
    </motion.section>
  )
}

/** Medaglie quasi tue: le 3 più vicine da sbloccare, con la barra. Tocco = pop-up della medaglia. */
function NearMedals() {
  const t = totalsOf(useStats())
  const [open, setOpen] = useState<string | null>(null)
  const near = ACHIEVEMENTS.filter((a) => !t.unlocked[a.id])
    .map((a) => {
      const p = progressOf(a.id, t)
      return { a, r: p ? progressRatio(p) : 0 }
    })
    .filter((x) => x.r > 0 && x.r < 1)
    .sort((x, y) => y.r - x.r)
    .slice(0, 3)
  if (!near.length) return null
  return (
    <motion.section aria-label="Medaglie quasi tue" className="mb-6" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
      <p className="mb-2 font-tech text-[10px] uppercase tracking-widest text-muted">Quasi tue</p>
      <div className="grid grid-cols-3 gap-2">
        {near.map(({ a }) => (
          <button key={a.id} onClick={() => setOpen(a.id)} className="neon-panel flex flex-col items-center gap-1 rounded-2xl p-2 text-center">
            <Medal id={a.id} size={40} locked />
            <p className="line-clamp-2 text-[11px] font-semibold leading-tight">{a.title}</p>
            <MedalProgress id={a.id} totals={t} got={false} />
          </button>
        ))}
      </div>
      <MedalModal id={open} onClose={() => setOpen(null)} onPick={setOpen} />
    </motion.section>
  )
}

/** Serata: più giochi di fila nella stessa stanza online, senza premi */
function SerataBanner() {
  const navigate = useNavigate()
  return (
    <motion.button
      onClick={() => navigate('/serata')}
      className="neon-panel group relative -mt-6 mb-10 flex w-full items-center gap-4 overflow-hidden rounded-3xl p-4 text-left"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      whileTap={{ scale: 0.98 }}
      aria-label="Serata tra amici"
    >
      <div className="flex shrink-0 -space-x-3">
        {(['briscola', 'dadi', 'forza4'] as const).map((g, i) => (
          <motion.img key={g} src={coverUrl(g)} alt="" className="h-11 w-11 rounded-full border-2 border-night-900 object-cover" animate={{ y: [0, -3, 0] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.25 }} />
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-lg text-text">Serata tra amici</h2>
        <p className="text-sm text-muted">Una lista di giochi nella stessa stanza, senza premi.</p>
      </div>
      <ListMusic size={24} className="shrink-0 text-neon-cyan transition group-hover:scale-110" />
    </motion.button>
  )
}

function TournamentBanner() {
  const navigate = useNavigate()
  const d = useDuration()
  return (
    <motion.button
      onClick={() => navigate('/torneo')}
      className="neon-panel neon-panel-pink group relative mb-10 flex w-full items-center gap-4 overflow-hidden rounded-3xl p-5 text-left"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: d(0.35) }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.98 }}
      aria-label="Torneo dei Negletti"
    >
      <motion.div className="relative h-16 w-24 shrink-0" variants={{}}>
        {(['B1', 'D7', 'C3'] as const).map((c, i) => (
          <motion.div key={c} className="absolute top-0" style={{ left: i * 18 }} animate={{ rotate: [(i - 1) * 10, (i - 1) * 16, (i - 1) * 10] }} transition={{ duration: 3, repeat: Infinity, delay: i * 0.2 }}>
            <CardView card={c} width={40} />
          </motion.div>
        ))}
      </motion.div>
      <div className="min-w-0 flex-1">
        <p className="font-tech text-[10px] uppercase tracking-widest text-neon-gold">Novità</p>
        <h2 className="font-display text-2xl text-text">Torneo dei Negletti</h2>
        <p className="text-sm text-muted">Più giochi, una sfida sola. Chi vince è il Re della Bisca.</p>
      </div>
      <Trophy size={30} className="shrink-0 text-neon-gold drop-shadow-[0_0_10px_#ffd166] transition group-hover:scale-110" />
    </motion.button>
  )
}

function IconLink({ to, label, children }: { to: string; label: string; children: React.ReactNode }) {
  return (
    <Link to={to} aria-label={label} title={label} className="rounded-full border border-neon-blue/40 bg-night-900/60 p-2.5 text-neon-cyan transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-neon-blue)]">
      {children}
    </Link>
  )
}

const GREETINGS = ['Ciao {n}!', 'Si gioca, {n}?', 'Bentornato, {n}!', 'Chi perde paga da bere', 'La bisca è aperta', 'Pronto a perdere?', 'Oggi si vince, {n}']

function Hero() {
  const d = useDuration()
  const nickname = useSettings((s) => s.nickname)
  const lite = useSettings((s) => s.lite)
  // i due Negletti salutano: fumetto che cambia ogni tanto
  const [g, setG] = useState(-1)
  useEffect(() => {
    const t0 = setTimeout(() => setG(0), d(1300))
    const t = setInterval(() => setG((x) => x + 1), 6500)
    return () => {
      clearTimeout(t0)
      clearInterval(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const text = g < 0 ? null : (g === 0 ? GREETINGS[0] : GREETINGS[1 + ((g - 1) % (GREETINGS.length - 1))]).replace('{n}', nickname || 'Negletto')
  const headRef = useRef<HTMLElement>(null)
  const headVisible = useInView(headRef)
  return (
    <header ref={headRef} className="relative my-8 flex flex-col items-center text-center sm:my-10">
      {!lite && headVisible && <NeonParticles />}
      <div className="relative">
        <motion.div
          initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 160, damping: 14 }}
        >
          <motion.img
            src={`${import.meta.env.BASE_URL}${BRAND.logo}`}
            alt="Logo Negletti"
            className="h-36 w-36 rounded-3xl sm:h-44 sm:w-44"
            style={{ boxShadow: '0 0 40px rgb(155 48 255 / 0.55), 0 0 80px rgb(47 123 255 / 0.3)' }}
            animate={lite ? undefined : { y: [0, -6, 0], rotate: [0, -1.5, 0, 1.5, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* bagliore che pulsa come gli occhi del logo */}
          {!lite && <motion.div className="pointer-events-none absolute inset-0 rounded-3xl" style={{ boxShadow: '0 0 60px 6px rgb(63 240 255 / 0.45)' }} animate={{ opacity: [0.15, 0.7, 0.15] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }} />}
        </motion.div>
        <AnimatePresence mode="wait">
          {text && (
            <motion.div
              key={g}
              className="absolute left-full top-0 z-10 -ml-3 origin-bottom-left rounded-2xl rounded-bl-sm border border-neon-cyan/60 bg-night-950/90 px-3 py-1.5 text-left text-xs font-semibold text-neon-cyan shadow-[0_0_14px_rgb(63_240_255/0.35)] sm:text-sm"
              style={{ width: 'max-content', maxWidth: 118 }}
              initial={{ scale: 0, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
            >
              <motion.span className="mr-1 inline-block origin-[70%_70%]" animate={{ rotate: [0, 18, -8, 18, 0] }} transition={{ duration: 1, delay: 0.2 }}>👋</motion.span>
              {text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <motion.h1
        className="mt-5 font-display text-4xl leading-none neon-text sm:text-6xl"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: [0, 1, 0.4, 1], y: 0 }}
        transition={{ duration: d(1), delay: d(0.3), times: [0, 0.5, 0.6, 1] }}
      >
        {BRAND.siteName}
      </motion.h1>
      <motion.div className="mt-4 h-0.5 w-48 bg-gradient-to-r from-transparent via-neon-pink to-transparent shadow-[var(--shadow-neon-pink)]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: d(0.8), delay: d(0.6) }} />
      <motion.p className="mt-4 max-w-md text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(0.8) }}>
        {BRAND.tagline}
      </motion.p>
    </header>
  )
}

/** true quando l'elemento è (quasi) sullo schermo: serve a fermare le animazioni che non si vedono */
function useInView(ref: React.RefObject<HTMLElement | null>) {
  const [v, setV] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setV(e.isIntersecting), { rootMargin: '120px' })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return v
}

/** particelle neon che salgono piano dietro al logo */
function NeonParticles() {
  const [parts] = useState(() =>
    Array.from({ length: 14 }, (_, i) => ({
      left: Math.random() * 100,
      size: 2 + Math.random() * 4,
      dur: 7 + Math.random() * 8,
      delay: -Math.random() * 14,
      drift: (Math.random() - 0.5) * 60,
      color: ['#3ff0ff', '#ff2bd6', '#9b30ff', '#ffd166'][i % 4],
    })),
  )
  return (
    <div className="pointer-events-none absolute inset-x-[-20%] -top-10 bottom-[-30%] z-0 overflow-hidden" aria-hidden>
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute bottom-0 rounded-full"
          style={{ left: `${p.left}%`, width: p.size, height: p.size, background: p.color, boxShadow: `0 0 ${p.size * 3}px ${p.color}` }}
          initial={{ y: 0, opacity: 0 }}
          animate={{ y: [0, -420], x: [0, p.drift], opacity: [0, 0.9, 0] }}
          transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: 'linear' }}
        />
      ))}
    </div>
  )
}

const cabinet: Variants = { rest: { y: 0, rotateX: 0 }, hover: { y: -10, rotateX: 7 } }

function Cabinet({ id, players, index }: { id: GameId; players: string; index: number }) {
  const navigate = useNavigate()
  const d = useDuration()
  const g = GAME_NAMES[id]
  const coverRef = useRef<HTMLDivElement>(null)
  const visible = useInView(coverRef)
  const [zoom, setZoom] = useState<DOMRect | null>(null)
  // la copertina si allarga fino a riempire lo schermo e diventa la pagina del gioco
  const open = () => {
    import('./GameSetup').catch(() => {}) // intanto scarica la pagina del gioco
    const r = coverRef.current?.getBoundingClientRect()
    if (!r || document.documentElement.classList.contains('lite')) return navigate(`/gioco/${id}`)
    setZoom(r)
    setTimeout(() => navigate(`/gioco/${id}`), d(420))
  }
  return (
    <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(0.4 + index * 0.12), type: 'spring', stiffness: 160, damping: 20 }} style={{ perspective: 900 }}>
      <motion.button
        onClick={open}
        onPointerEnter={() => import('./GameSetup').catch(() => {})}
        className="group relative block w-full text-left"
        variants={cabinet}
        initial="rest"
        animate="rest"
        whileHover="hover"
        whileFocus="hover"
        whileTap={{ scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        aria-label={`Gioca a ${g.name}`}
      >
        <div ref={coverRef} className={clsx('neon-table relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[1.8rem] transition-shadow group-hover:shadow-[0_0_40px_rgb(255_43_214/0.45)]', !visible && 'offscreen')}>
          <CoverArt id={id} index={index} />
          {/* riflesso di luce che passa ogni tanto sulla copertina */}
          <span className="cover-sheen" style={{ animationDelay: `${2 + index * 1.3}s` }} />
        </div>
        <div className="mt-4 flex items-end justify-between gap-2 px-1">
          <div>
            <h2 className="font-display text-2xl text-text transition group-hover:text-neon-cyan group-hover:[text-shadow:0_0_12px_#3ff0ff]">{g.name}</h2>
            <p className="text-sm text-muted">{g.tagline}</p>
          </div>
          <span className="whitespace-nowrap rounded-full border border-neon-pink/60 px-3 py-1 font-tech text-[10px] text-neon-pink">{players} GIOC.</span>
        </div>
      </motion.button>
      {zoom &&
        createPortal(
          <motion.div
            className="pointer-events-none fixed z-[60] overflow-hidden"
            initial={{ left: zoom.left, top: zoom.top, width: zoom.width, height: zoom.height, borderRadius: 28 }}
            animate={{ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, borderRadius: 0 }}
            transition={{ duration: d(0.42), ease: [0.65, 0, 0.35, 1] }}
          >
            <img src={coverUrl(id)} alt="" className="h-full w-full object-cover" />
            <motion.div className="absolute inset-0 bg-night-950" initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} transition={{ duration: d(0.42) }} />
          </motion.div>,
          document.body,
        )}
    </motion.div>
  )
}

function BriscolaPreview() {
  const cards = ['B1', 'C3', 'D10'] as const
  return (
    <div className="relative h-full w-full">
      <motion.div className="absolute left-[10%] top-1/2 -translate-y-1/2" variants={{ rest: { rotate: -6 }, hover: { rotate: -12 } }}>
        <CardView faceUp={false} width={50} />
        <CardView card="S1" width={50} className="absolute left-6 top-4" style={{ rotate: 90 }} />
      </motion.div>
      <div className="absolute bottom-[12%] left-[58%]">
        {cards.map((c, i) => (
          <motion.div
            key={c}
            className="absolute bottom-0 origin-bottom"
            style={{ left: -30 }}
            variants={{ rest: { rotate: (i - 1) * 8, y: 0 }, hover: { rotate: (i - 1) * 18, y: i === 1 ? -10 : -4 } }}
            transition={{ type: 'spring', stiffness: 300, damping: 18 }}
          >
            <CardView card={c} width={60} />
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function ScopaPreview() {
  const spots = [
    { c: 'D7', x: -66, y: -40, r: -8 },
    { c: 'C2', x: 6, y: -44, r: 6 },
    { c: 'S5', x: -52, y: 22, r: 4 },
    { c: 'B9', x: 20, y: 18, r: -6 },
  ] as const
  return (
    <div className="relative">
      {spots.map((s, i) => (
        <motion.div
          key={s.c}
          className="absolute"
          variants={{ rest: { x: s.x * 0.45 - 25, y: s.y * 0.4 - 40, rotate: s.r * 2 }, hover: { x: s.x - 25, y: s.y - 40, rotate: s.r } }}
          transition={{ type: 'spring', stiffness: 220, damping: 16, delay: i * 0.03 }}
        >
          <CardView card={s.c} width={52} />
        </motion.div>
      ))}
    </div>
  )
}

/** Copertina illustrata; se l'immagine manca resta l'anteprima animata. */
function CoverArt({ id, index = 0 }: { id: GameId; index?: number }) {
  const [ok, setOk] = useState(true)
  if (!ok)
    return (
      <>
        {id === 'briscola' && <BriscolaPreview />}
        {id === 'scopa' && <ScopaPreview />}
        {id === 'dama' && <DamaPreview />}
        {id === 'tressette' && <TressettePreview />}
        {id === 'settemezzo' && <SetteMezzoPreview />}
        {id === 'forza4' && <Forza4Preview />}
        {id === 'dadi' && <DadiPreview />}
        {id === 'bugie' && <BugiePreview />}
        {id === 'rubamazzo' && <RubaPreview />}
        {id === 'chiamata' && <ChiamataPreview />}
        {id === 'navale' && <NavalePreview />}
      </>
    )
  // la copertina "respira": zoom e panoramica lentissimi, ognuna sfasata (stile Ken Burns)
  return (
    <div className={clsx('cover-drift absolute inset-0', index % 2 && 'cover-drift-alt')} style={{ animationDelay: `${-index * 3.7}s` }}>
      <motion.img
        src={coverUrl(id)}
        alt=""
        loading="lazy"
        onError={() => setOk(false)}
        className="absolute inset-0 h-full w-full object-cover"
        variants={{ rest: { scale: 1 }, hover: { scale: 1.06 } }}
        transition={{ type: 'spring', stiffness: 200, damping: 20 }}
      />
    </div>
  )
}

function TressettePreview() {
  const cards = ['C3', 'C2', 'C1'] as const
  return (
    <div className="relative h-full w-full">
      {cards.map((c, i) => (
        <motion.div
          key={c}
          className="absolute left-1/2 top-1/2"
          style={{ marginLeft: -30, marginTop: -48 }}
          variants={{ rest: { x: (i - 1) * 26, rotate: (i - 1) * 10, y: Math.abs(i - 1) * 6 }, hover: { x: (i - 1) * 58, rotate: (i - 1) * 6, y: i === 0 ? -10 : 0 } }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
        >
          <CardView card={c} width={60} />
        </motion.div>
      ))}
      <motion.span className="absolute bottom-[10%] left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-sm text-neon-gold" variants={{ rest: { opacity: 0, y: 8 }, hover: { opacity: 1, y: 0 } }}>
        NAPOLETANA!
      </motion.span>
    </div>
  )
}

function SetteMezzoPreview() {
  return (
    <div className="relative h-full w-full">
      <motion.div className="absolute left-[30%] top-1/2" style={{ marginTop: -48 }} variants={{ rest: { rotate: -8, x: 0 }, hover: { rotate: -14, x: -12 } }}>
        <CardView card="S7" width={60} />
      </motion.div>
      <motion.div className="absolute left-[44%] top-1/2" style={{ marginTop: -44 }} variants={{ rest: { rotate: 6, x: 0, y: 0 }, hover: { rotate: 12, x: 14, y: -6 } }}>
        <CardView card="D10" width={60} />
      </motion.div>
      <motion.span
        className="absolute right-[10%] top-[14%] font-display text-3xl text-neon-gold [text-shadow:0_0_12px_#ffd166]"
        variants={{ rest: { scale: 0.8, rotate: -10 }, hover: { scale: 1.25, rotate: 0 } }}
        transition={{ type: 'spring', stiffness: 300, damping: 10 }}
      >
        7½
      </motion.span>
    </div>
  )
}

function DamaPreview() {
  const n = 6
  return (
    <motion.div className="relative grid aspect-square w-[60%] grid-cols-6 overflow-hidden rounded-lg border-2 border-neon-purple shadow-[0_0_20px_rgb(155_48_255/0.5)]" variants={{ rest: { rotate: -4 }, hover: { rotate: 0 } }}>
      {Array.from({ length: n * n }, (_, i) => {
        const r = Math.floor(i / n)
        const c = i % n
        const dark = (r + c) % 2 === 0
        const piece = dark && (r < 2 ? 'pink' : r > 3 ? 'cyan' : null)
        return (
          <div key={i} className={dark ? 'board-dark' : 'board-light'}>
            {piece && <MiniPiece color={piece} />}
          </div>
        )
      })}
      <motion.div
        className="absolute"
        style={{ width: `${100 / n}%`, height: `${100 / n}%`, left: `${(100 / n) * 1}%`, top: `${(100 / n) * 3}%` }}
        variants={{ rest: { x: '0%', y: '0%' }, hover: { x: '100%', y: '-100%' } }}
        transition={{ type: 'spring', stiffness: 260, damping: 14 }}
      >
        <MiniPiece color="cyan" />
      </motion.div>
    </motion.div>
  )
}

function MiniPiece({ color }: { color: 'cyan' | 'pink' }) {
  const c = color === 'cyan' ? '#3ff0ff' : '#ff2bd6'
  return (
    <div className="h-full w-full p-[14%]">
      <div className="h-full w-full rounded-full" style={{ border: `2px solid ${c}`, boxShadow: `0 0 8px ${c}, inset 0 0 6px ${c}` }} />
    </div>
  )
}

function JoinModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Entra in una stanza"
      footer={<Button disabled={clean.length !== 6} onClick={() => navigate(`/stanza/${clean}`)}>Entra</Button>}
    >
      <input
        autoFocus
        value={clean}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && clean.length === 6 && navigate(`/stanza/${clean}`)}
        placeholder="CODICE"
        className="h-14 w-full rounded-xl border border-neon-pink/60 bg-night-950/70 text-center font-tech text-2xl tracking-[0.5em] text-neon-pink placeholder:text-muted/40 focus:outline-none"
      />
    </Modal>
  )
}

function Forza4Preview() {
  const discs = [[3, 5, 0], [4, 5, 1], [4, 4, 0], [5, 5, 1], [5, 4, 0], [2, 5, 1], [5, 3, 0]]
  return (
    <motion.div className="relative grid w-[62%] grid-cols-7 gap-[3%] rounded-xl border-2 border-neon-purple bg-night-950/60 p-[3%] shadow-[0_0_20px_rgb(155_48_255/0.5)]" variants={{ rest: { rotate: -3 }, hover: { rotate: 0 } }}>
      {Array.from({ length: 42 }, (_, i) => {
        const c = i % 7
        const r = Math.floor(i / 7)
        const d = discs.findIndex(([dc, dr]) => dc === c && dr === r)
        const color = d < 0 ? null : discs[d][2] ? '#ff2bd6' : '#3ff0ff'
        return (
          <div key={i} className="relative aspect-square rounded-full border border-neon-purple/40">
            {color && (
              <motion.span
                className="absolute inset-[8%] rounded-full"
                style={{ background: color, boxShadow: `0 0 8px ${color}` }}
                variants={{ rest: { y: 0 }, hover: { y: d === discs.length - 1 ? [-60, 0] : 0 } }}
                transition={{ type: 'spring', stiffness: 300, damping: 12 }}
              />
            )}
          </div>
        )
      })}
    </motion.div>
  )
}

function DadiPreview() {
  return (
    <div className="relative flex h-full w-full items-center justify-center gap-6">
      <motion.div variants={{ rest: { rotate: 0, y: 0 }, hover: { rotate: [0, -12, 10, -6, 0], y: -8 } }} transition={{ duration: 0.6 }}>
        <Cup color="#ff2bd6" size={76} />
      </motion.div>
      <div className="flex flex-col gap-1">
        {[[6, 6], [1, 3]].map((row, r) => (
          <div key={r} className="flex gap-1">
            {row.map((v, k) => (
              <motion.div key={k} variants={{ rest: { rotate: 0 }, hover: { rotate: 360 } }} transition={{ duration: 0.6, delay: (r * 2 + k) * 0.05 }}>
                <Die v={v} size={34} />
              </motion.div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function BugiePreview() {
  return (
    <div className="relative h-full w-full">
      {(['D10', 'C10', 'S9'] as const).map((c, i) => (
        <motion.div key={c} className="absolute left-1/2 top-1/2" style={{ marginLeft: -30, marginTop: -48 }} variants={{ rest: { x: (i - 1) * 22, rotate: (i - 1) * 8 }, hover: { x: (i - 1) * 50, rotate: (i - 1) * 12, y: i === 2 ? -10 : 0 } }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
          <CardView card={c} faceUp={i === 0} width={60} />
        </motion.div>
      ))}
      <motion.span className="absolute bottom-[8%] left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-sm text-neon-pink" variants={{ rest: { opacity: 0, y: 8 }, hover: { opacity: 1, y: 0 } }}>
        BUGIARDO!
      </motion.span>
    </div>
  )
}

function QuickButton({ icon, title, text, onClick, pink }: { icon: React.ReactNode; title: string; text: string; onClick: () => void; pink?: boolean }) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.97 }}
      className={`neon-panel ${pink ? 'neon-panel-pink' : ''} flex items-center gap-3 rounded-2xl p-3 text-left sm:p-4`}
    >
      <span className={pink ? 'text-neon-pink drop-shadow-[0_0_8px_#ff2bd6]' : 'text-neon-cyan drop-shadow-[0_0_8px_#3ff0ff]'}>{icon}</span>
      <span className="min-w-0">
        <span className="block font-display text-sm leading-tight sm:text-base">{title}</span>
        <span className="block truncate text-xs text-muted">{text}</span>
      </span>
    </motion.button>
  )
}

type PublicRoomT = import('../online/rooms').PublicRoom

function PublicRoomsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [rooms, setRooms] = useState<PublicRoomT[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    let unsub: (() => void) | undefined
    let alive = true
    setError(null)
    ;(async () => {
      const [{ ensureUser, firebaseEnabled }, { subscribePublicRooms }] = await Promise.all([import('../online/firebase'), import('../online/rooms')])
      if (!firebaseEnabled) throw new Error('Online non configurato')
      await ensureUser()
      if (!alive) return
      unsub = subscribePublicRooms(setRooms)
    })().catch((e) => setError(String((e as Error).message).includes('ermission') ? 'Le stanze pubbliche non sono ancora attive: vanno aggiornate le regole di Firebase.' : (e as Error).message))
    return () => {
      alive = false
      unsub?.()
    }
  }, [open])

  return (
    <Modal open={open} onClose={onClose} title="Stanze pubbliche">
      {error ? (
        <p className="text-sm text-neon-pink">{error}</p>
      ) : !rooms ? (
        <p className="text-muted">Cerco stanze aperte…</p>
      ) : rooms.length === 0 ? (
        <p className="text-sm text-muted">Nessuna stanza pubblica aperta adesso. Creane una tu: scegli un gioco, poi “Online con la crew” e spunta “Stanza pubblica”.</p>
      ) : (
        <ul className="space-y-2">
          {rooms.map((r, i) => (
            <motion.li key={r.code} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex items-center gap-3 rounded-2xl border border-neon-blue/30 bg-night-900/60 p-2">
              <img src={coverUrl(r.game)} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate font-semibold">
                  {r.tour ? 'Torneo dei Negletti' : GAME_NAMES[r.game].name}
                  {r.poteri && <span className="shrink-0 rounded-full bg-neon-gold px-1.5 py-0.5 font-tech text-[9px] font-bold text-night-950">⚡ POTERI</span>}
                </p>
                <p className="truncate text-xs text-muted">di {r.hostName} · {r.players}/{r.n} giocatori</p>
              </div>
              <Button size="sm" onClick={() => navigate(`/stanza/${r.code}`)}>Entra</Button>
            </motion.li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

function RubaPreview() {
  return (
    <div className="relative h-full w-full">
      {(['S5', 'C5', 'D9'] as const).map((c, i) => (
        <motion.div key={c} className="absolute left-1/2 top-1/2" style={{ marginLeft: -30, marginTop: -48 }} variants={{ rest: { x: (i - 1) * 40, rotate: (i - 1) * 6, y: 0 }, hover: { x: i === 0 ? 40 : (i - 1) * 40, y: i === 0 ? -6 : 0, rotate: i === 0 ? 10 : (i - 1) * 6 } }}>
          <CardView card={c} width={60} />
        </motion.div>
      ))}
    </div>
  )
}

function ChiamataPreview() {
  return (
    <div className="relative h-full w-full">
      {(['C1', 'D3', 'S10', 'B9', 'C8'] as const).map((c, i) => (
        <motion.div key={c} className="absolute left-1/2 top-1/2" style={{ marginLeft: -26, marginTop: -42 }} variants={{ rest: { rotate: (i - 2) * 14, x: (i - 2) * 18 }, hover: { rotate: (i - 2) * 20, x: (i - 2) * 30, y: i === 2 ? -10 : 0 } }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
          <CardView card={c} width={52} faceUp={i !== 2} />
        </motion.div>
      ))}
    </div>
  )
}

function NavalePreview() {
  return (
    <div className="navale-sea relative aspect-square w-[54%]">
      <div className="navale-grid absolute inset-[4%]" />
      <div className="absolute left-[14%] top-[24%] h-[9%] w-[45%] rounded-full border-2 border-neon-cyan bg-[#141a3c]" />
      <div className="absolute left-[70%] top-[40%] h-[36%] w-[9%] rounded-full border-2 border-neon-cyan bg-[#141a3c]" />
      <motion.span className="absolute left-[34%] top-[62%] h-[10%] w-[10%] rounded-full" style={{ background: 'radial-gradient(circle, #ffd166, #ff5d3b 60%, transparent)' }} variants={{ rest: { scale: 1 }, hover: { scale: [1, 2.2, 1] } }} transition={{ duration: 0.6 }} />
    </div>
  )
}


/** partita lasciata a metà contro i bot o col telefono passato: si riprende da qui */
/** Torna al tavolo: l'ultima partita online ancora aperta (app chiusa, telefono bloccato, pagina ricaricata) */
function RoomResumeBanner() {
  const navigate = useNavigate()
  const [last, setLast] = useState(() => loadLastRoom())
  const [alive, setAlive] = useState(false)
  useEffect(() => {
    if (!last) return
    let off = () => {}
    let stop = false
    Promise.all([import('../online/firebase'), import('../online/rooms')])
      .then(async ([fb, rooms]) => {
        const u = await fb.ensureUser()
        if (stop) return
        off = rooms.subscribeRoom(last.code, (r) => {
          const ok = !!r && r.status !== 'finished' && r.seats.some((x) => x?.uid === u.uid)
          setAlive(ok)
          if (!ok && r !== undefined) clearLastRoom(last.code)
        })
      })
      .catch(() => {})
    return () => {
      stop = true
      off()
    }
  }, [last])
  if (!last || !alive) return null
  return (
    <motion.div className="neon-panel neon-panel-pink relative mb-4 flex items-center gap-3 overflow-hidden rounded-3xl p-3" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
      <img src={coverUrl(last.game)} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-tech text-[10px] uppercase tracking-widest text-neon-pink">
          <span className="h-2 w-2 animate-pulse rounded-full bg-neon-pink" /> Partita online aperta
        </p>
        <p className="truncate font-display">{last.label}</p>
        <p className="truncate text-xs text-muted">Stanza {last.code} · ti stanno aspettando</p>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        <Button size="sm" icon={<Play size={14} />} onClick={() => navigate(`/stanza/${last.code}`)}>
          Torna al tavolo
        </Button>
        <button
          className="text-xs text-muted underline-offset-2 hover:underline"
          onClick={() => {
            clearLastRoom()
            setLast(null)
          }}
        >
          Lascia perdere
        </button>
      </div>
    </motion.div>
  )
}

function ResumeBanner() {
  const navigate = useNavigate()
  const [saved, setSaved] = useState(() => loadSaved())
  if (!saved) return null
  const g = saved.cfg.game
  const others = saved.cfg.seats.filter((_, i) => i !== (saved.cfg.mySeat ?? 0)).map((x) => x.name)
  const who = saved.cfg.mode === 'local' ? 'passa il telefono' : `contro ${others.join(', ')}`
  const ago = Math.max(1, Math.round((Date.now() - saved.t) / 60_000))
  return (
    <AnimatePresence>
      <motion.div className="neon-panel relative mb-4 flex items-center gap-3 overflow-hidden rounded-3xl p-3" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, height: 0 }}>
        <img src={coverUrl(g)} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <p className="font-tech text-[10px] uppercase tracking-widest text-neon-cyan">Partita in sospeso</p>
          <p className="truncate font-display">{GAME_NAMES[g].classic}</p>
          <p className="truncate text-xs text-muted">
            {who} · {ago < 60 ? `${ago} min fa` : ago < 1440 ? `${Math.round(ago / 60)} h fa` : `${Math.round(ago / 1440)} g fa`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <Button size="sm" icon={<Play size={14} />} onClick={() => navigate('/partita', { state: { ...saved.cfg, resume: saved.moves } })}>
            Riprendi
          </Button>
          <button
            className="text-xs text-muted underline-offset-2 hover:underline"
            onClick={() => {
              clearSaved()
              setSaved(null)
            }}
          >
            Lascia perdere
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

/** Sfida del giorno: stessa partita per tutti contro il Professore, un tentativo valido, classifica del giorno */
function DailyBanner() {
  const navigate = useNavigate()
  const nickname = useSettings((x) => x.nickname)
  const avatar = useMyAvatar()
  const ch = dailyChallenge()
  const [attempt, setAtt] = useState(() => getAttempt(ch.date))
  const [board, setBoard] = useState(false)
  const saved = loadSaved()
  const inProgress = attempt && !attempt.done && saved?.cfg.opts?.daily === ch.date
  // iniziata ma senza nemmeno una mossa salvata: si può ricominciare (stesse carte, nessun vantaggio).
  // Se invece la partita salvata è stata scartata, conta come persa.
  useEffect(() => {
    if (attempt && !attempt.done && !inProgress) {
      if (attempt.started) {
        const a = { date: ch.date, done: true, won: false, score: 0 }
        setAttempt(a)
        setAtt(a)
      } else {
        clearAttempt()
        setAtt(null)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const start = () =>
    navigate('/partita', {
      state: {
        game: ch.game,
        mode: 'bot',
        mySeat: 0,
        seed: ch.seed,
        opts: ch.opts,
        seats: [
          { name: nickname || 'Tu', kind: 'human', avatar },
          { name: BOTS.difficile.name, kind: 'bot', level: 'difficile', avatar: 'bot-difficile' },
        ],
      },
    })
  const resume = () => saved && navigate('/partita', { state: { ...saved.cfg, resume: saved.moves } })
  return (
    <>
      <motion.div className="neon-panel neon-panel-pink relative mb-4 overflow-hidden rounded-3xl p-3" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <img src={coverUrl(ch.game)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-r from-night-950 via-night-950/85 to-night-950/40" />
        <div className="relative flex items-center gap-3">
          <motion.div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-neon-gold bg-night-950/80 text-neon-gold shadow-[0_0_14px_rgb(255_209_102/0.4)]" animate={attempt?.done ? {} : { rotate: [0, -4, 4, 0] }} transition={{ repeat: Infinity, duration: 3 }}>
            <CalendarDays size={18} />
            <span className="font-display text-sm leading-none">{Number(ch.date.slice(8))}</span>
          </motion.div>
          <div className="min-w-0 flex-1">
            <p className="font-tech text-[10px] uppercase tracking-widest text-neon-gold">Sfida del giorno</p>
            <p className="truncate font-display">{GAME_NAMES[ch.game].classic} contro il Professore</p>
            <p className="truncate text-xs text-muted">
              {attempt?.done
                ? `${attempt.won ? 'Vinta' : 'Persa'} · ${attempt.score ?? 0} ${ch.scoreLabel} · nuova sfida ${untilTomorrow()}`
                : inProgress
                  ? 'In corso: finiscila per entrare in classifica'
                  : 'Stesse carte per tutti, un solo tentativo'}
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5">
            {!attempt?.done && (
              <Button size="sm" icon={<Play size={14} />} onClick={inProgress ? resume : start}>
                {inProgress ? 'Continua' : 'Gioca'}
              </Button>
            )}
            {firebaseEnabled && (
              <button className="text-xs text-neon-cyan underline-offset-2 hover:underline" onClick={() => setBoard(true)}>
                Classifica
              </button>
            )}
          </div>
        </div>
      </motion.div>
      <DailyBoardModal open={board} onClose={() => setBoard(false)} date={ch.date} label={ch.scoreLabel} />
    </>
  )
}

function untilTomorrow() {
  const now = new Date()
  const rome = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Rome' }))
  const mins = 24 * 60 - (rome.getHours() * 60 + rome.getMinutes())
  return mins > 60 ? `tra ${Math.floor(mins / 60)} h` : `tra ${mins} min`
}

function DailyBoardModal({ open, onClose, date, label }: { open: boolean; onClose: () => void; date: string; label: string }) {
  const [list, setList] = useState<{ uid: string; name: string; avatar?: string; score: number; won: boolean }[] | null>(null)
  const [me, setMe] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    setList(null)
    import('../online/profiles')
      .then(async ({ dailyBoard }) => {
        const { ensureUser } = await import('../online/firebase')
        setMe((await ensureUser()).uid)
        setList((await dailyBoard(date)).sort(dailyRank))
      })
      .catch(() => setList([]))
  }, [open, date])
  return (
    <Modal open={open} onClose={onClose} title={`Sfida del ${date.slice(8)}/${date.slice(5, 7)}`}>
      {list === null && <p className="py-6 text-center text-muted">Carico…</p>}
      {list?.length === 0 && <p className="py-6 text-center text-muted">Nessuno l’ha ancora giocata: fatti sotto.</p>}
      <ol className="max-h-[60vh] space-y-1.5 overflow-y-auto">
        {list?.map((e, i) => (
          <motion.li key={e.uid} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className={clsx('flex items-center gap-3 rounded-xl px-3 py-2', e.uid === me ? 'bg-neon-cyan/15' : 'bg-night-950/50')}>
            <span className={clsx('w-6 text-center font-display', i === 0 ? 'text-neon-gold' : 'text-muted')}>{i + 1}</span>
            <Avatar name={e.name} avatar={e.avatar} size={32} />
            <span className="min-w-0 flex-1 truncate">{e.name}</span>
            <span className={clsx('text-xs', e.won ? 'text-neon-cyan' : 'text-neon-pink')}>{e.won ? 'vinta' : 'persa'}</span>
            <span className="tabular w-16 text-right font-display">
              {e.score} <span className="text-[10px] text-muted">{label}</span>
            </span>
          </motion.li>
        ))}
      </ol>
      <p className="mt-3 text-center text-xs text-muted">Prima chi ha battuto il Professore, poi chi ha fatto più {label}.</p>
    </Modal>
  )
}
