import clsx from 'clsx'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { Eye, Flame, Repeat, Shield, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { speedFactor, useSettings } from '../core/settings'
import { SUIT_NAMES, sortHand, type CardId } from '../core/cards'
import { teamOf } from '../core/engine'
import { sfx } from '../core/fx'
import { hasPower, powerLeft } from '../core/picks'
import { briscolaCost, BRISCOLA_MAX_ENERGY, cardPoints, decisiveTrick, type BriscolaMove, type BriscolaState } from '../games/briscola/engine'
import { availableSigns, liveSigns, SIGN_INFO, signsFor } from '../games/briscola/signs'
import { CardView, SuitIcon } from '../ui/CardView'
import { HOT, useHotStreak } from './hot'
import { FlyPoints } from './FlyPoints'
import { LiveCard, useLiveHand } from './LiveHand'
import { LAND_MS, useHeavyLanding, weightOf } from './weight'
import { LastTrick } from './LastTrick'
import { TrumpReveal } from './TrumpReveal'
import { PointTally, type TallySide } from './Tally'
import { carte, DealIn, EndModal, HandoffCover, ShuffleIntro, useDealIntro, PlayerTag, ScoreChip, Stamp, teamNames, TopBar, TurnBanner, useHandoff, cheer, useFlash } from './common'
import { clutch } from './Clutch'
import { briscolaTip, GuideTip } from './guide'
import { isShort, useCardSize } from './useCardSize'
import { PowerBar } from './PowerBar'
import { MiniFan, PileSlot, placeOf, SeatGrid, trickOffset, trickWidth } from './Seats'
import { useMatch, type MatchConfig } from './useMatch'
import type { GameViewProps } from './GameView'

const SPRING = { type: 'spring' as const, stiffness: 260, damping: 26 }
/** ultima mano: tutto rallenta, come al cinema */
const SLOW = { type: 'spring' as const, stiffness: 70, damping: 18 }

export default function BriscolaView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<BriscolaState, BriscolaMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const spring = s.deck.length === 0 && s.hands.every((h) => h.length <= 1) ? SLOW : SPRING
  const n = s.n
  const W = useCardSize()
  const small = Math.round(W * (n === 4 && isShort() ? 0.5 : 0.62))
  /** le mie carte: solo 3 in mano, quindi un po' più grandi */
  const HW = Math.round(W * 1.15)

  // chi guarda lo schermo
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const myTeam = teamOf(viewer, n)

  const lite = useSettings((x) => x.lite)
  const deal = useDealIntro(cfg.seed, m.hold, lite ? 0 : 1700)
  const pendingCard = typeof m.pending?.move === 'string' ? m.pending.move : undefined
  const table = m.pending && pendingCard ? [...s.table, { player: m.pending.player, card: pendingCard }] : s.table
  // la carta che chiude la presa cade col peso dei punti in tavola
  const closing = m.pending && pendingCard && table.length === n && !decisiveTrick(s) ? pendingCard : null
  useHeavyLanding(closing, closing ? cardPoints(table.map((x) => x.card)) : 0)
  const live = useLiveHand(s.hands[viewer].length)
  const hand = (p: number) => (deal.intro ? [] : s.hands[p].filter((c) => c !== pendingCard))
  // poteri: carte avversarie viste con Sbircia (solo da chi le ha viste)
  const peeked = new Set((s.peeks ?? []).filter((pk) => pk.by === viewer && !cfg.spectator).map((pk) => pk.card))
  useEffect(() => {
    const lp = s.lastPower
    if (!lp) return
    sfx(lp.t === 'peek' ? 'reveal' : lp.t === 'swap' || lp.t === 'redraw' ? 'whoosh' : 'unlock')
    setStamp({ peek: 'SBIRCIA!', swap: 'CAMBIO BRISCOLA!', double: 'RADDOPPIO!', redraw: 'SCARTO!', insure: 'ASSICURATA!' }[lp.t])
    const t = setTimeout(() => setStamp(null), 1100)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.lastPower?.n])

  // finita la distribuzione si mostra il seme di briscola
  const [trumpUp, setTrumpUp] = useState(false)
  const dealt = !deal.intro && !deal.dealing && !lite && !m.over
  useEffect(() => {
    if (!dealt) return
    setTrumpUp(true)
    const t = setTimeout(() => setTrumpUp(false), 1350 * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealt && cfg.seed])

  // mano decisiva: l'ultima presa vale la partita
  const decisive = decisiveTrick(s) && !deal.intro
  const wasDecisive = useRef(false)
  if (decisive) wasDecisive.current = true
  else if (s.tricksPlayed < 2) wasDecisive.current = false
  const score = (t: number) => cardPoints(s.taken[t]) + (s.bonus?.[t] ?? 0)
  const sideOf = (t: number) => ({ seats: cfg.seats.filter((_, i) => teamOf(i, n) === t), points: score(t) })
  useHotStreak(s.tricksPlayed, s.lastTrick?.winner, HOT.briscola(cfg.seats.length), m.over)

  // segnali al compagno: si vedono i propri, quelli del compagno e quelli beccati agli avversari
  const signs = cfg.spectator ? liveSigns(s).filter((x) => x.caught) : signsFor(s, viewer)
  const signsOf = (p: number) => signs.filter((x) => x.by === p).map((x) => `${SIGN_INFO[x.sign].face} ${SIGN_INFO[x.sign].name}`).join(' · ')
  const lastSign = s.signs?.at(-1)
  const lastSignKey = lastSign ? `${lastSign.by}-${lastSign.at}` : ''
  const [signNote, setSignNote] = useState<string | null>(null)
  useEffect(() => {
    if (!lastSign || cfg.mode === 'local' || !signs.includes(lastSign)) return
    const { face, name, gesture } = SIGN_INFO[lastSign.sign]
    const who = cfg.seats[lastSign.by].name
    sfx('reveal')
    setSignNote(
      lastSign.by === viewer
        ? `${face} Segnale fatto: ${name}${lastSign.caught ? '. Ti hanno beccato!' : ''}`
        : teamOf(lastSign.by, n) === myTeam
          ? `${face} ${who}, ${gesture}: ${SIGN_INFO[lastSign.sign].text}${lastSign.caught ? ' (l’hanno visto tutti)' : ''}`
          : `${face} Beccato! ${who} ha segnalato: ${name}`,
    )
    const t = setTimeout(() => setSignNote(null), 2600)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSignKey])

  // effetti sonori
  const histLen = m.history.length
  useEffect(() => {
    if (histLen && typeof m.history[histLen - 1].move === 'string') sfx('card')
  }, [histLen])
  const trickKey = s.tricksPlayed
  const freshTrick = useFlash(trickKey)
  const flying = useFlash(trickKey, 2100)
  const [stamp, setStamp] = useState<string | null>(null)
  useEffect(() => {
    if (!trickKey || !s.lastTrick) return
    sfx('take')
    if (s.lastTrick.points >= 10) cheer(cfg.seats[s.lastTrick.winner])
    // punti salvati con l'Assicurazione
    const saved = s.lastTrick.saved?.reduce((t, x) => t + x.points, 0)
    if (saved) {
      setStamp(`SALVI ${saved} PUNTI!`)
      const t = setTimeout(() => setStamp(null), 1300)
      return () => clearTimeout(t)
    }
    // l'esito lo racconta la barra del testa a testa
    if (m.over && wasDecisive.current) return
    if (s.lastTrick.points >= 21) clutch(`CARICO! +${s.lastTrick.points}`, teamOf(s.lastTrick.winner, n) === myTeam ? 'gold' : 'pink')
    if (s.lastTrick.points >= 20 && s.lastTrick.points < 21) {
      setStamp(`+${s.lastTrick.points}`)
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
        powers: !!s.powers,
        powersUsed: s.used?.[viewer] ?? 0,
        flags: s.powers && m.result.winners[0] === myTeam && s.used?.[viewer] && s.lastPower?.by === viewer && s.tricksPlayed >= 20 - 1 ? ['potere-finale'] : [],
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, myTeam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const canPlay = m.canAct && m.current === viewer && !handoff.needCover
  /** Cambio e Scarto: si sceglie quale carta dare via */
  const [swapPick, setSwapPick] = useState<'swap' | 'redraw' | null>(null)
  useEffect(() => setSwapPick(null), [s.tricksPlayed, canPlay])
  const deckTop = s.deck.slice(0, Math.max(0, Math.min(n, s.deck.length - 1)))

  /** mazzetto delle prese di una squadra: le ultime carte prese ci volano dentro */
  const pile = (team: number) => {
    const cards = s.lastTrick && teamOf(s.lastTrick.winner, n) === team && !m.pending ? s.lastTrick.cards.map((c) => c.card) : []
    const count = s.taken[team].length
    const mine = team === myTeam
    return (
      <PileSlot w={small} count={count} tone={mine ? 'blue' : 'pink'} label={cfg.spectator ? (n === 4 ? `coppia ${team + 1}` : cfg.seats[team].name) : n === 4 ? (mine ? 'noi' : 'loro') : mine ? 'tue' : 'sue'}>
        {count > cards.length && <CardView faceUp={false} width={small} className="absolute inset-0" style={{ rotate: mine ? 6 : -6 }} />}
        {cards.map((c, i) => (
          <CardView key={c} layoutId={c} card={c} faceUp={false} width={small} transition={spring} className="absolute inset-0" style={{ rotate: (mine ? 6 : -6) + (i - (cards.length - 1) / 2) * (freshTrick ? 9 : 3), x: freshTrick ? (i - (cards.length - 1) / 2) * 4 : 0 }} highlight={freshTrick ? (mine ? 'blue' : 'pink') : null} />
        ))}
        {flying && cards.length > 0 && !!s.lastTrick?.points && <FlyPoints key={s.tricksPlayed} points={s.lastTrick.points} tone={mine ? 'blue' : 'pink'} />}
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
      {s.double != null && (
        <motion.div className="pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-full border border-neon-gold bg-night-950/90 px-3 py-1 font-display text-sm text-neon-gold shadow-[0_0_14px_#ffd166]" initial={{ scale: 0 }} animate={{ scale: [1, 1.08, 1] }} transition={{ scale: { repeat: Infinity, duration: 1 } }}>
          ×2 per {s.double === viewer ? 'te' : cfg.seats[s.double].name} su questa presa
        </motion.div>
      )}

      <LayoutGroup>
        <SeatGrid
          n={n}
          viewer={viewer}
          seat={(p, place) => (
            <>
              <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over} info={`${n === 4 ? (cfg.spectator ? `coppia ${teamOf(p, 4) + 1}` : teamOf(p, 4) === myTeam ? 'compagno' : 'avversario') : carte(s.hands[p].length)}${s.insured?.includes(p) ? ' · assicurata' : ''}${signsOf(p) ? ` · ${signsOf(p)}` : ''}`} offline={offline?.includes(p)} />
              <MiniFan cardW={small} maxW={place === 'top' ? small * 3 : small * 1.9}>
                {hand(p).map((c, i) => (
                  <DealIn key={c} dealing={deal.dealing} i={i * n + p} from={place === 'left' ? 'left' : place === 'right' ? 'right' : 'top'}>
                    <CardView layoutId={c} card={c} faceUp={peeked.has(c)} width={small} transition={spring} highlight={peeked.has(c) ? 'gold' : null} />
                  </DealIn>
                ))}
              </MiniFan>
            </>
          )}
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
                      slam={card === closing && weightOf(cardPoints(table.map((x) => x.card))) > 0 ? (LAND_MS / 1000) * speedFactor() : true}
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
              {/* finito il mazzo la carta di briscola non c'è più: resta il seme */}
              {s.deck.length === 0 && !m.over && (
                <motion.span className="absolute bottom-0 left-0 flex items-center gap-1.5 rounded-lg bg-night-950/75 px-2 py-1 text-xs font-semibold" initial={{ scale: 0 }} animate={{ scale: 1 }}>
                  <SuitIcon suit={s.trump} size={20} /> {SUIT_NAMES[s.trump]}
                </motion.span>
              )}
              {s.deck.length > 1 && <span className="absolute bottom-0 left-0 font-tech text-[10px] text-text/75">{carte(s.deck.length)}</span>}
            </div>
          }
          tr={pile(1 - myTeam)}
          br={pile(myTeam)}
          me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={canPlay ? (swapPick === 'redraw' ? 'scegli la carta da scartare' : swapPick ? 'scegli la carta da dare' : 'tocca a te') : n === 4 ? `Briscola: ${SUIT_NAMES[s.trump]}` : undefined} />}
        >
          <LastTrick show={(decisive || m.over) && wasDecisive.current} over={m.over} mine={sideOf(myTeam)} theirs={sideOf(1 - myTeam)} left={120 - cardPoints(s.taken[0]) - cardPoints(s.taken[1])} />
          <TrumpReveal show={trumpUp} suit={s.trump} />
          <ShuffleIntro show={deal.intro} width={Math.round(W * 0.85)} />
          <TurnBanner show={canPlay && table.length === 0 && s.tricksPlayed === 0 && !deal.intro && !deal.dealing && !trumpUp} />
          <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />
        </SeatGrid>

        {s.powers && (
          <div className="flex justify-center px-3">
            <PowerBar
              powers={[
                { id: 'peek' as const, name: 'Sbircia', text: 'una sua carta', icon: <Eye size={18} />, cost: briscolaCost(s).peek, off: s.hands[(viewer + 1) % n].every((c) => (s.peeks ?? []).some((x) => x.by === viewer && x.card === c)) },
                { id: 'swap' as const, name: 'Cambio', text: 'prendi la briscola', icon: <Repeat size={18} />, cost: briscolaCost(s).swap, off: !(s.deck.length > 1 && s.deck[s.deck.length - 1] === s.briscolaCard) },
                { id: 'double' as const, name: 'Raddoppio', text: 'questa presa ×2', icon: <Flame size={18} />, cost: briscolaCost(s).double, off: s.double != null },
                { id: 'redraw' as const, name: 'Scarto', text: 'cambi una carta', icon: <Undo2 size={18} />, cost: briscolaCost(s).redraw, off: s.deck.length < 2 },
                { id: 'insure' as const, name: 'Assicurazione', text: s.insured?.includes(viewer) ? 'attiva!' : 'salvi i tuoi punti', icon: <Shield size={18} />, cost: briscolaCost(s).insure, off: s.insured?.includes(viewer) },
              ].filter((p) => hasPower('briscola', s, viewer, p.id)).map((p) => ({ ...p, left: powerLeft('briscola', s, viewer, p.id) }))}
              energy={s.energy?.[viewer] ?? 0}
              max={BRISCOLA_MAX_ENERGY}
              active={swapPick}
              disabled={!canPlay}
              onPick={(p) => {
                if (p === 'swap' || p === 'redraw') return setSwapPick(swapPick === p ? null : p)
                m.submit({ t: p })
              }}
              enemyEnergy={cfg.mode === 'local' ? undefined : (s.energy?.[(viewer + 1) % n] ?? 0)}
              className="max-w-[520px]"
            />
          </div>
        )}
        {s.signs && (
          <div className="relative z-10 flex h-12 items-center justify-center gap-1.5 px-3" aria-live="polite">
            {signNote ? (
              <p className="rounded-full border border-neon-gold/60 bg-night-950/90 px-3 py-1.5 text-center text-xs font-semibold text-neon-gold">{signNote}</p>
            ) : canPlay && availableSigns(s).length ? (
              <>
                <span className="text-xs text-muted">Segnala:</span>
                {availableSigns(s).map(({ sign }) => (
                  <button key={sign} onClick={() => m.submit({ t: 'sign', sign })} aria-label={`Segnala al compagno: ${SIGN_INFO[sign].text}`} className="flex min-h-10 items-center gap-1 rounded-xl border border-neon-blue/50 bg-night-900/80 px-3 text-sm font-semibold text-neon-cyan">
                    <span aria-hidden className="-my-1 text-2xl leading-none">{SIGN_INFO[sign].face}</span> {SIGN_INFO[sign].name}
                  </button>
                ))}
              </>
            ) : signsOf(viewer) ? (
              <span className="text-xs text-muted">Hai segnalato: {signsOf(viewer)}</span>
            ) : null}
          </div>
        )}
        {/* la mia mano */}
        <div className="relative z-10 flex items-end justify-center gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {cfg.opts?.guida === true && !m.over && !deal.intro && !deal.dealing && <GuideTip text={briscolaTip({ ...s, table }, viewer, canPlay, cfg.seats[(viewer + 1) % n].name)} />}
          <div className="flex justify-center" style={{ height: HW * 1.6 + 12 }} {...live.hand}>
            <>
              {sortHand(hand(viewer)).map((c, i, arr) => {
                const mid = (arr.length - 1) / 2
                return (
                  <DealIn key={c} dealing={deal.dealing} i={i * n + viewer} from="bottom" className="mx-[-4px]">
                  <LiveCard live={live} i={i} w={HW}>
                  <CardView
                    layoutId={c}
                    card={c}
                    faceUp={!cfg.spectator}
                    width={HW}
                    transition={spring}
                    className={clsx(canPlay ? 'cursor-pointer' : 'cursor-default')}
                    style={{ rotate: (i - mid) * 6, y: Math.abs(i - mid) * 6, transformOrigin: 'bottom center' }}
                    whileHover={canPlay ? { y: -16, scale: 1.04 } : undefined}
                    whileTap={canPlay ? { scale: 0.97 } : undefined}
                    highlight={canPlay ? (swapPick ? 'gold' : 'blue') : null}
                    flipIn
                    onClick={() => {
                      if (!canPlay) return
                      if (swapPick) {
                        m.submit({ t: swapPick, card: c })
                        setSwapPick(null)
                      } else m.submit(c)
                    }}
                  />
                  </LiveCard>
                  </DealIn>
                )
              })}
            </>
          </div>
        </div>
      </LayoutGroup>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>

      <EndModal open={m.over} delay={wasDecisive.current ? 2900 : 0} tally={(done) => <PointTally sides={tallySides(s.taken, m.result!.teamScores, names, myTeam)} onDone={done} />} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
      <span className="sr-only" aria-live="polite">
        {s.lastTrick ? `Presa di ${cfg.seats[s.lastTrick.winner].name}, ${cardPoints(s.lastTrick.cards.map((c) => c.card))} punti` : ''}
      </span>
    </div>
  )
}

/** le due squadre per la conta finale; "Poteri" pareggia i punti dati o tolti dai poteri */
function tallySides(taken: CardId[][], scores: number[], names: string[], myTeam: number): TallySide[] {
  return [myTeam, 1 - myTeam].map((t) => {
    const cards = taken[t].map((card) => ({ card, v: cardPoints([card]) })).filter((x) => x.v > 0)
    const rest = scores[t] - cardPoints(taken[t])
    return { name: names[t], tone: t === myTeam ? 'blue' : 'pink', cards, extra: rest ? [{ label: 'Poteri', v: rest }] : [] }
  })
}
