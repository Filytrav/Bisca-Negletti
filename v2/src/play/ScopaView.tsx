import { ORO, tinta } from '../core/tinta'
import clsx from 'clsx'
import { commenta } from './BotTalk'
import { Eye, Lock, Magnet, Star, Undo2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fullDeck, rankOf, sortHand, suitOf, SUITS, type CardId } from '../core/cards'
import { teamOf } from '../core/engine'
import { countNote, sfx, vibrate } from '../core/fx'
import { hasPower } from '../core/picks'
import { isPlay, lockedFor, playMoves, PRIMIERA, SCOPA_COST, SCOPA_MAX_ENERGY, type ScopaMove, type ScopaState, type TeamBreakdown } from '../games/scopa/engine'
import { speedFactor } from '../core/settings'
import { Ancora } from '../tre/ancore'
import { Carte, griglia, nomeCarta, useMano } from '../tre/carte'
import { disponi } from '../tre/disponi'
import { scintille } from '../tre/effetti'
import { Partita, usePalco } from '../tre/palco'
import { avvicina, basso, riquadro, useVista, type V3 } from '../tre/scena'
import { CardView } from '../ui/CardView'
import { Roll } from '../ui/Roll'
import { attesaScopa, spazza } from '../tre/momenti/carte'
import { conMomenti } from '../tre/momenti/regia'
import { suono } from '../tre/momenti/suoni'
import { Cerchiato } from './Lavagna'
import { HOT, useHotStreak } from './hot'
import { fanLeft, useSteps } from './Tally'
import { LAND_MS, useHeavyLanding, weightOf } from './weight'
import { RoundOverlay, carte, EndModal, useDealIntro, HandoffCover, PlayerTag, ScoreChip, Stamp, teamNames, useHandoff, cheer, facce, isMe } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import { useFacts, useMatch } from './useMatch'
import { PowerBar } from './PowerBar'
import { GateButton, useRoundGate, type Gate } from './roundGate'

