import clsx from 'clsx'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { rankOf, type CardId } from '../core/cards'
import { burst, sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { optionsFor, type RubaMove, type RubaState, type Take } from '../games/rubamazzo/engine'
import { CardView } from '../ui/CardView'
import { cheer, DealIn, EndModal, HandoffCover, PlayerTag, ScoreChip, seatSpots, ShuffleIntro, Stamp, TopBar, TurnBanner, useDealIntro, useHandoff } from './common'
import type { GameViewProps } from './GameView'
import { useCardSize } from './useCardSize'
import { useMatch } from './useMatch'

const spring = { type: 'spring' as const, stiffness: 240, damping: 26 }

/** mazzetto: si vedono le ultime carte, quella in cima scoperta */
function Pile({ cards, width, glow }: { cards: CardId[]; width: number; glow?: 'blue' | 'pink' | 'gold' | null }) {
  const last = cards.slice(-4)
  return (
    <div className="relative" style={{ width, height: width * 1.6 }}>
      {!cards.length && <div className="absolute inset-0 rounded-[10%/6.25%] border-2 border-dashed border-white/15" />}
      {last.map((c, i) => (
        <CardView key={c} layoutId={c} card={c} width={width} transition={spring} faceUp={i === last.length - 1} className="absolute left-0 top-0" style={{ x: i * 1.5, y: -i * 1.5, rotate: (i - last.length + 1) * 3 }} highlight={i === last.length - 1 ? glow : null} />
      ))}
      {cards.length > 0 && <span className="absolute -right-2 -top-2 z-10 rounded-full bg-neon-pink px-1.5 font-tech text-[10px] text-white">{cards.length}</span>}
    </div>
  )
}

export default function RubamazzoView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<RubaState, RubaMove>(cfg, remoteMoves)
  const s = m.state
  const n = s.n
  const W = useCardSize()
  const small = Math.round(W * 0.62)
  const f = speedFactor()
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const deal = useDealIntro(`${cfg.seed}-${s.deck.length}`, m.hold)
  const canPlay = m.canAct && m.current === viewer && !handoff.needCover && !deal.intro
  const [choose, setChoose] = useState<{ card: CardId; options: Take[] } | null>(null)
  useEffect(() => setChoose(null), [s.last])

  // furti fatti da me in questa partita (medaglia Ladro di mazzi)
  const steals = useRef(0)
  useEffect(() => {
    steals.current = 0
  }, [cfg.seed])
  // effetti: presa, furto
  const [stamp, setStamp] = useState<string | null>(null)
  useEffect(() => {
    if (!s.last) return
    const L = s.last
    sfx(L.take.kind === 'none' ? 'card' : L.take.kind === 'steal' ? 'steal' : 'take')
    if (L.take.kind === 'steal' && L.stolen > 0) {
      if (L.player === viewer) steals.current++
      setStamp(L.stolen >= 6 ? `RUBATI ${L.stolen + 1}!` : 'RUBATO!')
      vibrate([40, 30, 70])
      cheer(cfg.seats[L.player])
      cheer(cfg.seats[L.take.from], 'bad')
      if (L.player === viewer) burst(0.5, 0.6, 40)
    } else if (L.take.kind === 'table' && L.got.length >= 2) setStamp('DOPPIA!')
    const t = setTimeout(() => setStamp(null), 1300 * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.last])

  const play = (card: CardId) => {
    if (!canPlay) return
    const options = optionsFor(s, card)
    if (options.length === 1) return m.submit({ card, take: options[0] })
    setChoose({ card, options })
  }

  const names = cfg.seats.map((x, i) => (i === viewer && cfg.mode !== 'local' ? 'Tu' : x.name))
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">Punti = carte nel mazzetto</p>,
      summary: { game: 'rubamazzo' as const, flags: steals.current >= 3 ? ['ladro'] : [], vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const others = Array.from({ length: n - 1 }, (_, k) => (viewer + 1 + k) % n)
  const fresh = (p: number) => s.last && s.last.take.kind !== 'none' && s.last.player === p
  const glowOf = (p: number) => (fresh(p) ? (p === viewer ? 'blue' : 'pink') : null)

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="rubamazzo">
        <ScoreChip label="Mazzo" value={s.deck.length} />
        <ScoreChip label="Tuo mazzetto" value={s.piles[viewer].length} color="pink" />
      </TopBar>
      <LayoutGroup>
        <div className="neon-table felt relative m-2 flex-1 overflow-hidden rounded-[2rem] sm:m-4">
          {/* avversari: mano coperta, mazzetto con la carta in cima */}
          {others.map((p, k) => {
            const spot = seatSpots(others.length)[k]
            return (
              <div key={p} className="absolute flex -translate-x-1/2 flex-col items-center gap-1" style={{ left: `${spot.x}%`, top: `calc(${spot.y}% + 8px)` }}>
                <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over} offline={offline?.includes(p)} info={`${s.hands[p].length} in mano`} />
                <div className="flex items-start gap-2">
                  <div className="flex -space-x-5">
                    {s.hands[p].map((c) => (
                      <CardView key={c} layoutId={c} card={c} faceUp={false} width={Math.round(small * 0.7)} transition={spring} />
                    ))}
                  </div>
                  <Pile cards={s.piles[p]} width={Math.round(small * 0.9)} glow={glowOf(p)} />
                </div>
              </div>
            )
          })}

          {/* carte in tavola */}
          <div className="absolute inset-x-4 top-[44%] flex -translate-y-1/2 flex-wrap items-center justify-center gap-2">
            {s.table.map((c) => (
              <DealIn key={c} dealing={false} i={0} from="center">
                <CardView layoutId={c} card={c} width={Math.round(W * 0.82)} transition={spring} highlight={choose && rankOf(c) === rankOf(choose.card) ? 'gold' : null} />
              </DealIn>
            ))}
            {!s.table.length && <p className="text-sm text-muted">Tavola vuota</p>}
          </div>

          {/* il mio mazzetto */}
          <div className="absolute bottom-3 left-3 flex items-end gap-2">
            <Pile cards={s.piles[viewer]} width={small} glow={glowOf(viewer)} />
            <span className="font-tech text-[10px] uppercase text-muted">tuo</span>
          </div>
          <div className="absolute bottom-3 right-3 flex flex-col items-center">
            <CardView faceUp={false} width={Math.round(small * 0.8)} />
            <span className="mt-1 font-tech text-[10px] text-muted">{s.deck.length} carte</span>
          </div>

          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <TurnBanner show={canPlay && !deal.dealing && !choose} />
          <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />

          {/* scelta: rubare o prendere dal tavolo */}
          <AnimatePresence>
            {choose && (
              <motion.div className="absolute inset-x-4 bottom-4 z-30 mx-auto flex max-w-sm flex-col gap-2 rounded-2xl border border-neon-pink bg-night-950/95 p-3" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}>
                <p className="text-center text-sm text-muted">Cosa fai con questa carta?</p>
                {choose.options.map((o, i) => (
                  <button key={i} onClick={() => m.submit({ card: choose.card, take: o })} className="neon-btn rounded-xl px-4 py-2 font-semibold">
                    {o.kind === 'steal' ? `Ruba a ${cfg.seats[o.from].name} (${s.piles[o.from].length} carte)` : o.kind === 'table' ? 'Prendi dal tavolo' : 'Lasciala in tavola'}
                  </button>
                ))}
                <button onClick={() => setChoose(null)} className="text-xs text-muted">Annulla</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* la mia mano */}
        <div className="flex flex-col items-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mb-1">
            <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={canPlay ? 'tocca a te' : undefined} />
          </div>
          <div className="flex justify-center" style={{ height: W * 1.6 + 12 }}>
            {handoff.needCover
              ? s.hands[viewer].map((c) => <CardView key={c} faceUp={false} width={W} className="mx-[-4px]" />)
              : s.hands[viewer].map((c, i, arr) => {
                  const mid = (arr.length - 1) / 2
                  const opts = canPlay ? optionsFor(s, c) : []
                  const takes = opts.some((o) => o.kind !== 'none')
                  return (
                    <DealIn key={c} dealing={deal.dealing} i={i} from="bottom" className="mx-[-4px]">
                      <CardView
                        layoutId={c}
                        card={c}
                        width={W}
                        transition={spring}
                        className={clsx(canPlay ? 'cursor-pointer' : 'cursor-default')}
                        style={{ rotate: (i - mid) * 6, y: Math.abs(i - mid) * 6, transformOrigin: 'bottom center' }}
                        whileHover={canPlay ? { y: -16, scale: 1.04 } : undefined}
                        highlight={canPlay ? (takes ? 'gold' : 'blue') : null}
                        flipIn
                        onClick={() => play(c)}
                      />
                    </DealIn>
                  )
                })}
          </div>
        </div>
      </LayoutGroup>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={900} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}
