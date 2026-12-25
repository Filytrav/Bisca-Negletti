import { describeOpts } from '../core/gameOptions'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Medal as MedalIcon, Crown, Home, Minus, Play, RotateCcw, Trophy, Zap } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GAME_NAMES } from '../core/brand'
import { sfx, victoryConfetti, vibrate } from '../core/fx'
import { useStats, type Achievement, type TrophyColor } from '../core/stats'
import { TrophyCup } from '../ui/TrophyCup'
import { MedalModal } from '../screens/MedalModal'
import type { GameId } from '../core/engine'
import { BONUS_TEXT, isTourGame, matchPoints, standings, type TourMatch, type TourResult } from '../core/tournament'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { coverUrl, endUrl } from '../core/art'
import { CountUp, Medal } from './common'
import { Cerimonia, conPremi, type InGara } from './Premiazione'

export interface TourPlayer {
  name: string
  avatar?: string
  bot?: boolean
}

interface Props {
  /** nome del torneo (o dell'evento) */
  name?: string
  /** coppa personalizzata del torneo */
  prize?: { color: TrophyColor; emblem: string; emblemBg?: string }
  seq: TourMatch[]
  results: (TourResult | null | undefined)[]
  players: TourPlayer[]
  /** posto di chi guarda */
  viewer: number
  /** prossima partita: se manca, si aspetta l'host */
  onNext?: () => void
  onRestart?: () => void
  /** sopra il tasto: la scelta dei poteri della prossima partita */
  extra?: React.ReactNode
}

/** icona del gioco: la sua copertina in miniatura (vale anche per i giochi futuri) */
function GameIcon({ game }: { game: TourMatch['game'] }) {
  return <img src={coverUrl(game)} alt="" loading="lazy" className="h-6 w-8 shrink-0 rounded-md object-cover" />
}

