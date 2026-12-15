import clsx from 'clsx'
import { AnimatePresence, LayoutGroup } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SUIT_NAMES, type CardId } from '../core/cards'
import { teamOf } from '../core/engine'
import { burst, sfx } from '../core/fx'
import { cardPoints, type BriscolaState } from '../games/briscola/engine'
import { CardView, SuitIcon } from '../ui/CardView'
import { DealIn, EndModal, HandoffCover, ShuffleIntro, useDealIntro, PlayerTag, relPos, ScoreChip, Stamp, teamNames, TopBar, TurnBanner, useHandoff, cheer, useFlash } from './common'
import { clutch } from './Clutch'
import { useCardSize } from './useCardSize'
import { useMatch, type MatchConfig } from './useMatch'
import type { GameViewProps } from './GameView'

const SPRING = { type: 'spring' as const, stiffness: 260, damping: 26 }
/** ultima mano: tutto rallenta, come al cinema */
const SLOW = { type: 'spring' as const, stiffness: 70, damping: 18 }

export default function BriscolaView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<BriscolaState, CardId>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const spring = s.deck.length === 0 && s.hands.every((h) => h.length <= 1) ? SLOW : SPRING
  const n = s.n
  const W = useCardSize()
  const small = Math.round(W * 0.62)

  // chi guarda lo schermo
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const myTeam = teamOf(viewer, n)

  const deal = useDealIntro(cfg.seed, m.hold)
  const pendingCard = m.pending?.move
  const table = m.pending ? [...s.table, { player: m.pending.player, card: m.pending.move }] : s.table
  const hand = (p: number) => (deal.intro ? [] : s.hands[p].filter((c) => c !== pendingCard))

  // effetti sonori
  const histLen = m.history.length
  useEffect(() => {
    if (histLen) sfx('card')
  }, [histLen])
  const trickKey = s.tricksPlayed
  const freshTrick = useFlash(trickKey)
  const [stamp, setStamp] = useState<string | null>(null)
  useEffect(() => {
    if (!trickKey || !s.lastTrick) return
    sfx('take')
    if (s.lastTrick.points >= 10) cheer(cfg.seats[s.lastTrick.winner])
    if (s.lastTrick.points >= 21) clutch(`CARICO! +${s.lastTrick.points}`, teamOf(s.lastTrick.winner, n) === myTeam ? 'gold' : 'pink')
    if (s.lastTrick.points >= 20 && s.lastTrick.points < 21) {
      setStamp(`+${s.lastTrick.points}`)
      burst(0.5, teamOf(s.lastTrick.winner, n) === myTeam ? 0.7 : 0.3, 40)
      const t = setTimeout(() => setStamp(null), 1100)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trickKey])

  const names = teamNames(cfg.seats, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    const mine = m.result.teamScores[myTeam]
    const theirs = m.result.teamScores[1 - myTeam]
    return {
      result: m.result,
      viewerTeam: myTeam,
      teamNames: names,
      details: <p className="text-center text-muted">Servono più di 60 punti su 120 per vincere.</p>,
      summary: {
        game: 'briscola' as const,
        vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined,
        online: cfg.mode === 'online',
        briscolaPoints: mine,
        opponentPoints: theirs,
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, myTeam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const canPlay = m.canAct && m.current === viewer && !handoff.needCover
  const deckTop = s.deck.slice(0, Math.max(0, Math.min(n, s.deck.length - 1)))

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="briscola">
        <div className="hidden items-center gap-1.5 rounded-full border border-neon-gold/60 bg-night-900/70 px-3 py-1 text-xs sm:flex">
          <span className="text-muted">Briscola</span>
          <SuitIcon suit={s.trump} size={16} />
          <span className="text-neon-gold">{SUIT_NAMES[s.trump]}</span>
        </div>
        <ScoreChip label="Mazzo" value={s.deck.length} />
      </TopBar>

      <LayoutGroup>
        <div className="neon-table felt relative m-2 flex-1 overflow-hidden rounded-[2rem] sm:m-4">
          {/* giocatori */}
          {cfg.seats.map((seat, p) => {
            if (p === viewer) return null
            const pos = relPos(p, viewer, n)
            return (
              <div key={p} className={clsx('absolute flex items-center gap-2', POS_CLASS[pos])}>
                <PlayerTag seat={seat} active={m.current === p && !m.over} info={n === 4 ? (teamOf(p, 4) === myTeam ? 'compagno' : 'avversario') : `${s.hands[p].length} carte`} offline={offline?.includes(p)} />
                <div className={clsx('flex', pos === 'left' || pos === 'right' ? 'flex-col -space-y-14' : '-space-x-8')}>
                  {hand(p).map((c, i) => (
                    <DealIn key={c} dealing={deal.dealing} i={i * n + p} from={pos === 'left' ? 'left' : pos === 'right' ? 'right' : 'top'}>
                      <CardView layoutId={c} card={c} faceUp={false} width={small} transition={spring} style={{ rotate: pos === 'left' ? 90 : pos === 'right' ? -90 : 180 }} />
                    </DealIn>
                  ))}
                </div>
              </div>
            )
          })}

          {/* mazzo e briscola */}
          <div className={clsx('absolute', n === 4 ? 'bottom-8 left-3' : 'left-[4%] top-1/2 -translate-y-1/2')} style={{ width: small * 1.9, height: small * 1.6 }}>
            {s.deck.length > 0 && !deal.intro && (
              <CardView layoutId={s.briscolaCard} card={s.briscolaCard} width={small} transition={spring} className="absolute left-[38%] top-0" style={{ rotate: 90 }} />
            )}
            {deckTop.map((c, i) => (
              <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute left-0 top-0" style={{ x: -i * 1.5, y: -i * 1.5 }} />
            ))}
            {s.deck.length > 1 && (
              <span className="absolute -bottom-6 left-0 font-tech text-[11px] text-muted">{s.deck.length} carte</span>
            )}
          </div>

          {/* carte in tavola */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            {table.map(({ player, card }, i) => {
              const pos = relPos(player, viewer, n)
              const off = OFFSET[pos]
              return (
                <CardView
                  key={card}
                  layoutId={card}
                  card={card}
                  width={W}
                  transition={spring}
                  className="absolute"
                  style={{ left: -W / 2 + off[0] * W * 0.55, top: -W * 0.8 + off[1] * W * 0.62, rotate: (i % 2 ? 6 : -5) + off[0] * 4, zIndex: i }}
                  highlight={m.pending && i === table.length - 1 ? 'pink' : null}
                />
              )
            })}
          </div>

          {/* mazzetti delle prese */}
          {[0, 1].map((team) => {
            const cards = s.lastTrick && teamOf(s.lastTrick.winner, n) === team && !m.pending ? s.lastTrick.cards.map((c) => c.card) : []
            const count = s.taken[team].length
            const mineTeam = team === myTeam
            return (
              <div key={team} className={clsx('absolute', mineTeam ? 'bottom-3 right-3' : 'right-3 top-3')} style={{ width: small, height: small * 1.6 }}>
                {count > cards.length && <CardView faceUp={false} width={small} className="absolute inset-0" style={{ rotate: mineTeam ? 8 : -8 }} />}
                {cards.map((c, i) => (
                  <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute inset-0" style={{ rotate: (mineTeam ? 8 : -8) + i * 3 }} highlight={freshTrick ? (mineTeam ? 'blue' : 'pink') : null} />
                ))}
                {count > 0 && (
                  <span className={clsx('absolute -left-2 -top-2 z-10 rounded-full px-1.5 font-tech text-[10px]', mineTeam ? 'bg-neon-blue text-white' : 'bg-neon-pink text-white')}>{count}</span>
                )}
              </div>
            )
          })}

          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <TurnBanner show={canPlay && table.length === 0 && s.tricksPlayed === 0 && !deal.intro && !deal.dealing} />
          <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />
        </div>

        {/* la mia mano */}
        <div className="relative z-10 flex items-end justify-center gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="absolute bottom-3 left-3 hidden sm:block">
            <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={canPlay ? 'tocca a te' : undefined} />
          </div>
          <div className="flex justify-center" style={{ height: W * 1.6 + 12 }}>
            <>
              {hand(viewer).map((c, i, arr) => {
                const mid = (arr.length - 1) / 2
                return (
                  <DealIn key={c} dealing={deal.dealing} i={i * n + viewer} from="bottom" className="mx-[-4px]">
                  <CardView
                    layoutId={c}
                    card={c}
                    width={W}
                    transition={spring}
                    className={clsx(canPlay ? 'cursor-pointer' : 'cursor-default')}
                    style={{ rotate: (i - mid) * 6, y: Math.abs(i - mid) * 6, transformOrigin: 'bottom center' }}
                    whileHover={canPlay ? { y: -16, scale: 1.04 } : undefined}
                    whileTap={canPlay ? { scale: 0.97 } : undefined}
                    highlight={canPlay ? 'blue' : null}
                    flipIn
                    onClick={() => canPlay && m.submit(c)}
                  />
                  </DealIn>
                )
              })}
            </>
          </div>
        </div>
      </LayoutGroup>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>

      <EndModal open={m.over} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
      <span className="sr-only" aria-live="polite">
        {s.lastTrick ? `Presa di ${cfg.seats[s.lastTrick.winner].name}, ${cardPoints(s.lastTrick.cards.map((c) => c.card))} punti` : ''}
      </span>
    </div>
  )
}

const POS_CLASS = {
  top: 'left-1/2 top-3 -translate-x-1/2 flex-col',
  left: 'left-3 top-1/2 -translate-y-1/2 flex-col',
  right: 'right-3 top-1/2 -translate-y-1/2 flex-col',
  bottom: 'hidden',
}
const OFFSET: Record<string, [number, number]> = { bottom: [0, 0.6], top: [0, -0.6], left: [-1, 0], right: [1, 0] }
