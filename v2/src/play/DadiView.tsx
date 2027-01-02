import { ORO, tintaPosto } from '../core/tinta'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, Dices, Eye, Minus, Plus, RefreshCw, Umbrella } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { hasPower, powerLeft } from '../core/picks'
import { speedFactor } from '../core/settings'
import { DADI_COST, DADI_MAX_ENERGY, matches, totalDice, validRaise, type DadiMove, type DadiReveal, type DadiState } from '../games/dadi/engine'
import { Ancora } from '../tre/ancore'
import { Bicchiere, Dado } from '../tre/dadi3d'
import { forseTic } from '../tre/giocatori'
import { ConVoce, Partita, usePalco } from '../tre/palco'
import { basso, useVista } from '../tre/scena'
import type { V3 } from '../tre/scena'
import { Button } from '../ui/Button'
import { Die } from '../ui/Dice'
import { cheer, Shout, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TurnBanner, useHandoff, isMe } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import type { MatchConfig } from './useMatch'
import { useFacts, useMatch } from './useMatch'
import { lampada } from '../tre/momenti/tavolo'
import { conMomenti, useFermo } from './pausa'
import { Scuoti } from './Scuoti'
import { PowerBar } from './PowerBar'
import { GateButton, useRoundGate } from './roundGate'

