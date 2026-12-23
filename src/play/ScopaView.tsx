import { sortHand } from '../core/cards'
import clsx from 'clsx'
import { Eye, Lock, Magnet, Star, Undo2 } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { rankOf, suitOf, SUITS, type CardId } from '../core/cards'
import { teamOf } from '../core/engine'
import { countNote, sfx, vibrate } from '../core/fx'
import { hasPower } from '../core/picks'
import { isPlay, lockedFor, playMoves, PRIMIERA, SCOPA_COST, SCOPA_MAX_ENERGY, type ScopaMove, type ScopaState, type TeamBreakdown } from '../games/scopa/engine'
import { CardView } from '../ui/CardView'
import { Roll } from '../ui/Roll'
import { HOT, useHotStreak } from './hot'
import { fanLeft, useSteps } from './Tally'
import { FlyPoints } from './FlyPoints'
import { LiveCard, useLiveHand } from './LiveHand'
import { useHeavyLanding } from './weight'
import { RoundOverlay, carte, DealIn, EndModal, ShuffleIntro, useDealIntro, HandoffCover, PlayerTag, ScoreChip, Stamp, teamNames, TopBar, useHandoff , cheer, isMe, useFlash } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import { isShort, useCardSize } from './useCardSize'
import { fitWidth, MiniFan, PileSlot, SeatGrid } from './Seats'
import { useFacts, useMatch } from './useMatch'
import { PowerBar } from './PowerBar'
import { GateButton, useRoundGate, type Gate } from './roundGate'

const spring = { type: 'spring' as const, stiffness: 240, damping: 26 }

