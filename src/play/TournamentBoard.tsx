import clsx from 'clsx'
import { motion } from 'motion/react'
import { Check, Crown, Home, Minus, Play, RotateCcw, Trophy, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GAME_NAMES } from '../core/brand'
import { sfx, victoryConfetti, vibrate } from '../core/fx'
import { useStats, type Achievement } from '../core/stats'
import { matchPoints, standings, type TourMatch, type TourResult } from '../core/tournament'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { endUrl } from '../core/art'
import { CountUp, Medal } from './common'

export interface TourPlayer {
  name: string
  avatar?: string
  bot?: boolean
}

interface Props {
  seq: TourMatch[]
  results: (TourResult | null | undefined)[]
  players: TourPlayer[]
  /** posto di chi guarda (0 o 1) */
  viewer: number
  /** prossima partita: se manca, si aspetta l'host */
  onNext?: () => void
  onRestart?: () => void
}

const GAME_CARD = { briscola: 'B1', scopa: 'D7', tressette: 'C3' } as const

function GameIcon({ game }: { game: TourMatch['game'] }) {
  if (game === 'dama') return <span className="h-5 w-5 rounded-full border-2 border-neon-cyan shadow-[0_0_8px_#3ff0ff]" />
  return <CardView card={GAME_CARD[game]} width={22} />
}

/** Tabellone del torneo: classifica, partite giocate e prossima sfida. A fine torneo diventa il podio. */
export function TournamentBoard({ seq, results, players, viewer, onNext, onRestart }: Props) {
  const navigate = useNavigate()
  const st = standings(results)
  const played = results.filter(Boolean).length
  const done = played >= seq.length
  const next = done ? null : seq[played]
  const order = [viewer, 1 - viewer]

  return (
    <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="mb-5 flex items-center justify-between">
        <button onClick={() => navigate('/')} aria-label="Home" className="rounded-full border border-neon-blue/40 bg-night-900/60 p-2.5 text-neon-cyan">
          <Home size={18} />
        </button>
        <p className="font-tech text-[11px] uppercase tracking-widest text-muted">
          {done ? 'Torneo concluso' : `Partita ${played + 1} di ${seq.length}`}
        </p>
      </div>

      {done ? (
        <Podium players={players} st={st} viewer={viewer} />
      ) : (
        <>
          <motion.h1 className="text-center font-display text-3xl neon-text" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
            Torneo dei Negletti
          </motion.h1>
          <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            {order.map((seat, k) => (
              <motion.div
                key={seat}
                className={clsx('neon-panel flex flex-col items-center gap-2 rounded-3xl p-4', k === 1 && 'col-start-3', st.leader === seat && 'neon-panel-pink')}
                initial={{ opacity: 0, x: k ? 40 : -40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.1 }}
              >
                <div className="relative">
                  <Avatar name={players[seat].name} avatar={players[seat].avatar} size={60} bot={players[seat].bot} />
                  {st.leader === seat && played > 0 && <Crown size={22} className="absolute -top-4 left-1/2 -translate-x-1/2 text-neon-gold drop-shadow-[0_0_8px_#ffd166]" />}
                </div>
                <p className="max-w-full truncate text-sm font-semibold">{seat === viewer ? 'Tu' : players[seat].name}</p>
                <CountUp to={st.points[seat]} className={clsx('font-display text-4xl', seat === viewer ? 'text-neon-cyan' : 'text-neon-pink')} />
                <p className="text-[11px] text-muted">{st.wins[seat]} vinte</p>
              </motion.div>
            ))}
            <span className="col-start-2 row-start-1 font-display text-xl text-muted">VS</span>
          </div>
        </>
      )}

      {/* scaletta */}
      <ol className="mt-6 space-y-2">
        {seq.map((m, i) => {
          const r = results[i]
          const current = i === played
          return (
            <motion.li
              key={i}
              className={clsx('flex items-center gap-3 rounded-2xl border px-3 py-2.5', current ? 'border-neon-pink/70 bg-neon-pink/10 shadow-[0_0_18px_rgb(255_43_214/0.25)]' : 'border-white/10 bg-night-900/50')}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.05 }}
            >
              <span className="flex h-10 w-8 shrink-0 items-center justify-center">
                <GameIcon game={m.game} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {i + 1}. {GAME_NAMES[m.game].classic}
                </p>
                {r && (
                  <p className="truncate text-xs text-muted">
                    {r.winner === null ? 'Pareggio' : `Vince ${r.winner === viewer ? 'tu' : players[r.winner].name}`} · {r.scores[viewer]}–{r.scores[1 - viewer]}
                  </p>
                )}
                {current && !r && <p className="text-xs text-neon-pink">Prossima</p>}
              </div>
              {r ? (
                <span className="flex items-center gap-1 font-tech text-xs">
                  {r.bonus && <Zap size={13} className="text-neon-gold" />}
                  {r.winner === null ? <Minus size={14} className="text-muted" /> : <Check size={14} className={r.winner === viewer ? 'text-neon-cyan' : 'text-neon-pink'} />}
                  <span className={r.winner === viewer ? 'text-neon-cyan' : r.winner === null ? 'text-muted' : 'text-neon-pink'}>+{matchPoints(r, r.winner ?? viewer)}</span>
                </span>
              ) : null}
            </motion.li>
          )
        })}
      </ol>

      <p className="mt-3 text-center text-[11px] text-muted">
        Vittoria 3 punti · pareggio 1 · <Zap size={11} className="inline text-neon-gold" /> vittoria schiacciante +1
      </p>

      <div className="mt-6 flex justify-center gap-3">
        {next && onNext && (
          <Button size="lg" icon={<Play size={18} />} onClick={onNext}>
            Gioca: {GAME_NAMES[next.game].classic}
          </Button>
        )}
        {next && !onNext && <p className="text-sm text-muted">Aspetto che l’host faccia partire la prossima…</p>}
        {done && (
          <>
            <Button variant="ghost" icon={<Home size={18} />} onClick={() => navigate('/')}>Home</Button>
            {onRestart && <Button icon={<RotateCcw size={18} />} onClick={onRestart}>Nuovo torneo</Button>}
          </>
        )}
      </div>
    </main>
  )
}

