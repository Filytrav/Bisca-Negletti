import clsx from 'clsx'
import { figuraPezzo, pezziDi } from '../core/pezzi'
import { useSettings } from '../core/settings'
import { Play } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BOTS, GAME_NAMES } from '../core/brand'
import { sortHand, SUIT_NAMES, type CardId } from '../core/cards'
import type { CoachMoment, CoachReport } from '../core/coach'
import { canCoach } from '../core/coachGames'
import { loadReplays, type Replay } from '../core/replays'
import type { BriscolaState } from '../games/briscola/engine'
import type { DamaMove, DamaState } from '../games/dama/engine'
import { COLS, dropRow, ROWS, type Forza4State } from '../games/forza4/engine'
import type { ScopaPlay, ScopaState } from '../games/scopa/engine'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { Panel, Screen } from '../ui/Screen'

/** Allenatore: i momenti della partita in cui si poteva fare molto meglio, spiegati dal Professore Glitch. */
export default function CoachScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const r = useMemo(() => loadReplays().find((x) => x.id === id), [id])
  const ok = !!r && canCoach(r)
  const [done, setDone] = useState(0)
  const [report, setReport] = useState<CoachReport | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!r || !ok) return
    setDone(0)
    setReport(null)
    setFailed(false)
    const w = new Worker(new URL('../play/coach.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<{ done?: number; report?: CoachReport; error?: string }>) => {
      if (e.data.done !== undefined) setDone(e.data.done)
      if (e.data.report) setReport(e.data.report)
      if (e.data.error) {
        console.error(e.data.error)
        setFailed(true)
      }
    }
    w.onerror = () => setFailed(true)
    w.postMessage({ game: r.game, seed: r.seed, players: r.seats.length, opts: r.opts, moves: r.moves, me: r.mySeat })
    // si esce prima della fine: i conti si fermano
    return () => w.terminate()
  }, [r, ok])

  if (!r || !ok)
    return (
      <Screen title="Allenatore" back="/replay">
        <p className="text-muted">{r ? 'L’allenatore non guarda questo tipo di partita.' : 'Partita non trovata: si tengono solo le ultime 15.'}</p>
      </Screen>
    )

  const foes = r.seats.filter((_, i) => i !== r.mySeat).map((s) => s.name).join(', ')
  return (
    <Screen title="Allenatore" back="/replay">
      <p className="-mt-4 mb-5 text-muted">{GAME_NAMES[r.game].classic} contro {foes}</p>
      <div className="mx-auto w-full max-w-xl">
        <Panel>
          <div className="flex items-center gap-3">
            <Avatar name={BOTS.difficile.name} avatar="bot-difficile" size={52} bot />
            <div className="min-w-0 flex-1">
              <p className="font-tech text-[10px] uppercase tracking-widest text-neon-gold">{BOTS.difficile.name}</p>
              {failed ? (
                <p className="text-sm">Non sono riuscito a rivedere questa partita.</p>
              ) : !report ? (
                <>
                  <p className="text-sm">Rivedo le tue mosse…</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Analisi" aria-valuenow={Math.round(done * 100)} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-gradient-to-r from-neon-blue to-neon-pink transition-[width] duration-300" style={{ width: `${Math.round(done * 100)}%` }} />
                  </div>
                </>
              ) : (
                <p className="text-sm" data-coach-verdict>{verdict(report)}</p>
              )}
            </div>
          </div>
        </Panel>

        {report?.moments.map((m, i) => (
          <motion.div key={m.at} className="mt-4" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i }}>
            <Panel>
              <div data-coach-moment className="mb-3 flex items-baseline justify-between gap-3">
                <h2 className="shrink-0 font-display text-lg">Mossa {m.at + 1}</h2>
                <span className="text-right text-xs font-semibold text-neon-pink">{m.cost}</span>
              </div>
              <Scene r={r} m={m} />
              <p className="mt-3 text-sm">{m.text}</p>
            </Panel>
          </motion.div>
        ))}

        {report && (
          <>
            {['briscola', 'scopa', 'tressette'].includes(r.game) && report.moments.length > 0 && (
              <p className="mt-4 text-xs text-muted">Conta solo quello che potevi sapere tu: le carte uscite e quelle che avevi in mano. I costi sono medie: con un po’ di fortuna la tua mossa poteva andare bene lo stesso.</p>
            )}
            <div className="mt-6 flex justify-center">
              <Button variant="ghost" icon={<Play size={18} />} onClick={() => navigate(`/replay/${encodeURIComponent(r.id)}`)}>Rivedi la partita</Button>
            </div>
          </>
        )}
      </div>
    </Screen>
  )
}

