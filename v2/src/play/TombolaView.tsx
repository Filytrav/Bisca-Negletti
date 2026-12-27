import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Grid3x3, Pause, Play } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { CARD_COST, MAX_CARDS, nextPrize, PRIZE_NAME, PRIZES, type TMove, type TombolaState } from '../games/tombola/engine'
import { SMORFIA } from '../games/tombola/smorfia'
import { Button } from '../ui/Button'
import { DON_FICHES } from '../ui/DonFiches'
import { Modal } from '../ui/Modal'
import { scoppia } from '../tre/momenti/tavolo'
import { conMomenti } from './pausa'
import { EndModal, HandoffCover, ScoreChip, useHandoff, cheer, isMe } from './common'
import { clutch } from './Clutch'
import { Ancora } from '../tre/ancore'
import { Personaggio } from '../tre/giocatori'
import { Partita, usePalco } from '../tre/palco'
import { basso, useVista, type V3 } from '../tre/scena'
import { CartellaTre, Gabbia, Pallina, TabelloneTre } from '../tre/tombola'
import { useMatch, type MatchConfig } from './useMatch'
import type { GameViewProps } from './GameView'

/** secondi tra un numero e l'altro */
const DRAW_MS = 4000
const DON = { name: DON_FICHES, kind: 'bot' as const, avatar: 'don-fiches' }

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
  // con la tombola la gabbia trema e scoppia
  const [gabbia, setGabbia] = useState<'trema' | 'rotta' | null>(null)
  const dovE = useRef<{ at: V3; s: number }>({ at: [0, 0, 0], s: 1 })
  useEffect(() => setGabbia(null), [cfg.seed])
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
    if (!m.over || !fresh.some((w) => w.prize === 'tombola') || !conMomenti()) return
    setGabbia('trema')
    return scoppia(dovE.current.at, dovE.current.s, () => setGabbia('rotta'))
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

  /* ---------------- tavolo in 3D ---------------- */
  const n = cfg.seats.length
  const barraH = 112
  const posti = (alto: boolean, w: number, d: number) => {
    const altri = cfg.seats.map((_, i) => (viewer + 1 + i) % n).filter((p) => p !== viewer)
    const meta = Math.ceil(altri.length / 2)
    const passo = Math.min(alto ? 2.1 : 3, (w - 1) / (altri.length + 1))
    return Object.fromEntries(altri.map((p, i) => {
      const k = i < meta ? i - meta : i - meta + 1
      return [p, { at: [k * passo, -0.42, -d / 2 - 0.95] as V3, yaw: -k * 0.05, s: alto ? 0.8 : 1.15, place: 'top' as const }]
    }))
  }
  const palco = usePalco(n, viewer, { mano: barraH, gradi: [40, 50], largo: [17.4, 10], alto: [9.8, 15], posti, punti: (alto, w, d) => (alto ? [[w / 2, 0, d / 2], [-w / 2, 0, d / 2], [0, 2.4, -d / 2 - 1]] : [[w / 2 - 0.4, 0, d / 2], [-w / 2 + 0.4, 0, d / 2], [0, 3.55, -d / 2 - 1]]) })
  const { alto } = palco
  const corto = useVista((v) => basso(v.w, v.h))
  const TAB = alto ? { at: [-1.55, 0, -3.3] as V3, w: 5.5 } : { at: [-5, 0, corto ? -1.15 : -1.7] as V3, w: 5.5 }
  const GABBIA: V3 = alto ? [3.2, 0, -5] : corto ? [5, 0, -2.6] : [6.1, 0, -1.75]
  dovE.current = { at: GABBIA, s: alto ? 0.82 : 1.1 }
  const PALLA: V3 = alto ? [3.1, 0, -2.35] : corto ? [2.7, 0, -0.75] : [2.55, 0, -0.75]
  const k = Math.max(1, mine.length)
  const largaC = alto ? 9 : k === 1 ? 8.6 : k === 2 ? 7.6 : 5.35
  const altaC = largaC * (330 / 930)
  const postoC = (i: number): V3 => (alto ? [0, 0, 3.35 + (i - (k - 1) / 2) * (altaC - 0.72)] : [(i - (k - 1) / 2) * (largaC + 0.25), 0, 2.85])
  const scalaC = alto ? 0.76 : 1

  return (
    <Partita
      game="tombola"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={s.phase === 'buy' ? m.current : -1}
      over={m.over}
      vincitori={m.over && m.result ? m.result.winners : null}
      mano={barraH}
      // coi telefoni di lato, quando si estrae, resta solo il nome: due righe finirebbero sulle facce o sul tabellone
      info={(p) => (s.cards[p].length ? corto && s.phase === 'draw' ? undefined : alto && n > 5 ? `${s.cards[p].length} cart.` : `${s.cards[p].length} ${s.cards[p].length === 1 ? 'cartella' : 'cartelle'}` : 'sceglie…')}
      me={<span className="hidden" />}
      barra={
        <>
          <ScoreChip label="Piatto" value={s.pot} />
          <ScoreChip label="Usciti" value={`${s.drawn.length}/90`} color="pink" />
        </>
      }
      scena={
        <>
          <Personaggio seat={DON} at={[0, -0.42, -palco.d / 2 - 0.95]} yaw={0} s={alto ? 0.95 : 1.35} active={!!last && !m.over} />
          <TabelloneTre at={TAB.at} w={TAB.w} drawn={s.drawn} />
          {gabbia !== 'rotta' && <Gabbia trema={gabbia === 'trema'} at={GABBIA} s={alto ? 0.82 : 1.1} gira={s.phase === 'draw' && !paused && !m.over} restano={90 - s.drawn.length} />}
          {last && <Pallina key={last} n={last} da={[GABBIA[0], 1, GABBIA[2] + 0.6]} a={PALLA} r={alto ? 1 : 1.15} />}
          {mine.map((c, i) => <CartellaTre key={`${viewer}-${i}`} at={postoC(i)} w={largaC} s={scalaC} card={c} drawn={drawn} last={last} win={s.won.some((w) => w.winners.some(([p, j]) => p === viewer && j === i))} attesa={i * 140} />)}
        </>
      }
    >
      {/* la faccia di chi estrae: i fumetti le girano intorno */}
      <Ancora at={[0, -0.42 + 2.75 * (alto ? 0.95 : 1.35), -palco.d / 2 - 0.95]} dentro={false} className="pointer-events-none"><i data-testa="don" className="block h-px w-px" /></Ancora>
      <Ancora at={alto ? [PALLA[0], 0.1, PALLA[2] + 1.25] : corto ? [PALLA[0] + 1.4, 0.1, PALLA[2]] : [5.5, 0.1, 0.35]} verso={corto ? 'giu' : 'centro'} className="pointer-events-none z-20">
        <AnimatePresence mode="wait">
          <motion.p key={last ?? s.phase} className="consiglio max-w-[8.5rem] !px-2 !py-1 !text-xs text-text sm:max-w-[16rem] sm:!text-sm" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {s.phase === 'buy' ? `${DON_FICHES}: comprate le cartelle!` : last ? `«${SMORFIA[last]}»` : 'Si mescola il sacchetto…'}
          </motion.p>
        </AnimatePresence>
      </Ancora>

      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {s.phase === 'buy' ? (
          <>
            <p className="consiglio">{myTurn ? `Quante cartelle compri? ${CARD_COST} fiches l’una, vanno nel piatto.` : `${cfg.seats[s.turn]?.name ?? '…'} sceglie le cartelle…`}</p>
            {myTurn && (
              <div className="flex flex-wrap justify-center gap-2">
                {Array.from({ length: MAX_CARDS }, (_, i) => i + 1).map((x) => (
                  <Button key={x} size="sm" data-mossa={x} onClick={() => m.submit({ t: 'buy', n: x })}>
                    {x} {x === 1 ? 'cartella' : 'cartelle'}
                  </Button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex w-full max-w-2xl flex-wrap justify-center gap-1">
              {PRIZES.map((p, i) => {
                const w = winnersOf(i)
                const done = w.length > 0
                return (
                  <span key={p} className={clsx('rounded-full border bg-fondo-950/85 px-2 py-1 text-xs font-semibold', done ? 'border-oro text-oro' : p === target ? 'border-mio text-mio shadow-[0_6px_16px_rgb(0_0_0/0.45)]' : 'border-white/15 text-muted')}>
                    {PRIZE_NAME[p]}
                    {done ? ` · ${[...new Set(w.map(([pl]) => names[pl]))].join(', ')} +${s.won[i].amount}` : ''}
                  </span>
                )
              })}
            </div>
            {!m.over && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" icon={<Grid3x3 size={16} />} onClick={() => setBoard(true)}>Tabellone</Button>
                {host && <Button size="sm" variant="outline" icon={paused ? <Play size={16} /> : <Pause size={16} />} onClick={() => setPaused((x) => !x)}>{paused ? 'Riprendi' : 'Pausa'}</Button>}
              </div>
            )}
          </>
        )}
      </div>

      <Modal open={board} onClose={() => setBoard(false)} title="Tabellone">
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 90 }, (_, i) => i + 1).map((x) => (
            <span key={x} title={SMORFIA[x]} className={clsx('flex aspect-square items-center justify-center rounded-md font-display text-xs', x === last ? 'bg-oro text-fondo-950' : drawn.has(x) ? 'bg-[#c9302c] text-white' : 'bg-fondo-950/60 text-muted')}>
              {x}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">{s.drawn.length === 1 ? 'Uscito 1 numero' : `Usciti ${s.drawn.length} numeri`} su 90. Tieni premuto un numero per la sua smorfia.</p>
      </Modal>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={2500} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}