function Podium({ players, st, viewer }: { players: TourPlayer[]; st: ReturnType<typeof standings>; viewer: number }) {
  const winner = st.leader
  const recordTournament = useStats((s) => s.recordTournament)
  const [earned, setEarned] = useState<Achievement[]>([])
  const once = useRef(false)
  useEffect(() => {
    if (once.current) return
    once.current = true
    setEarned(recordTournament(winner === viewer))
    if (winner === viewer) {
      sfx('win')
      victoryConfetti()
      vibrate([60, 40, 120])
    } else if (winner !== null) sfx('lose')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const order = winner === null ? [viewer, 1 - viewer] : [winner, 1 - winner]
  return (
    <div className="flex flex-col items-center text-center">
      <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}>
        {winner === null ? <Trophy size={64} className="text-neon-gold drop-shadow-[0_0_18px_#ffd166]" /> : <img src={endUrl(winner === viewer)} alt="" className="h-40 w-40 rounded-3xl object-cover shadow-[0_0_30px_rgb(255_209_102/0.45)]" />}
      </motion.div>
      <h1 className="mt-2 font-display text-4xl neon-text">{winner === null ? 'Pareggio!' : winner === viewer ? 'Re della Bisca!' : 'Torneo perso'}</h1>
      <p className="mt-1 text-muted">{winner === null ? 'Nessun re stasera.' : `${winner === viewer ? 'Hai' : `${players[winner].name} ha`} vinto il torneo`}</p>
      <div className="mt-8 flex items-end justify-center gap-4">
        {order.map((seat, k) => (
          <motion.div key={seat} className="flex flex-col items-center gap-2" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 + k * 0.2, type: 'spring', stiffness: 180, damping: 16 }}>
            <div className="relative">
              {k === 0 && winner !== null && <Crown size={30} className="absolute -top-7 left-1/2 -translate-x-1/2 text-neon-gold drop-shadow-[0_0_10px_#ffd166]" />}
              <Avatar name={players[seat].name} avatar={players[seat].avatar} size={k === 0 ? 84 : 60} bot={players[seat].bot} />
            </div>
            <p className="text-sm font-semibold">{seat === viewer ? 'Tu' : players[seat].name}</p>
            <div className={clsx('flex w-24 flex-col items-center justify-center rounded-t-2xl border border-b-0', k === 0 ? 'h-28 border-neon-gold/70 bg-neon-gold/15' : 'h-16 border-white/15 bg-night-900/60')}>
              <span className={clsx('font-display text-3xl', k === 0 ? 'text-neon-gold' : 'text-muted')}>{st.points[seat]}</span>
              <span className="text-[10px] text-muted">punti</span>
            </div>
          </motion.div>
        ))}
      </div>
      {earned.map((a) => (
        <motion.div key={a.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }} className="mt-5 flex items-center gap-3 rounded-xl border border-neon-gold/60 bg-neon-gold/10 px-3 py-2 text-left">
          <Medal id={a.id} size={40} />
          <div>
            <p className="text-sm font-semibold text-neon-gold">{a.title}</p>
            <p className="text-xs text-muted">{a.text}</p>
          </div>
        </motion.div>
      ))}
    </div>
  )
}
