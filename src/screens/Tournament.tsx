import { setMusicScene } from '../core/music'
import { CoinToss } from '../play/CoinToss'
import clsx from 'clsx'
import { staleOrMessage } from '../core/lazy'
import { Bot, Globe, Minus, Plus, Shuffle, SlidersHorizontal, Smartphone, Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { BOTS, GAME_NAMES, type BotLevel } from '../core/brand'
import type { GameResult } from '../core/engine'
import { randomSeed } from '../core/rng'
import { useSettings } from '../core/settings'
import { coverUrl } from '../core/art'
import { useTourCtx } from '../play/common'
import { BONUS_TEXT, buildSequence, presetFits, PRESETS, toResult, TOUR_GAMES, TOUR_OPTS, TOUR_SIZES, tourGamesFor, type TourCounts, type TourGame, type TourMatch, type TourResult } from '../core/tournament'
import { describeOpts, OPTION_FIELDS } from '../core/gameOptions'
import { Seg } from './GameSetup'
import { DEFAULT_PRIZE, PrizeEditor, type Prize } from './PrizeEditor'
import { firebaseEnabled } from '../online/config'
import { GameView } from '../play/GameView'
import { MatchSplash, TournamentBoard, type TourPlayer } from '../play/TournamentBoard'
import type { MatchConfig, Seat } from '../play/useMatch'
import { Avatar, avatarId, useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { PrizeBox } from '../ui/PrizeBox'
import { Panel, Screen } from '../ui/Screen'

type Mode = 'bot' | 'online' | 'local'

export interface LocalTour {
  /** nome scelto per il torneo */
  name?: string
  /** coppa personalizzata */
  prize?: Prize
  seq: TourMatch[]
  seats: Seat[]
  mode: 'bot' | 'local'
  seed: number
}

const MAX_MATCHES = 9

export default function TournamentSetup() {
  const navigate = useNavigate()
  const nickname = useSettings((s) => s.nickname) || 'Ospite'
  const myAvatar = useMyAvatar()
  const [counts, setCounts] = useState<TourCounts>(PRESETS[0].counts)
  const [shuffled, setShuffled] = useState(false)
  const [name, setName] = useState('')
  const [prize, setPrize] = useState<Prize>(DEFAULT_PRIZE)
  /** regole scelte per ogni gioco (partono da quelle da torneo) */
  const [gameOpts, setGameOpts] = useState<Partial<Record<TourGame, Record<string, unknown>>>>({})
  const tourName = name.trim() || 'Torneo dei Negletti'
  const [mode, setMode] = useState<Mode>('bot')
  /** quanti giocatori (2–4) */
  const [players, setPlayers] = useState(2)
  const changePlayers = (n: number) => {
    setPlayers(n)
    // via i giochi che non si fanno in n; se non resta niente, la prima scaletta pronta che va bene
    setCounts((c) => {
      const ok = tourGamesFor(n)
      const next = Object.fromEntries(TOUR_GAMES.map((g) => [g, ok.includes(g) ? c[g] : 0])) as TourCounts
      return TOUR_GAMES.some((g) => next[g]) ? next : (PRESETS.find((p) => presetFits(p, n))?.counts ?? next)
    })
  }
  const [level, setLevel] = useState<BotLevel>('medio')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const total = TOUR_GAMES.reduce((t, g) => t + counts[g], 0)

  const start = async () => {
    setError(null)
    const seed = randomSeed()
    const seq = buildSequence(counts, shuffled, seed, gameOpts)
    if (mode === 'online') {
      setBusy(true)
      try {
        const { createRoom } = await import('../online/rooms')
        const code = await createRoom(seq[0].game, players, nickname, seq[0].opts, myAvatar, { tour: { name: tourName, prize, seq, idx: 0, phase: 'board', results: {} } })
        navigate(`/stanza/${code}`)
      } catch (e) {
        setError(staleOrMessage(e))
      } finally {
        setBusy(false)
      }
      return
    }
    const seats: Seat[] = Array.from({ length: players }, (_, i): Seat =>
      i === 0
        ? { name: nickname, kind: 'human', avatar: myAvatar }
        : mode === 'bot'
          ? { name: players > 2 ? `${BOTS[level].name} ${i}` : BOTS[level].name, kind: 'bot', level, avatar: `bot-${level}` }
          : { name: `Giocatore ${i + 1}`, kind: 'human', avatar: avatarId(4 + i) },
    )
    const tour: LocalTour = { name: tourName, prize, seq, seats, mode, seed }
    navigate('/torneo/gioco', { state: tour })
  }

  const modes: { id: Mode; icon: React.ReactNode; title: string; disabled?: boolean }[] = [
    { id: 'bot', icon: <Bot size={20} />, title: players > 2 ? 'Contro i bot' : 'Contro un bot' },
    { id: 'online', icon: <Globe size={20} />, title: 'Online', disabled: !firebaseEnabled },
    { id: 'local', icon: <Smartphone size={20} />, title: 'Passa il telefono' },
  ]

  return (
    <Screen title="Torneo" back="/">
      <p className="-mt-4 mb-6 text-muted">Una sfida su più giochi, da 2 a 4 giocatori. Chi fa più punti torneo diventa il Re della Bisca.</p>

      <div className="mb-6">
        <span className="mb-2 block font-tech text-[11px] uppercase tracking-widest text-muted">Giocatori</span>
        <Seg options={TOUR_SIZES.map((n): [number, string] => [n, `${n}`])} value={players} onChange={(v) => changePlayers(Number(v))} />
        {players > 2 && <p className="mt-2 text-xs text-muted">{players === 4 ? 'In quattro Briscola, Scopa e Tressette si giocano a coppie (tu col giocatore di fronte): i compagni prendono gli stessi punti. ' : ''}Dama, Forza 4 e Battaglia navale restano solo per il torneo a due.</p>}
      </div>

      <label className="mb-6 block">
        <span className="mb-2 block font-tech text-[11px] uppercase tracking-widest text-muted">Nome del torneo</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Torneo dei Negletti" className="h-12 w-full rounded-xl border border-neon-blue/50 bg-night-950/70 px-4 text-base text-text placeholder:text-muted/50 focus:border-neon-cyan focus:outline-none" />
      </label>

      <ScalettaEditor players={players} counts={counts} setCounts={setCounts} gameOpts={gameOpts} setGameOpts={setGameOpts} shuffled={shuffled} setShuffled={setShuffled} />

      <Panel className="mt-6">
        <h2 className="mb-3 font-tech text-[11px] uppercase tracking-widest text-muted">La coppa in palio</h2>
        <PrizeEditor value={prize} onChange={setPrize} />
        <PrizeBox quick className="mt-5" prize={prize} />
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
        {mode === 'online' && <p className="mt-3 text-sm text-muted">Crei una stanza: {players > 2 ? 'gli amici entrano' : 'l’amico entra'} con il codice, oppure ci metti {players > 2 ? 'dei bot' : 'un bot'}.</p>}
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
  const n = tour?.seats.length ?? 2
  useEffect(() => {
    setMusicScene('torneo')
    return () => setMusicScene('menu')
  }, [])
  /** partita in corso (indice nella scaletta); null = tabellone */
  const [playing, setPlaying] = useState<number | null>(null)
  /** lancio della moneta a inizio torneo: chi vince inizia la prima partita, poi si alterna */
  const [first, setFirst] = useState<number | null>(null)
  // il riepilogo di fine partita sa di essere in un torneo (e se è l'ultima)
  useEffect(() => {
    useTourCtx.setState({ active: playing !== null, last: playing !== null && !!tour && playing === tour.seq.length - 1 })
    return () => useTourCtx.setState({ active: false, last: false })
  }, [playing, tour])
  if (!tour) return <Navigate to="/torneo" replace />

  const players: TourPlayer[] = tour.seats.map((s) => ({ name: s.name, avatar: s.avatar, bot: s.kind === 'bot' }))

  if (playing === null) {
    return (
      <TournamentBoard
        name={tour.name}
        prize={tour.prize}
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
  // in due si alterna chi ha vinto la moneta; in più si gira il tavolo una partita alla volta
  const opts = n > 2 ? { ...match.opts, first: idx % n } : first === null ? match.opts : { ...match.opts, first: (first + idx) % 2 }
  const cfg: MatchConfig = { game: match.game, seats: tour.seats, seed: tour.seed + (idx + 1) * 1009, opts, mode: tour.mode, mySeat: 0 }
  return (
    <>
    <MatchSplash key={`s-${tour.seed}-${idx}`} index={idx} total={tour.seq.length} game={match.game} />
    <GameView
      key={`${tour.seed}-${idx}`}
      cfg={cfg}
      onOver={(r: GameResult) => setResults((prev) => (prev.length === idx ? [...prev, toResult(match.game, r, n)] : prev))}
      nextLabel="Tabellone"
      onRematch={() => setPlaying(null)}
    />
    </>
  )
}

/** Scaletta del torneo: preset, quante partite per gioco e regole di ciascun gioco. La usano tornei ed eventi. */
export function ScalettaEditor({ players = 2, counts, setCounts, gameOpts, setGameOpts, shuffled, setShuffled }: {
  /** giocatori del torneo: in più di due si vedono solo i giochi che si fanno tutti insieme */
  players?: number
  counts: TourCounts
  setCounts: React.Dispatch<React.SetStateAction<TourCounts>>
  gameOpts: Partial<Record<TourGame, Record<string, unknown>>>
  setGameOpts: React.Dispatch<React.SetStateAction<Partial<Record<TourGame, Record<string, unknown>>>>>
  shuffled: boolean
  setShuffled: React.Dispatch<React.SetStateAction<boolean>>
}) {
  const [openOpts, setOpenOpts] = useState<TourGame | null>(null)
  const optsOf = (g: TourGame) => ({ ...TOUR_OPTS[g], ...(gameOpts[g] ?? {}) })
  const total = TOUR_GAMES.reduce((t, g) => t + counts[g], 0)
  const presets = PRESETS.filter((p) => presetFits(p, players))
  const preset = presets.find((p) => TOUR_GAMES.every((g) => p.counts[g] === counts[g]))?.id
  const games = tourGamesFor(players)
  const change = (g: keyof TourCounts, d: number) =>
    setCounts((c) => {
      const v = Math.max(0, Math.min(3, c[g] + d))
      const next = { ...c, [g]: v }
      return TOUR_GAMES.reduce((t, k) => t + next[k], 0) > MAX_MATCHES ? c : next
    })
  return (
    <>
      <h2 className="mb-3 font-tech text-[11px] uppercase tracking-widest text-muted">Scaletta pronta</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {presets.map((p, i) => (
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
          {games.map((g) => (
            <li key={g} className="py-2.5">
              <div className="flex items-center gap-3">
              <img src={coverUrl(g)} alt="" loading="lazy" className="h-9 w-12 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{GAME_NAMES[g].classic}</p>
                <p className="flex items-center gap-1 text-[11px] text-muted">
                  <Zap size={10} className="text-neon-gold" /> {BONUS_TEXT[g]}
                </p>
                {describeOpts(g, optsOf(g)) && <p className="text-[11px] text-neon-cyan">{describeOpts(g, optsOf(g))}</p>}
              </div>
              {OPTION_FIELDS[g].length > 0 && (
                <button onClick={() => setOpenOpts((o) => (o === g ? null : g))} aria-label={`Regole ${GAME_NAMES[g].classic}`} aria-expanded={openOpts === g} className={clsx('rounded-full border p-1.5 transition', openOpts === g ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan' : 'border-white/15 text-muted')}>
                  <SlidersHorizontal size={14} />
                </button>
              )}
              <div className="flex items-center gap-2">
                <button onClick={() => change(g, -1)} disabled={!counts[g]} aria-label={`Meno ${GAME_NAMES[g].classic}`} className="rounded-full border border-neon-blue/50 p-1.5 text-neon-cyan disabled:opacity-30">
                  <Minus size={14} />
                </button>
                <span className="w-5 text-center font-display text-lg tabular">{counts[g]}</span>
                <button onClick={() => change(g, 1)} disabled={counts[g] >= 3 || total >= MAX_MATCHES} aria-label={`Più ${GAME_NAMES[g].classic}`} className="rounded-full border border-neon-pink/50 p-1.5 text-neon-pink disabled:opacity-30">
                  <Plus size={14} />
                </button>
              </div>
              </div>
              {openOpts === g && (
                <motion.div className="mt-3 flex flex-wrap gap-x-6 gap-y-3 rounded-2xl bg-night-950/50 p-3" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
                  {OPTION_FIELDS[g].map((f) => (
                    <div key={f.key}>
                      <p className="mb-1.5 font-tech text-[10px] uppercase tracking-widest text-muted">{f.label}</p>
                      <Seg options={f.choices} value={optsOf(g)[f.key] as string | number} onChange={(v) => setGameOpts((o) => ({ ...o, [g]: { ...(o[g] ?? {}), [f.key]: v } }))} />
                    </div>
                  ))}
                </motion.div>
              )}
            </li>
          ))}
        </ul>
        <button onClick={() => setShuffled((v) => !v)} aria-pressed={shuffled} className={clsx('mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition', shuffled ? 'border-neon-pink bg-neon-pink/10 text-neon-pink' : 'border-white/15 text-muted')}>
          <Shuffle size={16} /> Ordine a sorpresa
        </button>
      </Panel>
    </>
  )
}
