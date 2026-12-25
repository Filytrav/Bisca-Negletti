import { AnimatePresence, MotionConfig } from 'motion/react'
import { Suspense, useEffect, useState } from 'react'
import { lazyWithReload as lazy } from './core/lazy'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { avviaComandi } from './core/comandi'
import { useSettings } from './core/settings'
import { firebaseEnabled } from './online/config'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import Home from './screens/Home'
import { isXmas, giftWaiting } from './core/natale'
import { totalsOf, useStats } from './core/stats'

import { Scena } from './tre/scena'
import { Apertura, useApertura } from './tre/apertura'
import { useSala } from './tre/bisca'

const Natale = lazy(() => import('./screens/Natale'))
const MedalToast = lazy(() => import('./screens/MedalToast'))
const WeeklyToast = lazy(() => import('./screens/Weekly'))
const NataleGate = lazy(() => import('./screens/NataleGate'))
const GameSetup = lazy(() => import('./screens/GameSetup'))
const Play = lazy(() => import('./screens/Play'))
const Room = lazy(() => import('./screens/Room'))
const ReportButton = lazy(() => import('./ui/ReportButton'))
const InviteToasts = lazy(() => import('./screens/Friends').then((m) => ({ default: m.InviteToasts })))
const Leaderboard = lazy(() => import('./screens/Leaderboard'))
const Numbers = lazy(() => import('./screens/Numbers'))
const Profile = lazy(() => import('./screens/Profile'))
const SettingsScreen = lazy(() => import('./screens/Settings'))
const DeckGallery = lazy(() => import('./screens/DeckGallery'))
const Rules = lazy(() => import('./screens/Rules'))
const TournamentSetup = lazy(() => import('./screens/Tournament'))
const EventsScreen = lazy(() => import('./screens/Events'))
const EventCreate = lazy(() => import('./screens/Events').then((m) => ({ default: m.EventCreate })))
const EventPage = lazy(() => import('./screens/Events').then((m) => ({ default: m.EventPage })))
const ReplayList = lazy(() => import('./screens/Replay'))
const Challenges = lazy(() => import('./screens/Challenges'))
const CoachScreen = lazy(() => import('./screens/Coach'))
const ReplayPlayer = lazy(() => import('./screens/Replay').then((m) => ({ default: m.ReplayPlayer })))
const PlaylistSetup = lazy(() => import('./screens/Playlist'))
const TournamentPlay = lazy(() => import('./screens/Tournament').then((m) => ({ default: m.TournamentPlay })))

export default function App() {
  const location = useLocation()
  const modo = useSala((s) => s.modo)
  const theme = useSettings((s) => s.theme)
  const lite = useSettings((s) => s.lite)
  const table = useSettings((s) => s.table)
  const segnala = useSettings((s) => s.report)
  // Natale dei Negletti: solo durante l'evento, o finché c'è un regalo da aprire
  const [xmas] = useState(() => isXmas() || giftWaiting(totalsOf(useStats.getState())))
  const apre = useApertura((s) => s.in)
  useEffect(() => avviaComandi(), [])
  useEffect(() => {
    if (table) document.documentElement.dataset.table = table
    else delete document.documentElement.dataset.table
  }, [table])
  useEffect(() => {
    document.documentElement.classList.toggle('lite', lite)
  }, [lite])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'light' ? '#f4f2f8' : theme === 'bar' ? '#1d1411' : '#0a0a1f')
  }, [theme])
  // salvataggio online dei progressi: parte dopo l'avvio, senza rallentare la Home
  useEffect(() => {
    if (!firebaseEnabled) return
    const t = setTimeout(() => import('./online/sync').then((m) => m.startSync()).catch(() => {}), 2500)
    return () => clearTimeout(t)
  }, [])
  return (
    // "user": rispetta prefers-reduced-motion del sistema
    <MotionConfig reducedMotion="user">
      <Scena />
      <Velo />
      <Apertura />
      <div className="neon-room" style={modo === 'pagina' ? undefined : { pointerEvents: 'none' }}>
        <ErrorBoundary key={location.pathname}>
        <Suspense fallback={<Loading />}>
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<Home />} />
              <Route path="/gioco/:gameId" element={<GameSetup />} />
              <Route path="/poteri/:gameId" element={<GameSetup powers />} />
              <Route path="/partita" element={<Play />} />
              <Route path="/stanza/:code" element={<Room />} />
              <Route path="/classifiche" element={<Leaderboard />} />
              <Route path="/profilo" element={<Profile />} />
              <Route path="/numeri" element={<Numbers />} />
              <Route path="/impostazioni" element={<SettingsScreen />} />
              <Route path="/mazzo" element={<DeckGallery />} />
              <Route path="/mazzo/:deckId" element={<DeckGallery />} />
              <Route path="/torneo" element={<TournamentSetup />} />
              <Route path="/torneo/gioco" element={<TournamentPlay />} />
              <Route path="/eventi" element={<EventsScreen />} />
              <Route path="/evento/nuovo" element={<EventCreate />} />
              <Route path="/evento/:id" element={<EventPage />} />
              <Route path="/replay" element={<ReplayList />} />
              <Route path="/replay/:id" element={<ReplayPlayer />} />
              <Route path="/allenatore/:id" element={<CoachScreen />} />
              <Route path="/serata" element={<PlaylistSetup />} />
              <Route path="/sfide" element={<Challenges />} />
              <Route path="/natale" element={<Natale />} />
              <Route path="/regole" element={<Rules />} />
              <Route path="/regole/:gameId" element={<Rules />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AnimatePresence>
        </Suspense>
        <Suspense fallback={null}>
          <MedalToast />
          <WeeklyToast />
        </Suspense>
        {xmas && !apre && (
          <Suspense fallback={null}>
            <NataleGate />
          </Suspense>
        )}
        {firebaseEnabled && (
          <Suspense fallback={null}>
            <InviteToasts />
            {segnala && <ReportButton />}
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
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-neon-blue/30 border-t-neon-pink" aria-label="Caricamento" />
    </div>
  )
}

function NotFound() {
  return (
    <div className="relative z-10 flex min-h-dvh flex-col items-center justify-center gap-4 text-center">
      <p className="font-display text-7xl neon-text">404</p>
      <p className="text-muted">Questo tavolo è stato neglettato.</p>
      <Link to="/" className="neon-btn rounded-xl px-5 py-2.5 font-display">Torna alla Bisca</Link>
    </div>
  )
}