/** Tabellone del torneo: classifica, partite giocate e prossima sfida. A fine torneo diventa il podio. */
export function TournamentBoard({ name, prize, seq, results, players, viewer, onNext, onRestart, extra }: Props) {
  const navigate = useNavigate()
  const n = players.length
  const vera = standings(results, n)
  const played = results.filter(Boolean).length
  const done = played >= seq.length
  // appena tornati dal tavolo si vede la classifica di prima, poi i punti si aggiungono e ci si sorpassa
  const [arrivati, setArrivati] = useState(() => played === 0 || done || !conPremi())
  useEffect(() => {
    if (arrivati) return
    const t = setTimeout(() => setArrivati(true), 900)
    return () => clearTimeout(t)
  }, [arrivati])
  const st = arrivati ? vera : standings(results.map((r, i) => (i === played - 1 ? null : r)), n)
  // a fine torneo prima la premiazione, poi questa pagina
  const gara = useMemo<InGara[]>(() => vera.ranking.map((s, k) => ({ seat: { name: players[s].name, avatar: players[s].avatar, kind: players[s].bot ? 'bot' : 'human' }, posto: vera.champions.includes(s) ? 1 : k + 1, conto: `${vera.points[s]} ${vera.points[s] === 1 ? 'punto' : 'punti'}`, io: s === viewer })), [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const premiabile = done && vera.champions.length > 0 && conPremi()
  const [premi, setPremi] = useState(premiabile)
  useEffect(() => setPremi(premiabile), [premiabile])
  const next = done ? null : seq[played]
  const order = [viewer, 1 - viewer]
  const nameOf = (seat: number) => (seat === viewer ? 'tu' : players[seat]?.name ?? '?')
  /** riga del risultato di una partita */
  const resultText = (r: TourResult) => {
    if (r.winners.length === 0 || r.winners.length >= n) return 'Pareggio'
    const who = r.winners.map(nameOf)
    const head = who.length > 1 ? `${r.winners.includes(viewer) ? 'Vincete' : 'Vincono'} ${who.join(' e ')}` : r.winners[0] === viewer ? 'Vinci tu' : `Vince ${who[0]}`
    // in due si vede il risultato; in più giocatori il punteggio di chi ha vinto
    return n === 2 ? `${head} · ${r.scores[viewer]}–${r.scores[1 - viewer]}` : `${head} · ${r.scores[r.winners[0]]}`
  }

  return (
    <motion.main className="premi-dietro relative z-10 mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))]" initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35 }}>
      <div className="mb-5 flex items-center justify-between">
        <button onClick={() => navigate('/')} aria-label="Home" className="rounded-full border border-neon-blue/40 bg-night-900/60 p-2.5 text-neon-cyan">
          <Home size={18} />
        </button>
        <p className="font-tech text-[11px] uppercase tracking-widest text-muted">
          {done ? 'Torneo concluso' : `Partita ${played + 1} di ${seq.length}`}
        </p>
      </div>

      {premi && premiabile && (
        <Cerimonia
          nome={name || 'Torneo dei Negletti'}
          gara={gara}
          coppa={{ color: prize?.color ?? 'oro', emblem: prize?.emblem, emblemBg: prize?.emblemBg }}
          titolo={vera.champions.includes(viewer) ? (vera.champions.length > 1 ? 'Re della Bisca, in coppia!' : 'Re della Bisca!') : `${vera.champions.length > 1 ? 'Vincono' : 'Vince'} ${vera.champions.map((c) => players[c].name).join(' e ')}`}
          onChiudi={() => setPremi(false)}
          onHome={() => navigate('/')}
          onRifai={onRestart}
        />
      )}
      {done ? (
        <Podium zitto={premiabile} players={players} st={st} viewer={viewer} name={name || 'Torneo dei Negletti'} games={seq.map((m) => m.game)} prize={prize} />
      ) : (
        <>
          <motion.div className="flex items-center justify-center gap-3" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
            <TrophyCup color={prize?.color ?? 'oro'} emblem={prize?.emblem} emblemBg={prize?.emblemBg} size={48} />
            <h1 className="font-display text-3xl neon-text">{name || 'Torneo dei Negletti'}</h1>
          </motion.div>
          {n === 2 ? (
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
          ) : (
            <Ranking players={players} st={st} viewer={viewer} played={played} />
          )}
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
              className={clsx('flex items-center gap-3 rounded-2xl border px-3 py-2.5', current ? 'border-neon-pink/70 bg-neon-pink/10 shadow-[0_0_18px_color-mix(in_srgb,var(--suo)_25%,transparent)]' : 'border-white/10 bg-night-900/50')}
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
                  {describeOpts(m.game, m.opts) && <span className="ml-1.5 text-[11px] font-normal text-neon-cyan">{describeOpts(m.game, m.opts)}</span>}
                </p>
                {r && (
                  <p className="truncate text-xs text-muted">
                    {resultText(r)}
                  </p>
                )}
                {current && !r && <p className="text-xs text-neon-pink">Prossima</p>}
              </div>
              {r ? (
                <span className="flex items-center gap-1 font-tech text-xs">
                  {r.bonus && <Zap size={13} className="text-neon-gold" />}
                  {matchPoints(r, viewer, n) === 1 ? <Minus size={14} className="text-muted" /> : <Check size={14} className={r.winners.includes(viewer) ? 'text-neon-cyan' : 'text-neon-pink'} />}
                  <span className={r.winners.includes(viewer) ? 'text-neon-cyan' : matchPoints(r, viewer, n) === 1 ? 'text-muted' : 'text-neon-pink'}>+{matchPoints(r, viewer, n)}</span>
                </span>
              ) : null}
            </motion.li>
          )
        })}
      </ol>

      <BonusLegend seq={seq} current={next?.game ?? null} />

      {next && extra && <div className="mt-6 space-y-2">{extra}</div>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {next && onNext && (
          <Button size="lg" icon={<Play size={18} />} onClick={onNext}>
            Gioca: {!!next.opts?.poteri && '⚡ '}{GAME_NAMES[next.game].classic}
          </Button>
        )}
        {next && !onNext && <p className="text-sm text-muted">Aspetto che l’host faccia partire la prossima…</p>}
        {done && (
          <>
            <Button variant="ghost" icon={<Home size={18} />} onClick={() => navigate('/')}>Home</Button>
            {premiabile && <Button variant="outline" icon={<MedalIcon size={18} />} onClick={() => setPremi(true)}>Rivedi il podio</Button>}
            {onRestart && <Button icon={<RotateCcw size={18} />} onClick={onRestart}>Nuovo torneo</Button>}
          </>
        )}
      </div>
    </motion.main>
  )
}

