import { setMusicScene } from '../core/music'
import { CoinToss } from '../play/CoinToss'
import clsx from 'clsx'
import { staleOrMessage } from '../core/lazy'
import { Bot, Globe, Minus, Plus, Shuffle, SlidersHorizontal, Smartphone, Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { BRAND, BOTS, GAME_NAMES, type BotLevel } from '../core/brand'
import type { GameResult } from '../core/engine'
import { randomSeed } from '../core/rng'
import { useSettings } from '../core/settings'
import { coverUrl } from '../core/art'
import { useTourCtx } from '../play/common'
import { BONUS_TEXT, buildSequence, gameOfKey, isPowerKey, optsOfKey, presetFits, PRESETS, rematchSequence, toResult, TOUR_KEYS, TOUR_SIZES, totalMatches, tourGamesFor, type TourCounts, type TourKey, type TourMatch, type TourOpts, type TourResult } from '../core/tournament'
import { describeOpts, OPTION_FIELDS } from '../core/gameOptions'
import { Seg } from '../ui/Controlli'
import { DEFAULT_PRIZE, PrizeEditor, type Prize } from './PrizeEditor'
import { firebaseEnabled } from '../online/config'
import { PicksCard } from '../play/PowerPicker'
import { MoodPicker } from '../play/MoodPicker'
import { ALL_MOODS, compagnia, moodName, type MoodChoice } from '../core/moods'
import { GameView } from '../play/GameView'
import { MatchSplash, TournamentBoard, type TourPlayer } from '../play/TournamentBoard'
import type { MatchConfig, Seat } from '../play/useMatch'
import { Avatar, avatarId, useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { PrizeBox } from '../ui/PrizeBox'
import { Panel, Screen, StickyBar, StickySpacer } from '../ui/Screen'
import { Modal } from '../ui/Modal'
import { NomiTavolo, nomeAlTavolo } from '../ui/NomiTavolo'
import { partitaColSeme } from '../core/savedGame'
import { buttaTorneo, salvaTorneo, torneoSospeso } from '../core/torneoSospeso'
import { RigaSospesa, useSospese } from './Sospese'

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
  const [gameOpts, setGameOpts] = useState<TourOpts>({})
  const tourName = name.trim() || `Torneo ${BRAND.dei}`
  const [mode, setMode] = useState<Mode>('bot')
  /** quanti giocatori (2–4) */
  const [players, setPlayers] = useState(2)
  const changePlayers = (n: number) => {
    setPlayers(n)
    // via i giochi che non si fanno in n; se non resta niente, la prima scaletta pronta che va bene
    setCounts((c) => {
      const ok = tourGamesFor(n)
      const next = Object.fromEntries(TOUR_KEYS.map((g) => [g, ok.includes(gameOfKey(g)) ? c[g] : 0])) as TourCounts
      return TOUR_KEYS.some((g) => next[g]) ? next : (PRESETS.find((p) => presetFits(p, n))?.counts ?? next)
    })
  }
  const [level, setLevel] = useState<BotLevel>('medio')
  const [mood, setMood] = useState<MoodChoice | undefined>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const total = totalMatches(counts)
  const sospeso = useSospese().lista.find((x) => x.chiave === 'torneo')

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
    const facce = compagnia(level, mood, players - 1, seed)
    const seats: Seat[] = Array.from({ length: players }, (_, i): Seat =>
      i === 0
        ? { name: nickname, kind: 'human', avatar: myAvatar }
        : mode === 'bot'
          ? { ...facce[i - 1], kind: 'bot', level, ...(mood ? { mood } : {}) }
          : { name: nomeAlTavolo(i), kind: 'human', avatar: avatarId(4 + i) },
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
      <p className="-mt-4 mb-6 text-muted">Una sfida su più giochi, da 2 a 4 giocatori. Chi fa più punti torneo diventa il Re {BRAND.delLocale}.</p>

      {sospeso && <div className="mb-6"><RigaSospesa s={sospeso} /></div>}

      <div className="mb-6">
        <span className="mb-2 block font-cifre text-[11px] uppercase tracking-widest text-muted">Giocatori</span>
        <Seg options={TOUR_SIZES.map((n): [number, string] => [n, `${n}`])} value={players} onChange={(v) => changePlayers(Number(v))} />
        {players > 2 && <p className="mt-2 text-xs text-muted">{players === 4 ? 'In quattro Briscola, Scopa e Tressette si giocano a coppie (tu col giocatore di fronte): i compagni prendono gli stessi punti. ' : ''}Dama, Forza 4 e Battaglia navale restano solo per il torneo a due.</p>}
      </div>

      <label className="mb-6 block">
        <span className="mb-2 block font-cifre text-[11px] uppercase tracking-widest text-muted">Nome del torneo</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={`Torneo ${BRAND.dei}`} className="h-12 w-full rounded-xl border border-filo/50 bg-fondo-950/70 px-4 text-base text-text placeholder:text-muted/50 focus:border-mio focus:outline-none" />
      </label>

      <ScalettaEditor players={players} counts={counts} setCounts={setCounts} gameOpts={gameOpts} setGameOpts={setGameOpts} shuffled={shuffled} setShuffled={setShuffled} />

      <Panel className="mt-6">
        <h2 className="mb-3 font-cifre text-[11px] uppercase tracking-widest text-muted">La coppa in palio</h2>
        <PrizeEditor value={prize} onChange={setPrize} />
        <PrizeBox quick className="mt-5" prize={prize} />
      </Panel>

      <Panel className="mt-6">
        <h2 className="mb-3 font-cifre text-[11px] uppercase tracking-widest text-muted">Avversario</h2>
        <div className="flex flex-wrap gap-2">
          {modes.map((m) => (
            <button
              key={m.id}
              disabled={m.disabled}
              onClick={() => setMode(m.id)}
              aria-pressed={mode === m.id}
              className={clsx('flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition disabled:opacity-40', mode === m.id ? 'border-oro bg-oro/10 text-text shadow-[var(--shadow-filo)]' : 'border-white/15 text-muted')}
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
                className={clsx('flex items-center gap-2 rounded-2xl border px-3 py-2 text-left transition', level === l ? 'border-oro bg-oro/10' : 'border-white/15 bg-fondo-950/40')}
              >
                <Avatar name={BOTS[l].name} avatar={`bot-${l}`} size={30} bot />
                <span className="text-sm font-semibold">{BOTS[l].name}</span>
              </button>
            ))}
          </div>
        )}
        {mode === 'bot' && (
          <div className="mt-4">
            <p className="mb-2 font-cifre text-[11px] uppercase tracking-widest text-muted">Carattere</p>
            <MoodPicker moods={ALL_MOODS} value={mood} onChange={setMood} />
          </div>
        )}
        {mode === 'local' && <div className="mt-4"><NomiTavolo n={players} /></div>}
        {mode === 'online' && <p className="mt-3 text-sm text-muted">Crei una stanza: {players > 2 ? 'gli amici entrano' : 'l’amico entra'} con il codice, oppure ci metti {players > 2 ? 'dei bot' : 'un bot'}.</p>}
        {error && <p className="mt-3 text-sm text-suo">{error}</p>}
      </Panel>
      <p className="mt-4 text-center text-xs text-muted">Vittoria 3 punti, pareggio 1, sconfitta 0. Vittoria schiacciante +1. A pari punti contano le partite vinte, poi chi ha vinto l’ultima.</p>
      <StickySpacer />
      <StickyBar
        summary={
          <>
            <span className="font-semibold text-text">{total} partite</span> · {players} giocatori
            <br />
            {mode === 'online' ? 'Online' : mode === 'local' ? 'Passa il telefono' : `Contro ${moodName(BOTS[level].name, mood)}`}
          </>
        }
      >
        <Button size="lg" onClick={start} disabled={busy || total < 2}>
          {total < 2 ? 'Almeno 2 partite' : mode === 'online' ? (busy ? 'Creo la stanza…' : 'Crea stanza') : 'Inizia il torneo'}
        </Button>
      </StickyBar>
    </Screen>
  )
}

