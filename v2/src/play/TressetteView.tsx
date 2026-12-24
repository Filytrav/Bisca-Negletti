import { sortHand } from '../core/cards'
import clsx from 'clsx'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CardId } from '../core/cards'
import { teamOf } from '../core/engine'
import { sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { thirdsOf, tressette, type TressetteRound, type TressetteState } from '../games/tressette/engine'
import { CardView } from '../ui/CardView'
import { FlyPoints } from './FlyPoints'
import { LiveCard, useLiveHand } from './LiveHand'
import { LAND_MS, useHeavyLanding, weightOf } from './weight'
import { HOT, useHotStreak } from './hot'
import { PointTally } from './Tally'
import { RoundOverlay, carte, DealIn, EndModal, HandoffCover, PlayerTag, ScoreChip, ShuffleIntro, Stamp, teamNames, TopBar, TurnBanner, useDealIntro, useHandoff, cheer, useFlash } from './common'
import { isShort, useCardSize } from './useCardSize'
import { MiniFan, PileSlot, placeOf, SeatGrid, trickOffset, trickWidth } from './Seats'
import { useFacts, useMatch, type MatchConfig } from './useMatch'
import { GateButton, useRoundGate, type Gate } from './roundGate'
import type { GameViewProps } from './GameView'

const SPRING = { type: 'spring' as const, stiffness: 260, damping: 26 }
/** ultima mano: tutto rallenta, come al cinema */
const SLOW = { type: 'spring' as const, stiffness: 70, damping: 18 }

/** "3 e 2/3" a partire dai terzi */
export const fmtThirds = (t: number) => {
  const whole = Math.floor(t / 3)
  const rest = t % 3
  return rest ? `${whole ? `${whole} e ` : ''}${rest}/3` : String(whole)
}

export default function TressetteView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<TressetteState, CardId>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const spring = s.deck.length === 0 && s.hands.every((h) => h.length <= 1) ? SLOW : SPRING
  const n = s.n
  const W = useCardSize()
  const small = Math.round(W * (n === 4 && isShort() ? 0.5 : 0.62))

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const myTeam = teamOf(viewer, n)

  // riepilogo di fine smazzata e nuova mescolata
  const [summary, setSummary] = useState<TressetteRound | null>(null)
  const [introRound, setIntroRound] = useState(0)
  const deal = useDealIntro(`${cfg.seed}-${introRound}`, m.hold)
  const roundsSeen = useRef(0)
  useEffect(() => {
    const done = s.round + (s.over ? 1 : 0)
    if (s.lastRound && done > roundsSeen.current) {
      roundsSeen.current = done
      if (!s.over) {
        setSummary(s.lastRound)
        m.pause(true)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.round, s.over, s.lastRound])
  // il riepilogo resta finché non si preme "Avanti" (online: finché sono pronti tutti, al massimo 1 minuto)
  const gate = useRoundGate(cfg, summary ? `smazzata-${s.round}` : null)
  useEffect(() => {
    if (!summary || !gate.done) return
    setSummary(null)
    setIntroRound(s.round)
    m.pause(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.done, summary])

  // il punteggio in alto sale quando la conta è finita
  const [counted, setCounted] = useState(false)
  useEffect(() => setCounted(false), [summary])
  const shownTotals = summary && !counted ? s.totals.map((t, i) => t - summary.points[i]) : s.totals
  const pendingCard = m.pending?.move
  const table = m.pending ? [...s.table, { player: m.pending.player, card: m.pending.move }] : s.table
  const hiding = deal.intro || !!summary
  const hand = (p: number) => (hiding ? [] : s.hands[p].filter((c) => c !== pendingCard))

  // la carta che chiude la presa cade col peso dei punti in tavola (un punto di Tressette ne vale 6 di Briscola)
  const heavy = m.pending && table.length === n && spring !== SLOW ? thirdsOf(table.map((x) => x.card)) * 2 : 0
  useHeavyLanding(heavy ? pendingCard : null, heavy)
  const live = useLiveHand(s.hands[viewer].length)
  useHotStreak(s.tricksPlayed, s.lastTrick?.winner, HOT.tressette(cfg.seats.length), m.over)

  // suoni e timbri
  const histLen = m.history.length
  useEffect(() => {
    if (histLen) sfx('card')
  }, [histLen])
  const [stamp, setStamp] = useState<string | null>(null)
  const freshTrick = useFlash(s.tricksPlayed)
  const flying = useFlash(s.tricksPlayed, 2100)
  const wonPoints = Math.floor(thirdsOf(s.lastTrick?.cards.map((c) => c.card) ?? []) / 3)
  useEffect(() => {
    if (!s.tricksPlayed || !s.lastTrick) return
    sfx('take')
    const t3 = thirdsOf(s.lastTrick.cards.map((c) => c.card))
    if (t3 >= 3) cheer(cfg.seats[s.lastTrick.winner])
    if (t3 >= 4) {
      setStamp(`+${fmtThirds(t3)}`)
      const t = setTimeout(() => setStamp(null), 1100)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.tricksPlayed, s.round])

  const names = teamNames(cfg.seats, viewer)
  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: myTeam,
      teamNames: names,
      details: s.lastRound ? <RoundTable r={s.lastRound} myTeam={myTeam} names={names} /> : undefined,
      summary: {
        game: 'tressette' as const,
        vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined,
        online: cfg.mode === 'online',
      },
      live: () => ({ bestRound: facts().bestRound }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, myTeam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const canPlay = m.canAct && m.current === viewer && !handoff.needCover && !hiding
  const legal = canPlay ? new Set(tressette.legalMoves(s)) : new Set<CardId>()

  /** mazzetto delle prese di una squadra (in terzi di punto) */
  const pile = (team: number) => {
    // solo prese di questa smazzata: le carte dell'ultima presa di quella prima sono già state rimescolate,
    // e la stessa carta in due posti spariva dal tavolo quando veniva giocata
    const cards = s.tricksPlayed > 0 && s.lastTrick && teamOf(s.lastTrick.winner, n) === team && !m.pending && !hiding ? s.lastTrick.cards.map((c) => c.card) : []
    const count = hiding ? 0 : s.taken[team].length
    const mine = team === myTeam
    return (
      <PileSlot
        w={small}
        count={0}
        tone={mine ? 'blue' : 'pink'}
        label={cfg.spectator ? (n === 4 ? `coppia ${team + 1}` : cfg.seats[team].name) : n === 4 ? (mine ? 'noi' : 'loro') : mine ? 'tue' : 'sue'}
        badge={count > 0 && <span className={clsx('absolute -left-3 -top-2 z-10 whitespace-nowrap rounded-full px-1.5 font-tech text-[10px] text-white', mine ? 'bg-neon-blue' : 'bg-neon-pink')}>{fmtThirds(thirdsOf(s.taken[team]))}</span>}
      >
        {count > cards.length && <CardView faceUp={false} width={small} className="absolute inset-0" style={{ rotate: mine ? 6 : -6 }} />}
        {cards.map((c, i) => (
          <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute inset-0" style={{ rotate: (mine ? 6 : -6) + (i - (cards.length - 1) / 2) * (freshTrick ? 9 : 3), x: freshTrick ? (i - (cards.length - 1) / 2) * 4 : 0 }} highlight={freshTrick ? (mine ? 'blue' : 'pink') : null} />
        ))}
        {flying && cards.length > 0 && wonPoints > 0 && <FlyPoints key={`${s.round}-${s.tricksPlayed}`} points={wonPoints} sparks={wonPoints * 3} tone={mine ? 'blue' : 'pink'} />}
      </PileSlot>
    )
  }

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="tressette">
        <ScoreChip label={cfg.spectator ? (n === 4 ? 'Coppia 1' : cfg.seats[0].name) : n === 2 ? 'Tu' : 'Noi'} value={shownTotals[myTeam]} />
        <ScoreChip label={cfg.spectator ? (n === 4 ? 'Coppia 2' : cfg.seats[1].name) : n === 2 ? cfg.seats[1 - viewer].name : 'Loro'} value={shownTotals[1 - myTeam]} color="pink" />
        <span className="hidden font-tech text-[10px] text-muted sm:inline">A {s.target}</span>
      </TopBar>

      <LayoutGroup>
        <SeatGrid
          n={n}
          viewer={viewer}
          seat={(p, place) => {
            const shown = new Set(s.shown[p])
            return (
              <>
                <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over} info={n === 4 ? (cfg.spectator ? `coppia ${teamOf(p, 4) + 1}` : teamOf(p, 4) === myTeam ? 'compagno' : 'avversario') : carte(s.hands[p].length)} offline={offline?.includes(p)} />
                <MiniFan cardW={small} maxW={place === 'top' ? small * (n === 2 ? 5 : 3.2) : small * 2}>
                  {hand(p).map((c, i) => (
                    <DealIn key={c} dealing={deal.dealing} i={i} from={place === 'left' ? 'left' : place === 'right' ? 'right' : 'top'}>
                      <CardView layoutId={c} card={c} faceUp={shown.has(c)} width={small} transition={spring} />
                    </DealIn>
                  ))}
                </MiniFan>
              </>
            )
          }}
          center={(box) => {
            const cw = trickWidth(box, W * 1.25, n)
            return (
              <div data-trick-center className="absolute left-1/2 top-1/2">
                {table.map(({ player, card }, i) => {
                  const off = trickOffset(placeOf(player, viewer, n), n, box)
                  return (
                    <CardView
                      key={card}
                      data-trick={card}
                      layoutId={card}
                      card={card}
                      width={cw}
                      transition={spring}
                      slam={card === pendingCard && weightOf(heavy) > 0 ? (LAND_MS / 1000) * speedFactor() : true}
                      className="absolute"
                      style={{ left: -cw / 2 + off[0] * cw, top: -cw * 0.8 + off[1] * cw * 1.6, rotate: (i % 2 ? 5 : -4) + off[0] * 4, zIndex: i }}
                      highlight={m.pending && i === table.length - 1 ? 'pink' : null}
                    />
                  )
                })}
              </div>
            )
          }}
          tl={
            /* carte appena pescate, scoperte per tutti */
            <AnimatePresence>
              {n === 2 && s.drawn.length > 0 && !m.pending && !hiding && (
                <motion.div key={s.tricksPlayed} className="flex items-center gap-1.5 rounded-2xl bg-night-950/60 px-2 py-1.5" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <span className="font-tech text-[10px] text-muted [writing-mode:vertical-rl]">PESCATE</span>
                  {s.drawn.map((d) => (
                    <div key={d.card} className="flex flex-col items-center">
                      <CardView card={d.card} width={Math.round(small * 0.75)} />
                      <span className="mt-0.5 max-w-[3.5rem] truncate text-[10px] text-muted">{d.player === viewer && !cfg.spectator ? 'tu' : cfg.seats[d.player].name}</span>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          }
          bl={
            /* mazzo (solo in 2) */
            n === 2 && s.deck.length > 0 && !hiding ? (
              <div className="relative" style={{ width: small + 6, height: small * 1.6 + 14 }}>
                {s.deck.slice(0, 3).map((c, i) => (
                  <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute left-0 top-0" style={{ x: -i * 1.5, y: -i * 1.5 }} />
                ))}
                <span className="absolute bottom-0 left-0 whitespace-nowrap font-tech text-[10px] text-text/75">{carte(s.deck.length)}</span>
              </div>
            ) : null
          }
          tr={pile(1 - myTeam)}
          br={pile(myTeam)}
          me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={canPlay ? 'tocca a te' : undefined} />}
        >
          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <TurnBanner show={canPlay && table.length === 0 && s.tricksPlayed === 0 && !deal.dealing} />
          <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />
          <AnimatePresence>{summary && <RoundSummary r={summary} myTeam={myTeam} names={names} totals={s.totals} target={s.target} gate={gate} counted={counted} onCounted={() => setCounted(true)} />}</AnimatePresence>
        </SeatGrid>

        {/* la mia mano */}
        <div className="relative z-10 flex items-end justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex justify-center" style={{ height: W * 1.6 + 12 }} {...live.hand}>
            {sortHand(hand(viewer)).map((c, i, arr) => {
              const mid = (arr.length - 1) / 2
              const ok = legal.has(c)
              // le carte si sovrappongono quanto basta per stare tutte nello schermo,
              // contando anche quanto sporgono le carte inclinate ai lati del ventaglio
              const tilt = arr.length > 6 ? 2 : 6
              const avail = Math.min(window.innerWidth - 24, 900) - (arr.length > 6 ? W * 0.5 : 0)
              const overlap = -Math.max(4, arr.length > 1 ? (arr.length * W - avail) / (arr.length - 1) : 0)
              return (
                <DealIn key={c} dealing={deal.dealing} i={i} from="bottom" style={{ marginLeft: i ? overlap : 0 }}>
                  <LiveCard live={live} i={i} w={W}>
                  <CardView
                    layoutId={c}
                    card={c}
                    faceUp={!cfg.spectator}
                    width={W}
                    transition={spring}
                    className={clsx(ok ? 'cursor-pointer' : 'cursor-default', canPlay && !ok && 'opacity-45 saturate-50')}
                    style={{ rotate: (i - mid) * tilt, y: Math.abs(i - mid) * tilt, transformOrigin: 'bottom center' }}
                    whileHover={ok ? { y: -16, scale: 1.04 } : undefined}
                    whileTap={ok ? { scale: 0.97 } : undefined}
                    highlight={ok ? 'blue' : null}
                    flipIn
                    onClick={() => ok && m.submit(c)}
                  />
                  </LiveCard>
                </DealIn>
              )
            })}
          </div>
        </div>
      </LayoutGroup>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} tally={(done) => s.lastRound && <RoundTally r={s.lastRound} myTeam={myTeam} names={names} onDone={done} />} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

function RoundTable({ r, myTeam, names }: { r: TressetteRound; myTeam: number; names: string[] }) {
  const rows = [myTeam, 1 - myTeam]
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-muted">
          <th className="py-1 text-left font-normal">Ultima smazzata</th>
          {rows.map((t) => (
            <th key={t} className={clsx('py-1 font-normal', t === myTeam ? 'text-neon-cyan' : 'text-neon-pink')}>{t === myTeam ? (names[t] === 'Tu' ? 'Tu' : 'Noi') : names[myTeam] === 'Tu' ? names[t] : 'Loro'}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="py-1">Carte prese</td>
          {rows.map((t) => <td key={t} className="text-center tabular">{fmtThirds(r.thirds[t])}</td>)}
        </tr>
        <tr>
          <td className="py-1">Ultima mano</td>
          {rows.map((t) => <td key={t} className="text-center">{r.ultima === t ? '+1' : '–'}</td>)}
        </tr>
        <tr className="border-t border-white/10 font-semibold">
          <td className="py-1">Punti</td>
          {rows.map((t) => <td key={t} className={clsx('text-center font-display text-lg', t === myTeam ? 'text-neon-cyan' : 'text-neon-pink')}>{r.points[t]}</td>)}
        </tr>
      </tbody>
    </table>
  )
}

/** conta della smazzata: asso 1 punto, due, tre e figure un terzo, più l'ultima presa */
function RoundTally({ r, myTeam, names, onDone }: { r: TressetteRound; myTeam: number; names: string[]; onDone: () => void }) {
  return (
    <PointTally
      fmt={fmtThirds}
      onDone={onDone}
      sides={[myTeam, 1 - myTeam].map((t) => ({
        name: names[t],
        tone: t === myTeam ? 'blue' : 'pink',
        cards: r.taken[t].map((card) => ({ card, v: thirdsOf([card]) })).filter((x) => x.v > 0),
        extra: r.ultima === t ? [{ label: 'Ultima', v: 3 }] : [],
      }))}
    />
  )
}

function RoundSummary({ r, myTeam, names, totals, target, gate, counted, onCounted }: { counted: boolean; onCounted: () => void; r: TressetteRound; myTeam: number; names: string[]; totals: number[]; target: number; gate: Gate }) {
  return (
    <RoundOverlay>
        <h2 className="mb-3 text-center font-display text-2xl neon-text">Fine smazzata</h2>
        <RoundTally r={r} myTeam={myTeam} names={names} onDone={onCounted} />
        <motion.div className="mt-3" initial={false} animate={{ opacity: counted ? 1 : 0 }}>
        <RoundTable r={r} myTeam={myTeam} names={names} />
        <p className="mt-2 text-center text-xs text-muted">I terzi avanzati non contano.</p>
        <p className="mt-2 text-center text-sm text-muted">
          Totale: <span className="text-neon-cyan">{totals[myTeam]}</span> – <span className="text-neon-pink">{totals[1 - myTeam]}</span> · si gioca a {target}
        </p>
        </motion.div>
        <GateButton gate={gate} />
      </RoundOverlay>
  )
}
