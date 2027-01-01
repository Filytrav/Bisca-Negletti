import { create } from 'zustand'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Coffee, Globe, KeyRound, Settings, Star, Target, Trophy, User, Users, Zap } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { APP_VERSION, reloadFor, useLatestVersion } from '../core/appVersion'
import { riavviaApp, useVersioneApp } from '../core/aggiornaApp'
import { coverUrl } from '../core/art'
import { BRAND, GAME_NAMES } from '../core/brand'
import { GAME_IDS, siVede, type GameId } from '../core/engine'
import { useBar } from '../core/bar'
import { sfx } from '../core/fx'
import { POWER_GAMES } from '../core/powers'
import { useDuration, useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { tombolaOpen } from '../core/themed'
import { weekChallenges, weekDaysLeft, weeklyCount } from '../core/weekly'
import { useAmiciInLinea } from '../core/amiciInLinea'
import { cambiaStella, iTuoi } from '../core/preferiti'
import { firebaseEnabled } from '../online/config'
import { useApertura } from '../tre/apertura'
import { useSala } from '../tre/bisca'
import { CarteCompagnia, Compagnia, Giostra, giostra } from '../tre/menu'
import { Inquadra, InScena, useVista, type Vista } from '../tre/scena'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { PropostaInstalla } from '../ui/Installa'
import { CalmeModal, useSegueCalme } from './Calme'
import { useCalme } from '../online/calma'
import { useDaily } from './Daily'
import { EventBand } from './EventBand'
import { useVetrina } from '../core/vetrina'
import { ContinueRow, daOrganizzare, JoinModal, LiveButton, OrganizzaModal, PublicRoomsModal } from './HomePezzi'
import { NearMini } from './NearMini'
import { PrimaBisca } from './PrimaBisca'
import { WelcomeModal } from './WelcomeModal'

type Cat = 'carte' | 'tavolo' | 'party'
const TUTTI: { id: GameId; players: string; cat: Cat }[] = [
  { id: 'briscola', players: '2 o 4', cat: 'carte' },
  { id: 'scopa', players: '2 o 4', cat: 'carte' },
  { id: 'tressette', players: '2 o 4', cat: 'carte' },
  { id: 'settemezzo', players: '2-4', cat: 'carte' },
  { id: 'blackjack', players: '1-6', cat: 'carte' },
  { id: 'tombola', players: '2-6', cat: 'party' },
  { id: 'dama', players: '2', cat: 'tavolo' },
  { id: 'forza4', players: '2', cat: 'tavolo' },
  { id: 'dadi', players: '2-6', cat: 'party' },
  { id: 'bugie', players: '2-6', cat: 'party' },
  { id: 'rubamazzo', players: '2-4', cat: 'carte' },
  { id: 'chiamata', players: '5', cat: 'carte' },
  { id: 'navale', players: '2', cat: 'tavolo' },
  { id: 'memory', players: '2-4', cat: 'party' },
  { id: 'intesa', players: '2-6', cat: 'party' },
]
const GAMES = TUTTI.filter((g) => siVede(g.id))
/** Sala dei poteri: cosa si può fare in ogni gioco */
const POTERI: Partial<Record<GameId, string>> = {
  navale: 'Radar, scudo, bomba, siluro',
  forza4: 'Blocco, bomba, jolly',
  dama: 'Corazza, scambio, doppio passo',
  briscola: 'Sbircia, cambio, raddoppio',
  scopa: 'Sbircia, calamita, scopa d’oro',
  dadi: 'Occhiata, nuovi dadi, paracadute',
  memory: 'Lampo, mescola, bis',
}

type Stanza = 'titolo' | 'giochi' | 'crew'

/** Il menu principale: sempre dentro la bisca, la camera si sposta da una parte all'altra. */
export default function Home() {
  // versione nuova: si aggiorna da sola qui nel menu, senza avviso (le partite in corso sono salvate)
  const latest = useLatestVersion((x) => x.latest)
  useEffect(() => {
    if (latest && latest > APP_VERSION) reloadFor(latest)
  }, [latest])
  const nickname = useSettings((s) => s.nickname)
  const apre = useApertura((s) => s.in)
  const [askName, setAskName] = useState(!nickname)
  const [q, setQ] = useSearchParams()
  const stanza: Stanza = q.has('giochi') ? 'giochi' : q.has('crew') ? 'crew' : 'titolo'
  const vai = (s: Stanza) => {
    sfx('whoosh')
    setQ(s === 'titolo' ? {} : { [s]: '' }, { replace: false })
  }
  useEffect(() => {
    useSala.setState({ modo: stanza === 'giochi' ? 'giochi' : 'menu' })
  }, [stanza])
  const alto = useVista((v) => v.w / v.h < 0.86)
  const basso = useVista((v) => v.h < 640)
  const sdraiato = useVista((v) => v.h < 520 && v.w < 1024)
  const spazio = useSpazio((x) => x.px)
  const schermo = useVista((v) => v.w), altezza = useVista((v) => v.h)
  const vista: Vista =
    !alto && !sdraiato && spazio && stanza !== 'giochi'
      ? davantiAlTavolo(spazio, stanza === 'crew', schermo, altezza)
    : stanza === 'crew'
      ? alto ? { pos: [2.6, 6.4, 20], look: [1, 1, 0], fov: 34 } : { pos: [4.2, 4.8, 14.5], look: [3.6, 2.7, 0], fov: 34 }
      : alto
        ? { pos: [0, 6.6, basso ? 22 : 23], look: [0, basso ? -1 : 0.15, 0], fov: 34 }
        : sdraiato ? { pos: [-3.7, 5, 14.5], look: [-3.7, 2.9, 0], fov: 34 } : { pos: [-3.4, 5.2, 15.5], look: [-3.4, 2.7, 0], fov: 34 }
  const fascia = useSpazio((x) => x.fascia)
  return (
    <div className="hud fixed inset-0 z-10 overflow-hidden">
      {stanza !== 'giochi' && <Inquadra vista={stanza === 'titolo' && (alto || sdraiato) ? sottoLaFascia(vista, fascia, altezza) : vista} />}
      <InScena>{stanza !== 'giochi' && <Compagnia />}</InScena>
      {stanza !== 'giochi' && <CarteCompagnia />}
      <AnimatePresence mode="wait">
        {stanza === 'titolo' && <Titolo key="t" vai={vai} />}
        {stanza === 'giochi' && <Giochi key="g" vai={vai} poteri={q.get('giochi') === 'poteri'} />}
        {stanza === 'crew' && <Crew key="c" vai={vai} />}
      </AnimatePresence>
      <WelcomeModal open={askName && !apre} onClose={() => setAskName(false)} />
    </div>
  )
}

const entra = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, transition: { duration: 0.15 } }, transition: { duration: 0.3 } }