/** Torneo contro un bot o passando il telefono: tabellone tra una partita e l'altra. */
export function TournamentPlay() {
  const location = useLocation()
  const initial = location.state as LocalTour | null
  // lasciato a metà, o pagina ricaricata: si riparte dal tabellone com'era
  const [ripreso] = useState(() => {
    const s = initial && torneoSospeso()
    return s && (s.radice === initial.seed || s.tour.seed === initial.seed) ? s : null
  })
  const [tour, setTour] = useState(ripreso?.tour ?? initial)
  const [results, setResults] = useState<TourResult[]>(ripreso?.results ?? [])
  const n = tour?.seats.length ?? 2
  useEffect(() => {
    setMusicScene('torneo')
    return () => setMusicScene('menu')
  }, [])
  /** partita in corso (indice nella scaletta); null = tabellone */
  const [playing, setPlaying] = useState<number | null>(null)
  /** lancio della moneta a inizio torneo: chi vince inizia la prima partita, poi si alterna */
  const [first, setFirst] = useState<number | null>(ripreso?.first ?? null)
  // il riepilogo di fine partita sa di essere in un torneo (e se è l'ultima)
  useEffect(() => {
    useTourCtx.setState({ active: playing !== null, last: playing !== null && !!tour && playing === tour.seq.length - 1 })
    return () => useTourCtx.setState({ active: false, last: false })
  }, [playing, tour])
  // si salva da quando comincia la prima partita, e si butta quando si è vista la premiazione
  useEffect(() => {
    if (!tour || !initial) return
    if (playing === null && results.length >= tour.seq.length) buttaTorneo()
    else if (playing !== null || results.length) salvaTorneo({ tour, results, first, radice: initial.seed })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour, results, first, playing])
  // la partita lasciata a metà continua dalla mossa dov'era
  const seme = tour && playing !== null ? tour.seed + (playing + 1) * 1009 : null
  const salvata = useMemo(() => (seme === null ? null : partitaColSeme(seme)), [seme])
  if (!tour) return <Navigate to="/torneo" replace />

  const players: TourPlayer[] = tour.seats.map((s) => ({ name: s.name, avatar: s.avatar, bot: s.kind === 'bot' }))

  if (playing === null) {
    const next = tour.seq[results.length]
    return (
      <TournamentBoard
        name={tour.name}
        prize={tour.prize}
        seq={tour.seq}
        results={results}
        players={players}
        viewer={0}
        onNext={() => setPlaying(results.length)}
        extra={next?.opts?.poteri ? <><PicksCard key={next.game} game={next.game} />{tour.mode === 'local' && <PicksCard key={`${next.game}2`} game={next.game} guest title="Poteri degli altri" />}</> : undefined}
        onRestart={() => {
          const seed = randomSeed()
          setTour({ ...tour, seed, seq: rematchSequence(tour.seq, seed) })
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
  const cfg: MatchConfig = salvata
    ? { ...salvata.cfg, resume: salvata.moves }
    : { game: match.game, seats: tour.seats, seed: tour.seed + (idx + 1) * 1009, opts, mode: tour.mode, mySeat: 0, saveable: true, torneo: true }
  return (
    <>
    <MatchSplash key={`s-${tour.seed}-${idx}`} index={idx} total={tour.seq.length} game={match.game} power={!!match.opts?.poteri} />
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
  gameOpts: TourOpts
  setGameOpts: React.Dispatch<React.SetStateAction<TourOpts>>
  shuffled: boolean
  setShuffled: React.Dispatch<React.SetStateAction<boolean>>
}) {
  const [openOpts, setOpenOpts] = useState<TourKey | null>(null)
  const optsOf = (k: TourKey) => optsOfKey(k, gameOpts)
  const total = totalMatches(counts)
  const presets = PRESETS.filter((p) => presetFits(p, players))
  const preset = presets.find((p) => TOUR_KEYS.every((g) => p.counts[g] === counts[g]))?.id
  const keys = TOUR_KEYS.filter((k) => tourGamesFor(players).includes(gameOfKey(k)))
  const change = (g: keyof TourCounts, d: number) =>
    setCounts((c) => {
      const v = Math.max(0, Math.min(3, c[g] + d))
      const next = { ...c, [g]: v }
      return totalMatches(next) > MAX_MATCHES ? c : next
    })
  return (
    <>
      <h2 className="mb-3 font-cifre text-[11px] uppercase tracking-widest text-muted">Scaletta pronta</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {presets.map((p, i) => (
          <motion.button
            key={p.id}
            onClick={() => setCounts(p.counts)}
            aria-pressed={preset === p.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={clsx('pannello rounded-2xl p-4 text-left transition', preset === p.id && 'scelto')}
          >
            <p className="font-display text-lg">{p.name}</p>
            <p className="text-sm text-muted">{p.text}</p>
          </motion.button>
        ))}
      </div>

      <Panel className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-cifre text-[11px] uppercase tracking-widest text-muted">La tua scaletta</h2>
          <span className="font-cifre text-xs text-mio">{total} partite</span>
        </div>
        <ul className="divide-y divide-white/10">
          {keys.map((g) => {
            const game = gameOfKey(g)
            const power = isPowerKey(g)
            const name = `${GAME_NAMES[game].classic}${power ? ' coi poteri' : ''}`
            // i poteri non sono più un'opzione: hanno la loro voce in scaletta
            const fields = OPTION_FIELDS[game].filter((f) => f.key !== 'poteri' && !(f.key === 'segnali' && (power || players !== 4)))
            const info = describeOpts(game, { ...optsOf(g), poteri: 0 })
            return (
            <li key={g} className="py-2.5">
              <div className="flex items-center gap-3">
              <img src={coverUrl(game)} alt="" loading="lazy" className="h-9 w-12 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className={clsx('font-semibold', power && 'text-oro')}>{power && '⚡ '}{GAME_NAMES[game].classic}</p>
                <p className="flex items-center gap-1 text-[11px] text-muted">
                  <Zap size={10} className="text-oro" /> {BONUS_TEXT[game]}
                </p>
                {info && <p className="text-[11px] text-mio">{info}</p>}
              </div>
              {fields.length > 0 && (
                <button onClick={() => setOpenOpts((o) => (o === g ? null : g))} aria-label={`Regole ${name}`} aria-expanded={openOpts === g} className={clsx('flex h-10 w-10 items-center justify-center rounded-full border transition', !counts[g] && 'max-sm:hidden', openOpts === g ? 'border-mio bg-mio/15 text-mio' : 'border-white/15 text-muted')}>
                  <SlidersHorizontal size={18} />
                </button>
              )}
              <div className="flex items-center gap-2">
                <button onClick={() => change(g, -1)} disabled={!counts[g]} aria-label={`Meno ${name}`} className="flex h-10 w-10 items-center justify-center rounded-full border border-filo/50 text-oro disabled:opacity-30 max-sm:disabled:hidden">
                  <Minus size={18} />
                </button>
                <span className={clsx('w-5 text-center font-display text-lg tabular', !counts[g] && 'max-sm:hidden')}>{counts[g]}</span>
                <button onClick={() => change(g, 1)} disabled={counts[g] >= 3 || total >= MAX_MATCHES} aria-label={`Più ${name}`} className="flex h-10 w-10 items-center justify-center rounded-full border border-filo/50 text-oro disabled:opacity-30">
                  <Plus size={18} />
                </button>
              </div>
              </div>
              <Modal open={openOpts === g} onClose={() => setOpenOpts(null)} title={`Regole: ${name}`} footer={<Button onClick={() => setOpenOpts(null)}>Fatto</Button>}>
                <div className="flex flex-col gap-4">
                  {fields.map((f) => (
                    <div key={f.key}>
                      <p className="mb-1.5 font-cifre text-[11px] uppercase tracking-widest text-muted">{f.label}</p>
                      <Seg options={f.choices} value={optsOf(g)[f.key] as string | number} onChange={(v) => setGameOpts((o) => ({ ...o, [g]: { ...(o[g] ?? {}), [f.key]: v } }))} />
                    </div>
                  ))}
                </div>
              </Modal>
            </li>
            )
          })}
        </ul>
        <button onClick={() => setShuffled((v) => !v)} aria-pressed={shuffled} className={clsx('mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition', shuffled ? 'border-oro bg-oro/10 text-oro' : 'border-white/15 text-muted')}>
          <Shuffle size={16} /> Ordine a sorpresa
        </button>
      </Panel>
    </>
  )
}
