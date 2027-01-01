import { ORO, tinta } from '../core/tinta'
import clsx from 'clsx'
import { AnimatePresence } from 'motion/react'
import { Coins } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { BETS, blackjack, isBlackjack, rankOf, suitOf, totalOf, type BJCard, type BJHand, type BJHandResult, type BJMove, type BJOutcome, type BlackjackState } from '../games/blackjack/engine'
import { Ancora } from '../tre/ancore'
import { Carte, useMano } from '../tre/carte'
import { disponi } from '../tre/disponi'
import { PilaFiches, VoloFiches } from '../tre/gettoni'
import { Personaggio } from '../tre/giocatori'
import { Comandi, ConVoce, Partita, usePalco } from '../tre/palco'
import { basso, riquadro, useVista, type V3 } from '../tre/scena'
import { Button } from '../ui/Button'
import type { Place } from './Seats'
import { DON_FICHES } from '../ui/DonFiches'
import { EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TurnBanner, useHandoff, cheer } from './common'
import { clutch } from './Clutch'
import { rastrello } from '../tre/momenti/tavolo'
import { GIOCA } from '../tre/recita'
import { conMomenti } from './pausa'
import { useFacts, useMatch, type MatchConfig } from './useMatch'
import { GateButton, useRoundGate } from './roundGate'
import type { GameViewProps } from './GameView'
import { Legno, Ottone } from '../tre/legno'

const OUTCOME_TEXT: Record<BJOutcome, string> = { blackjack: 'Blackjack!', win: 'Vinta', push: 'Pari', lose: 'Persa', bust: 'Sballato' }

function TotalPill({ cards, hideSecond, outcome, vinto, big }: { cards: BJCard[]; hideSecond?: boolean; outcome?: BJOutcome; /** fiches vinte o perse, accanto al totale */ vinto?: number; big?: boolean }) {
  if (!cards.length) return null
  const t = totalOf(hideSecond ? cards.slice(0, 1) : cards)
  const bust = t.total > 21
  const bj = !hideSecond && isBlackjack({ cards })
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-display tabular', big ? 'text-lg' : 'text-xs', bust ? 'bg-suo/20 text-suo' : bj ? 'bg-oro/25 text-oro' : 'bg-fondo-950/75 text-mio')}>
      {hideSecond ? `${t.total} + ?` : bj ? 'BJ' : t.soft && t.total < 21 ? `${t.total - 10}/${t.total}` : t.total}
      {outcome && <span className={clsx('font-cifre text-xs uppercase', outcome === 'win' || outcome === 'blackjack' ? 'text-oro' : outcome === 'push' ? 'text-text' : 'text-suo')}>{OUTCOME_TEXT[outcome]}</span>}
      {vinto !== undefined && <span className={clsx('text-sm', vinto > 0 ? 'text-oro' : vinto < 0 ? 'text-suo' : 'font-cifre text-xs text-text')}>{vinto > 0 ? `+${vinto}` : vinto || 'pari'}</span>}
    </span>
  )
}

/** com'è andata la mano per me, accanto al mio nome */
function Esito({ d, gioca }: { d: number; gioca: boolean }) {
  return <span className={clsx('block font-display leading-tight', d ? 'whitespace-nowrap text-2xl' : 'text-sm', d > 0 ? 'text-oro' : d < 0 ? 'text-suo' : 'text-text')}>{d ? <>{d > 0 ? '+' : ''}{d}<span className="max-[380px]:hidden"> fiches</span></> : gioca ? 'Riprendi la puntata' : 'Mano finita'}</span>
}

