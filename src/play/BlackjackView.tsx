import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Coins } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { blackjack, isBlackjack, rankOf, suitOf, totalOf, type BJCard, type BJHand, type BJHandResult, type BJMove, type BJOutcome, type BlackjackState } from '../games/blackjack/engine'
import { Button } from '../ui/Button'
import { DON_FICHES, DonFichesFace } from '../ui/DonFiches'
import { CardView } from '../ui/CardView'
import { FrenchCard, FrenchPipCard, type FrenchFigure, type FrenchRank } from '../ui/FrenchCard'
import { EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TopBar, TurnBanner, useHandoff, cheer } from './common'
import { clutch } from './Clutch'
import { useCardSize } from './useCardSize'
import { useMatch, type MatchConfig } from './useMatch'
import { GateButton, useRoundGate } from './roundGate'
import type { GameViewProps } from './GameView'

const OUTCOME_TEXT: Record<BJOutcome, string> = { blackjack: 'Blackjack!', win: 'Vinta', push: 'Pari', lose: 'Persa', bust: 'Sballato' }

/** Una carta del Blackjack: figure illustrate, assi e numeri disegnati; coperta = retro del mazzo. */
function BJCardView({ id, width, faceUp = true, i = 0 }: { id: BJCard; width: number; faceUp?: boolean; i?: number }) {
  const r = rankOf(id)
  const s = suitOf(id)
  const anim = { initial: { y: -90, x: 30, opacity: 0, rotate: 8 }, animate: { y: 0, x: 0, opacity: 1, rotate: 0 }, transition: { type: 'spring' as const, stiffness: 260, damping: 22, delay: i * 0.05 } }
  if (!faceUp) return <CardView faceUp={false} width={width} {...anim} />
  if (r === 'J' || r === 'Q' || r === 'K') return <FrenchCard figure={r as FrenchFigure} suit={s} width={width} {...anim} />
  return <FrenchPipCard rank={r as FrenchRank} suit={s} width={width} {...anim} />
}

function Fan({ cards, width, hideSecond, active }: { cards: BJCard[]; width: number; hideSecond?: boolean; active?: boolean }) {
  return (
    <div className={clsx('flex items-end rounded-xl p-1 transition', active && 'bg-neon-cyan/10 ring-2 ring-neon-cyan/70')}>
      {cards.map((c, i) => (
        <div key={c} style={{ marginLeft: i ? -width * (cards.length > 4 ? 0.62 : 0.4) : 0, zIndex: i }}>
          <BJCardView id={c} width={width} faceUp={!(hideSecond && i === 1)} i={i} />
        </div>
      ))}
    </div>
  )
}

function TotalPill({ cards, hideSecond, outcome, big }: { cards: BJCard[]; hideSecond?: boolean; outcome?: BJOutcome; big?: boolean }) {
  if (!cards.length) return null
  const t = totalOf(hideSecond ? cards.slice(0, 1) : cards)
  const bust = t.total > 21
  const bj = !hideSecond && isBlackjack({ cards })
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-display tabular', big ? 'text-lg' : 'text-xs', bust ? 'bg-neon-pink/20 text-neon-pink' : bj ? 'bg-neon-gold/25 text-neon-gold' : 'bg-night-950/75 text-neon-cyan')}>
      {hideSecond ? `${t.total} + ?` : bj ? 'BJ' : t.soft && t.total < 21 ? `${t.total - 10}/${t.total}` : t.total}
      {outcome && <span className={clsx('font-tech text-[10px] uppercase', outcome === 'win' || outcome === 'blackjack' ? 'text-neon-gold' : outcome === 'push' ? 'text-text' : 'text-neon-pink')}>{OUTCOME_TEXT[outcome]}</span>}
    </span>
  )
}

function BetChip({ v }: { v: number }) {
  if (!v) return null
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-neon-gold/70 bg-night-950/70 px-2 py-0.5 font-tech text-[10px] text-neon-gold">
      <Coins size={10} /> {v}
    </span>
  )
}

