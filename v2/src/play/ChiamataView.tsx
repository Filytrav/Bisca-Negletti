import { basso, useVista } from '../tre/scena'
import { ORO } from '../core/tinta'
import clsx from 'clsx'
import { commenta } from './BotTalk'
import { AnimatePresence, motion } from 'motion/react'
import { Crown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cardName, fullDeck, RANK_NAMES, SUIT_NAMES, type CardId, type Rank, type Suit, sortHand } from '../core/cards'
import { sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { cardPoints } from '../games/briscola/engine'
import { chiamata, team, teamPoints, type ChiamataMove, type ChiamataState } from '../games/chiamata/engine'
import { Ancora } from '../tre/ancore'
import { Carte, useMano } from '../tre/carte'
import { disponi } from '../tre/disponi'
import { Comandi, Partita, usePalco } from '../tre/palco'
import { contaPunti } from '../tre/punti'
import type { V3 } from '../tre/scena'
import { Button } from '../ui/Button'
import { CardView, SUIT_COLOR } from '../ui/CardView'
import { useHeavyLanding, weightOf } from './weight'
import { PointTally, type TallySide } from './Tally'
import { aggiudicato } from '../tre/momenti/tavolo'
import { conMomenti } from './pausa'
import { carte, cheer, facce, EndModal, HandoffCover, PlayerTag, Stamp, TurnBanner, useDealIntro, useHandoff, isMe } from './common'
import type { GameViewProps } from './GameView'
import { trickOffset } from './Seats'
import { useMatch } from './useMatch'

const SUITS: Suit[] = ['C', 'D', 'S', 'B']

export default function ChiamataView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<ChiamataState, ChiamataMove>(cfg, remoteMoves)
  const s = m.state
  const f = speedFactor()
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const deal = useDealIntro(cfg.seed, m.hold)
  const myTurn = m.canAct && m.current === viewer && !handoff.needCover && !deal.intro && !deal.dealing
  // la quinta carta si ferma sul tavolo prima della presa, e cade col peso dei punti
  const pendingCard = m.pending?.move.t === 'play' ? m.pending.move.card : null
  const table = m.pending && pendingCard ? [...s.table, { player: m.pending.player, card: pendingCard }] : s.table
  const heavy = pendingCard ? cardPoints(table.map((x) => x.card)) : 0
  useHeavyLanding(pendingCard, heavy)
  const hand = (p: number) => (pendingCard ? s.hands[p].filter((c) => c !== pendingCard) : s.hands[p])
  const legal = useMemo(() => (myTurn ? chiamata.legalMoves(s) : []), [myTurn, s])

  // fumetti dell'asta e rivelazione del compagno
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'pink' | 'blue' } | null>(null)
  const revealedRef = useRef(false)
  useEffect(() => {
    const t: number[] = []
    if (s.phase === 'play' && s.called && s.table.length === 0 && s.tricks === 0 && !revealedRef.current) {
      setStamp({ text: `BRISCOLA A ${SUIT_NAMES[s.trump!].toUpperCase()}`, color: 'gold' })
      t.push(window.setTimeout(() => setStamp(null), 1500 * f))
    }
    if (s.revealed && !revealedRef.current) {
      revealedRef.current = true
      sfx('reveal')
      vibrate([40, 30, 60])
      setStamp({ text: s.partner === s.caller ? 'SI È CHIAMATO DA SOLO!' : `IL COMPAGNO È ${cfg.seats[s.partner!].name.toUpperCase()}!`, color: 'pink' })
      cheer(cfg.seats[s.partner!])
      t.push(window.setTimeout(() => setStamp(null), 1800 * f))
    }
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase, s.revealed])
  useEffect(() => {
    revealedRef.current = false
  }, [cfg.seed])
  useEffect(() => {
    if (!s.lastTrick) return
    sfx('take')
    const presa = s.lastTrick.winner
    if (s.lastTrick.points >= 10) {
      const bene = (p: number) => p === presa
      facce(cfg.seats, bene)
      commenta(cfg, m.history.length, bene)
    }
    if (s.lastTrick.points >= 20) cheer(cfg.seats[s.lastTrick.winner])
  }, [s.lastTrick, cfg.seats])

  const names = cfg.seats.map((x, i) => (isMe(i, viewer) && cfg.mode !== 'local' ? 'Tu' : x.name))
  const endInfo = useMemo(() => {
    if (!m.result) return null
    const [a, b] = teamPoints(s)
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: (
        <p className="text-center text-muted">
          Chiamante {names[s.caller!]}{s.partner !== s.caller ? ` e ${names[s.partner!]}` : ' (da solo)'}: {a} punti · altri: {b}
        </p>
      ),
      summary: { game: 'chiamata' as const, flags: s.caller === viewer && s.partner !== viewer ? ['chiamante'] : s.partner === viewer && s.caller !== viewer ? ['socio'] : [], vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  /** conta finale: chi ha chiamato (col compagno) contro gli altri */
  const sides = (): TallySide[] => {
    const callers = [...new Set([s.caller!, s.partner ?? s.caller!])]
    const worth = (ok: (p: number) => boolean) => s.taken.flatMap((t, p) => (ok(p) ? t : [])).map((card) => ({ card, v: cardPoints([card]) })).filter((x) => x.v > 0)
    const mine = callers.includes(viewer)
    return [
      { name: callers.map((p) => names[p]).join(' e '), tone: mine ? 'blue' : 'pink', cards: worth((p) => callers.includes(p)) },
      { name: 'Gli altri', tone: mine ? 'pink' : 'blue', cards: worth((p) => !callers.includes(p)) },
    ]
  }

  // asta: un suono a ogni offerta
  useEffect(() => {
    if (s.bids.length) sfx(s.bids[s.bids.length - 1].rank ? 'bid' : 'click')
  }, [s.bids.length])
  // asta chiusa: tre colpi di martelletto, poi si sceglie il seme
  const [batte, setBatte] = useState(false)
  const fase = useRef(s.phase)
  useEffect(() => {
    const prima = fase.current
    fase.current = s.phase
    if (prima !== 'auction' || s.phase === 'auction' || s.caller === null || !s.call || !conMomenti()) return
    setBatte(true)
    return aggiudicato([0, 0, 0.2], palco.alto ? 1.25 : 1.35, `a ${names[s.caller] === 'Tu' ? 'te' : names[s.caller]}, col ${RANK_NAMES[s.call]}`, () => setBatte(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase])
  const lastBid = (p: number) => [...s.bids].reverse().find((b) => b.player === p)
  const iKnowPartner = s.revealed || (!cfg.spectator && s.hands[viewer].includes(s.called as CardId))
  const role = (p: number) => (p === s.caller ? 'chiamante' : s.revealed && p === s.partner ? 'compagno' : null)
  const myTeamPts = s.phase === 'play' || s.phase === 'over' ? teamPoints(s) : [0, 0]

  /* ---------------- tavolo in 3D ---------------- */
  const mia = sortHand(s.hands[viewer])
  const mano = useMano(deal.intro ? 8 : mia.length, { maxW: 126 })
  const corto = useVista((v) => basso(v.w, v.h))
  const palco = usePalco(5, viewer, { mano: mano.alta })
  /** chi siede in fondo: -1 a sinistra, 1 a destra, 0 gli altri */
  const dietro = (p: number) => { const o = palco.posto(p); return o.place === 'top' ? (o.at[0] < 0 ? -1 : 1) : 0 }
  const prese = (p: number): V3 => {
    if (p === viewer) return palco.prese(true)
    const o = palco.posto(p)
    if (o.place === 'left' || o.place === 'right') return [(o.place === 'left' ? -1 : 1) * (palco.w / 2 - (palco.alto ? 0.75 : 1.2)), 0, o.at[2] + (palco.alto ? 1.9 : 1.6)]
    return [o.at[0] + Math.sign(o.at[0]) * (palco.alto ? 0.95 : 1.7), 0, -palco.d / 2 + (palco.alto ? 1.3 : 1.1)]
  }
  useEffect(() => {
    const L = s.lastTrick
    if (!L || !L.points) return
    const t = setTimeout(() => contaPunti(palco.alto && L.winner !== viewer ? [prese(L.winner)[0] * 0.5, 0, prese(L.winner)[2] + 0.5] : prese(L.winner), L.points, L.winner === viewer ? 'blu' : 'rosa'), 420 * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.tricks])
  const T = disponi(palco, { n: 5, viewer, spettatore: cfg.spectator || handoff.needCover, dando: deal.dealing })
  if (deal.intro) T.mescola(fullDeck())
  else {
    for (let p = 0; p < 5; p++) {
      if (p !== viewer) T.altrui(p, hand(p), undefined, palco.alto ? 0.5 : 0.72)
      const ult = s.lastTrick?.winner === p ? s.lastTrick.cards.map((c) => c.card) : []
      T.prese(s.taken[p], prese(p), ult, { s: palco.s * (palco.alto ? 0.5 : 0.7) })
    }
    const puo = myTurn && s.phase === 'play'
    T.mia(sortHand(hand(viewer)), mano, (c) => ({ luce: c === s.called ? ORO : null, onTap: puo ? () => m.submit({ t: 'play', card: c }) : undefined }), mia.length)
    const G = 1.45
    table.forEach(({ player, card }, i) => {
      const [ox, oz] = trickOffset(palco.posto(player).place, 5)
      const g = palco.giocate(player)
      T.metti(card, { su: true, p: g ? [g.x, 0.02 + i * 0.03, g.z] : [ox * G * (palco.alto ? 0.92 : 1.1), 0.02 + i * 0.03, oz * G * (palco.alto ? 1.4 : 1.3) - 0.2], rot: g ? (i % 2 ? -2 : 2) : (i % 2 ? -5 : 4) - ox * 5, s: g?.s ?? G, peso: card === pendingCard ? weightOf(heavy) || 0.0001 : 0.0001, luce: card === s.called ? ORO : null })
    })
  }

  return (
    <Partita
      game="chiamata"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? m.result.winners : null}
      mosse={m.history}
      mano={mano.alta}
      info={(p) => role(p) ?? carte(hand(p).length)}
      extra={(p) => {
        const bid = s.phase === 'auction' ? lastBid(p) : null
        return (
          <>
            {p === s.caller && <Crown size={20} className="absolute -left-3 -top-3 text-oro drop-shadow-[0_2px_0_rgb(0_0_0/0.6)]" />}
            <AnimatePresence>
              {bid && (
                <motion.span key={`${bid.rank}`} className={clsx('chip absolute z-10 whitespace-nowrap font-display', corto && dietro(p) ? (dietro(p) < 0 ? 'right-full top-1/2 mr-1 -translate-y-1/2' : 'left-full top-1/2 ml-1 -translate-y-1/2') : 'left-1/2 top-full -translate-x-1/2', bid.rank ? 'chip-oro' : 'text-muted')} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                  {bid.rank ? RANK_NAMES[bid.rank] : 'Passo'}
                </motion.span>
              )}
            </AnimatePresence>
          </>
        )
      }}
      me={
        // sul telefono in piedi il riquadro dell'asta sta proprio qui
        <div className={clsx('relative flex items-center gap-2', palco.alto && myTurn && (s.phase === 'auction' || s.phase === 'suit') && 'invisible')}>
          <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={role(viewer) ?? (!cfg.spectator && s.hands[viewer].includes(s.called as CardId) ? 'sei il socio 🤫' : myTurn && s.phase === 'play' ? 'tocca a te' : undefined)} />
          {/* sulla faccia, come agli altri: accanto al nome finiva sopra la prima carta */}
          {viewer === s.caller && <Crown size={20} className="absolute -top-3 left-0 text-oro drop-shadow-[0_2px_0_rgb(0_0_0/0.6)]" />}
        </div>
      }
      barra={
        <>
          {s.called ? (
            <span className="chip chip-oro"><span className="text-muted max-sm:hidden">Chiamato</span><b style={{ color: SUIT_COLOR[s.trump!] }}>{cardName(s.called)}</b></span>
          ) : <span className="chip text-muted">Asta</span>}
          {(s.phase === 'play' || s.phase === 'over') && iKnowPartner && <span className="chip"><b className="text-oro" title="Chiamante">{myTeamPts[0]}</b>–<b className="text-mio" title="Gli altri">{myTeamPts[1]}</b></span>}
        </>
      }
    >
      <Carte carte={T.tutte} />
      {cfg.seats.map((_, p) => s.taken[p].length > 0 && (
        <Ancora key={p} at={[prese(p)[0], 0.1, prese(p)[2] + (palco.alto ? 0.55 : 0.75)]} className="pointer-events-none">
          <span className={clsx('mazzetto', p === viewer ? 'mazzetto-blu' : 'mazzetto-rosa')}>{cardPoints(s.taken[p])}</span>
        </Ancora>
      ))}
          {/* asta e scelta del seme */}
          <AnimatePresence>
            {myTurn && s.phase === 'auction' && (
              <motion.div className="pannello scelta-asta absolute inset-x-3 z-30 mx-auto flex w-fit max-w-[min(28rem,calc(100%-1.5rem))] flex-col items-center gap-2 rounded-3xl !border-oro/70 px-5 py-3 max-sm:px-3" style={{ bottom: mano.alta + (corto ? -2 : 8) }} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}>
                <p className="font-display text-lg text-oro">{s.call ? `Si è arrivati al ${RANK_NAMES[s.call]}` : 'Apri l’asta'}</p>
                <p className="text-center text-xs text-muted [@media(max-height:660px)]:hidden">Chiama un valore più basso, oppure passa</p>
                <div className="flex flex-wrap items-center justify-center gap-2 max-sm:gap-1.5">
                  {legal.filter((x): x is { t: 'call'; rank: Rank } => x.t === 'call').map((x) => (
                    <button data-mossa key={x.rank} onClick={() => m.submit(x)} className="chip chip-oro min-h-10 !text-base font-display text-sm text-oro hover:bg-oro/15">
                      {RANK_NAMES[x.rank]}
                    </button>
                  ))}
                  {legal.some((x) => x.t === 'pass') && <Button data-mossa variant="ghost" onClick={() => m.submit({ t: 'pass' })}>Passo</Button>}
                </div>
              </motion.div>
            )}
            {myTurn && s.phase === 'suit' && !batte && (
              <motion.div className="pannello pannello-acceso scelta-asta absolute inset-x-3 z-30 mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl [@media(max-height:620px)]:gap-2 p-4 [@media(max-height:620px)]:p-3" style={{ bottom: mano.alta + 8 }} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}>
                <p className="font-display text-lg text-suo">Hai vinto l’asta!</p>
                <p className="text-center text-xs text-muted">Scegli il seme: sarà briscola, e chi ha il {RANK_NAMES[s.call!]} di quel seme è il tuo compagno segreto</p>
                <div className="flex gap-2">
                  {SUITS.map((x) => (
                    <button data-mossa key={x} onClick={() => m.submit({ t: 'suit', suit: x })} className="flex flex-col items-center gap-1 rounded-xl p-1 hover:bg-white/5">
                      <CardView card={`${x}${s.call}` as CardId} width={64} highlight={s.hands[viewer].includes(`${x}${s.call}` as CardId) ? 'gold' : null} />
                      <span className="text-xs" style={{ color: SUIT_COLOR[x] }}>{SUIT_NAMES[x]}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
      {!myTurn && s.phase !== 'play' && s.phase !== 'over' && !deal.intro && (
        <Comandi mano={mano.alta + (palco.alto ? 46 : 0)}><p className="consiglio text-muted">{s.phase === 'auction' ? `Asta: tocca a ${cfg.seats[m.current].name}…` : `${cfg.seats[m.current].name} sceglie il seme…`}</p></Comandi>
      )}
      <TurnBanner show={myTurn && s.phase === 'play' && s.table.length === 0 && s.tricks === 0} />
      <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'gold'} />
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={1200} tally={s.caller === null ? undefined : (done) => <PointTally sides={sides()} onDone={done} />} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
      <span className="sr-only" aria-live="polite">{s.lastTrick ? `Presa di ${cfg.seats[s.lastTrick.winner].name}, ${cardPoints(s.lastTrick.cards.map((c) => c.card))} punti` : ''}</span>
    </Partita>
  )
}

export const _team = team