/** da largo: quanto schermo si prendono i tasti, in pixel. Il tavolo con la compagnia sta nel resto */
const useSpazio = create<{ px: number; /** fin dove scende la fascia degli eventi, se sotto c'è posto per le facce */ fascia: number }>(() => ({ px: 0, fascia: 0 }))
/** la cima delle teste della compagnia, in coordinate della sala */
const TESTE = { y: 3.15, z: -3.2 }
/** la fascia degli eventi copriva la fronte alla compagnia: la camera si alza quanto basta perché le teste comincino sotto */
function sottoLaFascia(v: Vista, fascia: number, h: number): Vista {
  if (!fascia) return v
  const tan = Math.tan((v.fov * Math.PI) / 360)
  const testa = Math.atan((v.pos[1] - TESTE.y) / (v.pos[2] - TESTE.z))
  const giu = testa - Math.atan(((fascia + 8) / (h / 2) - 1) * tan)
  const y = v.pos[1] - Math.tan(giu) * (v.pos[2] - v.look[2])
  return y > v.look[1] ? { ...v, look: [v.look[0], y, v.look[2]] } : v
}
/** la camera guarda il tavolo dritto davanti, abbastanza da lontano perché la compagnia stia tutta fuori dai tasti */
function davantiAlTavolo(tasti: number, aDestra: boolean, w: number, h: number): Vista {
  const libero = w - tasti
  const D = Math.max(15.5, (14 * h) / (2 * Math.tan((17 * Math.PI) / 180) * libero))
  return { pos: [0, 0.335 * D, D], look: [0, 0.174 * D, 0], fov: 34, lato: ((aDestra ? -1 : 1) * tasti) / 2 / w }
}