/** posti attorno al tavolo: in cima c'è il banco, gli altri ai lati */
const SPOTS: Record<number, number[]> = { 1: [0], 2: [0, 3], 3: [0, 1, 3], 4: [0, 1, 2, 3], 5: [0, 4, 1, 2, 3] }
function postiBJ(n: number, viewer: number) {
  return (alto: boolean, w: number, d: number) => {
    // con due per lato ci si allarga: la targa di chi sta dietro copriva la faccia di chi sta davanti
    const largo = n === 4 || n === 5
    // in sei e in piedi il tavolo è più lungo (vedi usePalco), per tre facce una sotto l'altra
    const primo = largo ? 1.15 : n > 5 ? -0.8 : 0.2, secondo = -d * (largo ? 0.4 : n > 5 ? 0.41 : 0.34)
    const L: { at: V3; yaw: number; s: number; place: Place; aLato?: boolean }[] = alto
      ? [
          { at: [-w / 2 + 0.05, -0.42, primo], yaw: 0.5, s: 0.85, place: 'left' },
          { at: [-w / 2 + 0.05, -0.42, secondo], yaw: 0.5, s: 0.85, place: 'left' },
          { at: [w / 2 - 0.05, -0.42, secondo], yaw: -0.5, s: 0.85, place: 'right' },
          { at: [w / 2 - 0.05, -0.42, primo], yaw: -0.5, s: 0.85, place: 'right' },
          { at: [-w / 2 + 0.05, -0.42, d * (n > 5 ? 0.27 : 0.24)], yaw: 0.5, s: 0.8, place: 'left' },
        ]
      : [
          { at: [-w / 2 - 1, -0.42, n > 5 ? 1.7 : -d * 0.06], yaw: 0.66, s: 1.2, place: 'left' },
          { at: [-w * 0.33, -0.42, -d / 2 - 0.95], yaw: 0.2, s: 1.15, place: 'topLeft' },
          { at: [w * 0.33, -0.42, -d / 2 - 0.95], yaw: -0.2, s: 1.15, place: 'topRight' },
          { at: [w / 2 + 1, -0.42, -d * 0.06], yaw: -0.66, s: 1.2, place: 'right' },
          { at: [-w / 2 - 1.2, -0.42, -d * 0.26], yaw: 0.6, s: 1.1, place: 'left', aLato: true },
        ]
    const out: Record<number, (typeof L)[number]> = {}
    for (let k = 1; k < n; k++) out[(viewer + k) % n] = L[SPOTS[n - 1][k - 1]]
    return out
  }
}
const DON = { name: DON_FICHES, kind: 'bot' as const, avatar: 'don-fiches' }

