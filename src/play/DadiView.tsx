import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, Dices, Eye, Minus, Plus, RefreshCw, Umbrella } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { hasPower, powerLeft } from '../core/picks'
import { speedFactor } from '../core/settings'
import { DADI_COST, DADI_MAX_ENERGY, matches, totalDice, validRaise, type DadiMove, type DadiReveal, type DadiState } from '../games/dadi/engine'
import { Button } from '../ui/Button'
import { Cup, Die, Die3D, SEAT_COLORS } from '../ui/Dice'
import { cheer, seatSpots, Shout, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TopBar, TurnBanner, useHandoff, isMe } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import type { MatchConfig } from './useMatch'
import { useFacts, useMatch } from './useMatch'
import { PowerBar } from './PowerBar'
import { GateButton, useRoundGate } from './roundGate'
import { useUiScale } from '../ui/uiScale'

export default function DadiView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<DadiState, DadiMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)
  const f = speedFactor()
  // su PC dadi e bicchieri un po' più grandi del resto
  const big = useUiScale() > 1.1 ? 1.35 : 1

  // si scoprono i bicchieri: la sfida resta a schermo qualche secondo
  const calls = s.round + (s.over && s.last ? 1 : 0)
  const seen = useRef(calls)
  const [reveal, setReveal] = useState<DadiReveal | null>(null)
  const [stamp, setStamp] = useState<{ text: string; color: 'pink' | 'gold' } | null>(null)
  const [rolling, setRolling] = useState(true)
  useEffect(() => {
    if (calls <= seen.current || !s.last) return
    seen.current = calls
    const r = s.last
    setReveal(r)
    // ultimo dado in gioco: sfida decisiva
    if (r.dice.filter((d) => d.length > 0).length <= 2 && r.dice.some((d) => d.length === 1)) clutch('SFIDA DECISIVA', 'pink')
    sfx('dubito')
    window.setTimeout(() => sfx('cupSlam'), 250 * f)
    const t: number[] = []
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
      setCanGo(false)
      t.push(window.setTimeout(() => setCanGo(true), 2600 * f))
    }
    return () => t.forEach(clearTimeout)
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
  // nuovo giro: i bicchieri si scuotono
  useEffect(() => {
    if (!rolling) return
    sfx('diceShake')
    const t0 = setTimeout(() => sfx('cupSlam'), 700 * f)
    const t = setTimeout(() => setRolling(false), 900 * f)
    return () => {
      clearTimeout(t0)
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolling])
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
    if (s.bid) sfx('bid')
  }, [s.bids.length, s.bid])

  const shown = reveal ?? (s.last && calls > seen.current ? s.last : null)
  const busy = !!shown || rolling
  const myTurn = m.canAct && m.current === viewer && !handoff.needCover && !busy
  const total = totalDice(s)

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
      live: () => ({ caught: facts().caught }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const others = Array.from({ length: n - 1 }, (_, k) => (viewer + 1 + k) % n)
  const diceOf = (p: number) => (shown ? shown.dice[p] : s.dice[p])
  const lastBidOf = (p: number) => [...s.bids].reverse().find((b) => b.by === p)
  const hideMine = handoff.needCover || (!!cfg.spectator && !shown)
  const bid = shown ? shown.bid : s.bid
  const meOut = s.count[viewer] === 0 && !shown

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="dadi">
        <ScoreChip label="Dadi in gioco" value={total} />
        <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Tuoi'} value={s.count[viewer] + (s.extra?.[viewer] && !shown ? 1 : 0)} color="pink" />
      </TopBar>

      <div className="neon-table felt relative m-2 flex-1 overflow-hidden rounded-[2rem] sm:m-4">
        {/* avversari */}
        <div className="absolute inset-x-0 top-2 bottom-0">
          {others.map((p, k) => {
            const spot = seatSpots(others.length)[k]
            const color = SEAT_COLORS[p % SEAT_COLORS.length]
            const out = s.count[p] === 0 && !(shown && shown.dice[p].length)
            const lb = !shown ? lastBidOf(p) : null
            const dice = diceOf(p)
            return (
              <div key={p} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} className={clsx('absolute w-[5.6rem] -translate-x-1/2 flex min-w-[4.5rem] flex-col items-center', others.length > 1 ? '[&_p]:max-w-[5.4rem]' : 'whitespace-nowrap', out && 'opacity-35 grayscale')}>
                {shown && shown.caller === p && <Shout key={calls} className="top-5 left-1/2 -translate-x-1/2" />}
                <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over && !busy} offline={offline?.includes(p)} info={out ? 'fuori' : `${s.count[p]}${s.extra?.[p] ? '+1' : ''} ${s.count[p] === 1 && !s.extra?.[p] ? 'dado' : 'dadi'}${s.powers ? ` ⚡${s.energy![p]}` : ''}`} />
                <div className="relative mt-1 flex h-14 items-start justify-center">
                  {!out && <Cup color={color} n={s.dice[p].length || s.count[p]} lifted={!!shown} shaking={(rolling || reroller === p) && !shown} size={(n > 4 ? 46 : 54) * big} />}
                  {!shown && s.chute?.[p] && (
                    <span className="absolute -left-5 top-0 rounded-full border border-neon-gold bg-night-950/90 p-1 text-neon-gold" title="Paracadute aperto"><Umbrella size={13} /></span>
                  )}
                  {/* dadi visti con l'Occhiata */}
                  {!shown && isMe(viewer, viewer) && !handoff.needCover && (
                    <span className="absolute -left-7 top-6 z-10 flex flex-col gap-0.5">
                      {(s.peeks ?? []).filter((x) => x.by === viewer && x.p === p).map((x) => (
                        <motion.span key={x.i} initial={{ scale: 0 }} animate={{ scale: 1 }}><Die v={s.dice[p][x.i]} size={20 * big} color="#ffd166" hit /></motion.span>
                      ))}
                    </span>
                  )}
                  {lb && (
                    <motion.span key={`${lb.q}-${lb.v}`} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-6 top-0 flex items-center gap-0.5 rounded-full border bg-night-950/90 px-1.5 py-0.5 font-display text-xs" style={{ borderColor: color }}>
                      {lb.q}×<Die v={lb.v} size={14 * big} color={color} />
                    </motion.span>
                  )}
                </div>
                {shown && dice.length > 0 && (
                  <motion.div className="-mt-7 flex max-w-[6.5rem] flex-wrap justify-center gap-0.5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                    {dice.map((d, k) => {
                      const ok = d === shown.bid.v || (d === 1 && !shown.noJoker)
                      return <Die key={k} v={d} size={(n > 4 ? 18 : 22) * big} color={color} hit={ok} dim={!ok} />
                    })}
                  </motion.div>
                )}
              </div>
            )
          })}
        </div>

        {/* puntata al centro */}
        <div className="absolute inset-x-0 top-[50%] flex -translate-y-1/2 flex-col items-center gap-2 px-4">
          {bid ? (
            <>
              <p className="rounded-full bg-night-950/80 px-3 py-0.5 text-center text-xs font-semibold text-text">{shown ? (names[shown.caller] === 'Tu' ? 'Tu non ci credi' : `${names[shown.caller]} non ci crede`) : names[bid.by] === 'Tu' ? 'La tua puntata' : `Puntata di ${names[bid.by]}`}</p>
              <motion.div
                key={`${bid.q}-${bid.v}-${bid.by}`}
                className="flex items-center gap-3 rounded-3xl border-2 bg-night-950/80 px-5 py-2"
                style={{ borderColor: SEAT_COLORS[bid.by % SEAT_COLORS.length], boxShadow: `0 0 24px ${SEAT_COLORS[bid.by % SEAT_COLORS.length]}66` }}
                initial={{ scale: 0.6, rotate: -6 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 14 }}
              >
                <span className="font-display text-5xl text-text">{bid.q}</span>
                <span className="font-display text-3xl text-muted">×</span>
                <Die v={bid.v} size={52 * big} />
              </motion.div>
              {shown && (
                <motion.p className="rounded-2xl bg-neon-gold px-4 py-1 text-center font-display text-sm text-balance text-night-950 sm:text-base" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.8 * f }}>
                  {shown.count === 1 ? 'Ce n’è 1' : shown.count ? `Ce ne sono ${shown.count}` : 'Non ce n’è nessuno'} · {names[shown.loser]} {shown.saved ? (names[shown.loser] === 'Tu' ? 'ti salvi col paracadute' : 'si salva col paracadute') : names[shown.loser] === 'Tu' ? 'perdi un dado' : 'perde un dado'}
                </motion.p>
              )}
              {shown && reveal && !s.over && canGo && <GateButton gate={gate} label="Prossimo giro" />}
              {!shown && (s.noJoker ? <p className="rounded-full border border-neon-gold bg-night-950/90 px-3 py-0.5 text-xs text-neon-gold">In questo giro gli 1 non sono jolly</p> : <p className="rounded-full bg-night-950/75 px-3 py-0.5 text-xs text-text/75">Gli 1 valgono come jolly</p>)}
            </>
          ) : (
            !busy && (
              <p className="rounded-2xl bg-night-950/70 px-4 py-2 text-center text-sm">
                {myTurn ? 'Apri tu: quanti dadi uguali ci sono sul tavolo?' : `Apre ${cfg.seats[m.current].name}…`}
                {s.noJoker && <span className="block text-xs text-neon-gold">In questo giro gli 1 non sono jolly</span>}
              </p>
            )
          )}
          <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
        </div>

        {/* i miei dadi */}
        <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-1">
          {shown && shown.caller === viewer && <Shout key={calls} className="-top-12 left-1/2 -translate-x-1/2" />}
          {meOut ? (
            <p className="rounded-full bg-night-950/70 px-4 py-1 text-sm text-muted">{cfg.spectator ? `${cfg.seats[viewer].name} è fuori` : 'Sei fuori: goditi lo spettacolo'}</p>
          ) : hideMine ? (
            <Cup color={SEAT_COLORS[viewer % SEAT_COLORS.length]} n={s.count[viewer]} size={54} />
          ) : (
            <div className="flex gap-2">
              <AnimatePresence mode="popLayout">
                {diceOf(viewer).map((d, i) => {
                  const ok = shown && (d === shown.bid.v || (d === 1 && !shown.noJoker))
                  return (
                    <motion.div key={`${s.round}-${reroller === viewer ? 'r' : ''}${i}`} exit={{ y: 60, opacity: 0, rotate: 90 }}>
                      <Die3D v={d} size={44 * big} color={SEAT_COLORS[viewer % SEAT_COLORS.length]} hit={!!ok} dim={!!shown && !ok} roll={rolling || reroller === viewer} delay={0.55 + i * 0.08} seed={(s.round * 7 + i * 13 + cfg.seed) >>> 0} />
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>
          )}
          {!meOut && !hideMine && !cfg.spectator && <p className="rounded-lg bg-night-950/75 px-2 py-0.5 text-[11px] text-text/75">{s.chute?.[viewer] ? <span className="text-neon-gold">Paracadute aperto: in questo giro non perdi dadi</span> : 'I tuoi dadi · li vedi solo tu'}</p>}
        </div>
        <TurnBanner show={myTurn} low />
      </div>

      {/* comandi */}
      <div className={clsx('flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]', s.powers && !meOut ? 'min-h-[13.5rem] justify-start pt-1' : 'min-h-[6.5rem] justify-center')}>
        {s.powers && !meOut && (
          <PowerBar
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
        {myTurn ? (
          <>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-2xl border border-neon-blue/50 bg-night-900/70 p-1">
                <button aria-label="Meno" onClick={() => setQ(Math.max(1, q - 1))} className="rounded-xl p-2 text-neon-cyan active:scale-90"><Minus size={16} /></button>
                <span className="w-8 text-center font-display text-2xl tabular">{q}</span>
                <button aria-label="Più" onClick={() => setQ(Math.min(total, q + 1))} className="rounded-xl p-2 text-neon-cyan active:scale-90"><Plus size={16} /></button>
              </div>
              <span className="text-muted">×</span>
              <div className="flex gap-1">
                {[2, 3, 4, 5, 6].map((x) => (
                  <button key={x} aria-label={`Valore ${x}`} onClick={() => setV(x)} className={clsx('rounded-lg p-0.5 transition', v === x ? 'ring-2 ring-neon-pink' : 'opacity-70')}>
                    <Die v={x} size={30} />
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <Button disabled={!valid} onClick={() => m.submit({ t: 'bid', q, v })}>Rilancia</Button>
              {s.bid && (
                <Button variant="danger" onClick={() => m.submit({ t: 'call' })}>BUGIARDO!</Button>
              )}
            </div>
          </>
        ) : (
          !m.over && !busy && <p className="text-sm text-muted">{m.current === viewer && !cfg.spectator ? 'Tocca a te…' : `Tocca a ${cfg.seats[m.current].name}…`}</p>
        )}
      </div>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over && !shown} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}