export default function ScopaView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<ScopaState, ScopaMove>(cfg, remoteMoves)
  const s = m.state
  const n = s.n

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
  // settebello: la camera scende sulla presa mentre cade la carta (se è anche scopa parla il timbro)
  const sette = !!pend && (pend.take.includes('D7') || (pend.card === 'D7' && pend.take.length > 0)) && pend.take.length < s.table.length
  const setteVisto = useRef(-1)
  useEffect(() => {
    if (!sette || !m.pending) return
    setteVisto.current = m.history.length + 1
    const mia = teamOf(m.pending.player, n) === myTeam
    const v = setTimeout(() => avvicina(tavolaRef.current, 1700 * speedFactor()), 240 * speedFactor())
    const t = setTimeout(() => clutch('SETTEBELLO', mia ? 'gold' : 'pink', tavolaRef.current), LAND_MS * speedFactor())
    return () => {
      clearTimeout(v)
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sette])
  const tavolaRef = useRef<V3[]>([])
  /** la passata della scopa: da dove parte, dove arriva e dov'erano le carte che spazza */
  const passata = useRef<{ da: V3; a: V3; k: number; dove: Map<CardId, number> } | null>(null)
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
    sfx(lp.t === 'peek' ? 'reveal' : lp.t === 'magnet' || lp.t === 'redraw' ? 'whoosh' : 'power')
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
  const [stamp, setStamp] = useState<string | null>(null)
  useEffect(() => {
    if (!hist || !s.lastMove) return
    const lm = s.lastMove
    if (lm.scopa || lm.take.length >= 3 || lm.take.includes('D7')) {
      const bene = (p: number) => p === lm.player || (cfg.seats.length === 4 && p % 2 === lm.player % 2)
      facce(cfg.seats, bene)
      commenta(cfg, hist, bene)
    }
    if (lm.scopa) {
      if (conMomenti() && passata.current) spazza(passata.current.da, passata.current.a, passata.current.k)
      sfx('scopa')
      vibrate([40, 30, 80])
      setStamp(lm.gold ? 'SCOPA D’ORO!' : 'SCOPA!')
      cheer(cfg.seats[lm.player])
    } else if (lm.take.includes('D7') || lm.card === 'D7' && lm.take.length) {
      if (setteVisto.current !== m.history.length) clutch('SETTEBELLO', teamOf(lm.player, n) === myTeam ? 'gold' : 'pink')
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
        flags: [...(s.target === 11 ? ['a-11'] : []), ...(s.powers && m.result.winners[0] === myTeam && s.lastPower?.by === viewer && s.played!.reduce((a, b) => a + b, 0) - s.lastPower.at <= n ? ['potere-finale'] : [])],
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

  /* ---------------- tavolo in 3D ---------------- */
  const mia = sortHand(s.hands[viewer])
  const corto = useVista((v) => basso(v.w, v.h))
  const mano = useMano(deal.intro ? 3 : mia.length, { maxW: 132, sopra: s.powers && !corto ? 94 : 0 })
  const palco = usePalco(n, viewer, { mano: mano.alta })
  // una scintilla per carta presa
  const prese = s.taken[0].length + s.taken[1].length
  useEffect(() => {
    if (!prese || !s.lastMove?.take.length) return
    const mie = teamOf(s.lastMove.player, n) === myTeam
    const t = setTimeout(() => scintille(palco.prese(mie), mie ? tinta('mio') : tinta('suo'), 4 + capture.length * 3, s.lastMove?.scopa ? 1.4 : 0.7), (s.lastMove?.scopa && conMomenti() ? 1250 : 420) * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prese])
  const T = disponi(palco, { n, viewer, spettatore: cfg.spectator, dando: deal.dealing })
  let segno: V3 | null = null
  const fitto = palco.alto && n > 2
  if (deal.intro) T.mescola(fullDeck())
  else {
    const al: V3 = [palco.mazzo[0], 0, palco.mazzo[2] + (fitto ? 1.25 : palco.alto ? 0.9 : 0.4)]
    T.mazzo(s.deck, al, fitto ? palco.s * 0.82 : palco.s)
    for (let p = 0; p < n; p++) if (p !== viewer) T.altrui(p, [...hand(p)].sort((x, y) => Number(peeked.has(x)) - Number(peeked.has(y))), (c) => ({ vista: peeked.has(c) }))
    T.mia(sortHand(hand(viewer)), mano, (c) => {
      const sel = selected === c || magnet?.give === c
      return { alza: sel ? 26 : 0, luce: magnet || pick === 'redraw' ? ORO : sel ? tinta('suo') : null, subito: !!magnet || (!!pick && pick !== 'redraw') || legal.filter((x) => x.card === c).length > 1, onTap: canPlay ? () => play(c) : undefined }
    }, mia.length)
    // le carte in tavola: griglia al centro, quella giocata batte vicino a quelle che prende
    const tav = [...s.table, ...(pend ? [pend.card] : [])]
    const gr = griglia(tav.length, palco.alto ? palco.w - 0.5 : palco.w - 5.2, palco.alto ? palco.d * 0.46 : corto ? palco.d - 2.2 : palco.d - 2.65, palco.alto ? 1.6 : 1.55, 0.2, 4)
    // in quattro sul telefono la prima fila parte sotto le targhette di chi sta ai lati
    const zc = fitto ? Math.max(0.45, gr.at(tav.length - 1)[1] + gr.s * 0.8 - 1.05) : palco.alto ? -palco.d * 0.02 : corto || tav.length <= 4 ? -0.15 : 0.15 // su due file si sta più vicini a chi gioca: in fondo ci sono i rami e le carte dell'altro
    // da vicino si guarda la presa: la carta giocata e quelle che prende, non tutta la tavola
    if (pend && pend.take.length && pend.take.length === s.table.length) {
      const x = tav.map((_, i) => gr.at(i)[0]), z = tav.map((_, i) => gr.at(i)[1] + zc)
      const [ax, , az] = palco.prese(teamOf(m.pending!.player, n) === myTeam)
      passata.current = { da: [Math.max(-palco.w / 2 + 0.3, Math.min(...x) - gr.s * 1.1), 0, (Math.min(...z) + Math.max(...z)) / 2], a: [ax + 0.2, 0, az], k: Math.max(1.1, Math.min(1.5, (Math.max(...z) - Math.min(...z) + gr.s * 1.6) / 2.3)), dove: new Map(tav.map((c, i) => [c, x[i]])) }
    }
    if (pend) tavolaRef.current = riquadro(tav.flatMap((c, i): V3[] => (c === pend.card || pend.take.includes(c) ? [[gr.at(i)[0], 0, gr.at(i)[1] + zc]] : [])), gr.s * 0.62, gr.s * 0.95)
    tav.forEach((c, i) => {
      const [x, z] = gr.at(i)
      const presa = pend?.take.includes(c)
      const mossa = c === pend?.card
      const opz = selected && options.some((o) => o.take.includes(c))
      const bloccata = s.lock?.card === c
      const onTap = mossa ? undefined : magnet?.give && !(bloccata && lockedFor(s)) ? () => m.submit({ t: 'magnet', give: magnet.give!, get: c }) : pick === 'lock' ? () => m.submit({ t: 'lock', card: c }) : undefined
      if (bloccata) segno = [x + gr.s * 0.42, 0.1, z + zc - gr.s * 0.7]
      T.metti(c, { su: true, p: [x, presa ? 0.34 : 0.02, z + zc], rot: ((c.charCodeAt(1) * 7 + i * 5) % 7) - 3, s: gr.s, onTap, luce: mossa ? tinta('suo') : presa || onTap || bloccata ? ORO : opz ? tinta('mio') : null, peso: mossa ? weightOf(heavy) || 0.0001 : undefined, attesa: deal.dealing ? i * 90 : 0 })
    })
    for (const t of [0, 1]) T.prese(s.taken[t], palco.prese(t === myTeam), captureTeam === t ? capture : [])
    // fatta scopa: ogni carta parte quando la scopa la tocca
    const w = passata.current
    if (s.lastMove?.scopa && w && conMomenti()) for (const c of T.tutte) if (capture.includes(c.id as CardId)) c.attesa = attesaScopa(w.dove.get(c.id as CardId) ?? w.da[0], w.da[0], w.a[0])
  }

  return (
    <Partita
      game="scopa"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? cfg.seats.map((_, i) => i).filter((i) => m.result!.winners.includes(teamOf(i, n))) : null}
      mosse={m.history}
      mano={mano.alta}
      info={(p) => [n === 4 ? (cfg.spectator ? `coppia ${teamOf(p, 4) + 1}` : teamOf(p, 4) === myTeam ? 'compagno' : 'avversario') : null, s.powers && n === 4 ? `⚡${s.energy![p]}` : null, s.gold?.[p] ? 'scopa ×2' : null].filter(Boolean).join(' · ') || undefined}
      me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={magnet ? (magnet.give ? 'scegli la carta dal tavolo' : 'scegli la tua carta da dare') : pick ? (pick === 'lock' ? 'scegli la carta da bloccare' : 'scegli la carta da scartare') : canPlay && lockedFor(s) ? 'una carta è bloccata' : canPlay ? 'tocca a te' : undefined} />}
      barra={
        <>
          {s.variant !== 'classica' && <span className="chip chip-oro max-sm:hidden">{s.variant === 'scopone' ? 'SCOPONE' : "D'ASSI"}</span>}
          <ScoreChip label={cfg.spectator ? (n === 4 ? 'Coppia 1' : cfg.seats[0].name) : n === 2 ? 'Tu' : 'Noi'} value={shownTotals[myTeam]} />
          <ScoreChip label={cfg.spectator ? (n === 4 ? 'Coppia 2' : cfg.seats[1].name) : n === 2 ? cfg.seats[1 - viewer].name : 'Loro'} value={shownTotals[1 - myTeam]} color="pink" />
          <span className="hidden font-cifre text-xs text-muted sm:inline">a {s.target}</span>
        </>
      }
    >
      <Carte carte={T.tutte} />
      {segno && <Ancora at={segno} className="pointer-events-none"><motion.span className="block rounded-full bg-oro p-1.5 text-fondo-950" initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><Lock size={16} /></motion.span></Ancora>}
      {!deal.intro && s.deck.length > 0 && <Ancora at={[palco.mazzo[0], 0.1, palco.mazzo[2] + (fitto ? 0.3 : palco.alto ? -0.35 : 1.45)]} className="pointer-events-none"><span className="mazzetto border-white/30">{carte(s.deck.length)}</span></Ancora>}
      {!deal.intro && [0, 1].map((t) => {
        const mie = t === myTeam
        return s.taken[t].length + s.scope[t] > 0 && (
          <Ancora key={t} at={palco.scrittaPrese(mie)} className="pointer-events-none">
            <span className={clsx('mazzetto', mie ? 'mazzetto-blu' : 'mazzetto-rosa')}>
              {cfg.spectator ? (n === 4 ? `coppia ${t + 1}` : cfg.seats[t].name) : n === 4 ? (mie ? 'noi' : 'loro') : mie ? 'tue' : 'sue'} · {s.taken[t].length}
              {s.scope[t] > 0 && <b className="ml-1 text-oro">S×{s.scope[t]}</b>}
            </span>
          </Ancora>
        )
      })}
      <Stamp show={!!stamp} text={stamp ?? ''} color={stamp === 'SCOPA!' ? 'pink' : 'gold'} />
      <AnimatePresence>{summary && <RoundSummary r={summary} counted={counted} onCounted={() => setCounted(true)} myTeam={myTeam} names={names} totals={s.totals} gate={gate} />}</AnimatePresence>
      {/* scelta della presa quando ce n'è più di una: sul largo sta di lato, se no copre le carte in tavola */}
      <div className={palco.alto ? 'pointer-events-none absolute inset-x-0 z-30 flex justify-center px-2' : 'pointer-events-none absolute right-2 z-30 flex justify-end'} style={palco.alto ? { bottom: mano.alta + 8 } : { bottom: s.powers ? 100 : 8, maxWidth: 'calc(50% - 170px)' }}>
        <AnimatePresence>
          {options.length > 1 && (
            <motion.div className={`pointer-events-auto flex max-w-full gap-2 ${palco.alto ? 'overflow-x-auto px-3' : 'flex-wrap justify-end'} pb-2`} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
              <span className="consiglio self-center whitespace-nowrap">Cosa prendi?</span>
              {options.map((o, i) => (
                <button key={i} data-mossa aria-label={`Prendi ${o.take.map((c) => nomeCarta(c)).join(' e ')}`} onClick={() => (setSelected(null), m.submit(o))} className="pannello flex shrink-0 gap-1 rounded-xl p-1.5">
                  {o.take.map((c) => (
                    <CardView key={c} card={c} width={38} />
                  ))}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {s.powers && (
        <div className="absolute inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-1.5">
            <PowerBar
            angolo="mano"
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
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} tally={(done) => s.lastRound && <Breakdown bd={s.lastRound.breakdown} taken={s.lastRound.taken} myTeam={myTeam} names={names} onDone={done} />} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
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
    suono('gessetto')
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
                  <motion.p key={voice} className={clsx('flex h-full items-center justify-center font-display text-2xl', bd[t].points[voice] > 0 ? 'text-oro' : 'text-muted')} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.25 }}>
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
              <th key={t} className={clsx('w-[36%] px-2 pb-1 text-right align-bottom font-semibold leading-tight break-words', t === myTeam ? 'text-mio' : 'text-suo')}>{names[t]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, val, key], i) => (
            <tr key={label} className={clsx('border-t border-white/10', i >= k && 'opacity-0', !compact && i === k - 1 && 'gesso-scrive')}>
              <td className="py-1 text-muted">{label}</td>
              {order.map((t) => (
                <td key={t} className="px-2 py-1 text-right tabular">
                  {val(bd[t])}
                  {bd[t].points[key] > 0 && <span className="ml-1.5 text-oro">+{bd[t].points[key]}</span>}
                </td>
              ))}
            </tr>
          ))}
          <tr className="border-t border-white/20 font-display">
            <td className="py-1.5">Punti</td>
            {order.map((t) => (
              <td key={t} className={clsx('px-2 text-right', compact ? 'text-sm' : 'text-lg', t === myTeam ? 'text-mio' : 'text-suo')}>
                <Cerchiato si={!compact && k === rows.length && bd[t].points.total > bd[1 - t].points.total}><Roll value={rows.slice(0, k).reduce((sum, [, , key]) => sum + bd[t].points[key], 0)} /></Cerchiato>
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
        <Breakdown bd={r.breakdown} taken={r.taken} myTeam={myTeam} names={names} onDone={onCounted} />
        <motion.p className="mt-3 text-center text-sm text-muted" initial={false} animate={{ opacity: counted ? 1 : 0 }}>
          Totale: <span className="text-mio">{totals[myTeam]}</span> – <span className="text-suo">{totals[1 - myTeam]}</span>
        </motion.p>
        <GateButton gate={gate} gesso />
      </RoundOverlay>
  )
}
