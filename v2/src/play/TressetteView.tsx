import { ORO, tinta } from '../core/tinta'
import clsx from 'clsx'
import { commenta } from './BotTalk'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fullDeck, sortHand, type CardId } from '../core/cards'
import { teamOf } from '../core/engine'
import { sfx } from '../core/fx'
import { speedFactor } from '../core/settings'
import { thirdsOf, tressetteTrickWinner, ultimaDecisiva, tressette, type TressetteRound, type TressetteState } from '../games/tressette/engine'
import { Ancora } from '../tre/ancore'
import { Carte, useMano } from '../tre/carte'
import { disponi } from '../tre/disponi'
import { scintille } from '../tre/effetti'
import { ConVoce, Partita, usePalco } from '../tre/palco'
import type { V3 } from '../tre/scena'
import { contaPunti } from '../tre/punti'
import { avvicina, riquadro } from '../tre/scena'
import { CardView } from '../ui/CardView'
import { useHeavyLanding, weightOf } from './weight'
import { HOT, useHotStreak } from './hot'
import { PointTally } from './Tally'
import { Mazzetto } from './UltimaPresa'
import { basso, useVista } from '../tre/scena'
import { RoundOverlay, carte, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, teamNames, TurnBanner, useDealIntro, useHandoff, cheer, facce, isMe } from './common'
import { trickOffset } from './Seats'
import { useFacts, useMatch, type MatchConfig } from './useMatch'
import { GateButton, useRoundGate, type Gate } from './roundGate'
import type { GameViewProps } from './GameView'
import { duello } from '../tre/momenti/carte'
import { conMomenti } from '../tre/momenti/regia'

/** "3 e 2/3" a partire dai terzi */
export const fmtThirds = (t: number) => {
  const whole = Math.floor(t / 3)
  const rest = t % 3
  return rest ? `${whole ? `${whole} e ` : ''}${rest}/3` : String(whole)
}

