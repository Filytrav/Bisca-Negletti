import { BRAND } from './tema'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { Suspense, useEffect, useState } from 'react'
import { lazyWithReload as lazy } from './core/lazy'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { useSegnaPagine } from './core/indietro'
import { useBar, useGuarda } from './core/bar'
import { avviaComandi } from './core/comandi'
import { useSettings } from './core/settings'
import { firebaseEnabled } from './online/config'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useVetrina, type Funzione } from './core/vetrina'
import Home from './screens/Home'
import { isXmas, giftWaiting } from './core/natale'
import { totalsOf, useStats } from './core/stats'

import { Screen } from './ui/Screen'
import { Vuoto } from './ui/Vuoto'
import { Scena } from './tre/scena'
import { Apertura, useApertura } from './tre/apertura'
import { useSala } from './tre/bisca'

const Natale = lazy(() => import('./screens/Natale'))
const MedalToast = lazy(() => import('./screens/MedalToast'))
const WeeklyToast = lazy(() => import('./screens/WeeklyToast'))
const NataleGate = lazy(() => import('./screens/NataleGate'))
const GameSetup = lazy(() => import('./screens/GameSetup'))
const MesePagina = lazy(() => import('./screens/Mese'))
const Batti = lazy(() => import('./screens/Batti'))
const Play = lazy(() => import('./screens/Play'))
const Room = lazy(() => import('./screens/Room'))
const Segnala = lazy(() => import('./ui/Segnala'))
const InviteToasts = lazy(() => import('./screens/InviteToasts'))
const Leaderboard = lazy(() => import('./screens/Leaderboard'))
const Profile = lazy(() => import('./screens/Profile'))
const Armadio = lazy(() => import('./screens/Armadio'))
const SettingsScreen = lazy(() => import('./screens/Settings'))
const Novita = lazy(() => import('./screens/Novita'))
const Privacy = lazy(() => import('./screens/Privacy'))
const Crediti = lazy(() => import('./screens/Crediti'))
const DeckGallery = lazy(() => import('./screens/DeckGallery'))
const Rules = lazy(() => import('./screens/Rules'))
const TournamentSetup = lazy(() => import('./screens/Tournament'))
const EventsScreen = lazy(() => import('./screens/Events'))
const EventCreate = lazy(() => import('./screens/Events').then((m) => ({ default: m.EventCreate })))
const EventPage = lazy(() => import('./screens/Events').then((m) => ({ default: m.EventPage })))
const Bancone = lazy(() => import('./screens/Bancone'))
const AvvisoBar = lazy(() => import('./screens/AvvisoBar'))
const ReplayList = lazy(() => import('./screens/Replay'))
const Challenges = lazy(() => import('./screens/Challenges'))
const CoachScreen = lazy(() => import('./screens/Coach'))
const ReplayPlayer = lazy(() => import('./screens/Replay').then((m) => ({ default: m.ReplayPlayer })))
const PlaylistSetup = lazy(() => import('./screens/Playlist'))
const TournamentPlay = lazy(() => import('./screens/Tournament').then((m) => ({ default: m.TournamentPlay })))

/** una pagina spenta dal bancone (core/vetrina.ts) riporta al menu, anche da un link vecchio */
const Se = ({ c, children }: { c: Funzione; children: React.ReactNode }) => (useVetrina().acceso(c) ? children : <Navigate to="/" replace />)

/** le pagine che apre anche chi ha un account solo per il bancone */
const DEL_BANCONE = ['/bancone', '/privacy', '/crediti', '/novita']
/** qui in basso ci sono le carte */
const SUL_TAVOLO = /^\/(partita|stanza|torneo\/gioco)/

