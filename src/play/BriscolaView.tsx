import clsx from 'clsx'
import { AnimatePresence, LayoutGroup } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SUIT_NAMES, type CardId, sortHand } from '../core/cards'
import { teamOf } from '../core/engine'
import { burst, sfx } from '../core/fx'
import { cardPoints, type BriscolaState } from '../games/briscola/engine'
import { CardView, SuitIcon } from '../ui/CardView'
import { DealIn, EndModal, HandoffCover, ShuffleIntro, useDealIntro, PlayerTag, ScoreChip, Stamp, teamNames, TopBar, TurnBanner, useHandoff, cheer, useFlash } from './common'
import { clutch } from './Clutch'
import { useCardSize } from './useCardSize'
import { MiniFan, PileSlot, placeOf, SeatGrid, trickOffset, trickWidth } from './Seats'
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
  /** le mie carte: solo 3 in mano, quindi un po' più grandi */
  const HW = Math.round(W * 1.15)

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

  /** mazzetto delle prese di una squadra: le ultime carte prese ci volano dentro */
  const pile = (team: number) => {
    const cards = s.lastTrick && teamOf(s.lastTrick.winner, n) === team && !m.pending ? s.lastTrick.cards.map((c) => c.card) : []
    const count = s.taken[team].length
    const mine = team === myTeam
    return (
      <PileSlot w={small} count={count} tone={mine ? 'blue' : 'pink'} label={n === 4 ? (mine ? 'noi' : 'loro') : mine ? 'tue' : 'sue'}>
        {count > cards.length && <CardView faceUp={false} width={small} className="absolute inset-0" style={{ rotate: mine ? 6 : -6 }} />}
        {cards.map((c, i) => (
          <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute inset-0" style={{ rotate: (mine ? 6 : -6) + i * 3 }} highlight={freshTrick ? (mine ? 'blue' : 'pink') : null} />
        ))}
      </PileSlot>
    )
  }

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
        <SeatGrid
          n={n}
          viewer={viewer}
          seat={(p, place) => (
            <>
              <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over} info={n === 4 ? (teamOf(p, 4) === myTeam ? 'compagno' : 'avversario') : `${s.hands[p].length} carte`} offline={offline?.includes(p)} />
              <MiniFan cardW={small} maxW={place === 'top' ? small * 3 : small * 1.9}>
                {hand(p).map((c, i) => (
                  <DealIn key={c} dealing={deal.dealing} i={i * n + p} from={place === 'left' ? 'left' : place === 'right' ? 'right' : 'top'}>
                    <CardView layoutId={c} card={c} faceUp={false} width={small} transition={spring} />
                  </DealIn>
                ))}
              </MiniFan>
            </>
          )}
          center={(box) => {
            const cw = trickWidth(box, W * 1.25, n)
            return (
              <div className="absolute left-1/2 top-1/2">
                {table.map(({ player, card }, i) => {
                  const off = trickOffset(placeOf(player, viewer, n), n)
                  return (
                    <CardView
                      key={card}
                      layoutId={card}
                      card={card}
                      width={cw}
                      transition={spring}
                      className="absolute"
                      style={{ left: -cw / 2 + off[0] * cw, top: -cw * 0.8 + off[1] * cw * 1.6, rotate: (i % 2 ? 5 : -4) + off[0] * 4, zIndex: i }}
                      highlight={m.pending && i === table.length - 1 ? 'pink' : null}
                    />
                  )
                })}
              </div>
            )
          }}
          bl={
            /* mazzo e briscola */
            <div className="relative" style={{ width: small * 1.75, height: small * 1.6 + 14 }}>
              {s.deck.length > 0 && !deal.intro && (
                <CardView layoutId={s.briscolaCard} card={s.briscolaCard} width={small} transition={spring} className="absolute top-0" style={{ left: small * 0.6, rotate: 90 }} />
              )}
              {deckTop.map((c, i) => (
                <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute left-0 top-0" style={{ x: -i * 1.5, y: -i * 1.5 }} />
              ))}
              {s.deck.length > 1 && <span className="absolute bottom-0 left-0 font-tech text-[10px] text-muted">{s.deck.length} carte</span>}
            </div>
          }
          tr={pile(1 - myTeam)}
          br={pile(myTeam)}
          me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={canPlay ? 'tocca a te' : n === 4 ? `Briscola: ${SUIT_NAMES[s.trump]}` : undefined} />}
        >
          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <TurnBanner show={canPlay && table.length === 0 && s.tricksPlayed === 0 && !deal.intro && !deal.dealing} />
          <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />
        </SeatGrid>

        {/* la mia mano */}
        <div className="relative z-10 flex items-end justify-center gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex justify-center" style={{ height: HW * 1.6 + 12 }}>
            <>
              {sortHand(hand(viewer)).map((c, i, arr) => {
                const mid = (arr.length - 1) / 2
                return (
                  <DealIn key={c} dealing={deal.dealing} i={i * n + viewer} from="bottom" className="mx-[-4px]">
                  <CardView
                    layoutId={c}
                    card={c}
                    width={HW}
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