export default function TressetteView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<TressetteState, CardId>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  /** ultima presa della smazzata */
  const ultima = s.deck.length === 0 && s.hands.every((h) => h.length <= 1)
  const n = s.n

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const myTeam = teamOf(viewer, n)

  // riepilogo di fine smazzata e nuova mescolata
  const [summary, setSummary] = useState<TressetteRound | null>(null)
  const [introRound, setIntroRound] = useState(0)
  const deal = useDealIntro(`${cfg.seed}-${introRound}`, m.hold)
  const roundsSeen = useRef(0)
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
  // il riepilogo resta finché non si preme "Avanti" (online: finché sono pronti tutti, al massimo 1 minuto)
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
  const shownTotals = summary && !counted ? s.totals.map((t, i) => t - summary.points[i]) : s.totals
  const pendingCard = m.pending?.move
  // l'ultima presa decide la partita: prima di calare la carta i due si guardano negli occhi
  const duellano = !!m.pending && ultimaDecisiva(s) && conMomenti()
  const [guardati, setGuardati] = useState(false)
  useEffect(() => {
    if (!duellano) return setGuardati(false)
    const io = m.pending!.player
    const prende = tressetteTrickWinner(s.table)
    const lui = teamOf(prende, n) !== teamOf(io, n) ? prende : s.table.at(-1)!.player
    const uno = (p: number) => ({ seat: cfg.seats[p], nome: isMe(p, viewer) ? 'Tu' : cfg.seats[p].name, punti: `${s.totals[teamOf(p, n)]} punti, si arriva a ${s.target}` })
    return duello([uno(lui), uno(io)], 'Chi prende questa vince', () => setGuardati(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duellano])
  const sospesa = duellano && !guardati
  const table = m.pending && !sospesa ? [...s.table, { player: m.pending.player, card: m.pending.move }] : s.table
  const hiding = deal.intro || !!summary
  const hand = (p: number) => (hiding ? [] : s.hands[p].filter((c) => c !== pendingCard || sospesa))

  // la carta che chiude la presa cade col peso dei punti in tavola (un punto di Tressette ne vale 6 di Briscola)
  const heavy = m.pending && table.length === n && (!ultima || guardati) ? thirdsOf(table.map((x) => x.card)) * 2 : 0
  useHeavyLanding(heavy ? pendingCard : null, heavy)
  useHotStreak(s.tricksPlayed, s.lastTrick?.winner, HOT.tressette(cfg.seats.length), m.over)

  // suoni e timbri
  const histLen = m.history.length
  useEffect(() => {
    if (histLen) sfx('card')
  }, [histLen])
  const [stamp, setStamp] = useState<string | null>(null)
  // ultima presa: quando cade l'ultima carta la camera ci va sopra
  const chiude = !!ultima && !!m.pending && !sospesa && table.length === n
  useEffect(() => {
    if (chiude) avvicina(riquadro([[0, 0, -0.3]], n > 2 ? 2.6 : 1.9, n > 2 ? 2.5 : 2), 1700 * speedFactor())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiude])
  const wonPoints = Math.floor(thirdsOf(s.lastTrick?.cards.map((c) => c.card) ?? []) / 3)
  useEffect(() => {
    if (!s.tricksPlayed || !s.lastTrick) return
    sfx('take')
    const t3 = thirdsOf(s.lastTrick.cards.map((c) => c.card))
    const presa = s.lastTrick.winner
    if (t3 >= 2) {
      const bene = (p: number) => p === presa || (cfg.seats.length === 4 && p % 2 === presa % 2)
      facce(cfg.seats, bene)
      commenta(cfg, s.tricksPlayed, bene)
    }
    if (t3 >= 3) cheer(cfg.seats[s.lastTrick.winner])
    if (t3 >= 4) {
      setStamp(`+${fmtThirds(t3)}`)
      const t = setTimeout(() => setStamp(null), 1100)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.tricksPlayed, s.round])

  const names = teamNames(cfg.seats, viewer)
  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: myTeam,
      teamNames: names,
      details: s.lastRound ? <RoundTable r={s.lastRound} myTeam={myTeam} names={names} /> : undefined,
      summary: {
        game: 'tressette' as const,
        vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined,
        online: cfg.mode === 'online',
      },
      live: () => ({ bestRound: facts().bestRound }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, myTeam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const canPlay = m.canAct && m.current === viewer && !handoff.needCover && !hiding
  const legal = canPlay ? new Set(tressette.legalMoves(s)) : new Set<CardId>()

  /* ---------------- tavolo in 3D ---------------- */
  const mia = sortHand(s.hands[viewer])
  const mano = useMano(deal.intro ? 10 : mia.length, { maxW: 126 })
  const palco = usePalco(n, viewer, { mano: mano.alta })
  // per largo la mano è un ventaglio di dieci carte: sotto al mazzetto la scritta ne copriva l'ultima
  const [px, , pz] = palco.prese(true)
  // in quattro sta più in dentro, se no tocca la targhetta di chi siede a destra
  const sopraPrese: V3 = [n === 4 ? px - 0.8 : px, 0.1, pz - 0.95]
  const stretto = useVista((v) => basso(v.w, v.h) && v.w < 760)
  // le prese volano via con i punti contati uno alla volta
  useEffect(() => {
    if (!s.tricksPlayed || !s.lastTrick) return
    const mie = teamOf(s.lastTrick.winner, n) === myTeam
    const t = setTimeout(() => (wonPoints ? contaPunti(palco.contaPrese(mie), wonPoints, mie ? 'blu' : 'rosa') : scintille(palco.prese(mie), mie ? tinta('mio') : tinta('suo'), 5, 0.5)), 420 * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.tricksPlayed, s.round])
  const T = disponi(palco, { n, viewer, spettatore: cfg.spectator, dando: deal.dealing })
  const pescate = n === 2 && s.drawn.length > 0 && !m.pending && !hiding ? s.drawn : []
  if (deal.intro || summary) T.mescola(fullDeck())
  else {
    if (n === 2) T.mazzo(s.deck)
    for (let p = 0; p < n; p++) {
      const viste = new Set(s.shown[p])
      if (p !== viewer) T.altrui(p, hand(p), (c) => ({ vista: viste.has(c), luce: null }))
    }
    T.mia(sortHand(hand(viewer)), mano, (c) => {
      const ok = legal.has(c)
      const appena = pescate.some((d) => d.card === c)
      return { spenta: canPlay && !ok, luce: appena ? ORO : null, onTap: ok ? () => m.submit(c) : undefined }
    }, mia.length)
    const G = palco.alto ? 1.6 : 1.55
    // in quattro la croce sta più stretta: la mia carta non deve finire sotto alla mano, né quella del compagno sotto al suo nome
    const [lungo, su] = palco.alto ? [1.42, -0.5] : n > 2 ? [1.3, -0.14] : [1.42, 0]
    table.forEach(({ player, card }, i) => {
      const [ox, oz] = trickOffset(palco.posto(player).place, n)
      T.metti(card, { su: true, p: [ox * G * (palco.alto && n > 2 ? 0.95 : 1.02), 0.02 + i * 0.03, oz * G * lungo + su], rot: (i % 2 ? -5 : 4) - ox * 4, s: G * (n > 2 ? (palco.alto ? 0.9 : 0.98) : 1), peso: card === pendingCard && heavy ? weightOf(heavy) || 0.0001 : 0.0001, luce: m.pending && i === table.length - 1 ? tinta('suo') : null })
    })
    // solo prese di questa smazzata: quelle di prima sono già state rimescolate
    for (const t of [0, 1]) T.prese(s.taken[t], palco.prese(t === myTeam), s.tricksPlayed > 0 && s.lastTrick && teamOf(s.lastTrick.winner, n) === t ? s.lastTrick.cards.map((c) => c.card) : [])
  }

  return (
    <Partita
      game="tressette"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? cfg.seats.map((_, i) => i).filter((i) => m.result!.winners.includes(teamOf(i, n))) : null}
      mosse={m.history}
      mano={mano.alta}
      info={(p) => (n === 4 ? (cfg.spectator ? `coppia ${teamOf(p, 4) + 1}` : teamOf(p, 4) === myTeam ? 'compagno' : 'avversario') : carte(s.hands[p].length))}
      me={
        <ConVoce
          palco={palco}
          chiave={s.tricksPlayed}
          // sui telefoni piccoli di lato, accanto alla targhetta c'è il mazzo: le pescate vanno in alto a sinistra
          className={clsx('flex items-center gap-1.5', stretto && 'fixed left-2 top-14 z-20')}
          voce={pescate.length > 0 && (
            <>
              <span className="hidden text-xs text-muted min-[430px]:inline">Pescate</span>
              {pescate.map((d) => (
                <span key={d.card} className="flex flex-col items-center">
                  <CardView card={d.card} width={26} />
                  <span className="max-w-[3.2rem] truncate text-xs leading-tight text-muted">{d.player === viewer && !cfg.spectator ? 'tu' : cfg.seats[d.player].name}</span>
                </span>
              ))}
            </>
          )}
        >
          <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={canPlay ? 'tocca a te' : undefined} />
        </ConVoce>
      }
      barra={
        <>
          <ScoreChip label={cfg.spectator ? (n === 4 ? 'Coppia 1' : cfg.seats[0].name) : n === 2 ? 'Tu' : 'Noi'} value={shownTotals[myTeam]} />
          <ScoreChip label={cfg.spectator ? (n === 4 ? 'Coppia 2' : cfg.seats[1].name) : n === 2 ? cfg.seats[1 - viewer].name : 'Loro'} value={shownTotals[1 - myTeam]} color="pink" />
          <span className="hidden font-cifre text-xs text-muted sm:inline">A {s.target}</span>
        </>
      }
    >
      <Carte carte={T.tutte} />
      {n === 2 && s.deck.length > 0 && !hiding && <Ancora at={[palco.mazzo[0], 0.1, palco.mazzo[2] + 1.05]} className="pointer-events-none"><span className="mazzetto border-white/30">{carte(s.deck.length)}</span></Ancora>}
      {!hiding && [0, 1].map((t) => {
        const mie = t === myTeam
        return s.taken[t].length > 0 && (
          <Ancora key={t} at={!palco.alto && mie ? sopraPrese : palco.scrittaPrese(mie)} className="pointer-events-none">
            <Mazzetto mie={mie} presa={s.lastTrick && teamOf(s.lastTrick.winner, n) === t ? s.lastTrick : null} seats={cfg.seats} viewer={cfg.spectator ? -1 : viewer}>{cfg.spectator ? (n === 4 ? `coppia ${t + 1}` : cfg.seats[t].name) : n === 4 ? (mie ? 'noi' : 'loro') : mie ? 'tue' : 'sue'} · {fmtThirds(thirdsOf(s.taken[t]))}</Mazzetto>
          </Ancora>
        )
      })}
      <TurnBanner show={canPlay && table.length === 0 && s.tricksPlayed === 0 && !deal.dealing} />
      <Stamp show={!!stamp} text={stamp ?? ''} color="gold" />
      <AnimatePresence>{summary && <RoundSummary r={summary} myTeam={myTeam} names={names} totals={s.totals} target={s.target} gate={gate} counted={counted} onCounted={() => setCounted(true)} />}</AnimatePresence>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} tally={(done) => s.lastRound && <RoundTally r={s.lastRound} myTeam={myTeam} names={names} onDone={done} />} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}

function RoundTable({ r, myTeam, names }: { r: TressetteRound; myTeam: number; names: string[] }) {
  const rows = [myTeam, 1 - myTeam]
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-muted">
          <th className="py-1 text-left font-normal">Ultima smazzata</th>
          {rows.map((t) => (
            <th key={t} className={clsx('py-1 font-normal', t === myTeam ? 'text-mio' : 'text-suo')}>{t === myTeam ? (names[t] === 'Tu' ? 'Tu' : 'Noi') : names[myTeam] === 'Tu' ? names[t] : 'Loro'}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="py-1">Carte prese</td>
          {rows.map((t) => <td key={t} className="text-center tabular">{fmtThirds(r.thirds[t])}</td>)}
        </tr>
        <tr>
          <td className="py-1">Ultima mano</td>
          {rows.map((t) => <td key={t} className="text-center">{r.ultima === t ? '+1' : '–'}</td>)}
        </tr>
        <tr className="border-t border-white/10 font-semibold">
          <td className="py-1">Punti</td>
          {rows.map((t) => <td key={t} className={clsx('text-center font-display text-lg', t === myTeam ? 'text-mio' : 'text-suo')}>{r.points[t]}</td>)}
        </tr>
      </tbody>
    </table>
  )
}

/** conta della smazzata: asso 1 punto, due, tre e figure un terzo, più l'ultima presa */
function RoundTally({ r, myTeam, names, onDone }: { r: TressetteRound; myTeam: number; names: string[]; onDone: () => void }) {
  return (
    <PointTally
      fmt={fmtThirds}
      onDone={onDone}
      sides={[myTeam, 1 - myTeam].map((t) => ({
        name: names[t],
        tone: t === myTeam ? 'blue' : 'pink',
        cards: r.taken[t].map((card) => ({ card, v: thirdsOf([card]) })).filter((x) => x.v > 0),
        extra: r.ultima === t ? [{ label: 'Ultima', v: 3 }] : [],
      }))}
    />
  )
}

function RoundSummary({ r, myTeam, names, totals, target, gate, counted, onCounted }: { counted: boolean; onCounted: () => void; r: TressetteRound; myTeam: number; names: string[]; totals: number[]; target: number; gate: Gate }) {
  return (
    <RoundOverlay>
        <RoundTally r={r} myTeam={myTeam} names={names} onDone={onCounted} />
        <motion.div className="mt-3" initial={false} animate={{ opacity: counted ? 1 : 0 }}>
        <RoundTable r={r} myTeam={myTeam} names={names} />
        <p className="mt-2 text-center text-xs text-muted [@media(max-height:600px)]:hidden">I terzi avanzati non contano.</p>
        <p className="mt-2 text-center text-sm text-muted">
          Totale: <span className="text-mio">{totals[myTeam]}</span> – <span className="text-suo">{totals[1 - myTeam]}</span> · si gioca a {target}
        </p>
        </motion.div>
        <GateButton gate={gate} gesso />
      </RoundOverlay>
  )
}
