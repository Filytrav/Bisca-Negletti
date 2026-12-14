import clsx from 'clsx'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { Coins, EyeOff } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { cardValue, fmt, scoreOf, settemezzo, type SHandResult, type SetteMezzoState, type SMove } from '../games/settemezzo/engine'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { DealIn, EndModal, HandoffCover, PlayerTag, relPos, ScoreChip, ShuffleIntro, Stamp, TopBar, TurnBanner, useDealIntro, useHandoff } from './common'
import { useCardSize } from './useCardSize'
import { useMatch, type MatchConfig } from './useMatch'
import type { GameViewProps } from './GameView'

const spring = { type: 'spring' as const, stiffness: 260, damping: 26 }

export default function SetteMezzoView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<SetteMezzoState, SMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n
  const W = useCardSize()
  const small = Math.round(W * 0.8)

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)

  // fine mano: si scoprono tutte le carte, poi nuova mescolata
  const [reveal, setReveal] = useState<SHandResult | null>(null)
  const [introHand, setIntroHand] = useState(0)
  const deal = useDealIntro(`${cfg.seed}-${introHand}`, m.hold)
  const handsSeen = useRef(0)
  const gotReale = useRef(false)
  useEffect(() => {
    const done = s.hand
    if (!s.lastHand || done <= handsSeen.current) return
    handsSeen.current = done
    const lh = s.lastHand
    setReveal(lh)
    if (lh.reale[viewer] && !lh.bust[viewer]) gotReale.current = true
    const d = lh.delta[viewer]
    if (d > 0) {
      sfx('take')
      burst(0.5, 0.75, Math.min(60, 10 + d))
    } else if (d < 0) sfx('lose')
    const hand = s.hand
    const over = s.over
    const t = setTimeout(() => {
      setReveal(null)
      if (!over) setIntroHand(hand)
    }, 3400 * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.hand, s.over])

  // la mano appena chiusa va mostrata subito, anche prima che l'effetto imposti `reveal`
  const shown = reveal ?? (s.lastHand && s.hand > handsSeen.current ? s.lastHand : null)
  const hiding = deal.intro && !shown
  const banco = shown ? shown.banco : s.banco
  const cardsOf = (p: number) => (hiding ? [] : shown ? shown.cards[p] : s.cards[p])
  const statusOf = (p: number) => (shown ? (shown.bust[p] ? 'bust' : 'stood') : s.status[p])

  // suoni e timbri
  const histLen = m.history.length
  const [stamp, setStamp] = useState<{ text: string; color: 'pink' | 'gold' | 'blue' } | null>(null)
  useEffect(() => {
    if (!histLen) return
    const last = m.history[histLen - 1]
    if (last.move.t === 'card') sfx('deal')
    else if (last.move.t === 'bet') sfx('card')
    // sballato / sette e mezzo per chi ha appena giocato (nello stato dopo la mossa)
    const p = last.player
    const cards = s.cards[p] ?? []
    const sc = cards.length ? scoreOf(cards) : 0
    if (s.hand > handsSeen.current || s.over) return // fine mano: parla il riepilogo
    if (last.move.t === 'card' && sc > 7.5) setStamp({ text: 'SBALLATO!', color: 'pink' })
    else if (last.move.t === 'card' && sc === 7.5) setStamp({ text: '7½!', color: 'gold' })
    else return
    const t = setTimeout(() => setStamp(null), 1100)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [histLen])

  const names = cfg.seats.map((x, i) => (i === viewer ? 'Tu' : x.name))
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">Fiches finali dopo {s.hand} mani. Vince chi ne ha di più.</p>,
      summary: {
        game: 'settemezzo' as const,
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

  const myTurn = m.canAct && m.current === viewer && !handoff.needCover && !shown && !hiding
  const moves = myTurn ? settemezzo.legalMoves(s) : []
  const betting = moves.length > 0 && moves[0].t === 'bet'
  const myCards = cardsOf(viewer)
  const myScore = myCards.length ? scoreOf(myCards) : 0

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="settemezzo">
        <ScoreChip label="Mano" value={`${Math.min(s.hand + 1, s.hands)}/${s.hands}`} />
        <ScoreChip label="Fiches" value={s.chips[viewer]} color="pink" />
      </TopBar>

      <LayoutGroup>
        <div className="neon-table felt relative m-2 flex-1 overflow-hidden rounded-[2rem] sm:m-4">
          <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap font-tech text-[10px] tracking-widest text-muted/60">IL PARI VA AL BANCO · REALE PAGA DOPPIO</p>
          {cfg.seats.map((seat, p) => {
            if (p === viewer) return null
            const pos = relPos(p, viewer, n)
            const cards = cardsOf(p)
            const visible = shown ? cards : cards.slice(1)
            const visibleScore = visible.reduce((t, c) => t + (shown ? 0 : cardValue(c)), 0)
            return (
              <div key={p} className={clsx('absolute flex flex-col items-center gap-1.5', POS_CLASS[pos])}>
                <div className="flex items-center gap-2">
                  <PlayerTag seat={seat} active={m.current === p && !m.over && !shown} offline={offline?.includes(p)} info={<Chips v={s.chips[p]} />} />
                </div>
                <SeatBadges banco={banco === p} bet={shown ? 0 : s.bets[p]} status={statusOf(p)} />
                <div className="flex -space-x-7">
                  {cards.map((c, i) => (
                    <DealIn key={c} dealing={deal.dealing} i={p} from={pos === 'left' ? 'left' : pos === 'right' ? 'right' : 'top'}>
                      <CardView layoutId={c} card={c} faceUp={!!shown || i > 0} width={small} transition={spring} />
                    </DealIn>
                  ))}
                </div>
                {cards.length > 0 && (
                  <ScorePill value={shown ? shown.totals[p] : visibleScore} partial={!shown} bust={statusOf(p) === 'bust'} delta={shown?.delta[p]} />
                )}
              </div>
            )
          })}

          {/* mazzo (nascosto mentre si scopre la mano: le carte della mano nuova non devono incrociarsi) */}
          {!hiding && !shown && (
            <div className={clsx('absolute top-1/2 -translate-y-1/2', n === 2 ? 'left-[6%]' : 'left-1/2 -translate-x-1/2')} style={{ width: small, height: small * 1.6 }}>
              {s.deck.slice(0, 4).map((c, i) => (
                <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute left-0 top-0" style={{ x: -i * 1.5, y: -i * 1.5 }} />
              ))}
            </div>
          )}

          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <TurnBanner show={myTurn && betting} text="Punta!" />
          <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
          <AnimatePresence>
            {shown && <HandResult r={shown} viewer={viewer} names={names} />}
          </AnimatePresence>
        </div>

        {/* le mie carte e i comandi */}
        <div className="relative z-10 flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2">
            <SeatBadges banco={banco === viewer} bet={shown ? 0 : s.bets[viewer]} status={statusOf(viewer)} />
            {myCards.length > 0 && <ScorePill value={shown ? shown.totals[viewer] : myScore} bust={statusOf(viewer) === 'bust'} delta={shown?.delta[viewer]} big />}
          </div>
          <div className="flex items-end justify-center" style={{ height: W * 1.6 + 8 }}>
            {myCards.map((c, i) => (
              <DealIn key={c} dealing={deal.dealing} i={viewer} from="bottom" className="relative" style={{ marginLeft: i ? (myCards.length > 4 ? -W * 0.45 : -W * 0.15) : 0 }}>
                <CardView layoutId={c} card={c} width={W} transition={spring} style={{ rotate: (i - (myCards.length - 1) / 2) * 5 }} />
                {i === 0 && !shown && (
                  <span className="absolute -top-2 left-1 z-10 flex items-center gap-1 rounded-full bg-night-950/90 px-1.5 py-0.5 text-[9px] text-muted">
                    <EyeOff size={10} /> coperta
                  </span>
                )}
              </DealIn>
            ))}
          </div>
          <div className="flex min-h-12 flex-wrap items-center justify-center gap-2">
            {myTurn && betting &&
              moves.map((mv) => (
                <Button key={mv.t === 'bet' ? mv.a : 0} icon={<Coins size={16} />} onClick={() => m.submit(mv)}>
                  Punta {mv.t === 'bet' ? mv.a : ''}
                </Button>
              ))}
            {myTurn && !betting && (
              <>
                {moves.some((mv) => mv.t === 'card') && <Button onClick={() => m.submit({ t: 'card' })}>Carta</Button>}
                <Button variant="outline" onClick={() => m.submit({ t: 'stop' })}>Sto</Button>
              </>
            )}
            {!myTurn && !m.over && !shown && !hiding && (
              <p className="text-sm text-muted">
                {s.turn === viewer ? 'Tocca a te…' : s.turn === s.banco ? `Gioca il banco: ${cfg.seats[s.turn].name}` : `Tocca a ${cfg.seats[s.turn].name}`}
              </p>
            )}
          </div>
        </div>
      </LayoutGroup>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over && !shown} info={endInfo && { ...endInfo, summary: { ...endInfo.summary, reale: gotReale.current }, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

function Chips({ v }: { v: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-neon-gold">
      <Coins size={11} /> {v}
    </span>
  )
}

function SeatBadges({ banco, bet, status }: { banco: boolean; bet: number; status: string }) {
  return (
    <div className="flex min-h-5 items-center gap-1">
      {banco && <span className="rounded-full bg-neon-gold px-2 py-0.5 font-tech text-[9px] text-night-950">BANCO</span>}
      {bet > 0 && (
        <span className="flex items-center gap-1 rounded-full border border-neon-gold/70 bg-night-950/70 px-2 py-0.5 font-tech text-[10px] text-neon-gold">
          <Coins size={10} /> {bet}
        </span>
      )}
      {status === 'stood' && <span className="rounded-full border border-neon-cyan/60 px-2 py-0.5 font-tech text-[9px] text-neon-cyan">STA</span>}
    </div>
  )
}

function ScorePill({ value, partial, bust, delta, big }: { value: number; partial?: boolean; bust?: boolean; delta?: number; big?: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={clsx('rounded-full px-2.5 py-0.5 font-display tabular', big ? 'text-xl' : 'text-sm', bust ? 'bg-neon-pink/20 text-neon-pink line-through' : 'bg-night-950/70 text-neon-cyan')}>
        {partial ? (value ? `? + ${fmt(value)}` : '?') : fmt(value)}
      </span>
      {delta !== undefined && delta !== 0 && (
        <motion.span initial={{ scale: 0, y: 10 }} animate={{ scale: 1, y: 0 }} className={clsx('font-display', big ? 'text-xl' : 'text-sm', delta > 0 ? 'text-neon-gold' : 'text-neon-pink')}>
          {delta > 0 ? '+' : ''}
          {delta}
        </motion.span>
      )}
    </div>
  )
}

function HandResult({ r, viewer, names }: { r: SHandResult; viewer: number; names: string[] }) {
  const d = r.delta[viewer]
  const text = r.reale[viewer] && d > 0 ? 'Sette e mezzo reale!' : d > 0 ? 'Mano vinta' : d < 0 ? (r.bust[viewer] ? 'Sballato' : 'Mano persa') : viewer === r.banco ? 'Pari e patta' : 'Nessuna puntata'
  return (
    <motion.div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 flex -translate-y-1/2 justify-center" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
      <div className="rounded-2xl border border-neon-gold/60 bg-night-950/85 px-5 py-3 text-center backdrop-blur">
        <p className={clsx('font-display text-2xl', d > 0 ? 'text-neon-gold' : d < 0 ? 'text-neon-pink' : 'text-text')}>{text}</p>
        <p className="mt-1 text-xs text-muted">
          Banco: {names[r.banco]} con {r.bust[r.banco] ? 'sballato' : fmt(r.totals[r.banco])}
        </p>
      </div>
    </motion.div>
  )
}

const POS_CLASS = {
  top: 'left-1/2 top-3 -translate-x-1/2',
  left: 'left-2 top-[34%]',
  right: 'right-2 top-[34%]',
  bottom: 'hidden',
}