/** Il menu deve starci tutto: se la finestra è bassa si rimpicciolisce quanto basta, e i tasti in fondo non escono mai dallo schermo. */
function useCiSta() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current, pagina = el?.parentElement
    if (!el || !pagina || typeof ResizeObserver === 'undefined') return
    let ora = 1
    const misura = () => {
      el.style.zoom = '1'
      const alto = el.getBoundingClientRect().height, sotto = Math.max(...[...pagina.children].map((x) => x.getBoundingClientRect().bottom))
      const p = pagina.getBoundingClientRect(), scala = p.height / (pagina.offsetHeight || 1)
      const troppo = sotto - (p.bottom - parseFloat(getComputedStyle(pagina).paddingBottom) * scala)
      const k = troppo > 1 ? Math.max(0.6, (alto - troppo) / alto) : 1
      if (Math.abs(k - ora) > 0.004) ora = k
      el.style.zoom = String(ora)
      const r = el.getBoundingClientRect()
      const banda = [...pagina.querySelectorAll<HTMLElement>('[data-event-band]')].find((x) => x.offsetParent && x.offsetHeight)?.getBoundingClientRect()
      const diLato = !!banda && banda.left > r.right
      useSpazio.setState({ fascia: banda && (diLato || r.top - banda.bottom > 90) ? banda.bottom : 0, px: r.left > innerWidth / 3 ? innerWidth - r.left : r.right })
    }
    misura()
    const ro = new ResizeObserver(misura)
    ro.observe(pagina)
    // cambia altezza anche quando compare la partita in sospeso o l'evento
    for (const x of [...pagina.children, ...el.children]) ro.observe(x)
    const mo = new MutationObserver(() => { for (const x of el.children) ro.observe(x); misura() })
    mo.observe(el, { childList: true })
    document.fonts?.ready.then(misura)
    return () => { ro.disconnect(); mo.disconnect() }
  }, [])
  return ref
}

/** nel tasto Sfide del telefono questi, scritti per intero, finivano coi puntini */
const NOME_CORTO: Partial<Record<GameId, string>> = { navale: 'Navale', chiamata: 'Chiamata', bugie: 'Bugiarde' }

/** una voce del menu: tasto grande e spesso, entra scivolando */
function Voce({ i, icona, titolo, testo, colore, grande, spenta, pallino, onClick }: { i: number; /** quanti amici sono in linea */ pallino?: number; /** qui non si può usare: il testo dice perché */ spenta?: boolean; icona: React.ReactNode; titolo: string; testo?: React.ReactNode; colore: string; grande?: boolean; onClick: () => void }) {
  const d = useDuration()
  return (
    <motion.button
      disabled={spenta}
      className={clsx('voce', grande && 'voce-grande', spenta && 'grayscale')}
      style={{ ['--vc' as string]: colore }}
      initial={{ x: -60, opacity: 0 }}
      animate={{ x: 0, opacity: spenta ? 0.6 : 1 }}
      transition={{ delay: d(0.08 + i * 0.06), type: 'spring', stiffness: 320, damping: 24 }}
      whileHover={spenta ? undefined : { x: 10 }}
      whileTap={spenta ? undefined : { scale: 0.97 }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && !spenta && sfx('tick')}
      onClick={() => {
        sfx('tap')
        onClick()
      }}
    >
      <span className="voce-icona" aria-hidden>{icona}</span>
      {!!pallino && (
        <span role="img" aria-label={pallino === 1 ? '1 amico in linea' : `${pallino} amici in linea`} title={pallino === 1 ? '1 amico in linea' : `${pallino} amici in linea`} className="in-linea tabular">{pallino}</span>
      )}
      <span className="min-w-0 flex-1 text-left">
        <span className={clsx('block font-display leading-none', grande ? 'text-3xl sm:text-4xl' : 'text-lg sm:text-xl')}>{titolo}</span>
        {testo && <span className="mt-1 block truncate text-[11px] leading-tight opacity-80 sm:text-xs">{testo}</span>}
      </span>
    </motion.button>
  )
}

