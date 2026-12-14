import { setMusicScene } from '../core/music'
import { CoinToss } from '../play/CoinToss'
import clsx from 'clsx'
import { Bot, Globe, Minus, Plus, Shuffle, Smartphone, Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { BOTS, GAME_NAMES, type BotLevel } from '../core/brand'
import type { GameResult } from '../core/engine'
import { randomSeed } from '../core/rng'
import { useSettings } from '../core/settings'
import { BONUS_TEXT, buildSequence, PRESETS, toResult, TOUR_GAMES, type TourCounts, type TourMatch, type TourResult } from '../core/tournament'
import { firebaseEnabled } from '../online/config'
import { GameView } from '../play/GameView'
import { MatchSplash, TournamentBoard, type TourPlayer } from '../play/TournamentBoard'
import type { MatchConfig, Seat } from '../play/useMatch'
import { Avatar, avatarId } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { Panel, Screen } from '../ui/Screen'

type Mode = 'bot' | 'online' | 'local'

export interface LocalTour {
  seq: TourMatch[]
  seats: Seat[]
  mode: 'bot' | 'local'
  seed: number
}

const MAX_MATCHES = 9

export default function TournamentSetup() {
  const navigate = useNavigate()
  const nickname = useSettings((s) => s.nickname) || 'Ospite'
  const myAvatar = avatarId(useSettings((s) => s.avatar))
  const [counts, setCounts] = useState<TourCounts>(PRESETS[0].counts)
  const [shuffled, setShuffled] = useState(false)
  const [mode, setMode] = useState<Mode>('bot')
  const [level, setLevel] = useState<BotLevel>('medio')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const total = TOUR_GAMES.reduce((t, g) => t + counts[g], 0)
  const preset = PRESETS.find((p) => TOUR_GAMES.every((g) => p.counts[g] === counts[g]))?.id

  const change = (g: keyof TourCounts, d: number) =>
    setCounts((c) => {
      const v = Math.max(0, Math.min(3, c[g] + d))
      const next = { ...c, [g]: v }
      return TOUR_GAMES.reduce((t, k) => t + next[k], 0) > MAX_MATCHES ? c : next
    })

  const start = async () => {
    setError(null)
    const seed = randomSeed()
    const seq = buildSequence(counts, shuffled, seed)
    if (mode === 'online') {
      setBusy(true)
      try {
        const { createRoom } = await import('../online/rooms')
        const code = await createRoom(seq[0].game, 2, nickname, seq[0].opts, myAvatar, { tour: { seq, idx: 0, phase: 'board', results: {} } })
        navigate(`/stanza/${code}`)
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setBusy(false)
      }
      return
    }
    const seats: Seat[] =
      mode === 'bot'
        ? [{ name: nickname, kind: 'human', avatar: myAvatar }, { name: BOTS[level].name, kind: 'bot', level, avatar: `bot-${level}` }]
        : [{ name: nickname, kind: 'human', avatar: myAvatar }, { name: 'Giocatore 2', kind: 'human', avatar: avatarId(5) }]
    const tour: LocalTour = { seq, seats, mode, seed }
    navigate('/torneo/gioco', { state: tour })
  }

  const modes: { id: Mode; icon: React.ReactNode; title: string; disabled?: boolean }[] = [
    { id: 'bot', icon: <Bot size={20} />, title: 'Contro un bot' },
    { id: 'online', icon: <Globe size={20} />, title: 'Online', disabled: !firebaseEnabled },
    { id: 'local', icon: <Smartphone size={20} />, title: 'Passa il telefono' },
  ]

  return (
    <Screen title="Torneo" back="/">
      <p className="-mt-4 mb-6 text-muted">Una sfida uno contro uno su più giochi. Chi fa più punti torneo diventa il Re della Bisca.</p>

      <h2 className="mb-3 font-tech text-[11px] uppercase tracking-widest text-muted">Scaletta pronta</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {PRESETS.map((p, i) => (
          <motion.button
            key={p.id}
            onClick={() => setCounts(p.counts)}
            aria-pressed={preset === p.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={clsx('neon-panel rounded-2xl p-4 text-left transition', preset === p.id && 'neon-panel-pink shadow-[0_0_24px_rgb(255_43_214/0.4)]')}
          >
            <p className="font-display text-lg">{p.name}</p>
            <p className="text-sm text-muted">{p.text}</p>
          </motion.button>
        ))}
      </div>

      <Panel className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-tech text-[11px] uppercase tracking-widest text-muted">La tua scaletta</h2>
          <span className="font-tech text-xs text-neon-cyan">{total} partite</span>
        </div>
        <ul className="divide-y divide-white/10">
          {TOUR_GAMES.map((g) => (
            <li key={g} className="flex items-center gap-3 py-2.5">
              {g === 'dama' || g === 'forza4' || g === 'othello' || g === 'navale' ? (
                <span className={g === 'dama' ? 'mx-1 h-6 w-6 rounded-full border-2 border-neon-cyan shadow-[0_0_8px_#3ff0ff]' : g === 'forza4' ? 'mx-1 h-6 w-6 rounded-full bg-neon-pink shadow-[0_0_8px_#ff2bd6]' : g === 'othello' ? 'mx-1 h-6 w-6 rounded-full border-2 border-[#2de6b5] bg-[#0f3b33]' : 'mx-1 h-6 w-6 rounded-md border-2 border-neon-blue bg-[#0e3a66]'} />
              ) : (
                <CardView card={g === 'briscola' ? 'B1' : g === 'scopa' ? 'D7' : g === 'rubamazzo' ? 'S5' : 'C3'} width={26} />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{GAME_NAMES[g].classic}</p>
                <p className="flex items-center gap-1 text-[11px] text-muted">
                  <Zap size={10} className="text-neon-gold" /> {BONUS_TEXT[g]}
                  {g === 'scopa' && ' · a 11'}
                  {g === 'tressette' && ' · a 11'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => change(g, -1)} disabled={!counts[g]} aria-label={`Meno ${GAME_NAMES[g].classic}`} className="rounded-full border border-neon-blue/50 p-1.5 text-neon-cyan disabled:opacity-30">
                  <Minus size={14} />
                </button>
                <span className="w-5 text-center font-display text-lg tabular">{counts[g]}</span>
                <button onClick={() => change(g, 1)} disabled={counts[g] >= 3 || total >= MAX_MATCHES} aria-label={`Più ${GAME_NAMES[g].classic}`} className="rounded-full border border-neon-pink/50 p-1.5 text-neon-pink disabled:opacity-30">
                  <Plus size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <button onClick={() => setShuffled((v) => !v)} aria-pressed={shuffled} className={clsx('mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition', shuffled ? 'border-neon-pink bg-neon-pink/10 text-neon-pink' : 'border-white/15 text-muted')}>
          <Shuffle size={16} /> Ordine a sorpresa
        </button>
      </Panel>

      <Panel className="mt-6">
        <h2 className="mb-3 font-tech text-[11px] uppercase tracking-widest text-muted">Avversario</h2>
        <div className="flex flex-wrap gap-2">
          {modes.map((m) => (
            <button
              key={m.id}
              disabled={m.disabled}
              onClick={() => setMode(m.id)}
              aria-pressed={mode === m.id}
              className={clsx('flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition disabled:opacity-40', mode === m.id ? 'border-neon-pink bg-neon-pink/10 text-text shadow-[var(--shadow-neon-pink)]' : 'border-white/15 text-muted')}
            >
              {m.icon} {m.title}
            </button>
          ))}
        </div>
        {mode === 'bot' && (
          <div className="mt-4 flex flex-wrap gap-2">
            {(Object.keys(BOTS) as BotLevel[]).map((l) => (
              <button
                key={l}
                onClick={() => setLevel(l)}
                aria-pressed={level === l}
                className={clsx('flex items-center gap-2 rounded-2xl border px-3 py-2 text-left transition', level === l ? 'border-neon-pink bg-neon-pink/10' : 'border-white/15 bg-night-950/40')}
              >
                <Avatar name={BOTS[l].name} avatar={`bot-${l}`} size={30} bot />
                <span className="text-sm font-semibold">{BOTS[l].name}</span>
              </button>
            ))}
          </div>
        )}
        {mode === 'online' && <p className="mt-3 text-sm text-muted">Crei una stanza: l’amico entra con il codice, oppure ci metti un bot.</p>}
        {error && <p className="mt-3 text-sm text-neon-pink">{error}</p>}
        <div className="mt-6 flex justify-end">
          <Button size="lg" onClick={start} disabled={busy || total < 2}>
            {total < 2 ? 'Almeno 2 partite' : mode === 'online' ? (busy ? 'Creo la stanza…' : 'Crea stanza') : 'Inizia il torneo'}
          </Button>
        </div>
      </Panel>
      <p className="mt-4 text-center text-xs text-muted">Vittoria 3 punti, pareggio 1, sconfitta 0. Vittoria schiacciante +1. A pari punti contano le partite vinte, poi chi ha vinto l’ultima.</p>
    </Screen>
  )
}

/** Torneo contro un bot o passando il telefono: tabellone tra una partita e l'altra. */
export function TournamentPlay() {
  const location = useLocation()
  const initial = location.state as LocalTour | null
  const [tour, setTour] = useState(initial)
  const [results, setResults] = useState<TourResult[]>([])
  useEffect(() => {
    setMusicScene('torneo')
    return () => setMusicScene('menu')
  }, [])
  /** partita in corso (indice nella scaletta); null = tabellone */
  const [playing, setPlaying] = useState<number | null>(null)
  /** lancio della moneta a inizio torneo: chi vince inizia la prima partita, poi si alterna */
  const [first, setFirst] = useState<number | null>(null)
  if (!tour) return <Navigate to="/torneo" replace />

  const players: TourPlayer[] = tour.seats.map((s) => ({ name: s.name, avatar: s.avatar, bot: s.kind === 'bot' }))

  if (playing === null) {
    return (
      <TournamentBoard
        seq={tour.seq}
        results={results}
        players={players}
        viewer={0}
        onNext={() => setPlaying(results.length)}
        onRestart={() => {
          const seed = randomSeed()
          const counts = Object.fromEntries(TOUR_GAMES.map((g) => [g, tour.seq.filter((m) => m.game === g).length])) as TourCounts
          const wasShuffled = tour.seq.map((m) => m.game).join() !== buildSequence(counts, false, 0).map((m) => m.game).join()
          setTour({ ...tour, seed, seq: buildSequence(counts, wasShuffled, seed) })
          setResults([])
          setFirst(null)
        }}
      />
    )
  }

  const idx = playing
  const match = tour.seq[idx]
  if (first === null && tour.seats.length === 2) {
    return (
      <CoinToss
        cfg={{ game: match.game, seats: tour.seats, seed: tour.seed, mode: tour.mode, mySeat: 0 }}
        subtitle="Chi vince inizia la prima partita, poi si alterna"
        onDone={setFirst}
      />
    )
  }
  const opts = first === null ? match.opts : { ...match.opts, first: (first + idx) % 2 }
  const cfg: MatchConfig = { game: match.game, seats: tour.seats, seed: tour.seed + (idx + 1) * 1009, opts, mode: tour.mode, mySeat: 0 }
  return (
    <>
    <MatchSplash key={`s-${tour.seed}-${idx}`} index={idx} total={tour.seq.length} game={match.game} />
    <GameView
      key={`${tour.seed}-${idx}`}
      cfg={cfg}
      onOver={(r: GameResult) => setResults((prev) => (prev.length === idx ? [...prev, toResult(match.game, r)] : prev))}
      nextLabel="Tabellone"
      onRematch={() => setPlaying(null)}
    />
    </>
  )
}
