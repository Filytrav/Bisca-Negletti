import { ORO } from '../core/tinta'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Coins } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { cardValue, fmt, scoreOf, settemezzo, type SHandResult, type SetteMezzoState, type SMove } from '../games/settemezzo/engine'
import { fullDeck } from '../core/cards'
import { Ancora } from '../tre/ancore'
import { Carte, GIRATA, useMano } from '../tre/carte'
import { disponi } from '../tre/disponi'
import { PilaFiches, VoloFiches } from '../tre/gettoni'
import { Comandi, ConVoce, Partita, usePalco } from '../tre/palco'
import { campanello, rastrello } from '../tre/momenti/tavolo'
import { conMomenti } from './pausa'
import { basso, riquadro, useVista, type V3 } from '../tre/scena'
import { Button } from '../ui/Button'
import { EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TurnBanner, useDealIntro, useHandoff, cheer, isMe } from './common'
import { clutch } from './Clutch'
import { useFacts, useMatch, type MatchConfig } from './useMatch'
import { GateButton, useRoundGate } from './roundGate'
import type { GameViewProps } from './GameView'

export default function SetteMezzoView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<SetteMezzoState, SMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)

  // fine mano: si scoprono tutte le carte, poi nuova mescolata
  const [reveal, setReveal] = useState<SHandResult | null>(null)
  const [introHand, setIntroHand] = useState(0)
  const deal = useDealIntro(`${cfg.seed}-${introHand}`, m.hold)
  const handsSeen = useRef(0)
  /** chi ha già visto andar via la sua puntata, e in quale mano */
  const [tirate, setTirate] = useState<{ mano: number; chi: number[] }>({ mano: -1, chi: [] })
  const tirata = (p: number, mano: number) => tirate.mano === mano && tirate.chi.includes(p)
  const campoRef = useRef<{ puntata: (p: number) => V3; mano: (p: number) => V3; suona: (p: number) => V3; s: number } | null>(null)
  const zonaRef = useRef<(p: number) => V3>(() => [0, 0, 0])
  useEffect(() => {
    const done = s.hand
    if (!s.lastHand || done <= handsSeen.current) return
    handsSeen.current = done
    const lh = s.lastHand
    setReveal(lh)
    lh.delta.forEach((x, p) => (x > 0 ? cheer(cfg.seats[p]) : lh.bust[p] ? cheer(cfg.seats[p], 'bad') : null))
    const d = lh.delta[viewer]
    // ha sballato l'ultimo che doveva giocare e la mano è finita lì: il rastrello tira via anche la sua
    const u = m.history[m.history.length - 1]?.player, c = campoRef.current
    if (c && u !== undefined && u !== lh.banco && lh.bust[u] && lh.delta[u] < 0 && !tirata(u, done - 1) && conMomenti()) {
      setTirate((x) => ({ mano: done - 1, chi: x.mano === done - 1 ? [...x.chi, u] : [u] }))
      rastrello(c.mano(lh.banco), c.puntata(u), c.puntata(lh.banco), -lh.delta[u], c.s, false)
    }
    if (lh.reale.some((r, p) => r && !lh.bust[p])) {
      const chi = lh.reale.findIndex((r, p) => r && !lh.bust[p])
      clutch('SETTE E MEZZO REALE!', lh.reale[viewer] ? 'gold' : 'pink', chi === viewer || lh.reale[viewer] ? [] : riquadro([zonaRef.current(chi)], 1.6, 1.3))
    }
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
    setStamp(null)
    if (!histLen) return
    const last = m.history[histLen - 1]
    if (last.move.t === 'card') sfx('deal')
    else if (last.move.t === 'bet') sfx('chips')
    // sballato / sette e mezzo per chi ha appena giocato (nello stato dopo la mossa)
    const p = last.player
    const cards = s.cards[p] ?? []
    const sc = cards.length ? scoreOf(cards) : 0
    if (s.hand > handsSeen.current || s.over) return // fine mano: parla il riepilogo
    const c = campoRef.current
    let rastrella: ReturnType<typeof setTimeout> | undefined
    if (last.move.t === 'card' && sc > 7.5) {
      setStamp({ text: 'SBALLATO!', color: 'pink' })
      // il banco si riprende la puntata subito, senza aspettare la fine della mano. Gli altri intanto vanno avanti
      if (c && p !== s.banco && s.bets[p] > 0 && conMomenti())
        rastrella = setTimeout(() => {
          setTirate((x) => ({ mano: s.hand, chi: x.mano === s.hand ? [...x.chi, p] : [p] }))
          rastrello(c.mano(s.banco), c.puntata(p), c.puntata(s.banco), s.bets[p], c.s, p === viewer)
        }, 350 * speedFactor())
    } else if (last.move.t === 'card' && sc === 7.5) {
      setStamp({ text: '7½!', color: 'gold' })
      // con due carte è quello reale: ha la sua scena a fine mano
      if (c && cards.length > 2) campanello(c.suona(p), c.s)
    } else return
    const t = setTimeout(() => setStamp(null), 1100)
    return () => {
      clearTimeout(t)
      clearTimeout(rastrella)
    }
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
      live: () => {
        const x = facts()
        return { reale: x.reale, reali: x.reali }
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

  /* ---------------- tavolo in 3D ---------------- */
  const mano = useMano(Math.max(1, myCards.length), { maxW: 122, sopra: 78 })
  const palco = usePalco(n, viewer, { mano: mano.alta + 30 })
  const T = disponi(palco, { n, viewer, spettatore: cfg.spectator, dando: deal.dealing })
  // sul telefono di traverso sopra le mie carte c'è già il totale di chi siede in fondo
  const vicino = useVista((v) => basso(v.w, v.h)) || palco.alto
  // lontano da carte, totali e puntate: al centro il mazzo finiva sotto le scritte di chi siede in fondo
  const mz: V3 = palco.alto ? [0, 0, 2] : [palco.w / 2 - 1.9, 0, -palco.d / 2 + 1.35]
  // telefoni alti ma corti (iPhone SE): i posti si stringono, le carte di lato scendono un po' sotto le targhette
  const tozzo = useVista((v) => v.w / v.h > 0.62)
  /** dove stanno le carte e le puntate di un posto */
  const zona = (p: number): V3 => {
    const o = palco.posto(p)
    const lato = o.place === 'left' ? -1 : o.place === 'right' ? 1 : 0
    return lato ? [lato * (palco.w / 2 - (palco.alto ? 1.4 : 1.7)), 0, palco.alto ? o.at[2] + (tozzo ? 3.5 : 2.8) : 0.2] : [o.at[0], 0, -palco.d / 2 + (palco.alto ? 2.1 : 2.05)]
  }
  zonaRef.current = zona
  const puntata = (p: number): V3 => {
    if (p === viewer) return [palco.alto ? 1.5 : 2.6, 0, palco.d / 2 - 0.8]
    const z = zona(p)
    // sul telefono in piedi, più a destra, la copriva la targhetta di chi siede a destra
    return [z[0] * 0.62 + (z[0] ? 0 : palco.alto && n > 3 ? 1.05 : 1.6), 0, z[2] + (z[0] ? 0.9 : palco.alto ? (n > 3 ? 1.75 : 1.05) : 0.2)]
  }
  campoRef.current = {
    puntata,
    // il manico arriva alla mano di chi tiene il banco
    mano: (p) => (p === viewer ? [0, 0.95, palco.d / 2 + 0.6] : [palco.posto(p).at[0], 0.95, palco.posto(p).at[2] + 0.5]),
    suona: (p) => { const [x, , z] = puntata(p); return p === viewer ? [-x, 0, z] : [x + (palco.alto ? 0 : 1.5), 0, z + (palco.alto ? 0.9 : 0.5)] },
    s: palco.alto ? 0.5 : 0.62,
  }
  if (hiding) T.mescola(fullDeck())
  else {
    if (!shown) T.mazzo(s.deck, mz)
    for (let p = 0; p < n; p++) {
      if (p === viewer) continue
      const cards = cardsOf(p)
      const z = zona(p)
      const sc = palco.alto ? (n > 3 ? 0.92 : 1.05) : 1.15
      const passo = Math.min(sc * 0.62, (palco.alto ? 1.7 : 2.6) / Math.max(1, cards.length))
      cards.forEach((c, i) => T.metti(c, { su: !!shown || i > 0, p: [z[0] + (i - (cards.length - 1) / 2) * passo, 0.02 + i * 0.02, z[2]], rot: (i - (cards.length - 1) / 2) * -5, s: sc, da: mz, attesa: deal.dealing ? p * 90 : 0, luce: shown && shown.delta[p] > 0 ? ORO : null, spenta: statusOf(p) === 'bust' }))
    }
    T.mia(myCards, mano, (_, i) => ({ su: !cfg.spectator || !!shown || i > 0, da: mz, luce: shown && shown.delta[viewer] > 0 ? ORO : myScore === 7.5 && !cfg.spectator ? ORO : null, spenta: statusOf(viewer) === 'bust', q: cfg.spectator && !shown && i === 0 ? mano.posto(0).q.clone().multiply(GIRATA) : mano.posto(i).q }))
  }
  const voli = reveal
    ? reveal.delta.flatMap((d, p) => (p === reveal.banco || !d || tirata(p, s.hand - 1) ? [] : [{ id: `${s.hand}-${p}`, da: puntata(d > 0 ? reveal.banco : p), a: puntata(d > 0 ? p : reveal.banco), n: Math.max(2, Math.round(Math.abs(d) / 5)), v: 25 }]))
    : []
  useEffect(() => {
    if (!voli.length) return
    const t = setTimeout(() => sfx('chips'), 900)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voli.length > 0 && s.hand])

  /** il mio punteggio: sul telefono accanto al nome, se no sopra le carte */
  const mio = myCards.length > 0 && (!cfg.spectator || shown) ? <ScorePill value={shown ? shown.totals[viewer] : myScore} bust={statusOf(viewer) === 'bust'} delta={shown?.delta[viewer]} big /> : null

  return (
    <Partita
      game="settemezzo"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={shown ? -1 : m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? m.result.winners : null}
      mosse={m.history}
      mano={mano.alta}
      info={(p) => <><Chips v={s.chips[p]} />{banco === p && <b className="ml-1 text-oro">BANCO</b>}{statusOf(p) === 'stood' && !shown && ' · sta'}</>}
      me={
        <ConVoce palco={palco} chiave={`${s.hand}-${!!shown}`} className="text-left" voce={(shown || (vicino && mio)) && (
          <span className="flex items-center gap-2">
            {vicino && mio}
            {shown && <span><Esito r={shown} viewer={viewer} watching={cfg.spectator} /></span>}
          </span>
        )}>
          <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over && !shown} align="left" info={<><Chips v={s.chips[viewer]} />{banco === viewer && <b className="ml-1 text-oro">BANCO</b>}</>} />
        </ConVoce>
      }
      barra={
        <>
          <ScoreChip label="Mano" value={`${Math.min(s.hand + 1, s.hands)}/${s.hands}`} />
          <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Fiches'} value={s.chips[viewer]} color="pink" />
        </>
      }
      scena={
        <>
          {!hiding && cfg.seats.map((_, p) => {
            const v = shown || tirata(p, s.hand) ? 0 : s.bets[p]
            return v > 0 && <PilaFiches key={`${p}-${v}-${s.hand}`} at={puntata(p)} v={v} />
          })}
          <VoloFiches voli={voli} />
        </>
      }
    >
      <Carte carte={T.tutte} />
      {cfg.seats.map((_, p) => {
        const cards = cardsOf(p)
        if (!cards.length || p === viewer) return null
        const z = zona(p)
        const v = shown ? shown.totals[p] : cards.slice(1).reduce((t, c) => t + cardValue(c), 0)
        // in due, per largo: di fianco alle carte. Sotto ci arriva il mio punteggio
        if (n === 2 && !palco.alto) return <Ancora key={p} at={[z[0] - 2.4, 0, z[2]]} className="pointer-events-none"><ScorePill value={v} partial={!shown} bust={statusOf(p) === 'bust'} delta={shown?.delta[p]} /></Ancora>
        return <Ancora key={p} at={[z[0], 0, z[2] + (palco.alto ? (n > 3 ? 0.92 : 1.05) : 1.15) * 0.84]} verso="giu" className="pointer-events-none"><ScorePill value={v} partial={!shown} bust={statusOf(p) === 'bust'} delta={shown?.delta[p]} /></Ancora>
      })}
      {!hiding && !shown && cfg.seats.map((_, p) => s.bets[p] > 0 && !tirata(p, s.hand) && <Ancora key={p} at={[puntata(p)[0] + 0.5, 0.5, puntata(p)[2]]} className="pointer-events-none"><span className="mazzetto mazzetto-oro">{s.bets[p]}</span></Ancora>)}
      <TurnBanner show={myTurn && betting} text="Punta!" />
      <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
      <Comandi mano={mano.alta - 12}>
        {!vicino && mio}
      </Comandi>
      <div className="absolute inset-x-0 bottom-0 z-30 fila-tasti flex min-h-[62px] flex-wrap items-center justify-center gap-2 px-2 pb-2">
        {myTurn && betting &&
          moves.map((mv) => (
            <Button key={mv.t === 'bet' ? mv.a : 0} data-mossa className="max-[430px]:!px-2.5 max-[430px]:!text-sm" icon={<Coins size={16} />} onClick={() => m.submit(mv)}>
              Punta {mv.t === 'bet' ? mv.a : ''}
            </Button>
          ))}
        {myTurn && !betting && (
          <>
            {moves.some((mv) => mv.t === 'card') && <Button data-mossa onClick={() => m.submit({ t: 'card' })}>Carta</Button>}
            <Button data-mossa variant="outline" onClick={() => m.submit({ t: 'stop' })}>Sto</Button>
          </>
        )}
        {reveal && !s.over && <GateButton gate={gate} label="Prossima mano" />}
        {!myTurn && !m.over && !shown && !hiding && (
          <p className="consiglio text-muted">
            {s.turn === viewer && !cfg.spectator ? 'Tocca a te…' : s.turn === s.banco ? `Gioca il banco: ${cfg.seats[s.turn].name}` : `Tocca a ${cfg.seats[s.turn].name}`} · il pari va al banco
          </p>
        )}
      </div>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over && !shown} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}

function Chips({ v }: { v: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-oro">
      <Coins size={11} /> {v}
    </span>
  )
}

function ScorePill({ value, partial, bust, delta, big }: { value: number; partial?: boolean; bust?: boolean; delta?: number; big?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap">
      <span className={clsx('rounded-full px-2.5 py-0.5 font-display tabular', big ? 'text-xl' : 'text-sm', bust ? 'bg-suo/20 text-suo line-through' : 'bg-fondo-950/70 text-mio')}>
        {partial ? (value ? `? + ${fmt(value)}` : '?') : fmt(value)}
      </span>
      {delta !== undefined && delta !== 0 && (
        <motion.span initial={{ scale: 0, y: 10 }} animate={{ scale: 1, y: 0 }} className={clsx('rounded-full bg-fondo-950/80 px-2 font-display', big ? 'text-xl' : 'text-sm', delta > 0 ? 'text-oro' : 'text-suo')}>
          {delta > 0 ? '+' : ''}
          {delta} <Coins size={big ? 14 : 10} className="inline" />
        </motion.span>
      )}
    </div>
  )
}

/** com'è finita la mano per me, accanto al mio nome */
function Esito({ r, viewer, watching }: { r: SHandResult; viewer: number; watching?: boolean }) {
  const d = watching ? 0 : r.delta[viewer]
  const text = watching ? 'Fine mano' : r.reale[viewer] && d > 0 ? 'Sette e mezzo reale!' : d > 0 ? 'Mano vinta' : d < 0 ? (r.bust[viewer] ? 'Sballato' : 'Mano persa') : viewer === r.banco ? 'Pari e patta' : 'Nessuna puntata'
  return (
    <>
      <span className={clsx('block font-display text-lg leading-tight', d > 0 ? 'text-oro' : d < 0 ? 'text-suo' : 'text-text')}>{text}</span>
      <span className="block text-xs text-muted">{viewer === r.banco ? 'Tenevi tu il banco' : r.bust[r.banco] ? 'Il banco ha sballato' : `Il banco ha ${fmt(r.totals[r.banco])}`}</span>
    </>
  )
}