function Titolo({ vai }: { vai: (s: Stanza) => void }) {
  const ciSta = useCiSta()
  const navigate = useNavigate()
  const inLinea = useAmiciInLinea()
  const nickname = useSettings((s) => s.nickname)
  const avatar = useMyAvatar()
  const { ch, attempt, inProgress } = useDaily()
  const { giochi, acceso } = useVetrina()
  const t = totalsOf(useStats())
  const n = weeklyCount(t)
  const all = weekChallenges().length
  const left = weekDaysLeft()
  const conPoteri = acceso('poteri') ? giochi.filter((g) => POWER_GAMES.includes(g)).length : 0
  const oggi = attempt?.done ? (ch.game === 'intesa' ? 'oggi fatta' : attempt.won ? 'oggi vinta' : 'oggi persa') : inProgress ? 'oggi in corso' : NOME_CORTO[ch.game] ?? GAME_NAMES[ch.game].classic
  return (
    <motion.div {...entra} className="menu-pagina absolute inset-0 flex flex-col px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] largo:px-10 largo:py-7">
      <header className="menu-testata flex items-start justify-between gap-3">
        <Link to="/profilo" className="flex min-w-0 items-center gap-2 rounded-full targhetta-mia py-1 pl-1 pr-4 text-sm font-semibold">
          <Avatar name={nickname || 'Ospite'} avatar={avatar} size={34} />
          <span className="truncate">{nickname || 'Ospite'}</span>
        </Link>
        <div className="flex w-auto max-w-[21rem] flex-col items-end gap-2 largo:w-full">
          <div className="flex gap-2">
            <Tondo to="/classifiche" label="Classifiche"><Trophy size={20} /></Tondo>
            <Tondo to="/regole" label="Regole"><BookOpen size={20} /></Tondo>
            <Tondo to="/impostazioni" label="Impostazioni"><Settings size={20} /></Tondo>
          </div>
          <div className="hidden w-full pt-1 largo:block"><EventBand /></div>
        </div>
      </header>
      <p className="titolo-muro"><span>{BRAND.locale}</span><span>{BRAND.dei}</span></p>
      <div className="mt-2 largo:hidden"><EventBand /></div>

      <div ref={ciSta} className="menu-basso relative mt-auto flex w-full flex-col gap-2.5 largo:mb-auto largo:mt-auto largo:w-[25rem] largo:gap-3">
        <motion.h1 className="titolo-gioco" initial={{ scale: 0.7, opacity: 0, rotate: -5 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={{ type: 'spring', stiffness: 220, damping: 15 }}>
          <span>{BRAND.locale}</span>
          <span className="titolo-sotto">{BRAND.dei}</span>
        </motion.h1>
        <ContinueRow />
        <Voce i={0} grande icona={<img src={`${import.meta.env.BASE_URL}${BRAND.logo}`} alt="" className="h-full w-full rounded-xl object-cover" />} titolo="Gioca" testo={`${giochi.filter((g) => g !== 'tombola' || tombolaOpen()).length} giochi, coi bot o in compagnia`} colore="var(--v-rosa)" onClick={() => vai('giochi')} />
        <div className="grid grid-cols-2 gap-2.5 largo:gap-3">
          <Voce i={1} icona={<Users size={22} />} titolo="Con gli amici" testo={acceso('torneo') || acceso('programma') ? 'Stanze e tornei' : 'Le stanze'} pallino={inLinea} colore="var(--v-blu)" onClick={() => vai('crew')} />
          <Voce i={2} icona={<Target size={22} />} titolo="Sfide" testo={[acceso('settimana') && n < all && left === 1 ? 'ultimo giorno' : acceso('giorno') && oggi, acceso('settimana') && `${n}/${all}`].filter(Boolean).join(' · ') || 'Gli eventi'} colore="var(--v-verde)" onClick={() => navigate('/sfide')} />
          {conPoteri > 0 && <Voce i={3} icona={<Zap size={22} />} titolo="Poteri" testo={conPoteri === 1 ? '1 gioco speciale' : `${conPoteri} giochi speciali`} colore="var(--v-oro)" onClick={() => navigate('/?giochi=poteri')} />}
          <Voce i={4} icona={<User size={22} />} titolo="Profilo" testo="Medaglie e trofei" colore="var(--v-viola)" onClick={() => navigate('/profilo')} />
        </div>
        <div className="hidden empty:hidden largo:block"><NearMini /></div>
      </div>
      <AppNuova />
      <PropostaInstalla giocate={GAME_IDS.reduce((k, id) => k + (t.games[id]?.played ?? 0), 0)} />
      <p className="mt-2 text-center font-cifre text-[11px] tracking-widest text-white/50 largo:text-left">
        <PrimaBisca /> · <Link to="/novita" className="underline">NOVITÀ</Link>
      </p>
    </motion.div>
  )
}

/** app per Windows: la versione nuova è già scaricata. Chi non tocca niente la trova alla prossima apertura. */
function AppNuova() {
  const pronta = useVersioneApp((x) => x.pronta)
  if (!pronta) return null
  return (
    <div role="status" className="pannello mt-2 flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2 text-sm largo:w-[27rem]">
      <span>È arrivata la versione {pronta.replace(/\.0$/, '')}</span>
      <Button size="sm" onClick={riavviaApp}>Riavvia</Button>
    </div>
  )
}

function Tondo({ to, label, children }: { to: string; label: string; children: React.ReactNode }) {
  return (
    <Link to={to} aria-label={label} className="tondo-voce">
      <span className="tondo">{children}</span>
      <span className="tondo-nome" aria-hidden>{label}</span>
    </Link>
  )
}

/* ---------------- la giostra dei giochi ---------------- */
type Filtro = 'tuoi' | 'inizio' | 'tutti' | Cat | 'poteri'
/** si smette di essere nuovi dopo qualche partita */
const NUOVO_FINO_A = 5
const FILTRI: { id: Filtro; label: string }[] = [
  { id: 'tuoi', label: 'I tuoi' },
  { id: 'inizio', label: 'Per cominciare' },
  { id: 'tutti', label: 'Tutti' },
  { id: 'carte', label: 'Carte' },
  { id: 'tavolo', label: 'Tavolo' },
  { id: 'party', label: 'Party' },
  { id: 'poteri', label: '⚡ Poteri' },
]
const ULTIMO = 'bisca-negletti:ultimo-gioco-menu'
const leggi = () => {
  try {
    return sessionStorage.getItem(ULTIMO)
  } catch {
    return null
  }
}

function Giochi({ vai, poteri }: { vai: (s: Stanza) => void; poteri: boolean }) {
  const navigate = useNavigate()
  const d = useDuration()
  const t = totalsOf(useStats())
  const giocate = GAME_IDS.reduce((n, id) => n + (t.games[id]?.played ?? 0), 0)
  const [nuovo] = useState(giocate < NUOVO_FINO_A)
  const preferiti = useSettings((s) => s.preferiti)
  const { giochi, inizio, acceso } = useVetrina()
  const tuoi = iTuoi(preferiti, t.games).filter((id) => giochi.includes(id) && (id !== 'tombola' || tombolaOpen()))
  const aperti = GAMES.filter((g) => giochi.includes(g.id) && (g.id !== 'tombola' || tombolaOpen()))
  /** una scheda senza giochi non si mostra: dal bancone se ne possono togliere */
  const pieno = (x: Filtro) => (x === 'poteri' ? acceso('poteri') && aperti.some((g) => POWER_GAMES.includes(g.id)) : x === 'inizio' ? inizio.length > 0 : x === 'tuoi' || x === 'tutti' || aperti.some((g) => g.cat === x))
  const [f, setF] = useState<Filtro>(() => {
    const u = leggi()
    if (poteri && pieno('poteri')) return 'poteri'
    if (nuovo && !u && pieno('inizio')) return 'inizio'
    return tuoi.length > 1 && (!u || tuoi.includes(u as GameId)) ? 'tuoi' : 'tutti'
  })
  // mettendo o togliendo una stella la fila non si sposta sotto al dito: si rifà quando si riapre la scheda
  const conPoteri = f === 'poteri'
  const scelta = useMemo(() => {
    if (f === 'tuoi') return tuoi.map((id) => aperti.find((g) => g.id === id)!)
    if (f === 'inizio') return inizio.flatMap((id) => aperti.find((g) => g.id === id) ?? [])
    return f === 'poteri' ? aperti.filter((g) => POWER_GAMES.includes(g.id)) : f === 'tutti' ? aperti : aperti.filter((g) => g.cat === f)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, giochi])
  const lista = scelta.length ? scelta : aperti
  const [i, setI] = useState(() => Math.max(0, lista.findIndex((g) => g.id === leggi())))
  const [apri, setApri] = useState(false)
  const g = lista[Math.min(i, lista.length - 1)]
  // dal bancone hanno appena tolto l'ultimo gioco di questa scheda
  useEffect(() => { if (!scelta.length) setF('tutti') }, [scelta])
  const primo = useRef(true)
  const vaiA = (k: number) => {
    const x = Math.max(0, Math.min(lista.length - 1, k))
    if (x !== i) sfx('flip')
    setI(x)
    giostra.meta = x
  }
  useEffect(() => {
    if (primo.current) {
      primo.current = false
      giostra.meta = i
      giostra.ora = i - 1.6
      return
    }
    setI(0)
    giostra.meta = 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f])
  useEffect(() => {
    try {
      sessionStorage.setItem(ULTIMO, g.id)
    } catch {
      /* niente */
    }
  }, [g.id])
  const parti = (url: string) => {
    import('./GameSetup').catch(() => {})
    sfx('power')
    if (document.documentElement.classList.contains('lite')) return navigate(url)
    setApri(true)
    setTimeout(() => navigate(url), d(380))
  }
  const gioca = () => parti(`/${conPoteri ? 'poteri' : 'gioco'}/${g.id}`)
  const tasti = useRef({ vaiA, gioca, i })
  tasti.current = { vaiA, gioca, i }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = tasti.current
      // con un tasto già scelto le frecce girano fra i tasti (core/comandi)
      if (e.defaultPrevented || (e.key.startsWith('Arrow') && document.activeElement?.matches(':focus-visible'))) return
      if (e.key === 'ArrowRight') t.vaiA(t.i + 1)
      else if (e.key === 'ArrowLeft') t.vaiA(t.i - 1)
      else if (e.key === 'Enter' && document.activeElement === document.body) t.gioca()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // la giostra segue il dito; con la rotella va avanti e indietro
  const dito = useRef<{ x: number; da: number; mosso: boolean } | null>(null)
  const ruota = useRef(0)
  const alto = useVista((v) => v.w / v.h < 0.86)
  const w = useVista((v) => v.w)
  const passo = alto ? w * 0.62 : Math.min(420, w * 0.27)
  const vista: Vista = alto ? { pos: [0, 4.6, 20.5], look: [0, 3.15, 0], fov: 34 } : { pos: [0, 4.4, 16], look: [0, 3.2, 0], fov: 34 }
  // la copertina sta tutta tra i filtri e il nome, a qualunque altezza dello schermo
  const libero = useRef<HTMLDivElement>(null)
  const [posto, setPosto] = useState({ su: 4.35, s: 1.02 })
  useLayoutEffect(() => {
    const el = libero.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const misura = () => {
      const r = el.getBoundingClientRect(), H = innerHeight, [cy, lontano, mira] = alto ? [4.6, 20.5, 3.15] : [4.4, 16, 3.2], cz = lontano - 4.6, tan = Math.tan((17 * Math.PI) / 180)
      const c = 1 - (r.top + r.bottom) / H
      const su = cy + cz * Math.tan(Math.atan(c * tan) - Math.atan2(cy - mira, lontano))
      setPosto({ su, s: Math.min(alto ? 1 : 1.02, Math.max(0.3, ((r.height * 0.95) / H) * ((2 * cz * tan) / 4.15))) })
    }
    misura()
    const ro = new ResizeObserver(misura)
    ro.observe(el)
    return () => ro.disconnect()
  }, [alto])
  // sul telefono i filtri scorrono: quello scelto si deve vedere
  const filtri = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const s = filtri.current, e = s?.querySelector<HTMLElement>('[aria-selected=true]')
    if (s && e) s.scrollTo({ left: e.offsetLeft - s.offsetLeft - s.clientWidth / 2 + e.clientWidth / 2 })
  }, [f])
  const striscia = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const s = striscia.current
    const e = s?.children[i] as HTMLElement | undefined
    if (s && e) s.scrollTo({ left: e.offsetLeft - s.clientWidth / 2 + e.clientWidth / 2 })
  }, [i, f])

  return (
    <motion.div {...entra} className="absolute inset-0 flex flex-col pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
      <Inquadra vista={vista} />
      <InScena>
        <Giostra giochi={lista.map((x) => x.id)} poteri={conPoteri} su={posto.su} s={posto.s} apri={apri} />
      </InScena>
      <header className="z-10 flex items-center gap-2 px-3 lg:px-8">
        <button onClick={() => vai('titolo')} data-indietro aria-label="Indietro" className="tondo"><ArrowLeft size={20} /></button>
        <div ref={filtri} className="-my-1 flex flex-1 gap-1.5 overflow-x-auto py-1 lg:justify-center" role="tablist">
          {FILTRI.filter((x) => (x.id === 'inizio' ? nuovo : x.id === 'tuoi' ? tuoi.length > 0 || f === 'tuoi' : pieno(x.id))).map((x) => (
            <button key={x.id} role="tab" aria-selected={f === x.id} onClick={() => { sfx('tap'); setF(x.id) }} className={clsx('filtro', f === x.id && (x.id === 'poteri' ? 'filtro-oro' : 'filtro-on'))}>
              {x.label}
            </button>
          ))}
        </div>
      </header>

      <div
        ref={libero}
        className="relative min-h-0 flex-1 cursor-grab touch-none"
        data-tocco
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          dito.current = { x: e.clientX, da: giostra.meta, mosso: false }
        }}
        onPointerMove={(e) => {
          const c = dito.current
          if (!c) return
          const dx = e.clientX - c.x
          if (Math.abs(dx) > 8) c.mosso = true
          if (c.mosso) giostra.meta = Math.max(-0.35, Math.min(lista.length - 0.65, c.da - dx / passo))
        }}
        onPointerUp={(e) => {
          const c = dito.current
          dito.current = null
          if (!c) return
          if (c.mosso) {
            const dx = e.clientX - c.x
            const k = Math.round(giostra.meta)
            return vaiA(k === i && Math.abs(dx) > 45 ? i - Math.sign(dx) : k)
          }
          const u = (e.clientX - w / 2) / passo
          if (Math.abs(u) < 0.62) gioca()
          else vaiA(i + (u > 0 ? 1 : -1))
        }}
        onPointerCancel={() => { dito.current = null; giostra.meta = i }}
        onWheel={(e) => {
          const ora = performance.now()
          if (ora - ruota.current < 170 || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 8) return
          ruota.current = ora
          vaiA(i + Math.sign(e.deltaY || e.deltaX))
        }}
      >
        <button onClick={() => vaiA(i - 1)} onPointerDown={(e) => e.stopPropagation()} disabled={i === 0} aria-label="Gioco prima" className="tondo absolute left-6 top-1/2 !h-14 !w-14 -translate-y-1/2 disabled:opacity-0 max-lg:hidden"><ChevronLeft size={30} /></button>
        <button onClick={() => vaiA(i + 1)} onPointerDown={(e) => e.stopPropagation()} disabled={i === lista.length - 1} aria-label="Gioco dopo" className="tondo absolute right-6 top-1/2 !h-14 !w-14 -translate-y-1/2 disabled:opacity-0 max-lg:hidden"><ChevronRight size={30} /></button>
      </div>

      <div className="z-10 flex flex-col items-center gap-3 px-3">
        <AnimatePresence mode="wait">
          <motion.div key={`${g.id}${conPoteri}`} className="nome-gioco text-center" initial={{ opacity: 0, y: 10, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>
            <div className="flex items-center justify-center gap-1">
              <h2 className="font-display text-3xl leading-tight insegna sm:text-5xl">{GAME_NAMES[g.id].classic}</h2>
              <button onClick={() => { sfx(preferiti.includes(g.id) ? 'tap' : 'chips'); cambiaStella(g.id) }} aria-pressed={preferiti.includes(g.id)} aria-label={preferiti.includes(g.id) ? 'Togli dai tuoi' : 'Metti tra i tuoi'} className="stella-gioco"><Star size={26} /></button>
            </div>
            <p className={clsx('mt-1 text-sm sm:text-base', conPoteri ? 'text-oro' : 'text-white/85')}>{conPoteri ? POTERI[g.id] : GAME_NAMES[g.id].tagline}</p>
          </motion.div>
        </AnimatePresence>
        <div className="flex w-full max-w-md items-stretch justify-center gap-2">
          <Link to={`/regole/${g.id}`} aria-label={`Regole di ${GAME_NAMES[g.id].classic}`} className="tasto-lato"><BookOpen size={18} /> Regole</Link>
          <button onClick={gioca} aria-label={`Gioca a ${GAME_NAMES[g.id].classic}`} className="tasto min-w-0 flex-1 rounded-2xl px-6 py-3 font-display text-2xl">Gioca</button>
          <span className="tasto-lato !border-transparent !bg-transparent !shadow-none"><Users size={18} /> {g.players}</span>
        </div>
        <div ref={striscia} data-giostra className="relative flex w-full max-w-3xl gap-1.5 overflow-x-auto px-1 py-1.5" style={{ scrollbarWidth: 'none', justifyContent: 'safe center' }}>
          {lista.map((x, k) => (
            <button key={x.id} onClick={() => vaiA(k)} aria-label={GAME_NAMES[x.id].classic} aria-current={k === i} className={clsx('mini-copertina', k === i && 'mini-on')}>
              <img src={coverUrl(x.id)} alt="" loading="lazy" draggable={false} />
            </button>
          ))}
        </div>
        {conPoteri && <p className="-mt-1 text-center text-[11px] text-white/70">Carichi energia e scateni poteri. Non conta per ELO e medaglie classiche.</p>}
      </div>
    </motion.div>
  )
}

