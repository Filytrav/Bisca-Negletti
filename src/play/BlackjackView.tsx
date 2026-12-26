import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Coins } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { BETS, blackjack, isBlackjack, rankOf, suitOf, totalOf, type BJCard, type BJHand, type BJHandResult, type BJMove, type BJOutcome, type BlackjackState } from '../games/blackjack/engine'
import { Button } from '../ui/Button'
import { DON_FICHES, DonFichesFace } from '../ui/DonFiches'
import { CardView } from '../ui/CardView'
import { FrenchCard, FrenchPipCard, type FrenchFigure, type FrenchRank } from '../ui/FrenchCard'
import { EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TopBar, TurnBanner, useHandoff, cheer } from './common'
import { clutch } from './Clutch'
import { useIsWide } from '../ui/useIsWide'
import { useCardSize } from './useCardSize'
import { useMatch, type MatchConfig } from './useMatch'
import { GateButton, useRoundGate } from './roundGate'
import type { GameViewProps } from './GameView'

const OUTCOME_TEXT: Record<BJOutcome, string> = { blackjack: 'Blackjack!', win: 'Vinta', push: 'Pari', lose: 'Persa', bust: 'Sballato' }

/** Una carta del Blackjack: figure illustrate, assi e numeri disegnati; coperta = retro del mazzo. */
/** le carte escono dal sabot (in alto a destra) e scivolano al loro posto, una alla volta */
function BJCardView({ id, width, faceUp = true, delay = 0, flip }: { id: BJCard; width: number; faceUp?: boolean; delay?: number; flip?: boolean }) {
  const r = rankOf(id)
  const s = suitOf(id)
  const f = speedFactor()
  const anim = flip
    ? { initial: { rotateY: 90, scale: 1.08 }, animate: { rotateY: 0, scale: 1 }, transition: { duration: 0.45 * f, delay: delay * f, ease: 'easeOut' as const } }
    : {
        initial: { x: 160, y: -220, opacity: 0, rotate: 25, scale: 0.8 },
        animate: { x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 },
        transition: { duration: 0.55 * f, delay: delay * f, ease: [0.2, 0.8, 0.3, 1] as [number, number, number, number], opacity: { duration: 0.15 * f, delay: delay * f } },
      }
  if (!faceUp) return <CardView faceUp={false} width={width} {...anim} />
  if (r === 'J' || r === 'Q' || r === 'K') return <FrenchCard figure={r as FrenchFigure} suit={s} width={width} {...anim} />
  return <FrenchPipCard rank={r as FrenchRank} suit={s} width={width} {...anim} />
}