export default function ScopaView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<ScopaState, ScopaMove>(cfg, remoteMoves)
  const s = m.state
  const n = s.n
  const W = useCardSize(6.8)
  const small = Math.round(W * (n === 4 && isShort() ? 0.5 : 0.62))
  /** le mie carte: solo 3 in mano, quindi un po' più grandi */
  const HW = Math.round(W * 1.15)

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const myTeam = teamOf(viewer, n)
  const canPlay = m.canAct && m.current === viewer && !handoff.needCover

  const [selected, setSelected] = useState<CardId | null>(null)
  useEffect(() => setSelected(null), [m.current, s.round])

  const pend = m.pending && isPlay(m.pending.move) ? m.pending.move : undefined
  // prese col peso: più carte porti via più pesa, il settebello di più, la scopa il massimo
  const heavy = !pend?.take.length ? 0 : pend.take.length === s.table.length ? 22 : pend.card === 'D7' || pend.take.includes('D7') ? 16 : pend.take.length * 3
  useHeavyLanding(heavy ? pend?.card : null, heavy)
  const live = useLiveHand(s.hands[viewer].length)
  const hand = (p: number) => (deal.intro ? [] : s.hands[p].filter((c) => c !== pend?.card))
  const legal = useMemo(() => (canPlay ? playMoves(s) : []), [canPlay, s])
  const options = selected ? legal.filter((x) => x.card === selected) : []

  // poteri
  /** Calamita: prima la mia carta da dare, poi quella del tavolo da prendere */
  const [magnet, setMagnet] = useState<{ give: CardId | null } | null>(null)
  /** Scarto (una mia carta) e Lucchetto (una del tavolo) */
  const [pick, setPick] = useState<'redraw' | 'lock' | null>(null)
  useEffect(() => {
    setMagnet(null)
    setPick(null)
  }, [canPlay, s.lastPower?.n])
  const peeked = new Set((s.peeks ?? []).filter((x) => x.by === viewer && isMe(viewer, viewer)).map((x) => x.card))
  useEffect(() => {
    const lp = s.lastPower
    if (!lp) return
    sfx(lp.t === 'peek' ? 'reveal' : lp.t === 'magnet' || lp.t === 'redraw' ? 'whoosh' : 'unlock')
    setStamp({ peek: 'SBIRCIA!', magnet: 'CALAMITA!', gold: 'ORO PRONTO!', redraw: 'SCARTO!', lock: 'LUCCHETTO!' }[lp.t])
    const t = setTimeout(() => setStamp(null), 1100)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.lastPower?.n])

  const play = (card: CardId) => {
    if (!canPlay) return
    if (magnet) return setMagnet({ give: card })
    if (pick === 'redraw') return void m.submit({ t: 'redraw', card })
    if (pick) return setPick(null)
    const opts = legal.filter((x) => x.card === card)
    if (opts.length === 1) {
      setSelected(null)
      m.submit(opts[0])
    } else setSelected(selected === card ? null : card)
  }

  // effetti
  // solo le carte giocate: un potere non ripete gli effetti dell'ultima carta
  const hist = m.history.filter((h) => isPlay(h.move)).length
  const freshTake = useFlash(s.taken[0].length + s.taken[1].length)
  const flying = useFlash(s.taken[0].length + s.taken[1].length, 2100)
  const [stamp, setStamp] = useState<string | null>(null)
  useEffect(() => {
    if (!hist || !s.lastMove) return
    const lm = s.lastMove
    if (lm.scopa) {
      sfx('scopa')
      vibrate([40, 30, 80])
      setStamp(lm.gold ? 'SCOPA D’ORO!' : 'SCOPA!')
      cheer(cfg.seats[lm.player])
    } else if (lm.take.includes('D7') || lm.card === 'D7' && lm.take.length) {
      clutch('SETTEBELLO', 'gold')
      sfx('take')
      cheer(cfg.seats[lm.player])
    } else sfx(lm.take.length ? 'take' : 'card')
    const t = setTimeout(() => setStamp(null), 1300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hist])

  // riepilogo di fine smazzata
  const [summary, setSummary] = useState<ScopaState['lastRound']>(null)
  // la mescolata parte a inizio partita e dopo il riepilogo di ogni smazzata
  const [introRound, setIntroRound] = useState(0)
  const deal = useDealIntro(`${cfg.seed}-${introRound}`, m.hold)
  const roundsSeen = useRef(0)
  // il riepilogo resta finché non si preme "Avanti" (online: finché sono pronti tutti, al massimo 1 minuto)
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
  const shownTotals = summary && !counted ? s.totals.map((t, i) => t - summary.breakdown[i].points.total) : s.totals

  const names = teamNames(cfg.seats, viewer)
  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result || !s.lastRound) return null
    const bd = s.lastRound.breakdown
    return {
      result: m.result,
      viewerTeam: myTeam,
      teamNames: names,
      details: <Breakdown bd={bd} myTeam={myTeam} names={names} compact />,
      summary: {
        game: 'scopa' as const,
        vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined,
        online: cfg.mode === 'online',
        powers: !!s.powers,
        powersUsed: s.used?.[viewer] ?? 0,
        flags: s.powers && m.result.winners[0] === myTeam && s.lastPower?.by === viewer && s.played!.reduce((a, b) => a + b, 0) - s.lastPower.at <= n ? ['potere-finale'] : [],
      },
      live: () => {
        const x = facts()
        return { scope: x.scope, settebello: x.settebelli > 0, settebelli: x.settebelli }
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, myTeam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  useHotStreak(s.taken[0].length + s.taken[1].length, s.lastMove?.take.length ? s.lastMove.player : null, HOT.scopa(cfg.seats.length), m.over)
  const inPlay = new Set([...s.deck, ...s.table, ...s.hands.flat()])
  const capture = s.lastMove && s.lastMove.take.length && !m.pending ? [s.lastMove.card, ...s.lastMove.take].filter((c) => !inPlay.has(c)) : []
  const captureTeam = s.lastMove ? teamOf(s.lastMove.player, n) : -1

  /** mazzetto di una squadra, con le scope segnate */
  const pile = (team: number) => {
    const mine = team === myTeam
    const cards = captureTeam === team ? capture : []
    const count = s.taken[team].length
    return (
      <PileSlot
        w={small}
        count={count}
        tone={mine ? 'blue' : 'pink'}
        label={cfg.spectator ? (n === 4 ? `coppia ${team + 1}` : cfg.seats[team].name) : n === 4 ? (mine ? 'noi' : 'loro') : mine ? 'tue' : 'sue'}
        badge={s.scope[team] > 0 && <span className="absolute -bottom-2 -left-3 z-10 rounded-full border border-neon-gold bg-night-900 px-1.5 font-tech text-[10px] text-neon-gold">S×{s.scope[team]}</span>}
      >
        {count > cards.length && <CardView faceUp={false} width={small} className="absolute inset-0" style={{ rotate: mine ? 6 : -6 }} />}
        {cards.map((c, i) => (
          <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute inset-0" style={{ rotate: (mine ? 6 : -6) + i * 2 }} highlight={freshTake ? (mine ? 'blue' : 'pink') : null} />
        ))}
        {/* una scintilla per carta presa */}
        {flying && cards.length > 0 && <FlyPoints key={count} points={cards.length} sparks={cards.length} tone={mine ? 'blue' : 'pink'} />}
      </PileSlot>
    )
  }

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="scopa">
        {s.variant !== 'classica' && <span className="hidden rounded-full border border-neon-gold/60 px-2.5 py-1 font-tech text-[10px] text-neon-gold sm:inline">{s.variant === 'scopone' ? 'SCOPONE' : "D'ASSI"}</span>}
        <ScoreChip label={cfg.spectator ? (n === 4 ? 'Coppia 1' : cfg.seats[0].name) : n === 2 ? 'Tu' : 'Noi'} value={shownTotals[myTeam]} />
        <ScoreChip label={cfg.spectator ? (n === 4 ? 'Coppia 2' : cfg.seats[1].name) : n === 2 ? cfg.seats[1 - viewer].name : 'Loro'} value={shownTotals[1 - myTeam]} color="pink" />
        <span className="hidden font-tech text-[11px] text-muted sm:inline">a {s.target}</span>
      </TopBar>

      <LayoutGroup>
        <SeatGrid
          n={n}
          viewer={viewer}
          seat={(p, place) => (
            <>
              <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over} info={[n === 4 ? (cfg.spectator ? `coppia ${teamOf(p, 4) + 1}` : teamOf(p, 4) === myTeam ? 'compagno' : 'avversario') : null, s.powers && n === 4 ? `⚡${s.energy![p]}` : null, s.gold?.[p] ? 'scopa ×2' : null].filter(Boolean).join(' · ') || undefined} offline={offline?.includes(p)} />
              <MiniFan cardW={small} maxW={place === 'top' ? small * 3 : small * 1.9}>
                {[...hand(p)].sort((a, b) => Number(peeked.has(a)) - Number(peeked.has(b))).map((c, i) => (
                  <DealIn key={c} dealing={deal.dealing} i={i * n + p} from={place === 'left' ? 'left' : place === 'right' ? 'right' : 'top'}>
                    <CardView layoutId={c} card={c} faceUp={peeked.has(c)} width={small} transition={spring} highlight={peeked.has(c) ? 'gold' : null} />
                  </DealIn>
                ))}
              </MiniFan>
            </>
          )}
          center={(box) => {
            const k = (deal.intro ? 0 : s.table.length) + (pend ? 1 : 0)
            const cw = fitWidth(box, Math.max(k, 4), W * 1.15)
            return (
              <div data-trick-center className="absolute inset-0 flex flex-wrap content-center items-center justify-center gap-2">
                {(deal.intro ? [] : s.table).map((c, ti) => {
                  const takenNow = pend?.take.includes(c)
                  const option = selected && options.some((o) => o.take.includes(c))
                  const locked = s.lock?.card === c
                  // col lucchetto la calamita non la prende
                  const onTap = magnet?.give && !(locked && lockedFor(s)) ? () => m.submit({ t: 'magnet', give: magnet.give!, get: c }) : pick === 'lock' ? () => m.submit({ t: 'lock', card: c }) : undefined
                  return (
                    <DealIn key={c} dealing={deal.dealing} i={ti} from="center" className="relative">
                      <CardView data-trick={c} layoutId={c} card={c} width={cw} transition={spring} highlight={takenNow || onTap || locked ? 'gold' : option ? 'blue' : null} animate={takenNow ? { y: -8 } : { y: 0 }} className={clsx(onTap && 'cursor-pointer')} onClick={onTap} />
                      {locked && <motion.span className="pointer-events-none absolute -right-1.5 -top-1.5 z-10 rounded-full bg-neon-gold p-1 text-night-950 shadow-[0_0_10px_#ffd166]" initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><Lock size={14} /></motion.span>}
                    </DealIn>
                  )
                })}
                {pend && <CardView key={pend.card} data-trick={pend.card} layoutId={pend.card} card={pend.card} width={cw} transition={spring} highlight="pink" style={{ zIndex: 5 }} />}
              </div>
            )
          }}
          bl={
            /* mazzo */
            <div className="relative" style={{ width: small + 6, height: small * 1.6 + 26 }}>
              {s.deck.slice(0, n * 3).map((c, i) => (
                <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute left-0 top-0" style={{ x: -Math.min(i, 3) * 1.5, y: -Math.min(i, 3) * 1.5 }} />
              ))}
              {/* la scritta sta sotto il mazzo, non sopra le carte */}
              {s.deck.length > 0 && <span className="absolute bottom-0 left-0 whitespace-nowrap font-tech text-[10px] leading-none text-text/75" style={{ width: small }}>{carte(s.deck.length)}</span>}
            </div>
          }
          tr={pile(1 - myTeam)}
          br={pile(myTeam)}
          me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={magnet ? (magnet.give ? 'scegli la carta dal tavolo' : 'scegli la tua carta da dare') : pick ? (pick === 'lock' ? 'scegli la carta da bloccare' : 'scegli la carta da scartare') : canPlay && lockedFor(s) ? 'una carta è bloccata' : canPlay ? 'tocca a te' : undefined} />}
        >
          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <Stamp show={!!stamp} text={stamp ?? ''} color={stamp === 'SCOPA!' ? 'pink' : 'gold'} />
          <AnimatePresence>{summary && <RoundSummary r={summary} counted={counted} onCounted={() => setCounted(true)} myTeam={myTeam} names={names} totals={s.totals} gate={gate} />}</AnimatePresence>
        </SeatGrid>

        {s.powers && (
          <div className="relative z-10 flex justify-center px-3 pb-2">
            <PowerBar
              powers={[
                { id: 'peek' as const, name: 'Sbircia', text: 'una sua carta', icon: <Eye size={18} />, cost: SCOPA_COST.peek, off: s.hands.every((h, p) => teamOf(p, n) === myTeam || h.every((c) => (s.peeks ?? []).some((x) => x.by === viewer && x.card === c))) },
                { id: 'magnet' as const, name: 'Calamita', text: 'scambia col tavolo', icon: <Magnet size={18} />, cost: SCOPA_COST.magnet, off: !s.table.length },
                { id: 'gold' as const, name: 'Scopa d’oro', text: s.gold![viewer] ? 'pronta!' : 'prossima scopa ×2', icon: <Star size={18} />, cost: SCOPA_COST.gold, off: s.gold![viewer] },
                { id: 'redraw' as const, name: 'Scarto', text: 'cambi una carta', icon: <Undo2 size={18} />, cost: SCOPA_COST.redraw, off: !s.deck.length },
                { id: 'lock' as const, name: 'Lucchetto', text: 'blocchi una carta', icon: <Lock size={18} />, cost: SCOPA_COST.lock, off: !s.table.length || !!s.lock },
              ].filter((p) => hasPower('scopa', s, viewer, p.id))}
              energy={s.energy![viewer]}
              max={SCOPA_MAX_ENERGY}
              active={magnet ? 'magnet' : pick}
              disabled={!canPlay}
              onPick={(p) => {
                setSelected(null)
                if (p === 'redraw' || p === 'lock') {
                  setMagnet(null)
                  return setPick(pick === p ? null : p)
                }
                setPick(null)
                if (p === 'magnet') {
                  return setMagnet(magnet ? null : { give: null })
                }
                m.submit({ t: p })
              }}
              enemyEnergy={cfg.mode === 'local' || n === 4 ? undefined : s.energy![(viewer + 1) % n]}
              className="max-w-[520px]"
            />
          </div>
        )}

        {/* scelta della presa quando ce n'è più di una */}
        <AnimatePresence>
          {options.length > 1 && (
            <motion.div className="relative z-20 mx-auto mb-2 flex max-w-full gap-2 overflow-x-auto px-3" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
              <span className="self-center whitespace-nowrap text-xs text-muted">Cosa prendi?</span>
              {options.map((o, i) => (
                <button key={i} onClick={() => (setSelected(null), m.submit(o))} className="neon-panel flex shrink-0 gap-1 rounded-xl p-1.5 hover:shadow-[var(--shadow-neon-blue)]">
                  {o.take.map((c) => (
                    <CardView key={c} card={c} width={30} />
                  ))}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative z-10 flex items-end justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex justify-center" style={{ height: HW * 1.6 + 12 }} {...live.hand}>
            {sortHand(hand(viewer)).map((c, i, arr) => {
              const mid = (arr.length - 1) / 2
              const sel = selected === c || magnet?.give === c
              // con tante carte (Scopone) si sovrappongono per stare nello schermo
              const avail = Math.min(window.innerWidth - 24, 900)
              const overlap = arr.length * W > avail ? Math.ceil((arr.length * W - avail) / Math.max(1, arr.length - 1)) : 8
              const tilt = arr.length > 5 ? 2.5 : 6
              return (
                <DealIn key={c} dealing={deal.dealing} i={4 + i * n + viewer} from="bottom" style={{ marginLeft: i ? -overlap : 0, zIndex: i }}>
                <LiveCard live={live} i={i} w={HW}>
                <CardView
                  layoutId={c}
                  card={c}
                  faceUp={!cfg.spectator}
                  width={HW}
                  transition={spring}
                  className={clsx(canPlay && 'cursor-pointer')}
                  style={{ rotate: (i - mid) * tilt, transformOrigin: 'bottom center' }}
                  animate={{ y: sel ? -22 : Math.abs(i - mid) * 6 }}
                  whileHover={canPlay ? { y: -16 } : undefined}
                  highlight={magnet || pick === 'redraw' ? 'gold' : sel ? 'pink' : canPlay ? 'blue' : null}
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
      <EndModal open={m.over} tally={(done) => s.lastRound && <Breakdown bd={s.lastRound.breakdown} taken={s.lastRound.taken} myTeam={myTeam} names={names} onDone={done} />} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

/** carte che contano per una voce della conta (per le scope non ci sono carte: si vede il numero) */
const forVoice = (key: string, cards: CardId[]) => {
  if (key === 'denari') return cards.filter((c) => suitOf(c) === 'D')
  if (key === 'settebello') return cards.filter((c) => c === 'D7')
  if (key === 'primiera') return SUITS.flatMap((x) => cards.filter((c) => suitOf(c) === x).sort((a, b) => PRIMIERA[rankOf(b)] - PRIMIERA[rankOf(a)]).slice(0, 1))
  return key === 'carte' ? cards : []
}

/** Conta della smazzata, una voce alla volta: con taken si vedono anche le carte che la decidono. */
function Breakdown({ bd, taken, myTeam, names, compact, onDone }: { bd: TeamBreakdown[]; taken?: CardId[][]; myTeam: number; names: string[]; compact?: boolean; onDone?: () => void }) {
  const rows: [string, (b: TeamBreakdown) => React.ReactNode, keyof TeamBreakdown['points']][] = [
    ['Carte', (b) => b.cards, 'carte'],
    ['Denari', (b) => b.denari, 'denari'],
    ['Settebello', (b) => (b.settebello ? '✓' : '–'), 'settebello'],
    ['Primiera', (b) => b.primiera, 'primiera'],
    ['Scope', (b) => b.scope, 'scope'],
  ]
  const order = [myTeam, 1 - myTeam]
  const step = useSteps(rows.length, 900, onDone)
  const k = compact ? rows.length : step
  useEffect(() => {
    if (!k || compact) return
    countNote(k / rows.length)
    if (order.some((t) => bd[t].points[rows[k - 1][2]] > 0)) sfx('chips')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  const voice = rows[Math.max(0, k - 1)][2]
  const W = 34
  return (
    <>
      {taken && (
        <div className="mb-3 grid grid-cols-2 gap-4" aria-hidden>
          {order.map((t) => {
            const cards = k ? forVoice(voice, taken[t]) : []
            return (
              <div key={t} className="relative" style={{ height: W * 1.6 + 6 }}>
                {cards.map((c, i) => (
                  <motion.div key={`${voice}${c}`} className="absolute top-1" style={{ left: fanLeft(i, cards.length, W), zIndex: i }} initial={{ y: -18, scale: 1.25, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 24, delay: i * 0.02 }}>
                    <CardView card={c} width={W} highlight={bd[t].points[voice] > 0 ? 'gold' : null} />
                  </motion.div>
                ))}
                {k > 0 && !cards.length && (
                  <motion.p key={voice} className={clsx('flex h-full items-center justify-center font-display text-2xl', bd[t].points[voice] > 0 ? 'text-neon-gold' : 'text-muted')} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.25 }}>
                    {voice === 'scope' ? (bd[t].scope === 1 ? '1 scopa' : `${bd[t].scope} scope`) : '–'}
                  </motion.p>
                )}
              </div>
            )
          })}
        </div>
      )}
      <table className={clsx('w-full table-fixed', compact ? 'text-xs' : 'text-sm')}>
        <thead>
          <tr className="text-muted">
            <th className="text-left font-normal" />
            {order.map((t) => (
              <th key={t} className={clsx('w-[36%] px-2 pb-1 text-right align-bottom font-semibold leading-tight break-words', t === myTeam ? 'text-neon-cyan' : 'text-neon-pink')}>{names[t]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, val, key], i) => (
            <motion.tr key={label} initial={false} animate={{ opacity: i < k ? 1 : 0, x: i < k ? 0 : -10 }} className={clsx('border-t border-white/10', !compact && k < rows.length && i === k - 1 && 'bg-neon-gold/10')}>
              <td className="py-1 text-muted">{label}</td>
              {order.map((t) => (
                <td key={t} className="px-2 py-1 text-right tabular">
                  {val(bd[t])}
                  {bd[t].points[key] > 0 && <span className="ml-1.5 text-neon-gold">+{bd[t].points[key]}</span>}
                </td>
              ))}
            </motion.tr>
          ))}
          <tr className="border-t border-white/20 font-display">
            <td className="py-1.5">Punti</td>
            {order.map((t) => (
              <td key={t} className={clsx('px-2 text-right', compact ? 'text-sm' : 'text-lg', t === myTeam ? 'text-neon-cyan' : 'text-neon-pink')}>
                <Roll value={rows.slice(0, k).reduce((sum, [, , key]) => sum + bd[t].points[key], 0)} />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </>
  )
}

function RoundSummary({ r, myTeam, names, totals, gate, counted, onCounted }: { r: NonNullable<ScopaState['lastRound']>; myTeam: number; names: string[]; totals: number[]; gate: Gate; counted: boolean; onCounted: () => void }) {
  return (
    <RoundOverlay>
        <h2 className="mb-3 text-center font-display text-2xl neon-text">Fine smazzata</h2>
        <Breakdown bd={r.breakdown} taken={r.taken} myTeam={myTeam} names={names} onDone={onCounted} />
        <motion.p className="mt-3 text-center text-sm text-muted" initial={false} animate={{ opacity: counted ? 1 : 0 }}>
          Totale: <span className="text-neon-cyan">{totals[myTeam]}</span> – <span className="text-neon-pink">{totals[1 - myTeam]}</span>
        </motion.p>
        <GateButton gate={gate} />
      </RoundOverlay>
  )
}