/* ---------------- con la crew ---------------- */
function Crew({ vai }: { vai: (s: Stanza) => void }) {
  const ciSta = useCiSta()
  const navigate = useNavigate()
  const nickname = useSettings((s) => s.nickname) || BRAND.uno
  const avatar = useMyAvatar()
  const [join, setJoin] = useState(false)
  const [pub, setPub] = useState(false)
  const [organizza, setOrganizza] = useState(false)
  const [lente, setLente] = useState(false)
  useSegueCalme()
  const calme = useCalme((s) => s.lista) ?? []
  const daFare = calme.filter((c) => c.tocca).length
  const [apro, setApro] = useState<'no' | 'si' | 'errore'>('no')
  const chiuso = useBar((s) => !!s.chiuso && !s.capo)
  const { acceso } = useVetrina()
  const organizzabili = daOrganizzare(acceso)
  // si entra subito: il gioco lo si sceglie dentro, insieme
  const stanza = async () => {
    if (apro === 'si') return
    setApro('si')
    try {
      const { createStanza } = await import('../online/rooms')
      navigate(`/stanza/${await createStanza(nickname, avatar)}`)
    } catch (e) {
      console.error(e)
      setApro('errore')
    }
  }
  return (
    <motion.div {...entra} className="absolute inset-0 flex flex-col px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] lg:px-10 lg:py-7">
      <header className="flex items-center gap-3">
        <button onClick={() => vai('titolo')} data-indietro aria-label="Indietro" className="tondo"><ArrowLeft size={20} /></button>
        <h2 className="font-display text-2xl insegna sm:text-4xl">Con gli amici</h2>
        <span className="ml-auto">{firebaseEnabled && <LiveButton />}</span>
      </header>
      <div ref={ciSta} className="menu-basso menu-crew relative mt-auto flex w-full flex-col gap-2.5 lg:mb-auto lg:ml-auto lg:w-[25rem] lg:gap-3">
        <Voce i={0} grande icona={<Users size={30} />} titolo="Crea una stanza" testo={!firebaseEnabled ? SPENTO : chiuso ? 'Torniamo tra poco' : apro === 'si' ? 'Apro la stanza…' : apro === 'errore' ? 'Non si è aperta: riprova' : 'Il gioco si sceglie dentro'} colore="var(--v-rosa)" spenta={!firebaseEnabled || chiuso} onClick={stanza} />
        <Voce i={1} icona={<KeyRound size={22} />} titolo="Entra col codice" testo={firebaseEnabled ? 'La stanza ti aspetta' : SPENTO} colore="var(--v-blu)" spenta={!firebaseEnabled} onClick={() => setJoin(true)} />
        {acceso('aperte') && <Voce i={2} icona={<Globe size={22} />} titolo="Stanze aperte" testo={firebaseEnabled ? 'Degli amici e per tutti' : SPENTO} colore="var(--v-verde)" spenta={!firebaseEnabled} onClick={() => setPub(true)} />}
        {calme.length > 0 && <Voce i={3} icona={<Coffee size={22} />} titolo="Con calma" testo={daFare ? `${daFare === 1 ? 'Una partita ti aspetta' : `${daFare} partite ti aspettano`} · ${calme.length === 1 ? '1 aperta' : `${calme.length} aperte`}` : 'Adesso tocca agli altri'} colore="var(--v-viola)" onClick={() => setLente(true)} />}
        {organizzabili.length > 0 && <Voce i={3} icona={<Trophy size={22} />} titolo="Organizza" testo={organizzabili.length === 1 ? organizzabili[0].titolo : 'Serata o torneo'} colore="var(--v-oro)" onClick={() => setOrganizza(true)} />}
        {firebaseEnabled && <button className="tasto-lato !flex-row justify-center !py-3" onClick={() => navigate('/profilo#amici')}><Users size={18} /> Amici</button>}
      </div>
      <JoinModal open={join} onClose={() => setJoin(false)} />
      <CalmeModal open={lente} onClose={() => setLente(false)} />
      <PublicRoomsModal open={pub} onClose={() => setPub(false)} />
      <OrganizzaModal open={organizza} onClose={() => setOrganizza(false)} />
    </motion.div>
  )
}

const SPENTO = 'Spento in questa versione di prova'
