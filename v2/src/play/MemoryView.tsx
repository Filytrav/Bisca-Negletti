import { ORO, tinta, tintaPosto } from '../core/tinta'
import clsx from 'clsx'
import { Eye, Layers, Lock, RotateCw, Shuffle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { hasPower, powerLeft } from '../core/picks'
import { speedFactor } from '../core/settings'
import { covered, isLocked, MEMORY_COST, MEMORY_MAX_ENERGY, type MemoryMove, type MemoryState } from '../games/memory/engine'
import { Ancora } from '../tre/ancore'
import { Carte, type CartaSpec } from '../tre/carte'
import { scintille } from '../tre/effetti'
import { Partita, pila, usePalco } from '../tre/palco'
import { basso, useVista, type V3 } from '../tre/scena'
import { shake } from './shake'
import { conMomenti, momento } from '../tre/momenti/regia'
import { cheer, EndModal, PlayerTag, Stamp, TurnBanner, isMe } from './common'
import type { GameViewProps } from './GameView'
import { PowerBar } from './PowerBar'
import { useFacts, useMatch } from './useMatch'

export default function MemoryView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<MemoryState, MemoryMove>(cfg, remoteMoves)
  const s = m.state
  // a Memory tutto è pubblico: nel passa-telefono si gioca a turno senza coprire nulla
  const viewer = cfg.mode === 'local' ? m.current : (cfg.mySeat ?? 0)
  const f = speedFactor()
  const total = s.cards.length

  // coppia sbagliata: resta scoperta un attimo prima di ricoprirsi
  const [peek, setPeek] = useState<number[]>([])
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'pink' | 'blue' } | null>(null)
  // coppie di fila nello stesso turno (per la medaglia Filotto)
  const run = useRef(0)
  useEffect(() => {
    run.current = 0
    setPeek([])
    setStamp(null)
  }, [cfg.seed])
  useEffect(() => {
    const L = s.last
    if (!L || s.open !== null) {
      if (s.open !== null) sfx('flip')
      return
    }
    const t: number[] = []
    sfx('flip')
    if (L.match) {
      t.push(window.setTimeout(() => {
        if (!conMomenti()) sfx('match')
        vibrate(30)
        cheer(cfg.seats[L.by])
        if (L.by === viewer) {
          run.current++
        }
        if (run.current >= 3 && L.by === viewer) setStamp({ text: `${run.current} DI FILA!`, color: 'gold' })
        else setStamp({ text: 'COPPIA!', color: 'gold' })
      }, (conMomenti() ? 960 : 250) * f))
      // Terza carta: quella di troppo resta un attimo, poi si ricopre
      if (L.c !== undefined) {
        setPeek([L.c])
        t.push(window.setTimeout(() => setPeek([]), 1100 * f))
      }
    } else {
      if (L.by === viewer) run.current = 0
      setPeek([L.a, L.b, ...(L.c !== undefined ? [L.c] : [])])
      t.push(window.setTimeout(() => setPeek([]), 1350 * f))
    }
    t.push(window.setTimeout(() => setStamp(null), (L.match && conMomenti() ? 1750 : 1000) * f))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])

  // poteri
  const [pick, setPick] = useState<{ t: 'peek' } | { t: 'lock' } | { t: 'swap'; a: number | null } | null>(null)
  /** Lampo: la carta la vede solo chi l'ha guardata, gli altri vedono quale */
  const [spy, setSpy] = useState<{ i: number; mine: boolean } | null>(null)
  /** Mescola: chi l'ha fatto vede quali carte ha scambiato */
  const [moved, setMoved] = useState<number[]>([])
  useEffect(() => {
    const lp = s.lastPower
    if (!lp) return
    const mine = isMe(lp.by, viewer) || cfg.mode === 'local'
    sfx(lp.t === 'peek' ? 'reveal' : lp.t === 'swap' ? 'whoosh' : 'power')
    setStamp(lp.t === 'peek' && mine ? null : { text: { peek: 'LAMPO!', swap: 'MESCOLA!', bis: 'BIS PRONTO!', lock: 'LUCCHETTO!', third: 'TERZA CARTA!' }[lp.t], color: 'gold' })
    if (lp.t === 'peek') setSpy({ i: lp.cells[0], mine })
    if (lp.t === 'swap' && mine) setMoved(lp.cells)
    const t = [window.setTimeout(() => setStamp(null), 1000 * f), window.setTimeout(() => (setSpy(null), setMoved([])), 1700 * f)]
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.lastPower?.n])

  const pairs = total / 2
  const names = cfg.seats.map((x, i) => (isMe(i, viewer) && cfg.mode !== 'local' ? 'Tu' : x.name))
  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    const mine = s.scores[viewer]
    const flags = (best = facts().bestRun) => [...(best >= 3 ? ['tre-di-fila'] : []), ...(best >= 4 ? ['filotto'] : []), ...(mine * 3 >= pairs * 2 ? ['elefante'] : []), ...(s.powers && m.result!.winners.includes(viewer) && s.lastPower?.by === viewer && s.moveCount - s.lastPower.at <= 2 ? ['potere-finale'] : [])]
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">Coppie trovate su {pairs}</p>,
      live: () => ({ flags: flags(), fila: facts().bestRun }),
      summary: { game: 'memory' as const, powers: !!s.powers, powersUsed: s.used?.[viewer] ?? 0, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) {
      onOver?.(m.result, viewer)
      if (m.result.winners.includes(viewer)) burst(0.5, 0.4, 60)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const canPlay = m.canAct && peek.length === 0 && !spy
  useEffect(() => setPick(null), [m.canAct, s.lastPower?.n])
  const flip = (i: number) => {
    if (!canPlay || !covered(s, i)) return
    if (pick?.t === 'peek' || pick?.t === 'lock') return void m.submit({ t: pick.t, i })
    if (pick?.t === 'swap') {
      if (pick.a === null) return setPick({ t: 'swap', a: i })
      if (pick.a === i) return setPick({ t: 'swap', a: null })
      return void m.submit({ t: 'swap', a: pick.a, b: i })
    }
    m.submit(i)
  }

  /* ---------------- tavolo in 3D ---------------- */
  const n = cfg.seats.length
  const corto = useVista((v) => basso(v.w, v.h))
  const barra = s.powers && !corto ? 140 : 52
  // in quattro sul telefono si siedono tutti in fondo: ai lati coprivano le carte da girare
  const posti = (alto: boolean, _w: number, d: number) => (alto && n === 4
    ? Object.fromEntries([1, 2, 3].map((i) => [(viewer + i) % n, { at: [(2 - i) * 2.2, -0.42, -d / 2 - 0.95] as V3, yaw: (i - 2) * 0.12, s: 0.95, place: 'top' as const }]))
    : {})
  const palco = usePalco(n, viewer, { mano: barra, gradi: [44, 54], largo: [13.4, 8.2], alto: [6.8, 9.8], posti })
  // la griglia che dà le carte più grandi, sempre con le file piene
  const LW = palco.w - 0.5, LD = palco.d - 2.1
  const cols = [3, 4, 5, 6, 8, 9, 10, 12].filter((c) => total % c === 0).map((c) => ({ c, s: Math.min((LW / c) * 0.9, (LD / (total / c) / 1.6) * 0.92, 1.7) })).reduce((x, y) => (y.s > x.s * 1.01 ? y : x), { c: 4, s: 0 })
  const rows = total / cols.c
  const px = Math.min(LW / cols.c, cols.s * 1.22), pz = Math.min(LD / rows, cols.s * 1.6 + 0.24)
  const posto = (i: number): V3 => [((i % cols.c) - (cols.c - 1) / 2) * px, 0.01, (Math.floor(i / cols.c) - (rows - 1) / 2) * pz]
  /** a metà strada tra le due carte, in alto e sempre dentro il tavolo */
  const S2 = Math.min(1.75, cols.s * 1.35)
  const meta = (a: number, b: number): V3 => {
    const [p, q] = [posto(a), posto(b)], X = palco.w / 2 - S2 * 1.15
    return [Math.max(-X, Math.min(X, (p[0] + q[0]) / 2)), 1.5, Math.max(-palco.d / 2 + S2, Math.min(palco.d / 2 - S2, (p[2] + q[2]) / 2 + 0.4))]
  }
  /** il mazzetto delle coppie di ognuno, sul bordo davanti a chi le ha prese */
  const mazzetto = (p: number): V3 => {
    const o = palco.posto(p)
    if (o.place === 'bottom') return [palco.w / 2 - 0.55, 0, palco.d / 2 - 0.42]
    if (o.place === 'left' || o.place === 'right') return [(o.place === 'left' ? -1 : 1) * (palco.w / 2 - 0.55), 0, -palco.d / 2 + 0.42]
    return [o.at[0] + (n > 2 && palco.alto ? 0 : 1.7), 0, -palco.d / 2 + 0.42]
  }
  /** a che punto della pila sta ogni carta già presa */
  const inPila = new Map<number, number>()
  const alte = cfg.seats.map(() => 0)
  s.taken.forEach((o, i) => o !== null && inPila.set(i, alte[o]++))
  // le coppie prese scintillano
  useEffect(() => {
    const L = s.last
    if (!L?.match || s.open !== null) return
    if (conMomenti()) return
    const t = window.setTimeout(() => [L.a, L.b].forEach((i) => scintille(posto(i), tintaPosto(L.by), 12, 0.9)), 300 * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])
  // la coppia trovata: le due carte si alzano, si corrono incontro, si danno una spallata e vanno dal loro padrone
  const [incontro, setIncontro] = useState<{ a: number; b: number; k: 1 | 2 } | null>(null)
  useEffect(() => {
    const L = s.last
    setIncontro(null)
    if (!L?.match || s.open !== null || !conMomenti()) return
    const mezzo = meta(L.a, L.b)
    momento({ ms: 1500 })
    const t = [
      window.setTimeout(() => (setIncontro({ a: L.a, b: L.b, k: 1 }), sfx('whoosh', 0.6)), 380 * f),
      window.setTimeout(() => setIncontro({ a: L.a, b: L.b, k: 2 }), 800 * f),
      window.setTimeout(() => {
        sfx('match')
        shake(0.22)
        scintille([mezzo[0], mezzo[1], mezzo[2]], '#ffc765', 26, 1)
      }, 960 * f),
      window.setTimeout(() => (setIncontro(null), sfx('take')), 1330 * f),
    ]
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])
  const segnate = new Set([...moved, ...(spy ? [spy.i] : []), ...(pick?.t === 'swap' && pick.a !== null ? [pick.a] : [])])
  /** la coppia appena trovata, finché non è arrivata al suo mazzetto */
  const L = s.last?.match && s.open === null ? s.last : null
  const [giunta, setGiunta] = useState(-1)
  const arrivata = giunta === s.moveCount
  useEffect(() => {
    if (!L) return
    const t = setTimeout(() => setGiunta(s.moveCount), (conMomenti() ? 1330 : 700) * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])
  const carte: CartaSpec[] = s.cards.map((card, i) => {
    const owner = s.taken[i]
    const su = owner !== null || i === s.open || i === s.open2 || peek.includes(i) || (!!spy?.mine && spy.i === i)
    const p = posto(i)
    // appena trovata resta girata un attimo, poi va incontro all'altra
    const nuova = !!L && (L.a === i || L.b === i)
    const lato = L ? (posto(L.a)[0] <= posto(L.b)[0] ? 1 : -1) * (L.a === i ? -1 : 1) : 1
    if (owner !== null && !(nuova && !arrivata)) {
      const k = inPila.get(i)!, [mx, , mz] = mazzetto(owner)
      return { id: `${cfg.seed}-${i}`, faccia: card, su: true, p: [mx, pila(k), mz], rot: 90 + ((i * 17) % 13) - 6, s: 0.72, attesa: nuova && lato > 0 ? 60 : 0, etichetta: `Carta ${i + 1}, presa` }
    }
    if (nuova && incontro) {
      const [cx, cy, cz] = meta(L!.a, L!.b), d = incontro.k === 1 ? 1.05 : 0.5
      return { id: `${cfg.seed}-${i}`, faccia: card, su: true, p: [cx + lato * S2 * d, cy, cz], rot: lato * (incontro.k === 1 ? 13 : -7), s: S2, luce: '#ffc765', etichetta: `Carta ${i + 1}` }
    }
    return {
      id: `${cfg.seed}-${i}`,
      faccia: su ? card : undefined,
      su,
      p: [p[0], su && owner === null ? 0.25 : p[1], p[2]],
      rot: ((i * 7) % 5) - 2,
      s: cols.s * (owner !== null ? 0.9 : 1),
      da: [0, 3, -palco.d / 2 - 2],
      attesa: s.moveCount === 0 ? i * 22 : 0,
      spenta: owner !== null && !(s.last?.match && (s.last.a === i || s.last.b === i)),
      luce: segnate.has(i) ? ORO : peek.includes(i) ? tinta('suo') : owner !== null ? tintaPosto(owner) : i === s.open || i === s.open2 ? tinta('mio') : null,
      onTap: canPlay && covered(s, i) ? () => flip(i) : undefined,
      etichetta: `Carta ${i + 1}`,
    }
  })
  const punti = (p: number) => <b className="ml-1.5 font-display text-base tabular" style={{ color: tintaPosto(p) }}>{s.scores[p]}</b>

  return (
    <Partita
      game="memory"
      targheALato={!palco.alto}
      senzaStemma
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? m.result.winners : null}
      mosse={m.history}
      mano={barra}
      info={(p) => <>coppie{punti(p)}{s.powers && <span className="ml-1 text-oro">⚡{s.energy![p]}</span>}</>}
      me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={<>coppie{punti(viewer)}</>} />}
      barra={<span className="chip"><span className="text-muted">Rimaste</span> <b className="tabular">{pairs - s.scores.reduce((a, b) => a + b, 0)}</b></span>}
    >
      <Carte carte={carte} />
      {s.lock && s.taken[s.lock.i] === null && (
        <Ancora at={posto(s.lock.i)} className="pointer-events-none"><span className={clsx('block rounded-full bg-oro p-1.5 text-fondo-950', !isLocked(s, s.lock.i) && 'opacity-60')}><Lock size={16} /></span></Ancora>
      )}
      <Stamp text={stamp?.text ?? ''} show={!!stamp} color={stamp?.color ?? 'gold'} />
      <TurnBanner show={m.canAct && !m.over && s.moveCount < 2} />
      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-2 pb-2">
        {pick && <p className="consiglio text-oro">{pick.t === 'peek' ? 'Tocca la carta da guardare' : pick.t === 'lock' ? 'Tocca la carta da bloccare' : pick.a === null ? 'Tocca la prima carta da scambiare' : 'Tocca la seconda carta'}</p>}
        {!pick && m.canAct && typeof s.open2 === 'number' && <p className="consiglio text-oro">Gira la terza carta!</p>}
        {!pick && !m.over && !s.powers && <p className="consiglio text-muted">{m.canAct ? 'Tocca a te: gira due carte' : (m.current === viewer && !cfg.spectator && cfg.mode !== 'local' ? 'Tocca a te…' : `Tocca a ${cfg.seats[m.current].name}…`)}</p>}
        {s.powers && (
          <PowerBar
            powers={[
              { id: 'peek' as const, name: 'Lampo', text: 'guardi una carta', icon: <Eye size={18} />, cost: MEMORY_COST.peek },
              { id: 'bis' as const, name: 'Bis', text: s.bis && m.current === viewer ? 'pronto!' : 'se sbagli rigiochi', icon: <RotateCw size={18} />, cost: MEMORY_COST.bis, off: !!s.bis },
              { id: 'swap' as const, name: 'Mescola', text: 'scambi due carte', icon: <Shuffle size={18} />, cost: MEMORY_COST.swap, off: s.open !== null || s.taken.filter((t) => t === null).length < 2 },
              { id: 'lock' as const, name: 'Lucchetto', text: 'blocchi una carta', icon: <Lock size={18} />, cost: MEMORY_COST.lock, off: !!s.lock },
              { id: 'third' as const, name: 'Terza carta', text: s.third && m.current === viewer ? 'pronta!' : 'se sbagli ne giri 3', icon: <Layers size={18} />, cost: MEMORY_COST.third, off: !!s.third },
            ].filter((p) => hasPower('memory', s, viewer, p.id)).map((p) => ({ ...p, left: powerLeft('memory', s, viewer, p.id) }))}
            energy={s.energy![viewer]}
            max={MEMORY_MAX_ENERGY}
            active={pick?.t ?? null}
            disabled={!canPlay}
            onPick={(t) => {
              if (t === 'bis' || t === 'third') return void m.submit({ t })
              setPick(pick?.t === t ? null : t === 'swap' ? { t, a: null } : { t })
            }}
            className="max-w-[520px]"
          />
        )}
      </div>
      <EndModal open={m.over} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} delay={900} />
    </Partita>
  )
}
