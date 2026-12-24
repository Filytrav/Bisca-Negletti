import clsx from 'clsx'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { Coins, EyeOff } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { cardValue, fmt, scoreOf, settemezzo, type SHandResult, type SetteMezzoState, type SMove } from '../games/settemezzo/engine'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { DealIn, EndModal, HandoffCover, PlayerTag, ScoreChip, ShuffleIntro, Stamp, TopBar, TurnBanner, useDealIntro, useHandoff, cheer, isMe } from './common'
import { clutch } from './Clutch'
import { isShort, useCardSize } from './useCardSize'
import { MiniFan, SeatGrid } from './Seats'
import { useFacts, useMatch, type MatchConfig } from './useMatch'
import { GateButton, useRoundGate } from './roundGate'
import type { GameViewProps } from './GameView'

const spring = { type: 'spring' as const, stiffness: 260, damping: 26 }

export default function SetteMezzoView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<SetteMezzoState, SMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n
  const W = useCardSize()
  const small = Math.round(W * (isShort() ? 0.58 : 0.8))

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)

  // fine mano: si scoprono tutte le carte, poi nuova mescolata
  const [reveal, setReveal] = useState<SHandResult | null>(null)
  const [introHand, setIntroHand] = useState(0)
  const deal = useDealIntro(`${cfg.seed}-${introHand}`, m.hold)
  const handsSeen = useRef(0)
  useEffect(() => {
    const done = s.hand
    if (!s.lastHand || done <= handsSeen.current) return
    handsSeen.current = done
    const lh = s.lastHand
    setReveal(lh)
    lh.delta.forEach((x, p) => (x > 0 ? cheer(cfg.seats[p]) : lh.bust[p] ? cheer(cfg.seats[p], 'bad') : null))
    const d = lh.delta[viewer]
    if (lh.reale.some((r, p) => r && !lh.bust[p])) clutch('SETTE E MEZZO REALE!', lh.reale[viewer] ? 'gold' : 'pink')
    if (lh.reale[viewer] && !lh.bust[viewer]) sfx('sette')
    else if (lh.bust[viewer]) sfx('bust')
    if (d > 0) {
      sfx('chips')
      burst(0.5, 0.75, Math.min(60, 10 + d))
    } else if (d < 0 && !lh.bust[viewer]) sfx('handLose')
    // ultima mano: il riepilogo della partita arriva da solo; le altre aspettano "Avanti"
    if (!s.over) {
      m.pause(true)
      return
    }
    const t = setTimeout(() => setReveal(null), 3400 * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.hand, s.over])
  const gate = useRoundGate(cfg, reveal && !s.over ? `mano-${s.hand}` : null, 3400)
  useEffect(() => {
    if (!reveal || s.over || !gate.done) return
    setReveal(null)
    setIntroHand(s.hand)
    m.pause(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.done, reveal])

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
    setStamp(null) // la scritta di prima non deve restare se la mossa dopo arriva in fretta
    if (!histLen) return
    const last = m.history[histLen - 1]
    if (last.move.t === 'card') sfx('deal')
    else if (last.move.t === 'bet') sfx('chips')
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

  const names = cfg.seats.map((x, i) => (isMe(i, viewer) ? 'Tu' : x.name))
  const facts = useFacts(cfg, m.history, viewer)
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
      live: () => ({ reale: facts().reale }),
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
        <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Fiches'} value={s.chips[viewer]} color="pink" />
      </TopBar>

      <LayoutGroup>
        <SeatGrid
          n={n}
          viewer={viewer}
          seat={(p, place) => {
            const cards = cardsOf(p)
            const visible = shown ? cards : cards.slice(1)
            const visibleScore = visible.reduce((t, c) => t + (shown ? 0 : cardValue(c)), 0)
            return (
              <div data-seat={p} className={clsx('flex flex-col items-center gap-1.5 [@media(min-aspect-ratio:1/1)]:gap-3', place === 'right' || place === 'topRight' ? '[@media(min-aspect-ratio:1/1)]:flex-row-reverse' : '[@media(min-aspect-ratio:1/1)]:flex-row')}>
                <div className="flex flex-col items-center gap-1.5">
                <PlayerTag narrow={n > 3} seat={cfg.seats[p]} active={m.current === p && !m.over && !shown} offline={offline?.includes(p)} info={<Chips v={s.chips[p]} />} />
                <SeatBadges banco={banco === p} bet={shown ? 0 : s.bets[p]} status={statusOf(p)} />
                </div>
                <div className="flex flex-col items-center gap-1.5">
                <MiniFan cardW={small} maxW={place === 'top' ? small * 3 : small * 1.9}>
                  {cards.map((c, i) => (
                    <DealIn key={c} dealing={deal.dealing} i={p} from={place === 'left' ? 'left' : place === 'right' ? 'right' : 'top'}>
                      <CardView layoutId={c} card={c} faceUp={!!shown || i > 0} width={small} transition={spring} />
                    </DealIn>
                  ))}
                </MiniFan>
                {cards.length > 0 && <ScorePill value={shown ? shown.totals[p] : visibleScore} partial={!shown} bust={statusOf(p) === 'bust'} delta={shown?.delta[p]} />}
                </div>
              </div>
            )
          }}
          center={() => (
            <>
              {/* mazzo (nascosto mentre si scopre la mano: le carte della mano nuova non devono incrociarsi) */}
              {!hiding && !shown && (
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: small, height: small * 1.6 }}>
                  {s.deck.slice(0, 4).map((c, i) => (
                    <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute left-0 top-0" style={{ x: -i * 1.5, y: -i * 1.5 }} />
                  ))}
                </div>
              )}
            </>
          )}
          me={!shown && <p className="pointer-events-none shrink-0 whitespace-nowrap rounded-lg bg-night-950/75 px-2 py-0.5 text-center text-[11px] text-muted">Il pari va al banco · il reale paga doppio</p>}
        >
          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <TurnBanner show={myTurn && betting} text="Punta!" />
          <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
          <AnimatePresence>{shown && <HandResult r={shown} viewer={viewer} names={names} watching={cfg.spectator} />}</AnimatePresence>
        </SeatGrid>

        {/* le mie carte e i comandi */}
        <div className="relative z-10 flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2" data-seat={viewer}>
            <SeatBadges banco={banco === viewer} bet={shown ? 0 : s.bets[viewer]} status={statusOf(viewer)} />
            {myCards.length > 0 && (!cfg.spectator || shown) && <ScorePill value={shown ? shown.totals[viewer] : myScore} bust={statusOf(viewer) === 'bust'} delta={shown?.delta[viewer]} big />}
          </div>
          <div className="flex items-end justify-center" style={{ height: W * 1.6 + 8 }}>
            {myCards.map((c, i) => (
              <DealIn key={c} dealing={deal.dealing} i={viewer} from="bottom" className="relative" style={{ marginLeft: i ? (myCards.length > 4 ? -W * 0.45 : -W * 0.15) : 0 }}>
                <CardView layoutId={c} card={c} faceUp={!cfg.spectator || !!shown || i > 0} flipIn width={W} transition={spring} style={{ rotate: (i - (myCards.length - 1) / 2) * 5 }} />
                {i === 0 && !shown && (
                  <span className="absolute -top-2 left-1 z-10 flex items-center gap-1 rounded-full bg-night-950/90 px-1.5 py-0.5 text-[10px] text-muted">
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
            {reveal && !s.over && <GateButton gate={gate} label="Prossima mano" />}
            {!myTurn && !m.over && !shown && !hiding && (
              <p className="text-sm text-muted">
                {s.turn === viewer && !cfg.spectator ? 'Tocca a te…' : s.turn === s.banco ? `Gioca il banco: ${cfg.seats[s.turn].name}` : `Tocca a ${cfg.seats[s.turn].name}`}
              </p>
            )}
          </div>
        </div>
      </LayoutGroup>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      {reveal && <ChipFlow key={s.hand} r={reveal} />}
      <EndModal open={m.over && !shown} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

/** fiches che volano dal banco ai vincitori (o dai perdenti al banco) */
function ChipFlow({ r }: { r: SHandResult }) {
  const [flights, setFlights] = useState<{ id: string; from: DOMRect; to: DOMRect; delay: number }[]>([])
  useEffect(() => {
    const rect = (p: number) => document.querySelector(`[data-seat="${p}"]`)?.getBoundingClientRect()
    const out: typeof flights = []
    r.delta.forEach((d, p) => {
      if (p === r.banco || !d) return
      const a = rect(d > 0 ? r.banco : p)
      const b = rect(d > 0 ? p : r.banco)
      if (!a || !b) return
      const n = Math.min(8, Math.max(2, Math.round(Math.abs(d) / 5)))
      for (let i = 0; i < n; i++) out.push({ id: `${p}-${i}`, from: a, to: b, delay: 0.5 + i * 0.07 + p * 0.05 })
    })
    setFlights(out)
    if (out.length) setTimeout(() => sfx('chips'), 900)
  }, [r])
  return (
    <div className="pointer-events-none fixed inset-0 z-40">
      {flights.map((f) => {
        const fx = f.from.left + f.from.width / 2 - 10
        const fy = f.from.top + f.from.height / 2 - 10
        const tx = f.to.left + f.to.width / 2 - 10
        const ty = f.to.top + f.to.height / 2 - 10
        return (
          <motion.span
            key={f.id}
            className="absolute flex h-5 w-5 items-center justify-center rounded-full border-2 border-dashed border-white/80 bg-neon-gold shadow-[0_0_10px_#ffd166]"
            initial={{ left: fx, top: fy, opacity: 0, scale: 0.4 }}
            animate={{ left: [fx, (fx + tx) / 2, tx], top: [fy, Math.min(fy, ty) - 60, ty], opacity: [0, 1, 1, 0], scale: [0.4, 1.1, 1, 0.6] }}
            transition={{ duration: 0.9, delay: f.delay * speedFactor(), ease: 'easeInOut' }}
          />
        )
      })}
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
      {banco && <span className="rounded-full bg-neon-gold px-2 py-0.5 font-tech text-[10px] text-night-950">BANCO</span>}
      {bet > 0 && (
        <span className="flex items-center gap-1 rounded-full border border-neon-gold/70 bg-night-950/70 px-2 py-0.5 font-tech text-[10px] text-neon-gold">
          <Coins size={10} /> {bet}
        </span>
      )}
      {status === 'stood' && <span className="rounded-full border border-neon-cyan/60 px-2 py-0.5 font-tech text-[10px] text-neon-cyan">STA</span>}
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

function HandResult({ r, viewer, names, watching }: { r: SHandResult; viewer: number; names: string[]; watching?: boolean }) {
  const d = watching ? 0 : r.delta[viewer]
  const text = watching ? 'Fine mano' : r.reale[viewer] && d > 0 ? 'Sette e mezzo reale!' : d > 0 ? 'Mano vinta' : d < 0 ? (r.bust[viewer] ? 'Sballato' : 'Mano persa') : viewer === r.banco ? 'Pari e patta' : 'Nessuna puntata'
  return (
    <motion.div className="pointer-events-none absolute inset-x-0 bottom-3 z-30 flex justify-center" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
      <div className="rounded-2xl border border-neon-gold/60 max-w-[11.5rem] bg-night-950/90 px-3 py-2 text-center sm:max-w-none sm:px-5">
        <p className={clsx('font-display text-xl leading-tight sm:text-2xl', d > 0 ? 'text-neon-gold' : d < 0 ? 'text-neon-pink' : 'text-text')}>{text}</p>
        <p className="mt-1 text-xs text-muted">
          Banco: {names[r.banco]} con {r.bust[r.banco] ? 'sballato' : fmt(r.totals[r.banco])}
        </p>
      </div>
    </motion.div>
  )
}