export default function DadiView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<DadiState, DadiMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const f = speedFactor()

  // si scoprono i bicchieri: la sfida resta a schermo qualche secondo
  const calls = s.round + (s.over && s.last ? 1 : 0)
  const seen = useRef(calls)
  const [reveal, setReveal] = useState<DadiReveal | null>(null)
  const [stamp, setStamp] = useState<{ text: string; color: 'pink' | 'gold' } | null>(null)
  const [rolling, setRolling] = useState(true)
  /** prima si guarda in faccia l'accusato, poi si alzano i bicchieri */
  const [svelato, setSvelato] = useState(true)
  const interrogati = useRef(0)
  useEffect(() => {
    if (calls <= seen.current || !s.last) return
    seen.current = calls
    const r = s.last
    setReveal(r)
    // subito, non dopo la lampada: il tasto del giro prima si poteva ancora toccare e la partita restava ferma per sempre
    setCanGo(false)
    // ultimo dado in gioco: sfida decisiva
    if (r.dice.filter((d) => d.length > 0).length <= 2 && r.dice.some((d) => d.length === 1)) clutch('SFIDA DECISIVA', 'pink')
    sfx('dubito')
    const t: number[] = []
    const scopri = () => {
    setSvelato(true)
    t.push(window.setTimeout(() => sfx('cupSlam'), 250 * f))
    t.push(window.setTimeout(() => {
      const liar = r.count < r.bid.q
      setStamp(liar ? { text: 'BUGIARDO!', color: 'pink' } : { text: 'ERA VERO!', color: 'gold' })
      sfx('reveal')
      window.setTimeout(() => sfx(r.loser === viewer ? 'miss' : 'chips'), 300)
      vibrate(r.loser === viewer ? [60, 40, 60] : 30)
      cheer(cfg.seats[r.loser], 'bad')
      cheer(cfg.seats[r.loser === r.caller ? r.bid.by : r.caller])
      if (r.loser !== viewer && (r.caller === viewer || r.bid.by === viewer)) burst(0.5, 0.55, 40)
    }, 1300 * f))
    t.push(window.setTimeout(() => setStamp(null), 2600 * f))
    // a fine partita il riepilogo arriva da solo; negli altri giri si va avanti col tasto
    if (s.over)
      t.push(window.setTimeout(() => {
        setReveal(null)
        setRolling(true)
      }, 3900 * f))
    else {
      m.pause(true)
      t.push(window.setTimeout(() => setCanGo(true), 2600 * f))
    }
    }
    // sotto la lampada: solo se ci sei di mezzo tu, la prima volta o quando a qualcuno restano pochi dadi
    const pochi = Math.min(r.dice[r.caller].length, r.dice[r.bid.by].length) <= 2
    if (!conMomenti() || (!cfg.spectator && r.caller !== viewer && r.bid.by !== viewer) || (interrogati.current && !pochi)) {
      scopri()
      return () => t.forEach(clearTimeout)
    }
    interrogati.current++
    setSvelato(false)
    if (!s.over) m.pause(true)
    let vivo = true
    const via = lampada(cfg.seats[r.bid.by], `${r.bid.q} ${r.bid.q === 1 ? 'dado' : 'dadi'} da ${r.bid.v}!`, () => vivo && scopri())
    return () => {
      vivo = false
      t.forEach(clearTimeout)
      via()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calls])
  const [canGo, setCanGo] = useState(false)
  const gate = useRoundGate(cfg, reveal && !s.over && canGo ? `giro-${calls}` : null, 1300)
  useEffect(() => {
    if (!reveal || s.over || !canGo || !gate.done) return
    setReveal(null)
    setRolling(true)
    m.pause(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.done, reveal, canGo])
  // il bicchiere lo scuoti tu: si tiene premuto e si lascia. Se non lo tocchi fa da solo
  const [premi, setPremi] = useState<boolean | null>(null)
  const mio = rolling && !cfg.spectator && cfg.mode !== 'local' && conMomenti() && s.count[viewer] > 0 && !m.over
  useEffect(() => {
    if (!mio) return
    setPremi(false)
    useFermo.setState({ fermo: true })
    return () => {
      setPremi(null)
      useFermo.setState({ fermo: false })
    }
  }, [mio])
  // nuovo giro: i bicchieri si scuotono
  useEffect(() => {
    if (!rolling || mio) return
    sfx('diceShake')
    const t0 = setTimeout(() => sfx('cupSlam'), 700 * f)
    const t = setTimeout(() => setRolling(false), 900 * f)
    return () => {
      clearTimeout(t0)
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolling, mio])
  // solo quando si ricomincia: alla prima apertura (partita ripresa, pagina ricaricata) i giri già visti
  // restano visti, se no l'ultima sfida copriva il tavolo e non si poteva più giocare
  const seedNow = useRef(cfg.seed)
  useEffect(() => {
    if (seedNow.current === cfg.seed) return
    seedNow.current = cfg.seed
    seen.current = 0
    setReveal(null)
    setRolling(true)
  }, [cfg.seed])

  // poteri: timbro e suono; coi Nuovi dadi si scuote solo il bicchiere di chi li ritira
  const [reroller, setReroller] = useState<number | null>(null)
  useEffect(() => {
    const lp = s.lastPower
    if (!lp) return
    setStamp({ text: { peek: 'OCCHIATA!', reroll: 'NUOVI DADI!', chute: 'PARACADUTE!', nojoker: 'NIENTE JOLLY!', extra: 'DADO IN PIÙ!' }[lp.t], color: 'gold' })
    if (lp.t === 'reroll') {
      setReroller(lp.by)
      sfx('diceShake')
    } else if (lp.t === 'extra') sfx('diceShake')
    else sfx(lp.t === 'peek' ? 'reveal' : 'power')
    const t = setTimeout(() => {
      setStamp(null)
      setReroller(null)
    }, 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.lastPower?.n])

  // ultima puntata: piccolo suono
  useEffect(() => {
    if (!s.bid) return
    sfx('bid')
    if (s.bid.by !== viewer) forseTic(cfg.seats[s.bid.by], s.bid.by, cfg.seed, s.moveCount)
  }, [s.bids.length, s.bid])

  const shown = reveal ?? (s.last && calls > seen.current ? s.last : null)
  const busy = !!shown || rolling
  const myTurn = m.canAct && m.current === viewer && !handoff.needCover && !busy
  const total = totalDice(s)
  const aperto = !!shown && svelato

  // puntata scelta: parte dalla minima valida
  const [q, setQ] = useState(1)
  const [v, setV] = useState(2)
  useEffect(() => {
    if (!myTurn) return
    if (!s.bid) {
      const best = [2, 3, 4, 5, 6].sort((a, b) => matches(s.dice[viewer], b, s.noJoker) - matches(s.dice[viewer], a, s.noJoker))[0]
      setV(best)
      setQ(Math.max(1, matches(s.dice[viewer], best, s.noJoker)))
    } else if (s.bid.v < 6) {
      setQ(s.bid.q)
      setV(s.bid.v + 1)
    } else {
      setQ(s.bid.q + 1)
      setV(s.bid.v)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myTurn, s.moveCount])
  const valid = validRaise(s.bid, q, v, total)

  const names = cfg.seats.map((x, i) => (isMe(i, viewer) ? 'Tu' : x.name))
  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    const order = [...s.out].reverse()
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: (
        <p className="text-center text-muted">
          Ultimi in piedi: {s.winner !== null ? names[s.winner] : '—'}
          {order.length ? ` · poi ${order.map((p) => names[p]).join(', ')}` : ''}
        </p>
      ),
      summary: { game: 'dadi' as const, flags: [...(s.winner === viewer && s.count[viewer] === 1 ? ['ultimo-dado'] : []), ...(cfg.seats.filter((x) => x.kind === 'bot').length >= 3 ? ['tre-bot'] : []), ...(s.powers && s.winner === viewer && s.lastPower?.by === viewer && s.moveCount - s.lastPower.at <= 2 ? ['potere-finale'] : [])], powers: !!s.powers, powersUsed: s.used?.[viewer] ?? 0, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
      live: () => ({ caught: facts().caught, bluffato: facts().bluffDadi > 0 }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const diceOf = (p: number) => (shown ? shown.dice[p] : s.dice[p])
  const lastBidOf = (p: number) => [...s.bids].reverse().find((b) => b.by === p)
  const hideMine = handoff.needCover || (!!cfg.spectator && !shown)
  const bid = shown ? shown.bid : s.bid
  const meOut = s.count[viewer] === 0 && !shown


  /* ---------------- tavolo in 3D ---------------- */
  const corto = useVista((v) => basso(v.w, v.h))
  const stretto = useVista((v) => basso(v.w, v.h) && v.w < 760)
  const barra = meOut ? 64 : s.powers && !corto ? 200 : 118
  const palco = usePalco(n, viewer, { mano: barra + (corto ? (stretto ? 52 : 22) : 44), gradi: [31, 43], alto: [6.6, 9.4] })
  /** dove stanno bicchiere e dadi di un posto */
  const zona = (p: number): V3 => {
    if (p === viewer) return [0, 0, palco.d / 2 - (palco.alto ? 1.1 : 0.95)]
    const o = palco.posto(p)
    if (o.place === 'left' || o.place === 'right') return [(o.place === 'left' ? -1 : 1) * (palco.w / 2 - (palco.alto ? 1.15 : 1.75)), 0, o.at[2] + (palco.alto ? (n > 4 ? 2.05 : 2.4) : 1)]
    // in cinque o sei le targhette sono fitte: un po' più avanti, se no coprono i dadi scoperti
    return [o.at[0], 0, -palco.d / 2 + (palco.alto ? (n > 4 ? 1.85 : 1.55) : n > 4 ? 1.95 : 1.45)]
  }
  /** dove si corica il bicchiere quando si scoprono i dadi */
  const posa = (p: number): V3 => {
    const { place } = palco.posto(p)
    // in cinque o sei sul panno non c'è posto: chi sta in fondo se lo tiene davanti, dietro alla targhetta
    if (n > 4 && place !== 'left' && place !== 'right') return [0, 0, -1.2]
    // per largo e in tanti va verso l'esterno: più in dentro coprirebbe i dadi di chi siede in fondo
    if ((place === 'left' || place === 'right') && n > 4 && !palco.alto) return [place === 'left' ? -0.95 : 0.95, 0, -1.3]
    if (place === 'left' || place === 'right') return [place === 'left' ? 0.2 : -0.2, 0, palco.alto ? -1.2 : -1.5]
    return [(place === 'topLeft' ? -1 : 1) * (palco.alto ? (n > 2 ? 1.05 : 1.35) : 2), 0, 0]
  }
  const colore = (p: number) => tintaPosto(p)
  const giusto = (d: number) => aperto && !!shown && (d === shown.bid.v || (d === 1 && !shown.noJoker))
  const sd = palco.alto ? (n > 4 ? 0.62 : 0.72) : 0.88
  const oggetti = cfg.seats.map((_, p) => {
    const z = zona(p)
    const dice = diceOf(p)
    const fuori = s.count[p] === 0 && !(shown && shown.dice[p].length)
    if (fuori) return null
    const scuote = (rolling || reroller === p) && !shown
    if (p === viewer && mio) return <Bicchiere key={p} at={z} colore={colore(p)} s={palco.alto ? 1.35 : 1.5} scuote={!!premi} />
    if (p === viewer && !hideMine) {
      const sm = palco.alto ? 1.35 : 1.45
      return dice.map((d, i) => (
        <Dado key={`${p}-${i}`} v={d} at={[(i - (dice.length - 1) / 2) * 0.86 * sm * (palco.alto && dice.length > 5 ? 0.82 : 1), 0, z[2]]} s={sm} tiro={`${s.round}-${rolling}-${reroller === p}`} da={[-2.5, 2.4, z[2] - 1]} ritardo={rolling ? 350 + i * 70 : i * 60} seme={s.round * 7 + i * 13} colore={colore(p)} luce={giusto(d) ? ORO : null} spento={aperto && !giusto(d)} />
      ))
    }
    return (
      <group key={p}>
        <Bicchiere at={z} colore={colore(p)} s={palco.alto ? (n > 4 ? 0.85 : 1) : n > 4 ? 0.95 : 1.25} alzato={aperto} scuote={scuote} posa={posa(p)} />
        {aperto && dice.map((d, i) => {
          const col = Math.min(3, dice.length)
          const r = Math.floor(i / 3)
          return <Dado key={i} v={d} at={[z[0] + ((i % 3) - (Math.min(col, dice.length - r * 3) - 1) / 2) * 0.72 * sd, 0, z[2] + r * 0.74 * sd]} s={sd} seme={i * 11 + p} colore={colore(p)} luce={giusto(d) ? ORO : null} spento={!giusto(d)} />
        })}
        {/* dadi visti con l'Occhiata */}
        {!shown && isMe(viewer, viewer) && !handoff.needCover && (s.peeks ?? []).filter((x) => x.by === viewer && x.p === p).map((x, i) => <Dado key={`v${x.i}`} v={s.dice[p][x.i]} at={[z[0] - Math.sign(z[0] || 1) * (1.15 + i * 0.6), 0, z[2] + 0.2]} s={sd} luce={ORO} tiro={x.i} />)}
      </group>
    )
  })
  // la puntata: tanti dadi quanti ne dichiara, in fila al centro
  const nb = bid?.q ?? 0
  const perFila = palco.alto ? (n > 2 && nb < 17 ? 4 : 5) : n > 4 ? 6 : 8
  const righe = Math.ceil(nb / perFila)
  const sb = nb > 16 ? 0.75 : nb > 8 ? 0.95 : palco.alto && n > 4 ? 0.95 : 1.15
  // le file crescono verso chi gioca: sopra ci sono i dadi degli altri
  const zb = (palco.alto ? (n > 4 ? 1.3 : n > 2 ? 0.95 : 0.1) : 0.2) + ((righe - 1) / 2) * (palco.alto ? 0.5 : 0.35) * sb
  const puntati = bid && Array.from({ length: Math.min(nb, 40) }, (_, i) => {
    const r = Math.floor(i / perFila)
    const inR = Math.min(perFila, nb - r * perFila)
    const ok = shown && aperto && i < shown.count
    return <Dado key={i} v={bid.v} at={[((i % perFila) - (inR - 1) / 2) * 0.8 * sb, 0, zb + (r - (righe - 1) / 2) * 0.8 * sb]} s={sb} seme={i * 3 + bid.v} tiro={`${bid.q}-${bid.v}-${bid.by}`} da={[zona(bid.by)[0], 1.2, zona(bid.by)[2]]} ritardo={i * 30} colore={colore(bid.by)} luce={shown ? (ok ? ORO : null) : null} spento={!!shown && !ok} />
  })

  return (
    <Partita
      game="dadi"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={busy ? -1 : m.current}
      over={m.over}
      offline={[...(offline ?? []), ...cfg.seats.flatMap((_, p) => (s.count[p] === 0 && !(shown && shown.dice[p].length) ? [p] : []))]}
      vincitori={m.over && m.result ? m.result.winners : null}
      mosse={m.history}
      mano={barra}
      info={(p) => <>{s.count[p] === 0 && !(shown && shown.dice[p].length) ? 'fuori' : `${s.count[p]}${s.extra?.[p] ? '+1' : ''} ${s.count[p] === 1 && !s.extra?.[p] ? 'dado' : 'dadi'}`}{s.powers && ` ⚡${s.energy![p]}`}{!shown && s.chute?.[p] && <Umbrella size={12} className="ml-1 inline text-oro" />}</>}
      extra={(p) => {
        const lb = !shown ? lastBidOf(p) : null
        return (
          <>
            {shown && shown.caller === p && <Shout key={calls} className="bottom-full left-1/2 -translate-x-1/2" />}
            {lb && (
              <motion.span key={`${lb.q}-${lb.v}`} initial={{ scale: 0 }} animate={{ scale: 1 }} className="chip absolute -right-4 -top-5 !gap-0.5 !px-1.5 !py-0 font-display !text-xs" style={{ borderColor: colore(p) }}>
                {lb.q}×<Die v={lb.v} size={14} />
              </motion.span>
            )}
          </>
        )
      }}
      me={
        <ConVoce
          palco={palco}
          chiave={bid ? `${bid.q}-${bid.v}-${bid.by}` : undefined}
          colore={bid ? colore(shown ? shown.caller : bid.by) : undefined}
          className="flex items-center gap-2"
          voce={bid && (
            <>
              <span className="min-w-0 text-left text-xs leading-tight">
                <span className="block text-balance">{shown ? (names[shown.caller] === 'Tu' ? 'Tu non ci credi' : `${names[shown.caller]} non ci crede`) : names[bid.by] === 'Tu' ? 'La tua puntata' : `Dice ${names[bid.by]}`}</span>
                <span className={clsx('block', s.noJoker ? 'text-oro' : 'text-muted')}>{s.noJoker ? 'gli 1 non valgono' : 'gli 1 valgono'}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5"><b className="font-display text-2xl leading-none">{bid.q} ×</b><Die v={bid.v} size={26} /></span>
            </>
          )}
        >
          <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over && !busy} align="left" info={s.chute?.[viewer] ? 'paracadute aperto' : s.powers ? `⚡${s.energy![viewer]}` : myTurn ? 'tocca a te' : undefined} />
        </ConVoce>
      }
      barra={
        <>
          <ScoreChip label="In gioco" value={total} />
          <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Tuoi'} value={s.count[viewer] + (s.extra?.[viewer] && !shown ? 1 : 0)} color="pink" />
        </>
      }
      scena={<>{oggetti}{puntati}</>}
    >
      {!bid && !busy && <Ancora at={corto ? [0, 0.1, -0.1] : [0, 0.1, 0.3]} className="pointer-events-none z-20"><span className={clsx('consiglio block text-center', corto ? 'whitespace-nowrap !px-3 !py-0.5 !text-xs' : 'max-w-[15rem] text-balance')}>{myTurn ? (corto ? 'Apri tu: quanti uguali sul tavolo?' : 'Apri tu: quanti dadi uguali ci sono sul tavolo?') : `Apre ${cfg.seats[m.current].name}…`}</span></Ancora>}
      {mio && <Scuoti alto={barra} online={cfg.mode === 'online'} premi={!!premi} setPremi={setPremi} fine={() => setRolling(false)} at={zona(viewer)} />}
      <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
      <TurnBanner show={myTurn && !s.bid} low />
      {shown && shown.caller === viewer && <div className="absolute inset-x-0 z-30 flex justify-center" style={{ bottom: barra + 40 }}><Shout key={calls} className="bottom-0" /></div>}
      <div className={clsx('absolute bottom-0 z-30 flex flex-col justify-end gap-2 px-2 pb-2', corto ? 'right-0 items-end' : 'inset-x-0 items-center')}>
        {shown && aperto && (
            <motion.p className={clsx('max-w-[88vw] rounded-2xl bg-oro px-4 py-1 text-center font-display text-sm text-balance text-fondo-950', !stretto && 'sm:text-base')} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.8 * f }}>
              {shown.count === 1 ? 'Ce n’è 1' : shown.count ? `Ce ne sono ${shown.count}` : 'Non ce n’è nessuno'} · {names[shown.loser]} {shown.saved ? (names[shown.loser] === 'Tu' ? 'ti salvi col paracadute' : 'si salva col paracadute') : names[shown.loser] === 'Tu' ? 'perdi un dado' : 'perde un dado'}
            </motion.p>
        )}
        {shown && reveal && !s.over && canGo && <GateButton gate={gate} label="Prossimo giro" />}
        {/* a bicchieri alzati i poteri non servono: il posto è dei dadi e del risultato */}
        {s.powers && !meOut && !shown && (
          <PowerBar
            angolo="centro"
            powers={[
              { id: 'peek' as const, name: 'Occhiata', text: 'un dado altrui', icon: <Eye size={18} />, cost: DADI_COST.peek, off: (s.peeks ?? []).filter((x) => x.by === viewer).length >= total - s.dice[viewer].length },
              { id: 'reroll' as const, name: 'Nuovi dadi', text: 'ritiri i tuoi', icon: <RefreshCw size={18} />, cost: DADI_COST.reroll },
              { id: 'chute' as const, name: 'Paracadute', text: 'non perdi il dado', icon: <Umbrella size={18} />, cost: DADI_COST.chute, off: s.chute![viewer] },
              { id: 'nojoker' as const, name: 'Niente jolly', text: 'gli 1 non valgono', icon: <Ban size={18} />, cost: DADI_COST.nojoker, off: s.noJoker },
              { id: 'extra' as const, name: 'Dado in più', text: 'solo in questo giro', icon: <Dices size={18} />, cost: DADI_COST.extra, off: s.extra?.[viewer] },
            ].filter((p) => hasPower('dadi', s, viewer, p.id)).map((p) => ({ ...p, left: powerLeft('dadi', s, viewer, p.id) }))}
            energy={s.energy![viewer]}
            max={DADI_MAX_ENERGY}
            active={null}
            disabled={!myTurn}
            onPick={(t) => m.submit({ t })}
            className="max-w-[520px]"
          />
        )}
        {meOut ? <p className="consiglio text-muted">{cfg.spectator ? `${cfg.seats[viewer].name} è fuori` : 'Sei fuori: goditi lo spettacolo'}</p> : myTurn ? (
          <>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-2xl border border-filo/50 bg-fondo-900 p-1">
                <button aria-label="Meno" onClick={() => setQ(Math.max(1, q - 1))} className="rounded-xl p-3 text-mio active:scale-90"><Minus size={16} /></button>
                <span className="w-8 text-center font-display text-2xl tabular">{q}</span>
                <button aria-label="Più" onClick={() => setQ(Math.min(total, q + 1))} className="rounded-xl p-3 text-mio active:scale-90"><Plus size={16} /></button>
              </div>
              <span className="text-muted">×</span>
              <div className="flex gap-1">
                {[2, 3, 4, 5, 6].map((x) => (
                  <button key={x} aria-label={`Valore ${x}`} onClick={() => setV(x)} className={clsx('rounded-lg p-0.5 transition', v === x ? 'ring-2 ring-suo' : 'opacity-70')}>
                    <Die v={x} size={30} />
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <Button data-mossa disabled={!valid} onClick={() => m.submit({ t: 'bid', q, v })}>{s.bid ? 'Rilancia' : 'Punta'}</Button>
              {s.bid && (
                <Button data-mossa variant="danger" onClick={() => m.submit({ t: 'call' })}>BUGIARDO!</Button>
              )}
            </div>
          </>
        ) : (
          !m.over && !busy && <p className="consiglio text-muted">{m.current === viewer && !cfg.spectator ? 'Tocca a te…' : `Tocca a ${cfg.seats[m.current].name}…`}</p>
        )}
      </div>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over && !shown} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}