function Podium({ zitto, players, st, viewer, name, games, prize }: { /** la fanfara la fa già la premiazione */ zitto?: boolean; players: TourPlayer[]; st: ReturnType<typeof standings>; viewer: number; name: string; games: TourMatch['game'][]; prize?: Props['prize'] }) {
  const winner = st.leader
  const champs = st.champions
  const iWon = champs.includes(viewer)
  const champNames = champs.map((c) => (c === viewer ? 'tu' : players[c].name))
  const recordTournament = useStats((s) => s.recordTournament)
  const [earned, setEarned] = useState<Achievement[]>([])
  const [medalOpen, setMedalOpen] = useState<string | null>(null)
  const once = useRef(false)
  useEffect(() => {
    if (once.current) return
    once.current = true
    // la coppa va in bacheca con il nome del torneo, il gioco più giocato come emblema e l'avversario
    const count = new Map<string, number>()
    games.forEach((g) => count.set(g, (count.get(g) ?? 0) + 1))
    const emblem = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] as TourMatch['game'] | undefined
    setEarned(
      recordTournament(iWon, {
        id: `torneo-${Date.now()}`,
        name,
        kind: 'torneo',
        place: st.ranking.indexOf(viewer) + 1,
        of: players.length,
        date: Date.now(),
        games: [...new Set(games)],
        color: prize?.color ?? 'oro',
        emblem: prize?.emblem ?? emblem,
        ...(prize?.emblemBg ? { emblemBg: prize.emblemBg } : {}),
        vs: players.filter((_, i) => i !== viewer).map((p) => p.name).join(', '),
      }),
    )
    if (zitto) return
    if (iWon) {
      sfx('win')
      victoryConfetti()
      vibrate([60, 40, 120])
    } else if (champs.length) sfx('lose')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // sul podio i primi tre: secondo a sinistra, primo al centro, terzo a destra (in due: primo e secondo)
  const top = st.ranking.slice(0, 3)
  const order = players.length === 2 ? (winner === null ? [viewer, 1 - viewer] : [winner, 1 - winner]) : top.length === 3 ? [top[1], top[0], top[2]] : top
  const placeOf = (seat: number) => st.ranking.indexOf(seat)
  const others = st.ranking.slice(3)
  return (
    <div className="flex flex-col items-center text-center">
      <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}>
        {iWon ? (
          <TrophyCup color={prize?.color ?? 'oro'} emblem={prize?.emblem} emblemBg={prize?.emblemBg} size={150} />
        ) : !champs.length ? (
          <Trophy size={64} className="text-neon-gold drop-shadow-[0_0_18px_#ffd166]" />
        ) : (
          <img src={endUrl(false)} alt="" className="h-40 w-40 rounded-3xl object-cover shadow-[0_0_30px_rgb(255_209_102/0.45)]" />
        )}
      </motion.div>
      <h1 className="mt-2 font-display text-4xl neon-text">{!champs.length ? 'Pareggio!' : iWon ? (champs.length > 1 ? 'Re della Bisca, in coppia!' : 'Re della Bisca!') : 'Torneo perso'}</h1>
      <p className="mt-1 text-muted">{!champs.length ? 'Nessun re stasera.' : champs.length > 1 ? `${iWon ? 'Vincete' : 'Vincono'} ${champNames.join(' e ')}` : `${iWon ? 'Hai' : `${players[champs[0]].name} ha`} vinto il torneo`}</p>
      <div className="mt-8 flex items-end justify-center gap-4">
        {order.map((seat, k) => {
          const pl = players.length === 2 ? k : placeOf(seat)
          const gold = champs.length ? champs.includes(seat) : pl === 0
          return (
          <motion.div key={seat} className="flex flex-col items-center gap-2" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 + (2 - Math.min(pl, 2)) * 0.25, type: 'spring', stiffness: 180, damping: 16 }}>
            <div className="relative">
              {champs.includes(seat) && <Crown size={30} className="absolute -top-7 left-1/2 -translate-x-1/2 text-neon-gold drop-shadow-[0_0_10px_#ffd166]" />}
              <Avatar name={players[seat].name} avatar={players[seat].avatar} size={gold ? 84 : 60} bot={players[seat].bot} />
            </div>
            <p className="max-w-24 truncate text-sm font-semibold">{seat === viewer ? 'Tu' : players[seat].name}</p>
            <div className={clsx('flex w-24 flex-col items-center justify-center rounded-t-2xl border border-b-0', gold ? 'h-28 border-neon-gold/70 bg-neon-gold/15' : pl <= 1 ? 'h-16 border-white/15 bg-night-900/60' : 'h-11 border-white/10 bg-night-900/40')}>
              <span className={clsx('font-display text-3xl', gold ? 'text-neon-gold' : 'text-muted')}>{st.points[seat]}</span>
              <span className="text-[10px] text-muted">punti</span>
            </div>
          </motion.div>
          )
        })}
      </div>
      {others.map((seat) => (
        <p key={seat} className="mt-3 text-sm text-muted">
          {placeOf(seat) + 1}° {seat === viewer ? 'Tu' : players[seat].name} · {st.points[seat]} punti
        </p>
      ))}
      <MedalModal id={medalOpen} onClose={() => setMedalOpen(null)} onPick={setMedalOpen} />
      {earned.map((a) => (
        <motion.button key={a.id} onClick={() => setMedalOpen(a.id)} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }} className="mt-5 flex items-center gap-3 rounded-xl border border-neon-gold/60 bg-neon-gold/10 px-3 py-2 text-left">
          <Medal id={a.id} size={40} />
          <div>
            <p className="text-sm font-semibold text-neon-gold">{a.title}</p>
            <p className="text-xs text-muted">{a.text}</p>
          </div>
        </motion.button>
      ))}
    </div>
  )
}

