import clsx from 'clsx'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { rankOf, type CardId, sortHand } from '../core/cards'
import { sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { optionsFor, type RubaMove, type RubaState, type Take } from '../games/rubamazzo/engine'
import { CardView } from '../ui/CardView'
import { carte, cheer, DealIn, EndModal, HandoffCover, PlayerTag, ScoreChip, ShuffleIntro, Stamp, TopBar, TurnBanner, useDealIntro, useFlash, useHandoff, isMe } from './common'
import { FlyPoints } from './FlyPoints'
import type { GameViewProps } from './GameView'
import { LiveCard, useLiveHand } from './LiveHand'
import { useCardSize } from './useCardSize'
import { fitWidth, MiniFan, SeatGrid } from './Seats'
import { useFacts, useMatch } from './useMatch'

const spring = { type: 'spring' as const, stiffness: 240, damping: 26 }

/** mazzetto: si vedono le ultime carte, quella in cima scoperta */
function Pile({ cards, width, glow, children }: { cards: CardId[]; width: number; glow?: 'blue' | 'pink' | 'gold' | null; children?: React.ReactNode }) {
  const last = cards.slice(-4)
  return (
    <div className="relative" style={{ width, height: width * 1.6 }}>
      {!cards.length && <div className="absolute inset-0 rounded-[10%/6.25%] border-2 border-dashed border-white/15" />}
      {last.map((c, i) => (
        <CardView key={c} layoutId={c} card={c} width={width} transition={spring} faceUp={i === last.length - 1} className="absolute left-0 top-0" style={{ x: i * 1.5, y: -i * 1.5, rotate: (i - last.length + 1) * 3 }} highlight={i === last.length - 1 ? glow : null} />
      ))}
      {cards.length > 0 && <span className="absolute -right-2 -top-2 z-10 rounded-full bg-neon-pink px-1.5 font-tech text-[10px] text-white">{cards.length}</span>}
      {children}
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
  const live = useLiveHand(s.hands[viewer].length)
  // una scintilla per carta guadagnata, fino al mazzetto
  const moves = m.history.length
  const flying = useFlash(moves, 2100)
  const gain = (p: number) => {
    const L = s.last
    const won = !L || L.player !== p || L.take.kind === 'none' ? 0 : L.stolen + L.got.length + 1
    return flying && won > 0 && <FlyPoints key={moves} points={won} sparks={won} tone={p === viewer ? 'blue' : 'pink'} />
  }
  const [choose, setChoose] = useState<{ card: CardId; options: Take[] } | null>(null)
  useEffect(() => setChoose(null), [s.last])

  // effetti: presa, furto
  const [stamp, setStamp] = useState<string | null>(null)
  useEffect(() => {
    if (!s.last) return
    const L = s.last
    sfx(L.take.kind === 'none' ? 'card' : L.take.kind === 'steal' ? 'steal' : 'take')
    if (L.take.kind === 'steal' && L.stolen > 0) {
      setStamp(L.stolen >= 6 ? `RUBATI ${L.stolen + 1}!` : 'RUBATO!')
      vibrate([40, 30, 70])
      cheer(cfg.seats[L.player])
      cheer(cfg.seats[L.take.from], 'bad')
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

  const names = cfg.seats.map((x, i) => (isMe(i, viewer) && cfg.mode !== 'local' ? 'Tu' : x.name))
  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">Punti = carte nel mazzetto</p>,
      summary: { game: 'rubamazzo' as const, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
      live: () => ({ flags: facts().steals >= 3 ? ['ladro'] : [] }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const fresh = (p: number) => s.last && s.last.take.kind !== 'none' && s.last.player === p
  const glowOf = (p: number) => (fresh(p) ? (p === viewer ? 'blue' : 'pink') : null)

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="rubamazzo">
        <ScoreChip label="Mazzo" value={s.deck.length} />
        <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Mazzetto'} value={s.piles[viewer].length} color="pink" />
      </TopBar>
      <LayoutGroup>
        <SeatGrid
          n={n}
          viewer={viewer}
          seat={(p, place) => (
            <>
              <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over} offline={offline?.includes(p)} info={`${s.hands[p].length} in mano`} />
              {/* mano coperta e mazzetto con la carta in cima (quella che si può rubare) */}
              <div className="flex items-start gap-1.5">
                <MiniFan cardW={Math.round(small * 0.8)} maxW={place === 'top' && n === 2 ? small * 2.2 : small * 1.25}>
                  {s.hands[p].map((c) => (
                    <CardView key={c} layoutId={c} card={c} faceUp={false} width={Math.round(small * 0.8)} transition={spring} />
                  ))}
                </MiniFan>
                <Pile cards={s.piles[p]} width={small} glow={glowOf(p)}>{gain(p)}</Pile>
              </div>
            </>
          )}
          center={(box) => {
            const cw = fitWidth(box, Math.max(s.table.length, 4), W * 1.15)
            return (
              <div data-trick-center className="absolute inset-0 flex flex-wrap content-center items-center justify-center gap-2">
                {s.table.map((c) => (
                  <DealIn key={c} dealing={false} i={0} from="center">
                    <CardView layoutId={c} card={c} width={cw} transition={spring} highlight={choose && rankOf(c) === rankOf(choose.card) ? 'gold' : null} />
                  </DealIn>
                ))}
                {!s.table.length && <p className="text-sm text-muted">Tavola vuota</p>}
              </div>
            )
          }}
          bl={
            <div className="flex flex-col items-center">
              <Pile cards={s.piles[viewer]} width={small} glow={glowOf(viewer)}>{gain(viewer)}</Pile>
              <span className="mt-0.5 rounded bg-night-950/75 px-1 font-tech text-[10px] uppercase tracking-wider text-text/75">{cfg.spectator ? '' : 'tuo'}</span>
            </div>
          }
          br={
            <div className="flex flex-col items-center">
              <CardView faceUp={false} width={Math.round(small * 0.85)} />
              <span className="mt-0.5 rounded bg-night-950/75 px-1 font-tech text-[10px] text-text/75">{carte(s.deck.length)}</span>
            </div>
          }
          me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={canPlay ? 'tocca a te' : undefined} />}
        >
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
        </SeatGrid>

        {/* la mia mano */}
        <div className="flex flex-col items-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex justify-center" style={{ height: W * 1.6 + 12 }} {...live.hand}>
            {handoff.needCover || cfg.spectator
              ? s.hands[viewer].map((c) => <CardView key={c} faceUp={false} width={W} className="mx-[-4px]" />)
              : sortHand(s.hands[viewer]).map((c, i, arr) => {
                  const mid = (arr.length - 1) / 2
                  const opts = canPlay ? optionsFor(s, c) : []
                  const takes = opts.some((o) => o.kind !== 'none')
                  return (
                    <DealIn key={c} dealing={deal.dealing} i={i} from="bottom" className="mx-[-4px]">
                      <LiveCard live={live} i={i} w={W}>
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
                      </LiveCard>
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