function verdict({ judged, good, moments }: CoachReport) {
  if (!judged) return 'In questa partita non c’era mai da scegliere: niente da dire.'
  if (!moments.length) return `Ben giocata: ${judged === 1 ? 'la tua unica scelta andava' : `le tue ${judged} scelte andavano`} bene, non ho niente da correggere.`
  const bad = judged - good
  return `${bad === 1 ? 'Una mossa' : `${bad} mosse`} su ${judged} si ${bad === 1 ? 'poteva' : 'potevano'} giocare molto meglio.${bad > moments.length ? ` Ti mostro le ${moments.length} più importanti.` : ''}`
}

function Scene({ r, m }: { r: Replay; m: CoachMoment }) {
  if (r.game === 'dama') return <DamaScene m={m} />
  if (r.game === 'forza4') return <Forza4Scene m={m} />
  return <CardScene r={r} m={m} />
}

/** legenda: la tua mossa in rosa, quella del Professore in ciano */
function Legend() {
  return (
    <p className="mt-2 flex justify-center gap-5 text-xs">
      <span className="flex items-center gap-1.5 text-neon-pink"><i className="h-2.5 w-2.5 rounded-full bg-neon-pink" /> Tu</span>
      <span className="flex items-center gap-1.5 text-neon-cyan"><i className="h-2.5 w-2.5 rounded-full bg-neon-cyan" /> Professore</span>
    </p>
  )
}