/** Classifica del torneo da 3 o 4: tutti in fila, chi guarda evidenziato. */
function Ranking({ players, st, viewer, played }: { players: TourPlayer[]; st: ReturnType<typeof standings>; viewer: number; played: number }) {
  return (
    <ol className="mt-6 space-y-2">
      {st.ranking.map((seat, k) => (
        <motion.li
          key={seat}
          layout
          className={clsx('neon-panel flex items-center gap-3 rounded-2xl px-3 py-2', st.leader === seat && played > 0 && 'neon-panel-pink')}
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 20, delay: 0.08 * k }}
        >
          <span className="w-6 text-center font-display text-lg text-muted">{k + 1}</span>
          <div className="relative">
            <Avatar name={players[seat].name} avatar={players[seat].avatar} size={40} bot={players[seat].bot} />
            {st.leader === seat && played > 0 && <Crown size={16} className="absolute -top-3 left-1/2 -translate-x-1/2 text-neon-gold drop-shadow-[0_0_8px_#ffd166]" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className={clsx('truncate text-sm font-semibold', seat === viewer && 'text-neon-cyan')}>{seat === viewer ? 'Tu' : players[seat].name}</p>
            <p className="text-[11px] text-muted">{st.wins[seat]} vinte</p>
          </div>
          <CountUp to={st.points[seat]} className={clsx('font-display text-3xl', seat === viewer ? 'text-neon-cyan' : 'text-neon-pink')} />
        </motion.li>
      ))}
    </ol>
  )
}