export default function BlackjackView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<BlackjackState, BJMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)

  // fine mano: si scopre il banco e si pagano le puntate, poi "Prossima mano"
  const [reveal, setReveal] = useState<BJHandResult | null>(null)
  const handsSeen = useRef(0)
  const bancoRef = useRef<V3>([0, 0, -2])
  const campo = useRef({ banco: [0, 0, -2] as V3, meta: [0, 0, 2] as V3, d: 8, s: 1 })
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
      clutch('BLACKJACK!', 'gold')
    } else if (lh.dealerBJ) clutch('BLACKJACK DEL BANCO', 'pink', riquadro([bancoRef.current], 1.9, 1.3))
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
  // vincita grossa: la spinge Don Fiches col rastrello, finito l'eventuale "BLACKJACK!"
  const vinco = result && !cfg.spectator ? result.delta[viewer] : 0
  const grossa = conMomenti() && (vinco >= 20 || (vinco > 0 && !!result?.outcomes[viewer]?.includes('blackjack')))
  const [spinge, setSpinge] = useState<{ key: number; cosa: number; per: number } | null>(null)
  useEffect(() => {
    if (!grossa) return
    let via: (() => void) | null = null
    const t = setTimeout(() => {
      const { banco, meta, d, s } = campo.current
      setSpinge((x) => ({ key: (x?.key ?? 0) + 1, cosa: GIOCA, per: 2.1 }))
      via = rastrello([0.35, 0.95, -d / 2 - 0.55], [banco[0], 0, banco[2] + 1.35], meta, vinco, s)
    }, (result?.outcomes[viewer]?.includes('blackjack') ? 1250 : 350) * speedFactor())
    return () => {
      clearTimeout(t)
      via?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grossa, s.hand])

  // suoni e timbri delle mosse
  const histLen = m.history.length
  const [stamp, setStamp] = useState<{ text: string; color: 'pink' | 'gold' | 'blue' } | null>(null)
  useEffect(() => {
    setStamp(null)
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
  const facts = useFacts(cfg, m.history, viewer)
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
      live: () => {
        const { blackjack } = facts()
        return { flags: blackjack ? ['blackjack'] : [], blackjack }
      },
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

  /* ---------------- tavolo in 3D ---------------- */
  const mieCarte = myHands.reduce((t, h) => t + h.cards.length, 0) + Math.max(0, myHands.length - 1)
  const maxW = useVista((v) => n > 5 && v.w / v.h < 0.86) ? 80 : 112
  const mano = useMano(Math.max(2, mieCarte), { maxW, sopra: betting ? 118 : 78 })
  const posti = useMemo(() => postiBJ(n, viewer), [n, viewer])
  const palco = usePalco(n, viewer, { mano: useMano(2, { maxW, sopra: 78 }).alta + (n > 3 ? 44 : 46), posti, alto: n > 5 ? [6.6, 11.6] : undefined, largo: n > 3 ? [14, 7.8] : undefined })
  const corto = useVista((v) => basso(v.w, v.h))
  const sabot: V3 = [palco.w / 2 - 0.9, 0.35, -palco.d / 2 + 0.9]
  const zona = (p: number): V3 => {
    const o = palco.posto(p)
    if (o.place === 'left' || o.place === 'right') {
      const l = o.place === 'left' ? -1 : 1
      return [l * (palco.w / 2 - (palco.alto ? 1.65 : 1.9)), 0, o.at[2] + (palco.alto ? (n > 3 ? (o.at[2] < -1 ? (n > 5 ? 2.65 : 3.15) : 2.1) : 2.45) : o.aLato ? 1.45 : 0.9)]
    }
    return [o.at[0], 0, -palco.d / 2 + (corto ? 1.95 : 1.5)]
  }
  /** in orizzontale chi siede in fondo ha il totale sulla targhetta, come il banco: sotto alle sue carte ci sono quelle di chi sta davanti */
  const dietro = (p: number) => !palco.alto && n > 3 && zona(p)[2] < -1.2
  const puntata = (p: number): V3 => {
    if (p === viewer) return [palco.alto ? (n === 4 || n === 5 ? 0 : 1.4) : 2.4, 0, palco.d / 2 - 0.7]
    const z = zona(p)
    // sul telefono chi siede vicino a me ha la puntata davanti alle carte: di fianco finivano tutte una sull'altra
    if (palco.alto && z[2] > 1) return [z[0] * 0.55, 0, z[2] - 1.15]
    return [z[0] - Math.sign(z[0]) * (palco.alto ? 1.15 : dietro(p) ? 1.4 : 1.9), 0, z[2] + (palco.alto ? 0.35 : dietro(p) ? 0.75 : 0.5)]
  }
  const banco: V3 = [0, 0, -palco.d / 2 + (palco.alto ? 2.15 : corto ? 2.15 : 1.85)]
  bancoRef.current = banco
  campo.current = { banco, meta: puntata(viewer), d: palco.d, s: palco.alto ? 1 : 1.2 }
  const T = disponi(palco, { n, viewer, spettatore: cfg.spectator })
  const f3 = (c: BJCard) => `${rankOf(c)}-${suitOf(c)}`
  const sc = palco.alto ? (n > 4 ? 0.8 : 0.92) : 1.1
  dealer.forEach((c, i) => {
    const passo = Math.min(0.95, 3.2 / Math.max(1, dealer.length)) * (palco.alto ? 1.05 : 1.2)
    T.metti(c, { faccia: f3(c), su: !(hideHole && i === 1), p: [(i - (dealer.length - 1) / 2) * passo, 0.02 + i * 0.02, banco[2]], s: palco.alto ? 1.2 : 1.32, da: sabot, attesa: i < 2 ? (shown ? 250 : (i * (k + 1) + k) * STEP * 1000) : (0.9 + (i - 2) * 0.75) * 1000, luce: result?.dealerBJ ? tinta('suo') : null })
  })
  for (const p of others) {
    const hs = handsOf(p)
    const z = zona(p)
    hs.forEach((h, hi) =>
      h.cards.forEach((c, i) => {
        const passo = Math.min(sc * 0.55, (palco.alto ? 1.5 : 2.2) / h.cards.length / hs.length)
        const o = result?.outcomes[p]?.[hi]
        T.metti(c, { faccia: f3(c), su: true, p: [z[0] + (i - (h.cards.length - 1) / 2) * passo + (hi - (hs.length - 1) / 2) * sc * 1.3, 0.02 + i * 0.02, z[2]], s: sc * (hs.length > 1 ? 0.85 : 1), da: sabot, attesa: dealDelay(p, hi, i) * 1000, spenta: o === 'bust' || o === 'lose' || totalOf(h.cards).total > 21, luce: o === 'win' || o === 'blackjack' ? ORO : !shown && !dealing && m.current === p && s.sub === hi && hs.length > 1 ? tinta('mio') : null })
      }),
    )
  }
  let q = 0
  myHands.forEach((h, hi) => {
    const o = result?.outcomes[viewer]?.[hi]
    const viva = !shown && myTurn && s.sub === hi && s.phase === 'play' && myHands.length > 1
    h.cards.forEach((c, i) => {
      const at = mano.posto(q++ + (mieCarte < 2 ? 0.5 : 0), viva ? 10 : 0)
      T.metti(c, { faccia: f3(c), ...at, su: true, mano: true, da: sabot, attesa: dealDelay(viewer, hi, i) * 1000, spenta: o === 'bust' || o === 'lose' || totalOf(h.cards).total > 21 || (myTurn && myHands.length > 1 && !viva), luce: o === 'win' || o === 'blackjack' ? ORO : null })
    })
    q++
  })
  // le fiches vanno dal banco a chi vince e da chi perde al banco
  const voli = result ? result.delta.flatMap((d, p) => (d && !(grossa && p === viewer) ? [{ id: `${s.hand}-${p}`, da: d > 0 ? banco : puntata(p), a: d > 0 ? puntata(p) : banco, n: Math.max(2, Math.round(Math.abs(d) / 5)), v: 25 }] : [])) : []
  const D = DON
  /** i miei totali: in verticale accanto al nome, se no sopra le carte */
  const miei = !dealing && myHands.some((h) => h.cards.length) ? myHands.map((h, i) => <TotalPill key={i} cards={h.cards} outcome={result?.outcomes[viewer]?.[i]} big />) : null

  return (
    <Partita
      game="blackjack"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={shown ? -1 : m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? m.result.winners : null}
      mosse={m.history}
      mano={mano.alta}
      info={(p) => <span className="inline-flex items-center gap-1 text-oro"><Coins size={11} /> {s.chips[p]}{!dealing && dietro(p) && handsOf(p).map((h, i, l) => <TotalPill key={i} cards={h.cards} vinto={l.length < 2 ? result?.delta[p] : undefined} />)}</span>}
      me={
        <ConVoce palco={palco} chiave={`${s.hand}-${!!result}`} className="text-left" voce={(result || (palco.alto && miei)) && (
          <span className="flex items-center gap-2">
            {palco.alto && miei}
            {result && <Esito d={result.delta[viewer]} gioca={!!result.hands[viewer]?.length} />}
          </span>
        )}>
          <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over && !shown} align="left" info={<span className="inline-flex items-center gap-1 text-oro"><Coins size={11} /> {s.chips[viewer]}</span>} />
        </ConVoce>
      }
      barra={
        <>
          <ScoreChip label="Mano" value={`${Math.min(s.hand + 1, s.hands)}/${s.hands}`} />
          <ScoreChip label="Fiches" value={s.chips[viewer]} color="pink" />
        </>
      }
      scena={
        <>
          <Personaggio seat={D} at={[0, -0.42, -palco.d / 2 - 0.95]} yaw={0} s={palco.alto ? 1.15 : 1.35} active={!!shown} prova={spinge} umore={grossa ? 'fiero' : undefined} />
          <group position={[sabot[0], 0, sabot[2]]} rotation-y={0.3} visible={!palco.alto || n < 5}>
            <mesh position-y={0.32} castShadow>
              <boxGeometry args={[1.15, 0.62, 1.7]} />
              <Legno color="#4a2412" asse="z" />
            </mesh>
            <mesh position={[0, 0.5, 0]}>
              <boxGeometry args={[1.18, 0.05, 1.73]} />
              <Ottone />
            </mesh>
          </group>
          {cfg.seats.map((_, p) => handsOf(p).map((h, i) => {
            const at = puntata(p)
            return h.bet > 0 && !(result && (result.outcomes[p]?.[i] === 'lose' || result.outcomes[p]?.[i] === 'bust')) && <PilaFiches key={`${p}-${i}-${h.bet}-${s.hand}`} at={[at[0] + i * 0.7, 0, at[2]]} v={h.bet} s={palco.alto ? 0.95 : 1.15} max={10} />
          }))}
          <VoloFiches voli={voli} />
        </>
      }
    >
      {/* la faccia del banco: i fumetti le girano intorno */}
      <Ancora at={[0, -0.42 + 2.75 * (palco.alto ? 1.15 : 1.35), -palco.d / 2 - 0.95]} dentro={false} className="pointer-events-none"><i data-testa="don" className="block h-px w-px" /></Ancora>
      <Carte carte={T.tutte} />
      <Ancora at={[0, 0.1, -palco.d / 2 + 0.3]} verso="su"><span className="targa !flex-row gap-1.5" style={{ ['--tc' as string]: ORO }}><b className="font-display text-[12px] text-oro">{DON_FICHES}</b>{!dealing && <TotalPill cards={shown && !settled ? dealer.slice(0, 2) : dealer} hideSecond={hideHole} />}</span></Ancora>
      {others.map((p) => {
        const hs = handsOf(p)
        const z = zona(p)
        const d = result?.delta[p]
        return (
          <Ancora key={p} at={[z[0], 0, z[2] + sc * 0.8]} verso="giu" className="pointer-events-none">
            <span className="flex items-center gap-1">
              {!dealing && !dietro(p) && hs.map((h, i) => <TotalPill key={i} cards={h.cards} vinto={hs.length < 2 ? d : undefined} />)}
              {!!d && hs.length > 1 && <b className={clsx('conta font-display text-base', d > 0 ? 'text-oro' : 'text-suo')}>{d > 0 ? '+' : ''}{d}</b>}
              {!hs.length && s.chips[p] < 5 && <span className="mazzetto border-white/30">Senza fiches</span>}
            </span>
          </Ancora>
        )
      })}
      {cfg.seats.map((_, p) => {
        const v = handsOf(p).reduce((t, h) => t + h.bet, 0)
        const at = puntata(p)
        return v > 0 && !result && <Ancora key={p} at={[at[0], 0.1, at[2] + 0.55]} className="pointer-events-none"><span className="mazzetto mazzetto-oro">{v}</span></Ancora>
      })}
      <TurnBanner show={betting} text="Punta!" low />
      <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
      <Comandi mano={mano.alta - 14}>
        <div className="flex items-center gap-8">
          {!palco.alto && miei}
          {!myHands.length && s.chips[viewer] < 5 && s.phase === 'bet' && !cfg.spectator && <p className="consiglio">Hai finito le fiches: guardi la mano.</p>}
        </div>
      </Comandi>
      <div className="absolute inset-x-0 bottom-0 z-30 fila-tasti flex min-h-[66px] flex-wrap items-center justify-center gap-2 px-2 pb-2">
        {betting && <BetPicker chips={s.chips[viewer]} onBet={(a) => m.submit({ t: 'bet', a })} />}
        {myTurn && s.phase === 'play' && !dealing && (
          <>
            <Button data-mossa onClick={() => m.submit({ t: 'hit' })}>Carta</Button>
            <Button data-mossa variant="outline" onClick={() => m.submit({ t: 'stand' })}>Sto</Button>
            {has('double') && <Button data-mossa variant="outline" className="max-[400px]:!px-3" onClick={() => m.submit({ t: 'double' })}>Raddoppia</Button>}
            {has('split') && <Button data-mossa variant="outline" className="max-[400px]:!px-3" onClick={() => m.submit({ t: 'split' })}>Dividi</Button>}
          </>
        )}
        {reveal && !s.over && <GateButton gate={gate} label="Prossima mano" />}
        {!myTurn && !m.over && !shown && !dealing && (
          <p className="consiglio text-muted">{s.turn === viewer ? 'Tocca a te…' : `Tocca a ${cfg.seats[s.turn]?.name ?? '…'}`} · il banco tira fino a 17</p>
        )}
      </div>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over && !shown} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}

/** Puntata: fiches veloci (5, 10, 25, 50, tutto) oppure la cifra che vuoi con − e +. */
function BetPicker({ chips, onBet }: { chips: number; onBet: (a: number) => void }) {
  const [a, setA] = useState(() => Math.min(10, chips))
  const clamp = (v: number) => Math.max(1, Math.min(chips, Math.round(v)))
  const step = a >= 50 ? 10 : a >= 20 ? 5 : 1
  return (
    <div className="scelta-puntata flex w-full max-w-sm flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-1.5">
        {[...BETS.filter((b) => b < chips), chips].map((b, i, all) => (
          <button
            key={b}
            onClick={() => setA(b)}
            className={clsx('flex h-11 min-w-11 items-center justify-center rounded-full border-[3px] border-dashed px-2 font-display text-sm shadow-[0_3px_0_rgb(0_0_0/0.4)] transition active:translate-y-0.5', a === b ? 'border-white bg-oro text-fondo-950' : 'border-white/60 bg-fondo-900 text-oro')}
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
          className="h-11 w-20 max-[359px]:w-14 rounded-xl border border-oro/60 bg-fondo-950/70 text-center font-display text-lg text-oro focus:outline-none"
          aria-label="Fiches da puntare"
        />
        <Button className="max-[359px]:px-3" variant="outline" aria-label="Più" onClick={() => setA((x) => clamp(x + step))}>+</Button>
        <Button data-mossa className="whitespace-nowrap max-[359px]:px-3" icon={<Coins size={16} />} onClick={() => onBet(clamp(a))}>
          Punta {clamp(a)}
        </Button>
      </div>
    </div>
  )
}