function Fan({ cards, width, hideSecond, active, delayOf, flipSecond }: { cards: BJCard[]; width: number; hideSecond?: boolean; active?: boolean; delayOf?: (i: number) => number; flipSecond?: number }) {
  return (
    <div className={clsx('flex items-end rounded-xl p-1 transition', active && 'bg-neon-cyan/10 ring-2 ring-neon-cyan/70')}>
      {cards.map((c, i) => (
        <div key={c} style={{ marginLeft: i ? -width * (cards.length > 4 ? 0.62 : 0.4) : 0, zIndex: i }}>
          <BJCardView key={hideSecond && i === 1 ? 'hole' : 'face'} id={c} width={width} faceUp={!(hideSecond && i === 1)} delay={i === 1 && flipSecond !== undefined ? flipSecond : (delayOf?.(i) ?? 0)} flip={i === 1 && flipSecond !== undefined} />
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

/** PC: dove siedono gli altri attorno al tavolo (in % del tavolo), in ordine di gioco dopo di me */
const SPOTS: Record<number, [number, number][]> = {
  1: [[20, 50]],
  2: [[20, 50], [80, 50]],
  3: [[19, 70], [19, 27], [81, 48]],
  4: [[19, 70], [19, 27], [81, 27], [81, 70]],
  5: [[29, 80], [16, 49], [18, 18], [82, 18], [84, 58]],
}

export default function BlackjackView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<BlackjackState, BJMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n
  const W = useCardSize()
  const crowd = n > 3
  const wide = useIsWide()
  const small = Math.round(W * (wide ? (n > 4 ? (window.innerHeight < 800 ? 0.36 : 0.44) : 0.6) : crowd ? 0.42 : 0.5))
  const dealerW = Math.round(W * (crowd && wide ? 0.62 : 0.8))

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
    const wait = (0.9 + Math.max(0, lh.dealer.length - 2) * 0.75) * 1000 * speedFactor()
    const extra = lh.dealer.slice(2).map((_, i) => setTimeout(() => sfx('deal'), (0.9 + i * 0.75) * 1000 * speedFactor()))
    const fx = setTimeout(() => {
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
    } else if (d < 0) sfx('handLose')
    }, wait)
    if (!s.over) {
      m.pause(true)
      return () => {
        clearTimeout(fx)
        extra.forEach(clearTimeout)
      }
    }
    const t = setTimeout(() => setReveal(null), 3400 * speedFactor() + wait)
    return () => {
      clearTimeout(t)
      clearTimeout(fx)
      extra.forEach(clearTimeout)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.hand, s.over])
  const gate = useRoundGate(cfg, reveal && !s.over ? `mano-${s.hand}` : null, 3400 + (reveal ? (0.9 + Math.max(0, reveal.dealer.length - 2) * 0.75) * 1000 : 0))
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

  // distribuzione una carta alla volta: giro dei giocatori, poi il banco, due volte
  const STEP = 0.42
  const playing = Array.from({ length: n }, (_, p) => p).filter((p) => handsOf(p).length > 0)
  const k = playing.length
  const dealDelay = (p: number, hand: number, i: number) => (hand === 0 && i < 2 ? (i * (k + 1) + playing.indexOf(p)) * STEP : 0)
  const dealtHand = useRef(-1)
  const [dealing, setDealing] = useState(false)
  useEffect(() => {
    if (s.phase !== 'play' || dealtHand.current === s.hand) return
    dealtHand.current = s.hand
    const f = speedFactor()
    const total = 2 * (k + 1)
    const ms = (total * STEP + 0.5) * 1000 * f
    m.hold(ms)
    setDealing(true)
    const ticks = Array.from({ length: total }, (_, i) => setTimeout(() => sfx('deal'), (i * STEP + 0.2) * 1000 * f))
    const t = setTimeout(() => setDealing(false), ms)
    return () => {
      ticks.forEach(clearTimeout)
      clearTimeout(t)
      setDealing(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase, s.hand])
  // fine mano: il banco gira la coperta, poi tira le sue carte una alla volta; solo dopo si vedono i risultati
  const dealerExtra = shown ? Math.max(0, shown.dealer.length - 2) : 0
  const revealAt = shown ? 0.9 + dealerExtra * 0.75 : 0
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    setSettled(false)
    if (!shown) return
    const t = setTimeout(() => setSettled(true), revealAt * 1000 * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown])
  const result = shown && settled ? shown : null

  // suoni e timbri delle mosse
  const histLen = m.history.length
  const [stamp, setStamp] = useState<{ text: string; color: 'pink' | 'gold' | 'blue' } | null>(null)
  useEffect(() => {
    setStamp(null) // la scritta di prima non deve restare se la mossa dopo arriva in fretta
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

  const names = n === 1 ? ['Tu', DON_FICHES] : cfg.seats.map((x, i) => (i === viewer && !cfg.spectator ? 'Tu' : x.name))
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

  const seatBox = (p: number) => {
    const hs = handsOf(p)
    return (
      <div key={p} data-bj-seat={p} className={clsx('flex snap-center flex-col', !wide && (others.length === 3 ? 'min-w-0 max-w-[13rem] flex-1' : 'min-w-[9rem] shrink-0'), wide && 'min-w-[10rem]', ' items-center gap-1 rounded-2xl border bg-night-950/40 p-1.5', m.current === p && !shown && !m.over ? 'border-neon-cyan/70' : 'border-white/10')}>
        <PlayerTag narrow seat={cfg.seats[p]} align={wide ? 'left' : 'center'} active={m.current === p && !m.over && !shown} offline={offline?.includes(p)} info={<span className="inline-flex items-center gap-1 text-neon-gold"><Coins size={11} /> {s.chips[p]}</span>} />
        <div className="flex gap-1">
          {hs.map((h, i) => (
            <div key={i} className="flex flex-col items-center gap-0.5">
              <Fan cards={h.cards} width={small} delayOf={(j) => dealDelay(p, i, j)} active={!shown && m.current === p && s.sub === i && s.phase === 'play'} />
              <div className="flex flex-wrap items-center justify-center gap-1">
                <BetChip v={h.bet} />
                {!dealing && <TotalPill cards={h.cards} outcome={result?.outcomes[p]?.[i]} />}
              </div>
            </div>
          ))}
          {!hs.length && <span className="py-2 text-[11px] text-muted">{s.chips[p] < 5 ? 'Senza fiches' : s.phase === 'bet' && s.turn === p ? 'Punta…' : 'Aspetta'}</span>}
        </div>
        {result && result.delta[p] !== 0 && <span className={clsx('font-display text-sm', result.delta[p] > 0 ? 'text-neon-gold' : 'text-neon-pink')}>{result.delta[p] > 0 ? '+' : ''}{result.delta[p]}</span>}
      </div>
    )
  }
  const dealerBox = (
    <div className="flex shrink-0 flex-col items-center gap-1.5">
      <span className="flex items-center gap-2">
        <DonFichesFace size={34} talking={!!shown} />
        <span className="rounded-full bg-neon-gold px-3 py-0.5 font-tech text-[10px] tracking-widest text-night-950">BANCO · {DON_FICHES.toUpperCase()}</span>
      </span>
      <div style={{ minHeight: dealerW * 1.6 }} className="flex items-end">
        <Fan cards={dealer} width={dealerW} hideSecond={hideHole} flipSecond={shown ? 0.25 : undefined} delayOf={(i) => (i < 2 ? (i * (k + 1) + k) * STEP : shown ? 0.9 + (i - 2) * 0.75 : 0)} />
      </div>
      {!dealing && <TotalPill cards={shown && !settled ? dealer.slice(0, 2) : dealer} hideSecond={hideHole} big />}
      {result ? (
        <motion.p key={s.hand} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.6, type: 'spring', stiffness: 400, damping: 14 }} className={clsx('font-display text-xl', result.delta[viewer] > 0 ? 'text-neon-gold' : result.delta[viewer] < 0 ? 'text-neon-pink' : 'text-text')}>
          {result.delta[viewer] > 0 ? `+${result.delta[viewer]} fiches` : result.delta[viewer] < 0 ? `${result.delta[viewer]} fiches` : (result.hands[viewer]?.length ?? 0) ? 'Pari: riprendi la puntata' : 'Mano finita'}
        </motion.p>
      ) : (
        <p className="text-[11px] text-muted lg:[@media(max-height:799px)]:hidden">Il banco tira fino a 17 · il blackjack paga 3 a 2</p>
      )}
    </div>
  )
  const myBox = (
    <div className="flex items-end justify-center gap-4" style={{ minHeight: W * 1.6 + 30 }}>
      {myHands.map((h, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-1.5">
            <BetChip v={h.bet} />
            {!dealing && <TotalPill cards={h.cards} outcome={result?.outcomes[viewer]?.[i]} big />}
          </div>
          <Fan cards={h.cards} width={myHands.length > 1 ? Math.round(W * 0.85) : W} delayOf={(j) => dealDelay(viewer, i, j)} active={!shown && myTurn && s.sub === i && s.phase === 'play' && myHands.length > 1} />
        </div>
      ))}
      {!myHands.length && <p className="pb-6 text-sm text-muted">{s.chips[viewer] < 5 && s.phase === 'bet' && !cfg.spectator ? 'Hai finito le fiches: guardi la mano.' : ''}</p>}
    </div>
  )

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="blackjack">
        <ScoreChip label="Mano" value={`${Math.min(s.hand + 1, s.hands)}/${s.hands}`} />
        <ScoreChip label="Fiches" value={s.chips[viewer]} color="pink" />
      </TopBar>

      <div className="relative flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto px-3 pt-2 lg:items-stretch lg:overflow-hidden">
        {!wide && dealerBox}

        {/* gli altri giocatori */}
        {!wide && others.length > 0 && (
          <div ref={rowRef} className={clsx('flex w-full max-w-3xl shrink-0 gap-2 overflow-x-auto pb-1', others.length <= 3 ? 'justify-center' : 'snap-x')}>
            {others.map(seatBox)}
          </div>
        )}

        {/* PC: un tavolo vero, col banco in alto, gli altri intorno e io davanti */}
        {wide && (
          <div className="neon-table felt relative mb-2 min-h-0 flex-1 rounded-[2rem]" data-bj-table>
            <div className="absolute inset-x-0 top-3 flex justify-center">{dealerBox}</div>
            {others.map((p, i) => {
              const [x, y] = SPOTS[others.length][i]
              return (
                <div key={p} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}>
                  {seatBox(p)}
                </div>
              )
            })}
            <div className={clsx('absolute inset-x-0 bottom-3 flex justify-center', n > 5 && 'pl-[12%]')}>{myBox}</div>
          </div>
        )}

        <TurnBanner show={betting} text="Punta!" low />
        <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
      </div>

      {/* le mie mani e i comandi */}
      <div className="relative z-10 flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {!wide && myBox}
        <div className="flex min-h-12 flex-wrap items-center justify-center gap-2">
          {betting && <BetPicker chips={s.chips[viewer]} onBet={(a) => m.submit({ t: 'bet', a })} />}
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

/** Puntata: fiches veloci (5, 10, 25, 50, tutto) oppure la cifra che vuoi con − e +. */
function BetPicker({ chips, onBet }: { chips: number; onBet: (a: number) => void }) {
  const [a, setA] = useState(() => Math.min(10, chips))
  const clamp = (v: number) => Math.max(1, Math.min(chips, Math.round(v)))
  const step = a >= 50 ? 10 : a >= 20 ? 5 : 1
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-1.5">
        {[...BETS.filter((b) => b < chips), chips].map((b, i, all) => (
          <button
            key={b}
            onClick={() => setA(b)}
            className={clsx('flex h-11 min-w-11 items-center justify-center rounded-full border-[3px] border-dashed px-2 font-display text-sm shadow-[0_3px_0_rgb(0_0_0/0.4)] transition active:translate-y-0.5', a === b ? 'border-white bg-neon-gold text-night-950' : 'border-white/60 bg-night-900 text-neon-gold')}
          >
            {i === all.length - 1 ? `Tutto ${b}` : b}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 max-[359px]:gap-1">
        <Button className="max-[359px]:px-3" variant="outline" aria-label="Meno" onClick={() => setA((x) => clamp(x - step))}>−</Button>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={chips}
          value={a}
          onChange={(e) => setA(clamp(Number(e.target.value) || 1))}
          className="h-11 w-20 max-[359px]:w-14 rounded-xl border border-neon-gold/60 bg-night-950/70 text-center font-display text-lg text-neon-gold focus:outline-none"
          aria-label="Fiches da puntare"
        />
        <Button className="max-[359px]:px-3" variant="outline" aria-label="Più" onClick={() => setA((x) => clamp(x + step))}>+</Button>
        <Button className="whitespace-nowrap max-[359px]:px-3" icon={<Coins size={16} />} onClick={() => onBet(clamp(a))}>
          Punta {clamp(a)}
        </Button>
      </div>
    </div>
  )
}
