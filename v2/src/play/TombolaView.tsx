import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Grid3x3, Pause, Play } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { CARD_COST, MAX_CARDS, nextPrize, PRIZE_NAME, PRIZES, type Cartella, type TMove, type TombolaState } from '../games/tombola/engine'
import { SMORFIA } from '../games/tombola/smorfia'
import { Button } from '../ui/Button'
import { DON_FICHES, DonFichesFace } from '../ui/DonFiches'
import { Modal } from '../ui/Modal'
import { EndModal, HandoffCover, ScoreChip, TopBar, TurnBanner, useHandoff, cheer, isMe } from './common'
import { clutch } from './Clutch'
import { useMatch, type MatchConfig } from './useMatch'
import type { GameViewProps } from './GameView'

/** secondi tra un numero e l'altro */
const DRAW_MS = 4000

function CartellaView({ card, drawn, last, win }: { card: Cartella; drawn: Set<number>; last?: number; win?: boolean }) {
  return (
    <div className={clsx('grid grid-cols-9 gap-[3px] rounded-xl border-2 bg-[#f6ecd8] p-1.5 shadow-[0_6px_16px_rgb(0_0_0/0.45)]', win ? 'border-neon-gold shadow-[0_0_18px_#ffd166]' : 'border-[#b8862f]')}>
      {card.map((x, i) => {
        const hit = !!x && drawn.has(x)
        return (
          <div key={i} className={clsx('relative flex aspect-[5/4] items-center justify-center rounded-[4px] font-display text-[13px] leading-none sm:text-base', x ? 'bg-white text-[#2a1a10]' : 'bg-[#c9302c]/85')}>
            {x || ''}
            {hit && (
              <motion.span
                className="absolute inset-[8%] rounded-full border-[3px] border-[#c9302c] bg-[#ffd166]/45"
                initial={x === last ? { scale: 2.2, opacity: 0 } : false}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 16 }}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function TombolaView({ cfg, remoteMoves, onRematch, elo, onOver, series, nextLabel }: GameViewProps) {
  const m = useMatch<TombolaState, TMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) && s.phase === 'buy' ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && s.phase === 'buy' && m.isHumanHere(m.current) && !m.over ? m.current : null)

  const drawn = useMemo(() => new Set(s.drawn), [s.drawn])
  const last = s.drawn[s.drawn.length - 1]
  const [paused, setPaused] = useState(false)
  const [board, setBoard] = useState(false)

  // l'host estrae da solo, un numero ogni 4 secondi (chi ha il telefono può mettere in pausa)
  const host = m.canAct && m.current === viewer && s.phase === 'draw' && !m.over
  useEffect(() => {
    if (!host || paused) return
    const t = setTimeout(() => m.submit({ t: 'draw' }), (s.drawn.length ? DRAW_MS : 1500) * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, paused, s.drawn.length])

  // suoni del numero e dei premi
  const prizesSeen = useRef(0)
  useEffect(() => {
    if (!last) return
    sfx(s.cards[viewer]?.some((c) => c.includes(last)) ? 'right' : 'ball')
    const fresh = s.won.slice(prizesSeen.current)
    prizesSeen.current = s.won.length
    for (const w of fresh) {
      const mine = w.winners.some(([p]) => p === viewer)
      const who = [...new Set(w.winners.map(([p]) => (p === viewer && !cfg.spectator ? 'Tu' : cfg.seats[p].name)))].join(' e ')
      clutch(`${PRIZE_NAME[w.prize].toUpperCase()}! ${who}`, mine ? 'gold' : 'pink')
      w.winners.forEach(([p]) => cheer(cfg.seats[p]))
      if (mine) {
        sfx('chips')
        burst(0.5, 0.6, w.prize === 'tombola' ? 80 : 30)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.drawn.length])

  const names = cfg.seats.map((x, i) => (isMe(i, viewer) ? 'Tu' : x.name))
  const endInfo = useMemo(() => {
    if (!m.result) return null
    const mine = s.won.filter((w) => w.winners.some(([p]) => p === viewer)).map((w) => w.prize)
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">Fiches nette: premi vinti meno le cartelle comprate ({CARD_COST} l’una).</p>,
      summary: {
        game: 'tombola' as const,
        flags: [...mine, ...(s.cards[viewer]?.length === 1 ? ['una-cartella'] : [])],
        vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined,
        online: cfg.mode === 'online',
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const myTurn = m.canAct && m.current === viewer && s.phase === 'buy' && !handoff.needCover
  const mine = s.cards[viewer] ?? []
  const target = nextPrize(s)
  const winnersOf = (idx: number) => s.won[idx]?.winners ?? []

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="tombola">
        <ScoreChip label="Piatto" value={s.pot} />
        <ScoreChip label="Usciti" value={`${s.drawn.length}/90`} color="pink" />
      </TopBar>

      <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto px-3 pb-3 pt-1">
        {/* Don Fiches e il numero appena uscito */}
        <div className="flex w-full max-w-md shrink-0 items-center gap-3 rounded-3xl border border-neon-gold/40 bg-night-950/60 p-3">
          <DonFichesFace size={56} talking={!!last} key={last ?? 0} />
          <div className="min-w-0 flex-1">
            <p className="font-tech text-[10px] uppercase tracking-widest text-neon-gold">{DON_FICHES}</p>
            <AnimatePresence mode="wait">
              <motion.p key={last ?? s.phase} className="truncate text-sm text-text" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                {s.phase === 'buy' ? 'Comprate le cartelle, poi si comincia!' : last ? `«${SMORFIA[last]}»` : 'Si mescola il sacchetto…'}
              </motion.p>
            </AnimatePresence>
            <p className="text-[11px] text-muted">{m.over ? 'Tombolata finita' : s.phase === 'draw' ? `Si gioca per: ${target ? PRIZE_NAME[target] : '—'}` : ''}</p>
          </div>
          <AnimatePresence mode="popLayout">
            {last && (
              <motion.span
                key={last}
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-[#c9302c] bg-[#f6ecd8] font-display text-3xl text-[#2a1a10] shadow-[0_0_18px_#ffd166]"
                initial={{ y: -60, scale: 0.3, rotate: -200, opacity: 0 }}
                animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
                exit={{ x: 40, opacity: 0, scale: 0.5 }}
                transition={{ type: 'spring', stiffness: 300, damping: 15 }}
              >
                {last}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* premi */}
        <div className="flex w-full max-w-md shrink-0 flex-wrap justify-center gap-1.5">
          {PRIZES.map((p, i) => {
            const w = winnersOf(i)
            const done = w.length > 0
            return (
              <span key={p} className={clsx('rounded-full border px-2.5 py-1 text-[11px] font-semibold', done ? 'border-neon-gold bg-neon-gold/20 text-neon-gold' : p === target ? 'border-neon-cyan text-neon-cyan' : 'border-white/15 text-muted')}>
                {PRIZE_NAME[p]}
                {done ? ` · ${[...new Set(w.map(([pl]) => names[pl]))].join(', ')} +${s.won[i].amount}` : ''}
              </span>
            )
          })}
        </div>

        {/* le mie cartelle */}
        {mine.length > 0 && (
          <div className="my-auto flex w-full max-w-md shrink-0 flex-col gap-3 lg:max-w-xl">
            {mine.map((c, i) => (
              <CartellaView key={i} card={c} drawn={drawn} last={last} win={s.won.some((w) => w.winners.some(([p, k]) => p === viewer && k === i))} />
            ))}
          </div>
        )}

        {s.phase === 'buy' && (
          <div className="flex shrink-0 flex-col items-center gap-2 pt-4">
            {myTurn ? (
              <>
                <p className="text-sm text-muted">Quante cartelle compri? {CARD_COST} fiches l’una, vanno nel piatto.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {Array.from({ length: MAX_CARDS }, (_, i) => i + 1).map((k) => (
                    <Button key={k} onClick={() => m.submit({ t: 'buy', n: k })}>
                      {k} {k === 1 ? 'cartella' : 'cartelle'}
                    </Button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted">{cfg.seats[s.turn]?.name ?? '…'} sceglie le cartelle…</p>
            )}
            <p className="text-[11px] text-muted">
              Al tavolo: {cfg.seats.map((_, i) => `${names[i]}${s.cards[i].length ? ` (${s.cards[i].length})` : ''}`).join(', ')}
            </p>
          </div>
        )}
        <TurnBanner show={myTurn} text="Scegli le cartelle!" low />
      </div>

      {s.phase === 'draw' && !m.over && (
        <div className="relative z-10 flex items-center justify-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button variant="outline" icon={<Grid3x3 size={16} />} onClick={() => setBoard(true)}>
            Tabellone
          </Button>
          {host && (
            <Button variant="outline" icon={paused ? <Play size={16} /> : <Pause size={16} />} onClick={() => setPaused((x) => !x)}>
              {paused ? 'Riprendi' : 'Pausa'}
            </Button>
          )}
        </div>
      )}

      <Modal open={board} onClose={() => setBoard(false)} title="Tabellone">
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 90 }, (_, i) => i + 1).map((x) => (
            <span key={x} title={SMORFIA[x]} className={clsx('flex aspect-square items-center justify-center rounded-md font-display text-xs', x === last ? 'bg-neon-gold text-night-950' : drawn.has(x) ? 'bg-[#c9302c] text-white' : 'bg-night-950/60 text-muted')}>
              {x}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">{s.drawn.length === 1 ? 'Uscito 1 numero' : `Usciti ${s.drawn.length} numeri`} su 90. Tieni premuto un numero per la sua smorfia.</p>
      </Modal>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={2500} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}
