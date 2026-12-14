import clsx from 'clsx'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CardId } from '../core/cards'
import { teamOf } from '../core/engine'
import { burst, sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { thirdsOf, tressette, type TressetteRound, type TressetteState } from '../games/tressette/engine'
import { CardView } from '../ui/CardView'
import { DealIn, EndModal, HandoffCover, PlayerTag, relPos, ScoreChip, ShuffleIntro, Stamp, teamNames, TopBar, TurnBanner, useDealIntro, useHandoff, cheer, useFlash } from './common'
import { useCardSize } from './useCardSize'
import { useMatch, type MatchConfig } from './useMatch'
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
  const small = Math.round(W * 0.6)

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
        const round = s.round
        const t = setTimeout(() => {
          setSummary(null)
          setIntroRound(round)
        }, 4000 * speedFactor())
        return () => clearTimeout(t)
      }
    }
  }, [s.round, s.over, s.lastRound])

  const pendingCard = m.pending?.move
  const table = m.pending ? [...s.table, { player: m.pending.player, card: m.pending.move }] : s.table
  const hiding = deal.intro || !!summary
  const hand = (p: number) => (hiding ? [] : s.hands[p].filter((c) => c !== pendingCard))

  // suoni e timbri
  const histLen = m.history.length
  useEffect(() => {
    if (histLen) sfx('card')
  }, [histLen])
  const [stamp, setStamp] = useState<string | null>(null)
  const freshTrick = useFlash(s.tricksPlayed)
  useEffect(() => {
    if (!s.tricksPlayed || !s.lastTrick) return
    sfx('take')
    const t3 = thirdsOf(s.lastTrick.cards.map((c) => c.card))
    if (t3 >= 3) cheer(cfg.seats[s.lastTrick.winner])
    if (t3 >= 4) {
      setStamp(`+${fmtThirds(t3)}`)
      burst(0.5, teamOf(s.lastTrick.winner, n) === myTeam ? 0.7 : 0.3, 30)
      const t = setTimeout(() => setStamp(null), 1100)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.tricksPlayed, s.round])

  const names = teamNames(cfg.seats, viewer)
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
        bestRound: s.lastRound?.points[myTeam],
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, myTeam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  // obiettivo "smazzata perfetta" anche nelle smazzate intermedie
  const bestRound = useRef(0)
  if (s.lastRound) bestRound.current = Math.max(bestRound.current, s.lastRound.points[myTeam])

  const canPlay = m.canAct && m.current === viewer && !handoff.needCover && !hiding
  const legal = canPlay ? new Set(tressette.legalMoves(s)) : new Set<CardId>()

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="tressette">
        <ScoreChip label="Noi" value={s.totals[myTeam]} />
        <ScoreChip label="Loro" value={s.totals[1 - myTeam]} color="pink" />
        <span className="hidden font-tech text-[10px] text-muted sm:inline">A {s.target}</span>
      </TopBar>

      <LayoutGroup>
        <div className="neon-table felt relative m-2 flex-1 overflow-hidden rounded-[2rem] sm:m-4">
          {cfg.seats.map((seat, p) => {
            if (p === viewer) return null
            const pos = relPos(p, viewer, n)
            const shown = new Set(s.shown[p])
            return (
              <div key={p} className={clsx('absolute flex items-center gap-2', POS_CLASS[pos])}>
                <PlayerTag seat={seat} active={m.current === p && !m.over} info={n === 4 ? (teamOf(p, 4) === myTeam ? 'compagno' : 'avversario') : `${s.hands[p].length} carte`} offline={offline?.includes(p)} />
                <div className={clsx('flex', (pos === 'left' || pos === 'right') && 'flex-col')}>
                  {hand(p).map((c, i, arr) => (
                    <DealIn
                      key={c}
                      dealing={deal.dealing}
                      i={i}
                      from={pos === 'left' ? 'left' : pos === 'right' ? 'right' : 'top'}
                      style={i ? (pos === 'top' ? { marginLeft: -(small - Math.min(small * 0.6, 220 / Math.max(1, arr.length - 1))) } : { marginTop: -(small * 1.6 - Math.min(small * 0.5, 200 / Math.max(1, arr.length - 1))) }) : undefined}
                    >
                      <CardView layoutId={c} card={c} faceUp={shown.has(c)} width={small} transition={spring} style={{ rotate: pos === 'left' ? 90 : pos === 'right' ? -90 : 180 }} />
                    </DealIn>
                  ))}
                </div>
              </div>
            )
          })}

          {/* mazzo (solo in 2) */}
          {n === 2 && s.deck.length > 0 && !hiding && (
            <div className="absolute left-[4%] top-1/2 -translate-y-1/2" style={{ width: small, height: small * 1.6 }}>
              {s.deck.slice(0, 3).map((c, i) => (
                <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute left-0 top-0" style={{ x: -i * 1.5, y: -i * 1.5 }} />
              ))}
              <span className="absolute -bottom-6 left-0 whitespace-nowrap font-tech text-[11px] text-muted">{s.deck.length} carte</span>
            </div>
          )}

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
            const cards = s.lastTrick && teamOf(s.lastTrick.winner, n) === team && !m.pending && !hiding ? s.lastTrick.cards.map((c) => c.card) : []
            const count = hiding ? 0 : s.taken[team].length
            const mineTeam = team === myTeam
            return (
              <div key={team} className={clsx('absolute', mineTeam ? 'bottom-3 right-3' : 'right-3 top-3')} style={{ width: small, height: small * 1.6 }}>
                {count > cards.length && <CardView faceUp={false} width={small} className="absolute inset-0" style={{ rotate: mineTeam ? 8 : -8 }} />}
                {cards.map((c, i) => (
                  <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute inset-0" style={{ rotate: (mineTeam ? 8 : -8) + i * 3 }} highlight={freshTrick ? (mineTeam ? 'blue' : 'pink') : null} />
                ))}
                {count > 0 && <span className={clsx('absolute -left-3 -top-2 z-10 whitespace-nowrap rounded-full px-1.5 font-tech text-[10px] text-white', mineTeam ? 'bg-neon-blue' : 'bg-neon-pink')}>{fmtThirds(thirdsOf(s.taken[team]))}</span>}
              </div>
            )
          })}

          {/* carte appena pescate, scoperte per tutti */}
          <AnimatePresence>
            {n === 2 && s.drawn.length > 0 && !m.pending && !hiding && (
              <motion.div key={s.tricksPlayed} className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-2xl bg-night-950/60 px-2 py-1.5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <span className="font-tech text-[10px] text-muted">PESCATE</span>
                {s.drawn.map((d) => (
                  <div key={d.card} className="flex flex-col items-center">
                    <CardView card={d.card} width={Math.round(small * 0.6)} />
                    <span className="mt-0.5 max-w-[3.5rem] truncate text-[9px] text-muted">{d.player === viewer ? 'tu' : cfg.seats[d.player].name}</span>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <TurnBanner show={canPlay && table.length === 0 && s.tricksPlayed === 0 && !deal.dealing} />
          <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />
          <AnimatePresence>{summary && <RoundSummary r={summary} myTeam={myTeam} names={names} totals={s.totals} target={s.target} />}</AnimatePresence>
        </div>

        {/* la mia mano */}
        <div className="relative z-10 flex items-end justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex justify-center" style={{ height: W * 1.6 + 12 }}>
            {hand(viewer).map((c, i, arr) => {
              const mid = (arr.length - 1) / 2
              const ok = legal.has(c)
              const overlap = arr.length > 7 ? -W * 0.42 : arr.length > 5 ? -W * 0.25 : -4
              return (
                <DealIn key={c} dealing={deal.dealing} i={i} from="bottom" style={{ marginLeft: i ? overlap : 0 }}>
                  <CardView
                    layoutId={c}
                    card={c}
                    width={W}
                    transition={spring}
                    className={clsx(ok ? 'cursor-pointer' : 'cursor-default', canPlay && !ok && 'opacity-45 saturate-50')}
                    style={{ rotate: (i - mid) * (arr.length > 6 ? 3 : 6), y: Math.abs(i - mid) * (arr.length > 6 ? 3 : 6), transformOrigin: 'bottom center' }}
                    whileHover={ok ? { y: -16, scale: 1.04 } : undefined}
                    whileTap={ok ? { scale: 0.97 } : undefined}
                    highlight={ok ? 'blue' : null}
                    flipIn
                    onClick={() => ok && m.submit(c)}
                  />
                </DealIn>
              )
            })}
          </div>
        </div>
      </LayoutGroup>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} info={endInfo && { ...endInfo, summary: { ...endInfo.summary, bestRound: bestRound.current }, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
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
            <th key={t} className={clsx('py-1 font-normal', t === myTeam ? 'text-neon-cyan' : 'text-neon-pink')}>{t === myTeam ? (names[t] === 'Tu' ? 'Tu' : 'Noi') : 'Loro'}</th>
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

function RoundSummary({ r, myTeam, names, totals, target }: { r: TressetteRound; myTeam: number; names: string[]; totals: number[]; target: number }) {
  return (
    <motion.div className="absolute inset-0 z-30 flex items-center justify-center bg-night-950/70 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="neon-panel w-full max-w-sm rounded-3xl p-5" initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }}>
        <h2 className="mb-3 text-center font-display text-2xl neon-text">Fine smazzata</h2>
        <RoundTable r={r} myTeam={myTeam} names={names} />
        <p className="mt-3 text-center text-xs text-muted">I terzi avanzati non contano.</p>
        <p className="mt-2 text-center text-sm text-muted">
          Totale: <span className="text-neon-cyan">{totals[myTeam]}</span> – <span className="text-neon-pink">{totals[1 - myTeam]}</span> · si gioca a {target}
        </p>
      </motion.div>
    </motion.div>
  )
}

const POS_CLASS = {
  top: 'left-1/2 top-3 -translate-x-1/2 flex-col',
  left: 'left-3 top-[28%] flex-col',
  right: 'right-3 top-[28%] flex-col',
  bottom: 'hidden',
}
const OFFSET: Record<string, [number, number]> = { bottom: [0, 0.6], top: [0, -0.6], left: [-1, 0], right: [1, 0] }