/** Legenda dei punti, uguale per tutti i giocatori: come si fanno i punti e cosa serve per il bonus in ogni gioco del torneo. */
function BonusLegend({ seq, current }: { seq: TourMatch[]; current: TourMatch['game'] | null }) {
  const [open, setOpen] = useState(true)
  const games = [...new Set(seq.map((m) => m.game))]
  return (
    <section className="mt-5 rounded-2xl border border-neon-gold/40 bg-neon-gold/5 p-3">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-2 text-left" aria-expanded={open}>
        <span className="flex items-center gap-1.5 font-tech text-[11px] uppercase tracking-widest text-neon-gold">
          <Zap size={13} /> Legenda punti
        </span>
        <ChevronDown size={16} className={clsx('text-neon-gold transition', open && 'rotate-180')} />
      </button>
      <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
        <span className="rounded-full border border-neon-cyan/40 px-2 py-0.5 text-neon-cyan">Vittoria 3</span>
        <span className="rounded-full border border-white/20 px-2 py-0.5 text-muted">Pareggio 1</span>
        <span className="rounded-full border border-neon-pink/40 px-2 py-0.5 text-neon-pink">Sconfitta 0</span>
        <span className="rounded-full border border-neon-gold/60 px-2 py-0.5 text-neon-gold">Bonus +1 se vinci così ↓</span>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            {games.map((g) => (
              <li key={g} className={clsx('mt-2 flex items-center gap-3 rounded-xl px-2 py-1.5', g === current && 'bg-neon-pink/10 ring-1 ring-neon-pink/50')}>
                <img src={coverUrl(g)} alt="" loading="lazy" className="h-7 w-9 shrink-0 rounded-md object-cover" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold">{GAME_NAMES[g].classic}{g === current && <span className="ml-1.5 text-neon-pink">· prossima</span>}</p>
                  <p className="flex items-center gap-1 text-[11px] text-muted">
                    <Zap size={10} className="shrink-0 text-neon-gold" /> {BONUS_TEXT[g]}
                  </p>
                </div>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </section>
  )
}

/** Schermata di passaggio dal tabellone alla partita: copertina del gioco e numero della sfida. */
export function MatchSplash({ index, total, game, power, serata, players, watching }: { index: number; total: number; game: GameId; /** partita coi poteri */ power?: boolean; serata?: boolean; players?: string[]; watching?: boolean }) {
  const [show, setShow] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 2200)
    return () => clearTimeout(t)
  }, [])
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-night-950"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.08 }}
          transition={{ duration: 0.45 }}
        >
          <motion.img
            src={coverUrl(game)}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-50"
            initial={{ scale: 1.25 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.6, ease: 'easeOut' }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-night-950 via-night-950/40 to-night-950/70" />
          <div className="relative text-center">
            <motion.p className="font-tech text-xs uppercase tracking-[0.4em] text-neon-gold" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              {serata ? 'Gioco' : 'Partita'} {index + 1} di {total}
            </motion.p>
            <motion.h2
              className="mt-2 font-display text-5xl neon-text sm:text-7xl"
              initial={{ scale: 2.4, opacity: 0, rotate: -6 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.2 }}
            >
              {GAME_NAMES[game].classic}
            </motion.h2>
            {power && <p className="mt-2 font-display text-xl text-neon-gold">⚡ coi poteri</p>}
            <motion.div className="mx-auto mt-4 h-0.5 w-40 bg-gradient-to-r from-transparent via-neon-pink to-transparent" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.45, duration: 0.5 }} />
            {players && (
              <motion.p className="mt-4 text-sm text-text" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
                {players.join(' · ')}
                {watching && <span className="mt-1 block text-xs text-neon-cyan">Questo lo guardi: tocca agli altri</span>}
              </motion.p>
            )}
            {!serata && isTourGame(game) && (
              <motion.p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-neon-gold" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
                <Zap size={14} /> Bonus: {BONUS_TEXT[game]}
              </motion.p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