export default function App() {
  const location = useLocation()
  useSegnaPagine()
  const modo = useSala((s) => s.modo)
  const lite = useSettings((s) => s.lite)
  const table = useSettings((s) => s.table)
  // Natale dei Negletti: solo durante l'evento, o finché c'è un regalo da aprire
  const [pacco] = useState(() => giftWaiting(totalsOf(useStats.getState())))
  // le date degli eventi possono cambiare da dietro al bancone: qui si ridisegna tutto
  useBar((s) => s.eventi)
  const xmas = pacco || isXmas()
  // un account solo per il bancone: il gioco non si vede, a meno che non lo voglia guardare
  const solo = useBar((s) => s.solo), guarda = useGuarda((s) => s.si)
  const chiusoQui = firebaseEnabled && solo && !guarda
  const apre = useApertura((s) => s.in)
  useEffect(() => avviaComandi(), [])
  useEffect(() => {
    if (table) document.documentElement.dataset.table = table
    else delete document.documentElement.dataset.table
  }, [table])
  useEffect(() => {
    document.documentElement.classList.toggle('lite', lite)
  }, [lite])
  // salvataggio online dei progressi: parte dopo l'avvio, senza rallentare la Home
  useEffect(() => {
    if (!firebaseEnabled) return
    let off: (() => void) | undefined, via = false
    const t = setTimeout(() => {
      import('./online/sync').then((m) => m.startSync()).catch(() => {})
      import('./online/bar').then((m) => { if (!via) off = m.ascoltaBar() }).catch(() => {})
    }, 2500)
    return () => {
      via = true
      clearTimeout(t)
      off?.()
    }
  }, [])
  return (
    // "user": rispetta prefers-reduced-motion del sistema
    <MotionConfig reducedMotion="user">
      <Scena />
      <Velo />
      <Apertura />
      <div className="sala" style={modo === 'pagina' ? undefined : { pointerEvents: 'none' }}>
        <ErrorBoundary key={location.pathname}>
        <Suspense fallback={<Loading />}>
          <AnimatePresence mode="wait">
            {chiusoQui && !DEL_BANCONE.includes(location.pathname) ? <Navigate key="via" to="/bancone" replace /> : <Routes location={location} key={location.pathname}>
              <Route path="/" element={<Home />} />
              <Route path="/gioco/:gameId" element={<GameSetup />} />
              <Route path="/poteri/:gameId" element={<GameSetup powers />} />
              <Route path="/partita" element={<Play />} />
              <Route path="/batti/:codice" element={<Batti />} />
              <Route path="/mese" element={<MesePagina />} />
              <Route path="/stanza/:code" element={<Room />} />
              <Route path="/classifiche" element={<Leaderboard />} />
              <Route path="/profilo" element={<Profile />} />
              <Route path="/armadio" element={<Armadio />} />
              <Route path="/numeri" element={<Navigate to="/classifiche?scheda=numeri" replace />} />
              <Route path="/impostazioni" element={<SettingsScreen />} />
              <Route path="/novita" element={<Novita />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/crediti" element={<Crediti />} />
              <Route path="/mazzo" element={<DeckGallery />} />
              <Route path="/mazzo/:deckId" element={<DeckGallery />} />
              <Route path="/torneo" element={<Se c="torneo"><TournamentSetup /></Se>} />
              <Route path="/torneo/gioco" element={<TournamentPlay />} />
              <Route path="/eventi" element={<Se c="programma"><EventsScreen /></Se>} />
              <Route path="/evento/nuovo" element={<Se c="programma"><EventCreate /></Se>} />
              <Route path="/evento/:id" element={<EventPage />} />
              <Route path="/replay" element={<ReplayList />} />
              <Route path="/replay/:id" element={<ReplayPlayer />} />
              <Route path="/allenatore/:id" element={<CoachScreen />} />
              <Route path="/serata" element={<Se c="serata"><PlaylistSetup /></Se>} />
              <Route path="/sfide" element={<Challenges />} />
              <Route path="/natale" element={<Natale />} />
              <Route path="/regole" element={<Rules />} />
              <Route path="/regole/:gameId" element={<Rules />} />
              {firebaseEnabled && <Route path="/bancone" element={<Bancone altrimenti={<NotFound />} />} />}
              <Route path="*" element={<NotFound />} />
            </Routes>}
          </AnimatePresence>
        </Suspense>
        {!solo && (
          <Suspense fallback={null}>
            <MedalToast />
            <WeeklyToast />
          </Suspense>
        )}
        {solo && guarda && !SUL_TAVOLO.test(location.pathname) && location.pathname !== '/bancone' && <Link to="/bancone" onClick={() => useGuarda.setState({ si: false })} className="tasto fixed bottom-[max(0.25rem,env(safe-area-inset-bottom))] left-1/2 z-[60] flex min-h-9 -translate-x-1/2 items-center rounded-full px-4 text-xs font-semibold">Torna al bancone</Link>}
        {xmas && !apre && !solo && (
          <Suspense fallback={null}>
            <NataleGate />
          </Suspense>
        )}
        {firebaseEnabled && (
          <Suspense fallback={null}>
            {!solo && <InviteToasts />}
            {!chiusoQui && <AvvisoBar />}
            <Segnala />
          </Suspense>
        )}
        </ErrorBoundary>
      </div>
    </MotionConfig>
  )
}

/** quando si apre una pagina di testo la bisca dietro si fa scura */
function Velo() {
  const modo = useSala((s) => s.modo)
  return <div className={`velo${modo === 'pagina' ? ' on' : ''}`} />
}

function Loading() {
  return (
    <div className="relative z-10 flex min-h-dvh items-center justify-center">
      <div className="fiche-gira" role="status" aria-label="Caricamento" />
    </div>
  )
}

function NotFound() {
  return (
    <Screen title="Tavolo sbagliato" back="/">
      <Vuoto chi="nonna" tasto={`Torna ${BRAND.alLocale}`} a="/">Qui non c’è nessun tavolo, solo una sedia vuota.</Vuoto>
    </Screen>
  )
}
