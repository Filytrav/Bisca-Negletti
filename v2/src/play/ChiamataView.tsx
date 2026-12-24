import clsx from 'clsx'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { Crown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cardName, RANK_NAMES, SUIT_NAMES, type CardId, type Rank, type Suit, sortHand } from '../core/cards'
import { sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { cardPoints } from '../games/briscola/engine'
import { chiamata, team, teamPoints, type ChiamataMove, type ChiamataState } from '../games/chiamata/engine'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { FlyPoints } from './FlyPoints'
import { LiveCard, useLiveHand } from './LiveHand'
import { LAND_MS, useHeavyLanding, weightOf } from './weight'
import { HOT, useHotStreak } from './hot'
import { PointTally, type TallySide } from './Tally'
import { carte, cheer, DealIn, EndModal, HandoffCover, PlayerTag, ShuffleIntro, Stamp, TopBar, TurnBanner, useDealIntro, useFlash, useHandoff, isMe } from './common'
import type { GameViewProps } from './GameView'
import { useCardSize } from './useCardSize'
import { MiniFan, placeOf, SeatGrid, trickOffset, trickWidth } from './Seats'
import { useMatch } from './useMatch'

const spring = { type: 'spring' as const, stiffness: 240, damping: 26 }
const SUITS: Suit[] = ['C', 'D', 'S', 'B']
const SUIT_COLOR: Record<Suit, string> = { C: '#ff2bd6', D: '#ffd166', S: '#3ff0ff', B: '#9b30ff' }

export default function ChiamataView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<ChiamataState, ChiamataMove>(cfg, remoteMoves)
  const s = m.state
  const W0 = useCardSize()
  const W = Math.round(W0 * 0.86)
  const small = Math.round(W0 * 0.5)
  const f = speedFactor()
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const deal = useDealIntro(cfg.seed, m.hold)
  const myTurn = m.canAct && m.current === viewer && !handoff.needCover && !deal.intro && !deal.dealing
  // la quinta carta si ferma sul tavolo prima della presa, e cade col peso dei punti
  const pendingCard = m.pending?.move.t === 'play' ? m.pending.move.card : null
  const table = m.pending && pendingCard ? [...s.table, { player: m.pending.player, card: pendingCard }] : s.table
  const heavy = pendingCard ? cardPoints(table.map((x) => x.card)) : 0
  useHeavyLanding(pendingCard, heavy)
  const hand = (p: number) => (pendingCard ? s.hands[p].filter((c) => c !== pendingCard) : s.hands[p])
  const live = useLiveHand(s.hands[viewer].length)
  const flying = useFlash(s.tricks, 2100)
  const gain = (p: number) => flying && !m.pending && s.lastTrick?.winner === p && s.lastTrick.points > 0 && <FlyPoints key={s.tricks} points={s.lastTrick.points} tone={p === viewer ? 'blue' : 'pink'} />
  const legal = useMemo(() => (myTurn ? chiamata.legalMoves(s) : []), [myTurn, s])

  // fumetti dell'asta e rivelazione del compagno
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'pink' | 'blue' } | null>(null)
  const revealedRef = useRef(false)
  useEffect(() => {
    const t: number[] = []
    if (s.phase === 'play' && s.called && s.table.length === 0 && s.tricks === 0 && !revealedRef.current) {
      setStamp({ text: `BRISCOLA A ${SUIT_NAMES[s.trump!].toUpperCase()}`, color: 'gold' })
      t.push(window.setTimeout(() => setStamp(null), 1500 * f))
    }
    if (s.revealed && !revealedRef.current) {
      revealedRef.current = true
      sfx('reveal')
      vibrate([40, 30, 60])
      setStamp({ text: s.partner === s.caller ? 'SI È CHIAMATO DA SOLO!' : `IL COMPAGNO È ${cfg.seats[s.partner!].name.toUpperCase()}!`, color: 'pink' })
      cheer(cfg.seats[s.partner!])
      t.push(window.setTimeout(() => setStamp(null), 1800 * f))
    }
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase, s.revealed])
  useEffect(() => {
    revealedRef.current = false
  }, [cfg.seed])
  useEffect(() => {
    if (!s.lastTrick) return
    sfx('take')
    if (s.lastTrick.points >= 20) cheer(cfg.seats[s.lastTrick.winner])
  }, [s.lastTrick, cfg.seats])

  const names = cfg.seats.map((x, i) => (isMe(i, viewer) && cfg.mode !== 'local' ? 'Tu' : x.name))
  const endInfo = useMemo(() => {
    if (!m.result) return null
    const [a, b] = teamPoints(s)
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: (
        <p className="text-center text-muted">
          Chiamante {names[s.caller!]}{s.partner !== s.caller ? ` e ${names[s.partner!]}` : ' (da solo)'}: {a} punti · altri: {b}
        </p>
      ),
      summary: { game: 'chiamata' as const, flags: s.caller === viewer && s.partner !== viewer ? ['chiamante'] : s.partner === viewer && s.caller !== viewer ? ['socio'] : [], vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  /** conta finale: chi ha chiamato (col compagno) contro gli altri */
  const sides = (): TallySide[] => {
    const callers = [...new Set([s.caller!, s.partner ?? s.caller!])]
    const worth = (ok: (p: number) => boolean) => s.taken.flatMap((t, p) => (ok(p) ? t : [])).map((card) => ({ card, v: cardPoints([card]) })).filter((x) => x.v > 0)
    const mine = callers.includes(viewer)
    return [
      { name: callers.map((p) => names[p]).join(' e '), tone: mine ? 'blue' : 'pink', cards: worth((p) => callers.includes(p)) },
      { name: 'Gli altri', tone: mine ? 'pink' : 'blue', cards: worth((p) => !callers.includes(p)) },
    ]
  }

  // asta: un suono a ogni offerta
  useEffect(() => {
    if (s.bids.length) sfx(s.bids[s.bids.length - 1].rank ? 'bid' : 'click')
  }, [s.bids.length])
  useHotStreak(s.tricks, s.lastTrick?.winner, HOT.chiamata(), m.over)
  const lastBid = (p: number) => [...s.bids].reverse().find((b) => b.player === p)
  const iKnowPartner = s.revealed || (!cfg.spectator && s.hands[viewer].includes(s.called as CardId))
  const role = (p: number) => (p === s.caller ? 'chiamante' : s.revealed && p === s.partner ? 'compagno' : null)
  const myTeamPts = s.phase === 'play' || s.phase === 'over' ? teamPoints(s) : [0, 0]

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="chiamata">
        {s.called ? (
          <span className="flex items-center gap-1.5 rounded-full border border-neon-gold/60 bg-night-900/70 px-3 py-1 text-xs">
            <span className="text-muted">Chiamato</span>
            <b style={{ color: SUIT_COLOR[s.trump!] }}>{cardName(s.called)}</b>
          </span>
        ) : (
          <span className="rounded-full border border-neon-blue/60 bg-night-900/70 px-3 py-1 text-xs text-muted">Asta</span>
        )}
      </TopBar>
      <LayoutGroup>
        <SeatGrid
          n={5}
          viewer={viewer}
          seat={(p, place) => {
            const bid = s.phase === 'auction' ? lastBid(p) : null
            return (
              <>
                <div className="relative max-w-[6rem] [&_p]:max-w-[5.6rem] [&_p]:truncate">
                  <PlayerTag narrow seat={cfg.seats[p]} active={m.current === p && !m.over} offline={offline?.includes(p)} info={role(p) ?? carte(hand(p).length)} />
                  {p === s.caller && <Crown size={16} className="absolute -top-2 left-1/2 -translate-x-1/2 text-neon-gold drop-shadow-[0_0_6px_#ffd166]" />}
                  <AnimatePresence>
                    {bid && (
                      <motion.span key={`${bid.rank}`} className={clsx(place === 'right' ? '-left-5' : '-right-5', 'absolute top-0 z-10 whitespace-nowrap rounded-full border px-2 py-0.5 font-display text-xs', bid.rank ? 'border-neon-gold bg-night-950 text-neon-gold' : 'border-white/20 bg-night-950 text-muted')} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                        {bid.rank ? RANK_NAMES[bid.rank] : 'Passo'}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <div className="flex items-start gap-1.5">
                  <MiniFan cardW={Math.round(small * 0.8)} maxW={small * 1.7}>
                    {hand(p).map((c) => (
                      <CardView key={c} layoutId={c} card={c} faceUp={false} width={Math.round(small * 0.8)} transition={spring} />
                    ))}
                  </MiniFan>
                  {/* prese: le carte vinte volano qui */}
                  <div className="relative" style={{ width: small * 0.6, height: small * 0.96 }}>
                    {s.taken[p].slice(-5).map((c, i) => (
                      <CardView key={c} layoutId={c} card={c} faceUp={false} width={Math.round(small * 0.6)} transition={spring} className="absolute inset-0" style={{ rotate: i * 4 - 8 }} />
                    ))}
                    {gain(p)}
                  </div>
                </div>
              </>
            )
          }}
          center={(box) => {
            const cw = trickWidth(box, W * 1.25, 5)
            return (
              <div data-trick-center className="absolute left-1/2 top-1/2">
                {table.map(({ player, card }, i) => {
                  const off = trickOffset(placeOf(player, viewer, 5), 5)
                  return (
                    <CardView key={card} data-trick={card} layoutId={card} card={card} width={cw} transition={spring} slam={card === pendingCard && weightOf(heavy) > 0 ? (LAND_MS / 1000) * f : true} className="absolute" style={{ left: -cw / 2 + off[0] * cw, top: -cw * 0.8 + off[1] * cw * 1.6, rotate: (i % 2 ? 5 : -4) + off[0] * 5, zIndex: i }} highlight={card === s.called ? 'gold' : null} />
                  )
                })}
              </div>
            )
          }}
          bl={
            /* le mie prese */
            <div className="relative" style={{ width: small * 0.7, height: small * 1.12 }}>
              {s.taken[viewer].slice(-5).map((c, i) => (
                <CardView key={c} layoutId={c} card={c} faceUp={false} width={Math.round(small * 0.7)} transition={spring} className="absolute inset-0" style={{ rotate: i * 4 - 8 }} />
              ))}
              {gain(viewer)}
            </div>
          }
          br={
            (s.phase === 'play' || s.phase === 'over') && iKnowPartner ? (
              <span className="max-w-[7rem] text-right text-[11px] leading-tight text-muted">
                Chiamante <b className="text-neon-gold">{myTeamPts[0]}</b>
                <br />
                altri <b className="text-neon-cyan">{myTeamPts[1]}</b>
              </span>
            ) : null
          }
          me={
            <div className="flex items-center gap-2">
              <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={role(viewer) ?? (!cfg.spectator && s.hands[viewer].includes(s.called as CardId) ? 'sei il compagno segreto 🤫' : myTurn && s.phase === 'play' ? 'tocca a te' : undefined)} />
              {viewer === s.caller && <Crown size={16} className="text-neon-gold" />}
            </div>
          }
        >
          {/* asta e scelta del seme */}
          <AnimatePresence>
            {myTurn && s.phase === 'auction' && (
              <motion.div className="absolute inset-x-3 top-1/2 z-30 mx-auto flex max-w-md -translate-y-1/2 flex-col items-center gap-3 rounded-3xl border border-neon-gold/60 bg-night-950/95 p-4" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}>
                <p className="font-display text-lg text-neon-gold">{s.call ? `Si è arrivati al ${RANK_NAMES[s.call]}` : 'Apri l’asta'}</p>
                <p className="text-center text-xs text-muted">Chiama un valore più basso per prenderti l’asta, oppure passa</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {legal.filter((x): x is { t: 'call'; rank: Rank } => x.t === 'call').map((x) => (
                    <button key={x.rank} onClick={() => m.submit(x)} className="rounded-xl border border-neon-gold/60 px-3 py-1.5 font-display text-sm text-neon-gold hover:bg-neon-gold/15">
                      {RANK_NAMES[x.rank]}
                    </button>
                  ))}
                </div>
                {legal.some((x) => x.t === 'pass') && <Button variant="ghost" onClick={() => m.submit({ t: 'pass' })}>Passo</Button>}
              </motion.div>
            )}
            {myTurn && s.phase === 'suit' && (
              <motion.div className="absolute inset-x-3 top-1/2 z-30 mx-auto flex max-w-md -translate-y-1/2 flex-col items-center gap-3 rounded-3xl border border-neon-pink/60 bg-night-950/95 p-4" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}>
                <p className="font-display text-lg text-neon-pink">Hai vinto l’asta!</p>
                <p className="text-center text-xs text-muted">Scegli il seme: sarà briscola, e chi ha il {RANK_NAMES[s.call!]} di quel seme è il tuo compagno segreto</p>
                <div className="flex gap-2">
                  {SUITS.map((x) => (
                    <button key={x} onClick={() => m.submit({ t: 'suit', suit: x })} className="flex flex-col items-center gap-1 rounded-xl p-1 hover:bg-white/5">
                      <CardView card={`${x}${s.call}` as CardId} width={Math.round(W * 0.7)} highlight={s.hands[viewer].includes(`${x}${s.call}` as CardId) ? 'gold' : null} />
                      <span className="text-[11px]" style={{ color: SUIT_COLOR[x] }}>{SUIT_NAMES[x]}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {!myTurn && s.phase !== 'play' && s.phase !== 'over' && !deal.intro && (
            <p className="absolute inset-x-0 top-[64%] mx-auto w-fit max-w-[60%] rounded-full bg-night-950/80 px-3 py-1 text-center text-xs text-muted sm:text-sm">{s.phase === 'auction' ? `Asta: tocca a ${cfg.seats[m.current].name}…` : `${cfg.seats[m.current].name} sceglie il seme…`}</p>
          )}

          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <TurnBanner show={myTurn && s.phase === 'play' && s.table.length === 0} />
          <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'gold'} />
        </SeatGrid>

        {/* la mia mano */}
        <div className="flex flex-col items-center px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex justify-center" style={{ height: W * 1.6 + 10 }} {...live.hand}>
            {handoff.needCover || cfg.spectator
              ? s.hands[viewer].map((c) => <CardView key={c} faceUp={false} width={W} style={{ marginLeft: -W * 0.42 }} />)
              : sortHand(hand(viewer)).map((c, i, arr) => {
                  const mid = (arr.length - 1) / 2
                  const can = myTurn && s.phase === 'play'
                  return (
                    <DealIn key={c} dealing={deal.dealing} i={i} from="bottom" style={{ marginLeft: i ? -Math.max(W * 0.42, (arr.length * W - Math.min(window.innerWidth - 24, 900)) / (arr.length - 1)) : 0 }}>
                      <LiveCard live={live} i={i} w={W}>
                      <CardView
                        layoutId={c}
                        card={c}
                        width={W}
                        transition={spring}
                        className={clsx(can ? 'cursor-pointer' : 'cursor-default')}
                        style={{ rotate: (i - mid) * 4, y: Math.abs(i - mid) * 3, transformOrigin: 'bottom center' }}
                        whileHover={can ? { y: -18, scale: 1.05 } : undefined}
                        highlight={c === s.called ? 'gold' : can ? 'blue' : null}
                        flipIn
                        onClick={() => can && m.submit({ t: 'play', card: c })}
                      />
                      </LiveCard>
                    </DealIn>
                  )
                })}
          </div>
        </div>
      </LayoutGroup>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={1200} tally={s.caller === null ? undefined : (done) => <PointTally sides={sides()} onDone={done} />} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
      <span className="sr-only" aria-live="polite">{s.lastTrick ? `Presa di ${cfg.seats[s.lastTrick.winner].name}, ${cardPoints(s.lastTrick.cards.map((c) => c.card))} punti` : ''}</span>
    </div>
  )
}

export const _team = team
