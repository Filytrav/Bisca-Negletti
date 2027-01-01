import { ORO, tinta } from '../core/tinta'
import { avvicina, basso, riquadro, useVista, type V3 } from '../tre/scena'
import { commenta } from './BotTalk'
import { AnimatePresence, motion } from 'motion/react'
import { Eye, Flame, Repeat, Shield, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { speedFactor, useSettings } from '../core/settings'
import { SUIT_NAMES, fullDeck, sortHand, type CardId } from '../core/cards'
import { teamOf } from '../core/engine'
import { sfx } from '../core/fx'
import { hasPower, powerLeft } from '../core/picks'
import { briscolaCost, BRISCOLA_MAX_ENERGY, cardPoints, caricoTagliato, decisiveTrick, trickWinner, type BriscolaMove, type BriscolaState } from '../games/briscola/engine'
import { availableSigns, liveSigns, SIGN_INFO, signsFor } from '../games/briscola/signs'
import { SuitIcon } from '../ui/CardView'
import { Ancora } from '../tre/ancore'
import { Carte, GIRATA, useMano, manoDi, type CartaSpec } from '../tre/carte'
import { scintille } from '../tre/effetti'
import { Partita, pila, usePalco } from '../tre/palco'
import { contaPunti } from '../tre/punti'
import { LAND_MS, useHeavyLanding, weightOf } from './weight'
import { LastTrick } from './LastTrick'
import { Mazzetto } from './UltimaPresa'
import { TrumpReveal } from './TrumpReveal'
import { PointTally, type TallySide } from './Tally'
import { EndModal, HandoffCover, useDealIntro, PlayerTag, ScoreChip, Stamp, teamNames, TurnBanner, useHandoff, cheer, facce, isMe } from './common'
import { clutch } from './Clutch'
import { duello, taglia } from '../tre/momenti/carte'
import { conMomenti } from '../tre/momenti/regia'
import { PowerBar } from './PowerBar'
import { trickOffset } from './Seats'
import { useMatch, type MatchConfig } from './useMatch'
import type { GameViewProps } from './GameView'


export default function BriscolaView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<BriscolaState, BriscolaMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n

  // chi guarda lo schermo
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const myTeam = teamOf(viewer, n)

  const lite = useSettings((x) => x.lite)
  const deal = useDealIntro(cfg.seed, m.hold, lite ? 0 : 1700)
  const pendingCard = typeof m.pending?.move === 'string' ? m.pending.move : undefined
  // l'ultima presa decide la partita: prima di calare la carta i due si guardano negli occhi
  const duellano = !!m.pending && !!pendingCard && s.table.length === n - 1 && decisiveTrick(s) && conMomenti()
  const [guardati, setGuardati] = useState(false)
  useEffect(() => {
    if (!duellano) return setGuardati(false)
    const io = m.pending!.player
    const prende = trickWinner(s.table, s.trump)
    const lui = teamOf(prende, n) !== teamOf(io, n) ? prende : s.table.at(-1)!.player
    const uno = (p: number) => ({ seat: cfg.seats[p], nome: isMe(p, viewer) ? 'Tu' : cfg.seats[p].name, punti: `${cardPoints(s.taken[teamOf(p, n)]) + (s.bonus?.[teamOf(p, n)] ?? 0)} punti` })
    return duello([uno(lui), uno(io)], `${120 - cardPoints(s.taken[0]) - cardPoints(s.taken[1])} punti in palio`, () => setGuardati(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duellano])
  const sospesa = duellano && !guardati
  const table = m.pending && pendingCard && !sospesa ? [...s.table, { player: m.pending.player, card: pendingCard }] : s.table
  // la carta che chiude la presa cade col peso dei punti in tavola
  const closing = m.pending && pendingCard && table.length === n && (!decisiveTrick(s) || guardati) ? pendingCard : null
  const inPalio = closing ? cardPoints(table.map((x) => x.card)) : 0
  /** presa vinta tagliando un carico: la briscola colpisce a modo suo */
  const taglio = closing && conMomenti() ? caricoTagliato(table, s.trump) : null
  const [colpita, setColpita] = useState<CardId | null>(null)
  const dove = useRef(new Map<CardId, { p: V3; s: number }>())
  useHeavyLanding(closing, inPalio)
  // carico: la camera scende sulle carte mentre cade l'ultima, e la scritta esce quando tocca il tavolo
  const carico = inPalio >= 21 && !s.insured?.length
  const caricoVisto = useRef(-1)
  const presaRef = useRef<V3[]>([])
  useEffect(() => {
    if (!carico) return
    caricoVisto.current = s.tricksPlayed + 1
    // prima la carta parte dalla mano, poi la camera le va dietro
    const v = setTimeout(() => avvicina(presaRef.current, 1900 * speedFactor()), 240 * speedFactor())
    const mia = teamOf(trickWinner(table, s.trump), n) === myTeam
    const t = setTimeout(() => clutch(`CARICO! +${inPalio}`, mia ? 'gold' : 'pink', presaRef.current), LAND_MS * speedFactor())
    return () => {
      clearTimeout(v)
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carico])
  const tagliato = taglio?.battuta
  useEffect(() => {
    if (!taglio) return setColpita(null)
    const v = carico ? 0 : setTimeout(() => avvicina(presaRef.current, 1900 * speedFactor()), 240 * speedFactor())
    const t = setTimeout(() => {
      const a = dove.current.get(taglio.battuta), b = dove.current.get(taglio.briscola)
      if (!a || !b) return
      setColpita(taglio.battuta)
      taglia(s.trump, a.p, b.p, a.s)
    }, LAND_MS * speedFactor())
    return () => {
      clearTimeout(v)
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tagliato])
  const hand = (p: number) => (deal.intro ? [] : s.hands[p].filter((c) => c !== pendingCard || sospesa))
  // poteri: carte avversarie viste con Sbircia (solo da chi le ha viste)
  const peeked = new Set((s.peeks ?? []).filter((pk) => pk.by === viewer && !cfg.spectator).map((pk) => pk.card))
  useEffect(() => {
    const lp = s.lastPower
    if (!lp) return
    sfx(lp.t === 'peek' ? 'reveal' : lp.t === 'swap' || lp.t === 'redraw' ? 'whoosh' : 'power')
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
  const [stamp, setStamp] = useState<string | null>(null)
  useEffect(() => {
    if (!trickKey || !s.lastTrick) return
    sfx('take')
    const presa = s.lastTrick.winner
    if (s.lastTrick.points >= 3) {
      const bene = (p: number) => p === presa || (cfg.seats.length === 4 && p % 2 === presa % 2)
      facce(cfg.seats, bene)
      commenta(cfg, s.tricksPlayed, bene)
    }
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
    if (s.lastTrick.points >= 21 && caricoVisto.current !== trickKey) clutch(`CARICO! +${s.lastTrick.points}`, teamOf(s.lastTrick.winner, n) === myTeam ? 'gold' : 'pink')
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

  /* ---------------- tavolo in 3D ---------------- */
  const corto = useVista((v) => basso(v.w, v.h))
  const sotto = s.powers ? (corto ? 0 : 94) : s.signs ? 48 : 0
  const mia = sortHand(s.hands[viewer])
  const mano = useMano(deal.intro ? 3 : mia.length, { maxW: 132, sopra: sotto })
  const palco = usePalco(n, viewer, { mano: mano.alta })
  // le prese volano via con i punti contati uno alla volta
  useEffect(() => {
    if (!trickKey || !s.lastTrick) return
    const mie = teamOf(s.lastTrick.winner, n) === myTeam
    const pts = s.lastTrick.points
    const t = setTimeout(() => (pts ? contaPunti(palco.contaPrese(mie), pts, mie ? 'blu' : 'rosa') : scintille(palco.prese(mie), tinta('terzo'), 5, 0.5)), 420 * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trickKey])

  const S = palco.s
  // sul telefono il mazzo scende verso di me: sopra ci stanno le carte giocate, senza toccarlo
  const giu = palco.alto && !!palco.giocate(viewer)
  const mazzo: V3 = [palco.mazzo[0] - (giu ? 0.22 : 0), 0, palco.mazzo[2] + (giu ? 0.68 : 0)]
  const carteInTavola: CartaSpec[] = []
  const metti = (c: CardId, x: Omit<CartaSpec, 'id' | 'faccia'>) => carteInTavola.push({ id: c, faccia: c, da: mazzo, ...x })
  if (deal.intro) {
    fullDeck().forEach((c, i) => metti(c, { su: false, p: [0, pila(i % 20), 0.2], s: S * 1.15, mescola: i }))
  } else {
    // mazzo, con la briscola che spunta da sotto
    const D = s.deck.length
    s.deck.forEach((c, i) => {
      const sfondo = c === s.briscolaCard
      if (sfondo) metti(c, { su: true, p: [mazzo[0] + S * (giu ? 0.47 : 0.62), 0.012, mazzo[2]], rot: 90, s: S, luce: swapPick === 'swap' ? ORO : null, attesa: 500 })
      else metti(c, { su: false, p: [mazzo[0], pila(D - i), mazzo[2]], rot: ((i * 7) % 5) - 2, s: S, attesa: 200 })
    })
    for (let p = 0; p < n; p++) {
      const mn = p === viewer ? mia.filter((c) => c !== pendingCard || sospesa) : hand(p)
      const o = palco.posto(p)
      mn.forEach((c, i) => {
        const attesa = deal.dealing ? (i * n + ((p - viewer + n) % n)) * 90 : 0
        if (p === viewer) {
          const m2 = mano.posto(i + (mano ? 0 : 0) + (mia.length - mn.length) / 2)
          metti(c, {
            ...m2, su: !cfg.spectator, q: cfg.spectator ? m2.q.clone().multiply(GIRATA) : m2.q, mano: true, attesa,
            luce: canPlay ? (swapPick ? ORO : null) : null,
            onTap: canPlay ? () => {
              if (swapPick) {
                m.submit({ t: swapPick, card: c })
                setSwapPick(null)
              } else m.submit(c)
            } : undefined,
          })
        } else {
          const v = manoDi(o, i, mn.length, peeked.has(c))
          metti(c, { ...v, su: peeked.has(c), attesa, luce: peeked.has(c) ? ORO : null })
        }
      })
    }
    // la presa in corso, grande al centro
    const T = palco.alto ? 1.6 : 1.55
    // in quattro la croce sta più stretta: la mia carta non deve finire sotto alla mano, né quella del compagno sotto al suo nome
    const [lungo, su] = palco.alto ? [1.42, -0.5] : n > 2 ? [1.3, -0.14] : [1.42, 0]
    presaRef.current = riquadro([[0.1, 0, palco.alto ? -0.5 : 0]], n > 2 ? 2.6 : 1.9, n > 2 ? 2.5 : 2)
    table.forEach(({ player, card }, i) => {
      const [ox, oz] = trickOffset(palco.posto(player).place, n)
      const p: V3 = [ox * T * (palco.alto && n > 2 ? 0.95 : 1.02) + (n === 2 ? 0.1 : 0.2), 0.02 + i * 0.03, oz * T * lungo + su]
      const g = palco.giocate(player)
      if (g) [p[0], p[2]] = [g.x + (palco.alto && player === viewer ? 0.1 : 0), g.z]
      const sc = g?.s ?? T * (n > 2 ? (palco.alto ? 0.9 : 0.98) : 1)
      dove.current.set(card, { p, s: sc })
      // il carico tagliato prende la botta: si sposta, si storce e si spegne
      const botta = colpita === card ? [p[0] - 0.16, p[1], p[2] - 0.2] as V3 : p
      metti(card, { su: true, p: botta, rot: (g ? (i % 2 ? -2 : 2) : (i % 2 ? -5 : 4) - ox * 4) + (colpita === card ? 13 : 0), s: sc, spenta: colpita === card, peso: card === closing ? weightOf(cardPoints(table.map((x) => x.card))) : 0.0001, luce: m.pending && i === table.length - 1 ? tinta('suo') : null })
    })
    // mazzetti delle prese
    for (const t of [0, 1]) {
      const [x, , z] = palco.prese(t === myTeam)
      const ult = s.lastTrick && teamOf(s.lastTrick.winner, n) === t ? s.lastTrick.cards.map((c) => c.card) : []
      s.taken[t].forEach((c, i) => {
        const k = ult.indexOf(c)
        metti(c, { su: false, p: [x, pila(i), z], rot: ((i * 13) % 11) - 5, s: S * 0.82, attesa: k >= 0 ? k * 70 : 0 })
      })
    }
  }
  const poteri = s.powers && (
    <PowerBar
            angolo="mano"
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
      className="max-w-[560px]"
    />
  )

  return (
    <Partita
      game="briscola"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? cfg.seats.map((_, i) => i).filter((i) => m.result!.winners.includes(teamOf(i, n))) : null}
      mosse={m.history}
      mano={mano.alta}
      info={(p) => `${n === 4 ? (cfg.spectator ? `coppia ${teamOf(p, 4) + 1}` : teamOf(p, 4) === myTeam ? 'compagno' : 'avversario') : ''}${s.insured?.includes(p) ? ' · assicurata' : ''}${signsOf(p) ? ` ${signsOf(p)}` : ''}`}
      me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={canPlay ? (swapPick === 'redraw' ? 'scegli la carta da scartare' : swapPick ? 'scegli la carta da dare' : 'tocca a te') : undefined} />}
      barra={
        <>
          <span className="chip chip-oro"><SuitIcon suit={s.trump} size={17} /><b className="max-[430px]:hidden">{SUIT_NAMES[s.trump]}</b></span>
          <ScoreChip label="Mazzo" value={s.deck.length} />
        </>
      }
    >
      <Carte carte={carteInTavola} />
      {!deal.intro && [0, 1].map((t) => {
        const mie = t === myTeam
        return s.taken[t].length > 0 && (
          <Ancora key={t} at={palco.scrittaPrese(mie)} className="pointer-events-none">
            <Mazzetto mie={mie} presa={s.lastTrick && teamOf(s.lastTrick.winner, n) === t ? s.lastTrick : null} seats={cfg.seats} viewer={cfg.spectator ? -1 : viewer}>{cfg.spectator ? (n === 4 ? `coppia ${t + 1}` : cfg.seats[t].name) : n === 4 ? (mie ? 'noi' : 'loro') : mie ? 'tue' : 'sue'} · {s.taken[t].length}</Mazzetto>
          </Ancora>
        )
      })}
      {s.double != null && (
        <motion.div className="chip chip-oro pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 font-display text-sm" initial={{ scale: 0 }} animate={{ scale: [1, 1.08, 1] }} transition={{ scale: { repeat: Infinity, duration: 1 } }}>
          ×2 per {s.double === viewer ? 'te' : cfg.seats[s.double].name} su questa presa
        </motion.div>
      )}
      <LastTrick show={(decisive || m.over) && wasDecisive.current && !conMomenti()} over={m.over} mine={sideOf(myTeam)} theirs={sideOf(1 - myTeam)} left={120 - cardPoints(s.taken[0]) - cardPoints(s.taken[1])} />
      <TrumpReveal show={trumpUp} suit={s.trump} />
      <TurnBanner show={canPlay && table.length === 0 && s.tricksPlayed === 0 && !deal.intro && !deal.dealing && !trumpUp} />
      <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />
      <div className="absolute inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-1.5">
        {poteri}
        {s.signs && (
          <div className="relative z-10 flex h-12 items-center justify-center gap-1.5 px-3" aria-live="polite">
            {signNote ? (
              <p className="rounded-full border border-oro/60 bg-fondo-950/90 px-3 py-1.5 text-center text-xs font-semibold text-oro">{signNote}</p>
            ) : canPlay && availableSigns(s).length ? (
              <>
                <span className="text-xs text-muted">Segnala:</span>
                {availableSigns(s).map(({ sign }) => (
                  <button key={sign} onClick={() => m.submit({ t: 'sign', sign })} aria-label={`Segnala al compagno: ${SIGN_INFO[sign].text}`} className="flex min-h-10 items-center gap-1 rounded-xl border border-filo/50 bg-fondo-900/80 px-3 text-sm font-semibold text-mio">
                    <span aria-hidden className="-my-1 text-2xl leading-none">{SIGN_INFO[sign].face}</span> {SIGN_INFO[sign].name}
                  </button>
                ))}
              </>
            ) : signsOf(viewer) ? (
              <span className="text-xs text-muted">Hai segnalato: {signsOf(viewer)}</span>
            ) : null}
          </div>
        )}

      </div>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={wasDecisive.current ? (conMomenti() ? 900 : 2900) : 0} tally={(done) => <PointTally sides={tallySides(s.taken, m.result!.teamScores, names, myTeam)} onDone={done} />} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
      <span className="sr-only" aria-live="polite">
        {s.lastTrick ? `Presa di ${cfg.seats[s.lastTrick.winner].name}, ${cardPoints(s.lastTrick.cards.map((c) => c.card))} punti` : ''}
      </span>

    </Partita>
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