export default function BlackjackView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<BlackjackState, BJMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n
  const W = useCardSize()
  const small = Math.round(W * 0.5)
  const dealerW = Math.round(W * 0.8)

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)

  // fine mano: si scopre il banco e si pagano le puntate, poi "Prossima mano"
  const [reveal, setReveal] = useState<BJHandResult | null>(null)
  const handsSeen = useRef(0)
  const bjCount = useRef(0)
  useEffect(() => {
    if (!s.lastHand || s.hand <= handsSeen.current) return
    handsSeen.current = s.hand
    const lh = s.lastHand
    setReveal(lh)
    lh.delta.forEach((d, p) => (d > 0 ? cheer(cfg.seats[p]) : d < 0 ? cheer(cfg.seats[p], 'bad') : null))
    const mine = lh.outcomes[viewer] ?? []
    if (mine.includes('blackjack')) {
      bjCount.current++
      clutch('BLACKJACK!', 'gold')
    } else if (lh.dealerBJ) clutch('BLACKJACK DEL BANCO', 'pink')
    const d = lh.delta[viewer]
    if (d > 0) {
      sfx('chips')
      burst(0.5, 0.75, Math.min(60, 10 + d))
    } else if (d < 0) sfx('lose')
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
    m.pause(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.done, reveal])

  const shown = reveal ?? (s.lastHand && s.hand > handsSeen.current ? s.lastHand : null)
  const dealer = shown ? shown.dealer : s.dealer
  const hideHole = !shown && s.phase === 'play'
  const handsOf = (p: number): BJHand[] => (shown ? shown.hands[p] : s.seats[p]) ?? []

  // suoni e timbri delle mosse
  const histLen = m.history.length
  const [stamp, setStamp] = useState<{ text: string; color: 'pink' | 'gold' | 'blue' } | null>(null)
  useEffect(() => {
    if (!histLen) return
    const last = m.history[histLen - 1]
    const t = last.move.t
    if (t === 'bet') sfx('chips')
    else if (t === 'hit' || t === 'double' || t === 'split') sfx('deal')
    if (s.hand > handsSeen.current || s.over) return
    const h = s.seats[last.player]?.[s.turn === last.player ? s.sub : s.seats[last.player].length - 1]
    if (t === 'double') setStamp({ text: 'RADDOPPIO!', color: 'gold' })
    else if (t === 'split') setStamp({ text: 'DIVISA!', color: 'blue' })
    else if (t === 'hit' && h && totalOf(h.cards).total > 21) setStamp({ text: 'SBALLATO!', color: 'pink' })
    else return
    const tm = setTimeout(() => setStamp(null), 1100)
    return () => clearTimeout(tm)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [histLen])

  const names = n === 1 ? ['Tu', DON_FICHES] : cfg.seats.map((x, i) => (i === viewer ? 'Tu' : x.name))
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">{n === 1 ? `Hai finito con ${s.chips[0]} fiches (partivi da 100).` : `Fiches finali dopo ${s.hand} mani. Vince chi ne ha di più.`}</p>,
      summary: {
        game: 'blackjack' as const,
        vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined,
        online: cfg.mode === 'online',
      },
      live: () => ({ flags: bjCount.current > 0 ? ['blackjack'] : [] }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const myTurn = m.canAct && m.current === viewer && !handoff.needCover && !shown
  const moves = myTurn ? blackjack.legalMoves(s) : []
  const betting = myTurn && s.phase === 'bet'
  const has = (t: BJMove['t']) => moves.some((x) => x.t === t)
  const myHands = handsOf(viewer)
  const others = Array.from({ length: n }, (_, p) => p).filter((p) => p !== viewer)
  // con tanti giocatori la fila scorre: chi gioca resta in vista
  const rowRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    rowRef.current?.querySelector(`[data-bj-seat="${m.current}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [m.current])

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="blackjack">
        <ScoreChip label="Mano" value={`${Math.min(s.hand + 1, s.hands)}/${s.hands}`} />
        <ScoreChip label="Fiches" value={s.chips[viewer]} color="pink" />
      </TopBar>

      <div className="relative flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto px-3 pt-2">
        {/* banco */}
        <div className="flex shrink-0 flex-col items-center gap-1.5">
          <span className="flex items-center gap-2">
            <DonFichesFace size={34} talking={!!shown} />
            <span className="rounded-full bg-neon-gold px-3 py-0.5 font-tech text-[10px] tracking-widest text-night-950">BANCO · {DON_FICHES.toUpperCase()}</span>
          </span>
          <div style={{ minHeight: dealerW * 1.6 }} className="flex items-end">
            <Fan cards={dealer} width={dealerW} hideSecond={hideHole} />
          </div>
          <TotalPill cards={dealer} hideSecond={hideHole} big />
          {shown ? (
            <motion.p key={s.hand} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.6, type: 'spring', stiffness: 400, damping: 14 }} className={clsx('font-display text-xl', shown.delta[viewer] > 0 ? 'text-neon-gold' : shown.delta[viewer] < 0 ? 'text-neon-pink' : 'text-text')}>
              {shown.delta[viewer] > 0 ? `+${shown.delta[viewer]} fiches` : shown.delta[viewer] < 0 ? `${shown.delta[viewer]} fiches` : (shown.hands[viewer]?.length ?? 0) ? 'Pari: riprendi la puntata' : 'Mano finita'}
            </motion.p>
          ) : (
            <p className="font-tech text-[9px] tracking-wider text-muted/70">IL BANCO TIRA FINO A 17 · BLACKJACK PAGA 3 A 2</p>
          )}
        </div>

        {/* gli altri giocatori */}
        {others.length > 0 && (
          <div ref={rowRef} className={clsx('flex w-full max-w-3xl shrink-0 gap-2 overflow-x-auto pb-1', others.length <= 2 ? 'justify-center' : 'snap-x')}>
            {others.map((p) => {
              const hs = handsOf(p)
              return (
                <div key={p} data-bj-seat={p} className={clsx('flex min-w-[9rem] shrink-0 snap-center flex-col items-center gap-1 rounded-2xl border bg-night-950/40 p-1.5', m.current === p && !shown && !m.over ? 'border-neon-cyan/70' : 'border-white/10')}>
                  <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over && !shown} offline={offline?.includes(p)} info={<span className="inline-flex items-center gap-1 text-neon-gold"><Coins size={11} /> {s.chips[p]}</span>} />
                  <div className="flex gap-1">
                    {hs.map((h, i) => (
                      <div key={i} className="flex flex-col items-center gap-0.5">
                        <Fan cards={h.cards} width={small} active={!shown && m.current === p && s.sub === i && s.phase === 'play'} />
                        <div className="flex items-center gap-1">
                          <BetChip v={h.bet} />
                          <TotalPill cards={h.cards} outcome={shown?.outcomes[p]?.[i]} />
                        </div>
                      </div>
                    ))}
                    {!hs.length && <span className="py-2 text-[11px] text-muted">{s.chips[p] < 5 ? 'Senza fiches' : s.phase === 'bet' && s.turn === p ? 'Punta…' : 'Aspetta'}</span>}
                  </div>
                  {shown && shown.delta[p] !== 0 && <span className={clsx('font-display text-sm', shown.delta[p] > 0 ? 'text-neon-gold' : 'text-neon-pink')}>{shown.delta[p] > 0 ? '+' : ''}{shown.delta[p]}</span>}
                </div>
              )
            })}
          </div>
        )}

        <TurnBanner show={betting} text="Punta!" low />
        <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
      </div>

      {/* le mie mani e i comandi */}
      <div className="relative z-10 flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-end justify-center gap-4" style={{ minHeight: W * 1.6 + 30 }}>
          {myHands.map((h, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1.5">
                <BetChip v={h.bet} />
                <TotalPill cards={h.cards} outcome={shown?.outcomes[viewer]?.[i]} big />
              </div>
              <Fan cards={h.cards} width={myHands.length > 1 ? Math.round(W * 0.85) : W} active={!shown && myTurn && s.sub === i && s.phase === 'play' && myHands.length > 1} />
            </div>
          ))}
          {!myHands.length && <p className="pb-6 text-sm text-muted">{s.chips[viewer] < 5 && s.phase === 'bet' ? 'Hai finito le fiches: guardi la mano.' : ''}</p>}
        </div>
        <div className="flex min-h-12 flex-wrap items-center justify-center gap-2">
          {betting &&
            moves.map((mv) => (
              <Button key={mv.t === 'bet' ? mv.a : 0} icon={<Coins size={16} />} onClick={() => m.submit(mv)}>
                {mv.t === 'bet' ? mv.a : ''}
              </Button>
            ))}
          {myTurn && s.phase === 'play' && (
            <>
              <Button onClick={() => m.submit({ t: 'hit' })}>Carta</Button>
              <Button variant="outline" onClick={() => m.submit({ t: 'stand' })}>Sto</Button>
              {has('double') && <Button variant="outline" onClick={() => m.submit({ t: 'double' })}>Raddoppia</Button>}
              {has('split') && <Button variant="outline" onClick={() => m.submit({ t: 'split' })}>Dividi</Button>}
            </>
          )}
          {reveal && !s.over && <GateButton gate={gate} label="Prossima mano" />}
          {!myTurn && !m.over && !shown && (
            <p className="text-sm text-muted">{s.turn === viewer ? 'Tocca a te…' : `Tocca a ${cfg.seats[s.turn]?.name ?? '…'}`}</p>
          )}
        </div>
      </div>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over && !shown} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}
