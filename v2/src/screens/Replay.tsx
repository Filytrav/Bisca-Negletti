import clsx from 'clsx'
import { GraduationCap, Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { canCoach as siRivede } from '../core/coachGames'
import { acceso } from '../core/vetrina'
import { loadReplays, useReplayRun, type Replay } from '../core/replays'
import { GameView } from '../play/GameView'
import type { MatchConfig } from '../play/useMatch'
import { Avatar } from '../ui/Avatar'
import { Screen } from '../ui/Screen'
import { Vuoto } from '../ui/Vuoto'

const canCoach = (r: Parameters<typeof siRivede>[0]) => acceso('allenatore') && siRivede(r)
const when = (t: number) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Elenco delle ultime partite da rivedere. */
export default function ReplayList() {
  const list = useMemo(loadReplays, [])
  return (
    <Screen title="Replay" back="/profilo?scheda=statistiche">
      {list.length > 0 && <p className="-mt-4 mb-5 text-muted">{list.length === 1 ? 'L’ultima partita finita' : `Le ultime ${list.length} partite finite`} su questo dispositivo: rivedile mossa per mossa.{list.some(canCoach) && <> Con <GraduationCap size={15} className="inline text-oro" aria-label="il cappello" /> l’allenatore ti dice dove potevi fare meglio.</>}</p>}
      {!list.length && <Vuoto chi="zio" tasto="Gioca" a="/?giochi">Ancora niente. Gioca una partita e la ritrovi qui, da rivedere mossa per mossa.</Vuoto>}
      <div className="space-y-2">
        {list.map((r, i) => (
          <ReplayRow key={r.id} r={r} index={i} />
        ))}
      </div>
    </Screen>
  )
}

export function ReplayRow({ r, index = 0 }: { r: Replay; index?: number }) {
  const won = r.winners.length === 1 && r.winners[0] === teamOfSeat(r, r.mySeat)
  const draw = r.winners.length !== 1
  return (
    <motion.div className="flex items-stretch gap-2" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.03 }}>
      <Link to={`/replay/${encodeURIComponent(r.id)}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-white/10 bg-fondo-900/60 p-2.5 transition hover:border-mio/60">
        <img src={coverUrl(r.game)} alt="" className="h-10 w-14 rounded-lg object-cover" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {GAME_NAMES[r.game].classic} <span className="font-normal text-muted">· {r.seats.filter((_, i) => i !== r.mySeat).map((s) => s.name).join(', ')}</span>
          </p>
          <p className="text-[11px] text-muted">
            {when(r.at)} · {r.moves.length} mosse{r.online ? ' · online' : ''}
          </p>
        </div>
        <span className={clsx('shrink-0 rounded-full px-2 py-0.5 font-cifre text-[11px]', draw ? 'bg-white/10 text-muted' : won ? 'bg-mio/15 text-mio' : 'bg-suo/15 text-suo')}>{draw ? 'Pari' : won ? 'Vinta' : 'Persa'}</span>
        <Play size={18} className={clsx('shrink-0 text-mio', canCoach(r) && 'max-sm:hidden')} />
      </Link>
      {canCoach(r) && (
        <Link to={`/allenatore/${encodeURIComponent(r.id)}`} aria-label={`Allenatore: ${GAME_NAMES[r.game].classic}, ${when(r.at)}`} title="Allenatore" className="flex w-11 shrink-0 items-center justify-center rounded-2xl border border-oro/40 bg-fondo-900/60 text-oro transition hover:border-oro">
          <GraduationCap size={20} />
        </Link>
      )}
    </motion.div>
  )
}

/** a 4 si gioca a coppie (posti 0-2 e 1-3) nei giochi di squadra; i punteggi sono per squadra */
function teamOfSeat(r: Replay, seat: number) {
  return r.scores.length < r.seats.length ? seat % r.scores.length : seat
}

const SPEEDS = [0.5, 1, 2, 4] as const

/** Il replay: il tavolo rigioca le mosse; sotto i comandi play/pausa, avanti, ricomincia, velocità. */
export function ReplayPlayer() {
  const { id } = useParams()
  const navigate = useNavigate()
  // una partita segnalata non è tra le mie: arriva da dietro al bancone insieme al tocco
  const data = (useLocation().state as { replay?: Replay } | null)?.replay
  const r = useMemo(() => data ?? loadReplays().find((x) => x.id === decodeURIComponent(id ?? '')), [id, data])
  const [fed, setFed] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1)
  const [run, setRun] = useState(0)
  const { busy, applied } = useReplayRun()

  useEffect(() => {
    useReplayRun.setState({ active: true, busy: false, applied: 0 })
    return () => useReplayRun.setState({ active: false, busy: false, applied: 0 })
  }, [])

  // una mossa alla volta: quando il tavolo è fermo e la mossa precedente è stata giocata, dopo una pausa
  useEffect(() => {
    if (!r || !playing || busy || fed >= r.moves.length || applied < fed) return
    const t = setTimeout(() => setFed((f) => f + 1), (fed === 0 ? 900 : 650) / speed)
    return () => clearTimeout(t)
  }, [r, playing, busy, fed, applied, speed])

  const cfg: MatchConfig | null = useMemo(
    () =>
      r ? {
        game: r.game,
        seed: r.seed,
        // niente orologio della Dama nel replay: le pause non devono far scadere il tempo
        opts: { ...r.opts, clock: 0 },
        mode: 'replay',
        mySeat: r.mySeat,
        seats: r.seats.map((s) => ({ name: s.name, avatar: s.avatar, kind: 'remote' as const })),
      } : null,
    [r],
  )
  const moves = useMemo(() => r?.moves.slice(0, fed) ?? [], [r, fed])

  if (!r || !cfg) {
    return (
      <Screen title="Replay" back="/replay">
        <p className="text-muted">Replay non trovato.</p>
      </Screen>
    )
  }

  const restart = () => {
    setFed(0)
    setRun((x) => x + 1)
    useReplayRun.setState({ busy: false, applied: 0 })
    setPlaying(true)
  }
  const done = fed >= r.moves.length && applied >= r.moves.length

  return (
    <>
      <GameView key={run} cfg={cfg} remoteMoves={moves} />
      {/* comandi del replay */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[46] flex justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <motion.div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-mio/50 bg-fondo-950/92 px-2 py-1.5 shadow-[0_6px_16px_rgb(0_0_0/0.45)]" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
          <span className="flex items-center gap-1.5 pl-2 pr-1 font-cifre text-[11px] uppercase tracking-widest text-suo">
            <span className="h-2 w-2 animate-pulse rounded-full bg-suo" /> Replay
          </span>
          <button onClick={restart} aria-label="Ricomincia" className="rounded-full p-2 text-muted hover:text-text">
            <RotateCcw size={18} />
          </button>
          <button onClick={() => (done ? restart() : setPlaying((p) => !p))} aria-label={playing && !done ? 'Pausa' : 'Riproduci'} className="rounded-full bg-mio/15 p-2 text-mio">
            {playing && !done ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <button onClick={() => !busy && fed < r.moves.length && applied >= fed && setFed((f) => f + 1)} disabled={fed >= r.moves.length} aria-label="Mossa successiva" className="rounded-full p-2 text-muted hover:text-text disabled:opacity-30">
            <SkipForward size={18} />
          </button>
          <button onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} aria-label="Velocità" className="min-w-[3rem] rounded-full px-2 py-1 font-cifre text-xs text-oro">
            {speed}×
          </button>
          <span className="tabular px-1 font-cifre text-[11px] text-muted">
            {Math.min(applied, r.moves.length)}/{r.moves.length}
          </span>
          <button onClick={() => navigate(-1)} aria-label="Esci dal replay" className="rounded-full p-2 text-muted hover:text-text">
            <X size={18} />
          </button>
        </motion.div>
      </div>
      {done && (
        <motion.div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-[46] flex justify-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
          <div className="rounded-3xl border border-oro/60 bg-fondo-950/90 px-6 py-4 text-center">
            <p className="font-cifre text-[11px] uppercase tracking-widest text-oro">Fine replay</p>
            <div className="mt-2 flex items-center justify-center gap-4">
              {r.scores.map((sc, i) => (
                <div key={i} className="flex flex-col items-center">
                  <Avatar name={r.seats[i]?.name ?? ''} avatar={r.seats[i]?.avatar} size={36} />
                  <span className={clsx('font-display text-2xl', r.winners.includes(i) ? 'text-oro' : 'text-muted')}>{sc}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </>
  )
}