function CardScene({ r, m }: { r: Replay; m: CoachMoment }) {
  const scopa = r.game === 'scopa'
  const s = m.state as BriscolaState & ScopaState
  const table = scopa ? s.table.map((c) => ({ card: c as unknown as CardId, by: '' })) : (s.table as unknown as { player: number; card: CardId }[]).map((x) => ({ card: x.card, by: x.player === r.mySeat ? 'Tu' : r.seats[x.player].name }))
  const cardOf = (x: unknown) => (scopa ? (x as ScopaPlay).card : (x as CardId))
  const takeOf = (x: unknown) => (scopa ? (x as ScopaPlay).take : [])
  const mine = cardOf(m.played)
  const best = cardOf(m.best)
  return (
    <div>
      <p className="mb-2 text-center text-xs text-muted">
        {table.length ? 'Sul tavolo' : 'Il tavolo era vuoto'}
        {r.game === 'briscola' && ` · Briscola: ${SUIT_NAMES[s.trump]}`}
      </p>
      {table.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {table.map((x) => (
            <div key={x.card} className="flex flex-col items-center gap-1">
              <CardView card={x.card} width={46} highlight={takeOf(m.best).includes(x.card) ? 'blue' : takeOf(m.played).includes(x.card) ? 'pink' : undefined} />
              {x.by && <span className="max-w-20 truncate text-[10px] text-muted">{x.by}</span>}
            </div>
          ))}
        </div>
      )}
      <p className="mb-2 mt-4 text-center text-xs text-muted">In mano</p>
      <div className="flex flex-wrap justify-center gap-2">
        {sortHand(s.hands[r.mySeat]).map((c) => (
          <div key={c} className="flex flex-col items-center gap-1">
            <CardView card={c} width={46} dim={c !== mine && c !== best} highlight={c === best ? 'blue' : c === mine ? 'pink' : undefined} />
            <span className={clsx('h-3 text-[10px] font-semibold leading-3', c === best ? 'text-neon-cyan' : 'text-neon-pink')}>{c === best && c === mine ? 'Stessa' : c === best ? 'Meglio' : c === mine ? 'Tu' : ''}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const PIECE = (v: number) => figuraPezzo(useSettings.getState().theme, v > 0 ? 0 : 1, Math.abs(v) === 2)

function DamaScene({ m }: { m: CoachMoment }) {
  const s = m.state as DamaState
  // chi gioca col magenta vede la scacchiera dalla sua parte
  const flip = s.turn === 1
  const xy = (sq: number) => {
    const [row, col] = [Math.floor(sq / 8), sq % 8]
    return flip ? [7 - col + 0.5, 7 - row + 0.5] : [col + 0.5, row + 0.5]
  }
  const line = (x: unknown) => (x as DamaMove).path.map((sq) => xy(sq).join(',')).join(' ')
  return (
    <>
      <svg viewBox="0 0 8 8" className="mx-auto block w-full max-w-[300px] rounded-xl border border-neon-blue/50" role="img" aria-label="La scacchiera prima della tua mossa">
        <defs>
          {(['var(--color-neon-pink)', 'var(--color-neon-cyan)'] as const).map((c, i) => (
            <marker key={c} id={`freccia-${i}`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill={c} />
            </marker>
          ))}
        </defs>
        {Array.from({ length: 64 }, (_, i) => (
          <rect key={i} x={i % 8} y={Math.floor(i / 8)} width={1} height={1} fill={(Math.floor(i / 8) + (i % 8)) % 2 ? '#1b1d4a' : '#070818'} />
        ))}
        {s.board.map((v, sq) => {
          if (!v) return null
          const [x, y] = xy(sq)
          return <image key={sq} href={PIECE(v)} x={x - 0.42} y={y - 0.42} width={0.84} height={0.84} />
        })}
        <polyline points={line(m.played)} fill="none" stroke="var(--color-neon-pink)" strokeWidth={0.13} strokeLinejoin="round" markerEnd="url(#freccia-0)" />
        <polyline points={line(m.best)} fill="none" stroke="var(--color-neon-cyan)" strokeWidth={0.13} strokeLinejoin="round" markerEnd="url(#freccia-1)" />
      </svg>
      <Legend />
    </>
  )
}

function Forza4Scene({ m }: { m: CoachMoment }) {
  const s = m.state as Forza4State
  const spot = (col: unknown) => dropRow(s.board, col as number) * COLS + (col as number)
  const mine = spot(m.played)
  const best = spot(m.best)
  return (
    <>
      <div className="mx-auto grid max-w-[300px] grid-cols-7 gap-1 rounded-2xl border border-neon-purple/70 bg-night-950/60 p-2" role="img" aria-label="La griglia prima della tua mossa">
        {Array.from({ length: ROWS * COLS }, (_, i) => (
          <span
            key={i}
            className={clsx('flex aspect-square items-center justify-center rounded-full border', i === best ? 'border-dashed border-neon-cyan bg-neon-cyan/15 text-[10px] font-bold text-neon-cyan' : i === mine ? 'border-dashed border-neon-pink bg-neon-pink/15 text-[10px] font-bold text-neon-pink' : 'border-white/10')}
          >
            {s.board[i] === 1 || s.board[i] === 2 ? <img src={PIECE(s.board[i] === 1 ? 1 : -1)} alt="" className="h-full w-full" /> : i === best ? 'Sì' : i === mine ? 'Tu' : null}
          </span>
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-muted">Giocavi con i gettoni <b className={s.turn === 0 ? 'text-neon-cyan' : 'text-neon-pink'}>{pezziDi(useSettings.getState().theme).nomi[s.turn].toLowerCase()}</b></p>
      <Legend />
    </>
  )
}
