import { ORO, tinta } from '../core/tinta'
import { conMomenti, inPausa, useGesti } from './pausa'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Crown, FastForward, Repeat, Shield, Snowflake, Undo2 } from 'lucide-react'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { damaCost, DAMA_MAX_ENERGY, isDark, puoPatta, rc, retreatTo, type DamaAnyMove, type DamaMove, type DamaPower, type DamaState } from '../games/dama/engine'
import { cheer, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, teamNames, useHandoff } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import { passati, useAttimo } from '../online/attimo'
import { replayClock, serverNow } from '../online/clock'
import { useFacts, useMatch } from './useMatch'
import { shake } from './shake'
import { Ancora } from '../tre/ancore'
import { useTappeto } from '../tre/bisca'
import { onda, scintille } from '../tre/effetti'
import { Partita, TastiNascosti, usePalco } from '../tre/palco'
import { PEZZI } from '../core/pezzi'
import { Disco, type TipoDisco } from '../tre/pezzi'
import { catena, SALTO } from '../tre/momenti/tavolo'
import { basso, riquadro, useVista, type V3 } from '../tre/scena'
import { PowerBar } from './PowerBar'
import { hasPower } from '../core/picks'
import { Button } from '../ui/Button'
import { Legno, Ottone } from '../tre/legno'

interface Piece {
  id: number
  sq: number
  v: number
}

/** Tiene un id stabile per ogni pezzo, così le animazioni seguono la pedina giusta. */
function usePieces(s: DamaState) {
  const [pieces, setPieces] = useState<Piece[]>(() => fromBoard(s.board))
  const seen = useRef(s.moveCount)
  useEffect(() => {
    if (s.moveCount === 0) {
      setPieces(fromBoard(s.board))
      seen.current = 0
      return
    }
    // scambio (Sala dei poteri): due pezzi si scambiano di casa
    if (s.moveCount !== seen.current && !s.lastMove && s.lastPower?.t === 'swap') {
      seen.current = s.moveCount
      const [a, b] = s.lastPower.cells
      setPieces((ps) => ps.map((p) => (p.sq === a ? { ...p, sq: b } : p.sq === b ? { ...p, sq: a } : p)))
      return
    }
    if (s.moveCount === seen.current || !s.lastMove) return
    seen.current = s.moveCount
    const m = s.lastMove
    const from = m.path[0]
    const to = m.path[m.path.length - 1]
    setPieces((ps) => ps.filter((p) => !m.captures.includes(p.sq)).map((p) => (p.sq === from ? { ...p, sq: to, v: s.board[to] } : p)))
  }, [s.moveCount, s.lastMove, s.board])
  return pieces
}

/** la corona cade dall'alto sulla pedina appena promossa */
function CrownDrop() {
  return (
    <div className="relative flex h-14 w-14 items-center justify-center">
      <motion.div initial={{ y: -120, opacity: 0, rotate: -25, scale: 1.6 }} animate={{ y: [-120, -14, -22, -14], opacity: [0, 1, 1, 0], rotate: 0, scale: 1 }} transition={{ duration: 1.2, times: [0, 0.45, 0.6, 1] }}>
        <Crown className="h-8 w-8 sm:h-10 sm:w-10" style={{ color: ORO, fill: 'color-mix(in srgb, var(--oro) 53%, transparent)', filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / .55))' }} />
      </motion.div>
      <motion.span className="absolute inset-0 rounded-full border-4 border-oro" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [0.6, 1.5], opacity: [0, 1, 0] }} transition={{ delay: 0.5, duration: 0.6 }} />
      {/* (F) lampo quando la corona tocca la pedina, con raggi dorati */}
      <motion.span className="absolute -inset-[60%] rounded-full" style={{ background: 'radial-gradient(circle, #fffbe6 0%, color-mix(in srgb, var(--oro) 67%, transparent) 30%, transparent 65%)' }} initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: [0, 1, 0], scale: [0.3, 1.2, 1.5] }} transition={{ delay: 0.52, duration: 0.55 }} />
      {Array.from({ length: 8 }, (_, i) => (
        <motion.span key={i} className="absolute left-1/2 top-1/2 h-[3px] w-[70%] origin-left rounded-full bg-gradient-to-r from-oro to-transparent" style={{ rotate: `${i * 45}deg` }} initial={{ scaleX: 0, opacity: 0 }} animate={{ scaleX: [0, 1.4], opacity: [0, 1, 0] }} transition={{ delay: 0.55, duration: 0.6 }} />
      ))}
    </div>
  )
}

const fromBoard = (b: number[]) => b.flatMap((v, sq) => (v ? [{ id: sq, sq, v }] : []))

/** da due pezzi in su è una catena: salti più lenti, uno per uno */
const passoDi = (mangiate: number) => (mangiate >= 2 && conMomenti() ? SALTO : 300)

export default function DamaView({ cfg, remoteMoves, remoteTimes, startedAt, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  // orologio: minuti a testa, chi arriva a zero perde
  const clockMs = Number(cfg.opts?.clock ?? 0) * 60_000
  const online = cfg.mode === 'online'
  const [left, setLeft] = useState([clockMs, clockMs])
  const [flag, setFlag] = useState<number | null>(null)

  // online: il tempo si calcola dalle ore del server delle mosse, così è uguale su tutti i telefoni.
  // Una mossa arrivata dopo lo scadere non conta: chi era di turno ha perso per tempo.
  const timed = online && clockMs > 0 && startedAt !== undefined
  const fermi = useAttimo((x) => x.fermi)
  const onlineClock = useMemo(() => {
    if (!timed || !remoteMoves) return null
    return replayClock(remoteTimes ?? [], remoteMoves.length, startedAt!, clockMs, Number(cfg.opts?.first ?? 0) % 2, fermi)
  }, [timed, remoteMoves, remoteTimes, startedAt, clockMs, cfg.opts?.first, fermi])
  const movesForMatch = onlineClock ? remoteMoves!.slice(0, onlineClock.valid) : remoteMoves

  const m = useMatch<DamaState, DamaAnyMove>(cfg, movesForMatch, flag !== null)
  const s = m.state
  const nomi = PEZZI
  const pieces = usePieces(s)
  // pedine mangiate da ciascuno: 12 meno quelle dell'avversario ancora in gioco
  const alive = [s.board.filter((v) => v > 0).length, s.board.filter((v) => v < 0).length]
  const captured = [12 - alive[1], 12 - alive[0]]

  useEffect(() => {
    setLeft([clockMs, clockMs])
    setFlag(null)
  }, [cfg.seed, clockMs])
  const currentRef = useRef(m.current)
  currentRef.current = m.current
  // offline: si scala il tempo di chi è di turno
  useEffect(() => {
    if (!clockMs || m.over || timed) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const dt = now - last
      last = now
      if (inPausa()) return
      setLeft((l) => {
        const p = currentRef.current
        const next = l.slice()
        next[p] = Math.max(0, next[p] - dt)
        if (next[p] === 0) setFlag(p)
        return next
      })
    }, 200)
    return () => clearInterval(id)
  }, [clockMs, m.over, timed])
  // online: tempo residuo = tempo totale − tempo usato − (adesso − ultima mossa) per chi è di turno
  useEffect(() => {
    if (!onlineClock) return
    if (onlineClock.flagged !== null) {
      setFlag(onlineClock.flagged)
      return
    }
    if (m.over) return
    const tick = () => {
      const run = passati(onlineClock.last, serverNow(), fermi)
      const next = [clockMs - onlineClock.used[0], clockMs - onlineClock.used[1]]
      next[onlineClock.turn] = Math.max(0, next[onlineClock.turn] - run)
      setLeft(next)
      if (next[onlineClock.turn] === 0) setFlag(onlineClock.turn)
    }
    tick()
    const id = setInterval(tick, 200)
    return () => clearInterval(id)
  }, [onlineClock, clockMs, m.over, fermi])
  // ultimi 10 secondi: tic-tac
  const secs = Math.ceil(left[m.current] / 1000)
  useEffect(() => {
    if (clockMs && !m.over && secs <= 10 && secs > 0) sfx(secs <= 5 ? 'tickUrgent' : 'tick')
  }, [secs, clockMs, m.over])

  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : 0) : (cfg.mySeat ?? 0)
  const handoff = useHandoff(cfg.mode, null) // a dama le informazioni sono tutte pubbliche: niente copertura
  const flip = cfg.mode !== 'local' && viewer === 1
  const canPlay = m.canAct && !handoff.needCover

  // resa e patta: si chiedono dalla pausa, e partono appena tocca a me
  const [voglio, setVoglio] = useState<'resa' | 'patta' | null>(null)
  const io = (cfg.mode === 'local' ? m.current : viewer) as 0 | 1
  const pattaOra = !m.over && puoPatta(s, io)
  const gesti = !m.over && !cfg.spectator && cfg.mode !== 'replay' && !cfg.opts?.daily && !cfg.opts?.batti && !cfg.opts?.guida && !voglio
  useEffect(() => setVoglio(null), [cfg.seed, m.over])
  useEffect(() => {
    if (!gesti) return
    const nota = cfg.mode === 'local' || m.current === viewer ? undefined : 'Vale appena tocca a te'
    useGesti.setState({ gesti: [
      ...(pattaOra ? [{ id: 'patta', testo: 'Proponi la patta', nota, run: () => setVoglio('patta') }] : []),
      { id: 'resa', testo: 'Mi arrendo', nota, sicuro: 'La partita finisce qui e vince l’altro.', run: () => setVoglio('resa') },
    ] })
    return () => useGesti.setState({ gesti: [] })
  }, [gesti, pattaOra, cfg.mode, m.current, viewer])
  useEffect(() => {
    if (!voglio || !canPlay) return
    if (voglio === 'resa' ? m.submit({ t: 'resa' }) : s.offerta || !puoPatta(s, io) || m.submit({ t: 'patta' })) setVoglio(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voglio, canPlay, s])

  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => setSel(null), [s.moveCount])
  const legal = useMemo(() => (canPlay ? m.engine.legalMoves(s).filter((x): x is DamaMove => 'path' in x) : []), [canPlay, m.engine, s])
  // poteri
  const [power, setPower] = useState<DamaPower | null>(null)
  const [swapA, setSwapA] = useState<number | null>(null)
  useEffect(() => {
    setPower(null)
    setSwapA(null)
  }, [s.moveCount, canPlay])
  // la barra resta la mia anche nel turno dell'avversario
  const bar = cfg.mode === 'local' ? m.current : viewer
  const mySign = m.current === 0 ? 1 : -1
  const armored = new Map((s.armor ?? []).map((a) => [a.sq, a]))
  const movable = new Set(legal.map((x) => x.path[0]))
  const targets = power === 'retreat' ? (swapA === null ? [] : retreatTo(s, swapA).map((to) => ({ path: [swapA, to], captures: [] as number[] }))) : sel !== null ? legal.filter((x) => x.path[0] === sel) : []
  const mustCapture = legal.length > 0 && legal[0].captures.length > 0

  const clickSquare = (sq: number) => {
    if (!canPlay) return
    if (power === 'armor') {
      if (s.board[sq] * mySign > 0) {
        m.submit({ t: 'armor', sq })
        setPower(null)
      }
      return
    }
    if (power === 'freeze') {
      if (s.board[sq] * mySign < 0) {
        m.submit({ t: 'freeze', sq })
        setPower(null)
      }
      return
    }
    if (power === 'retreat') {
      if (swapA !== null && retreatTo(s, swapA).includes(sq)) {
        m.submit({ t: 'retreat', from: swapA, to: sq })
        setPower(null)
        setSwapA(null)
      } else if (retreatTo(s, sq).length) setSwapA(swapA === sq ? null : sq)
      return
    }
    if (power === 'swap') {
      if (s.board[sq] * mySign <= 0) return
      if (swapA === null || swapA === sq) return setSwapA(swapA === sq ? null : sq)
      if (s.board[swapA] === s.board[sq]) return setSwapA(sq)
      m.submit({ t: 'swap', a: swapA, b: sq })
      setPower(null)
      setSwapA(null)
      return
    }
    if (movable.has(sq)) {
      sfx('click')
      setSel(sel === sq ? null : sq)
      return
    }
    const mv = targets.find((x) => x.path[x.path.length - 1] === sq)
    if (mv) m.submit(mv)
  }

  // effetti
  const casaRef = useRef<(sq: number) => V3>(() => [0, 0, 0])
  const pilaRef = useRef<(p: number, i: number) => { at: V3; s: number }>(() => ({ at: [0, 0, 0], s: 1 }))
  /** pedine appena mangiate che stanno ancora volando verso il mucchio */
  const [inVolo, setInVolo] = useState<{ p: number; n: number } | null>(null)
  const [stamp, setStamp] = useState<string | null>(null)
  const [crownDrop, setCrownDrop] = useState<{ key: number; sq: number } | null>(null)
  useEffect(() => {
    if (!s.lastMove || !s.moveCount) return
    const mv = s.lastMove
    const f = speedFactor()
    const timers: number[] = []
    const moverWhite = s.board[mv.path[mv.path.length - 1]] > 0 // il pezzo che si è mosso
    const moverSeat = moverWhite ? 0 : 1
    const passo = passoDi(mv.captures.length)
    const lunga = passo === SALTO
    let via: (() => void) | null = null
    if (lunga) {
      const prima = captured[moverSeat] - mv.captures.length
      setInVolo({ p: moverSeat, n: mv.captures.length })
      via = catena(
        mv.path.map(casaRef.current),
        mv.captures.map(casaRef.current),
        mv.captures.map((sq) => (Math.abs(pieces.find((x) => x.sq === sq)?.v ?? 1) === 2 ? 'dama-' : '') + (moverWhite ? 'magenta' : 'ciano') as TipoDisco),
        (i) => pilaRef.current(moverSeat, prima + i),
        () => setInVolo(null),
      )
    } else mv.path.slice(1).forEach((_, i) => timers.push(window.setTimeout(() => sfx(mv.captures.length ? 'eat' : 'hop'), i * passo * f + 200 * f)))
    // ogni pezzo mangiato esplode quando la pedina ci passa sopra
    mv.captures.forEach((sq, i) =>
      timers.push(
        window.setTimeout(() => {
          const p = casaRef.current(sq)
          scintille([p[0], p[1] + 0.3, p[2]], moverWhite ? tinta('suo') : tinta('mio'), 16, 1)
          if (lunga) return
          onda([p[0], p[1] + 0.05, p[2]], ORO, 1.3)
          shake(0.16)
        }, (i + 0.5) * passo * f),
      ),
    )
    if (mv.captures.length >= 2) cheer(cfg.seats[moverSeat])
    if (mv.captures.length >= 3 && !lunga) timers.push(window.setTimeout(() => clutch(`PRESA MULTIPLA ×${mv.captures.length}`, moverSeat === viewer ? 'cyan' : 'pink', riquadro(mv.path.map(casaRef.current), 1.1)), 150))
    else if (m.over && mv.captures.length) timers.push(window.setTimeout(() => clutch('ULTIMA PEDINA!', moverSeat === viewer ? 'gold' : 'pink', riquadro(mv.path.map(casaRef.current), 1.3)), 150))
    if (mv.captures.length === 2 && !lunga) {
      timers.push(window.setTimeout(() => {
        setStamp(`COMBO ×${mv.captures.length}`)
        vibrate([30, 30, 60])
      }, mv.path.length * 300 * f))
    }
    const end = mv.path[mv.path.length - 1]
    const promoted = Math.abs(s.board[end]) === 2 && rc(end)[0] === (moverWhite ? 0 : 7) && !wasKing.current.has(mv.path[0])
    if (promoted) {
      timers.push(window.setTimeout(() => {
        sfx('king')
        setCrownDrop({ key: Math.random(), sq: end })
        cheer(cfg.seats[moverSeat])
      }, (mv.path.length - 1) * passo * f + 100))
      timers.push(window.setTimeout(() => setCrownDrop(null), (mv.path.length - 1) * passo * f + 1400))
    }
    timers.push(window.setTimeout(() => setStamp(null), (mv.path.length * 300 + 1200) * f))
    return () => {
      timers.forEach(clearTimeout)
      via?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])
  // la risposta alla patta
  const noti = (s.rifiuti?.[0] ?? -99) + (s.rifiuti?.[1] ?? -99)
  const primaNo = useRef(noti)
  useEffect(() => {
    if (noti === primaNo.current) return
    primaNo.current = noti
    if (noti < -190) return
    sfx('stamp')
    setStamp('SI GIOCA!')
    const t = setTimeout(() => setStamp(null), 1100 * speedFactor())
    return () => clearTimeout(t)
  }, [noti])
  // poteri: timbro e suono
  useEffect(() => {
    const lp = s.lastPower
    if (!lp) return
    sfx(lp.t === 'swap' || lp.t === 'retreat' ? 'whoosh' : 'power')
    setStamp({ armor: 'CORAZZA!', swap: 'SCAMBIO!', double: 'DOPPIO PASSO!', freeze: 'GELO!', retreat: 'RITIRATA!' }[lp.t])
    const t = setTimeout(() => setStamp(null), 1100 * speedFactor())
    return () => clearTimeout(t)
  }, [s.lastPower?.n])
  // ricorda quali case avevano già una dama (per riconoscere la promozione)
  const wasKing = useRef(new Set<number>())
  useEffect(() => {
    wasKing.current = new Set(s.board.flatMap((v, i) => (Math.abs(v) === 2 ? [i] : [])))
  })

  const white = s.board.filter((v) => v > 0).length
  const black = s.board.filter((v) => v < 0).length
  const names = teamNames(cfg.seats, viewer)
  const facts = useFacts(cfg, m.history, viewer)
  const result = flag !== null ? { teamScores: [white, black], winners: [1 - flag] } : m.result
  const endInfo = useMemo(() => {
    if (!result) return null
    return {
      result,
      viewerTeam: viewer,
      teamNames: names.map((nm, i) => `${nm} (${nomi.nomi[i]})`),
      details: <p className="text-center text-muted">{flag !== null ? 'Tempo scaduto!' : s.chiusa ? ('resa' in s.chiusa ? s.chiusa.resa === viewer && cfg.mode !== 'local' ? 'Partita chiusa con la tua resa' : `${cfg.seats[s.chiusa.resa].name} si arrende` : 'Patta d’accordo') : result.winners.length ? 'Pezzi rimasti sulla damiera' : 'Patta: 40 mosse a testa senza prese'}</p>,
      summary: {
        game: 'dama' as const,
        powers: !!s.powers,
        powersUsed: s.used?.[viewer] ?? 0,
        flags: s.powers && result.winners[0] === viewer && s.lastPower?.by === viewer && s.lastPower.at >= s.moveCount - 2 ? ['potere-finale'] : [],
        vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined,
        online: cfg.mode === 'online',
      },
      live: () => {
        const x = facts()
        return { kingsMade: x.kingsMade, bestCapture: x.bestCapture, persi: captured[1 - viewer] }
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result, flag])
  useEffect(() => {
    if (result) onOver?.(result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result, flag])

  const lastPath = s.lastMove?.path ?? []
  const powerHint = power === 'armor' ? 'Tocca il pezzo da corazzare' : power === 'swap' ? (swapA === null ? 'Tocca il primo pezzo' : 'Tocca il secondo (diverso)') : power === 'freeze' ? 'Tocca il pezzo da gelare' : power === 'retreat' ? (swapA === null ? 'Tocca la pedina' : 'Tocca la casa dietro') : canPlay && s.frozen?.owner === m.current ? 'Un tuo pezzo è gelato' : s.double?.stage === 'second' && s.double.by === m.current ? 'Doppio passo: muovi ancora!' : null

  /* ---------------- tavolo in 3D ---------------- */
  const corto = useVista((v) => basso(v.w, v.h))
  const barraH = s.powers && !corto ? 138 : 56
  const palco = usePalco(2, viewer, { mano: barraH, gradi: [37, 48], largo: [13, 9.6], alto: [9.2, 10.2], punti: (alto, w) => (alto ? [[w / 2 + 0.1, 0, 5.2], [-w / 2 - 0.1, 0, 5.2], [0, 3.2, -6.2]] : [[5.4, 0, 5.3], [-5.4, 0, 5.3], [0, 3.4, -5.8]]) })
  const casa = (sq: number): V3 => {
    const [r, c] = rc(flip ? 63 - sq : sq)
    return [c - 3.5, ALT, r - 3.5]
  }
  casaRef.current = casa
  /** il mucchio delle mangiate, accanto alla damiera */
  const pila = (p: number, i: number) => ({
    at: [(p === viewer ? 1 : -1) * (palco.alto ? 3.2 - Math.floor(i / 4) * 0.7 : 5.2), (i % (palco.alto ? 4 : 6)) * 0.21, (p === viewer ? 1 : -1) * (palco.alto ? 4.62 : 3.2 - Math.floor(i / 6) * 1)] as V3,
    s: palco.alto ? 0.66 : 0.95,
  })
  pilaRef.current = pila
  const case_ = Array.from({ length: 64 }, (_, sq) => sq)
  const arrivi = new Set(targets.map((x) => x.path[x.path.length - 1]))
  const attivo = (p: Piece) => (movable.has(p.sq) && !power) || (canPlay && (power === 'armor' || power === 'swap' ? p.v * mySign > 0 : power === 'freeze' ? p.v * mySign < 0 : power === 'retreat' && retreatTo(s, p.sq).length > 0))
  const suggerimento = canPlay ? (powerHint ?? (mustCapture ? 'Presa obbligatoria!' : 'Tocca a te: scegli una pedina')) : null
  const info = (p: number) => (
    <span className="flex items-center justify-center gap-1.5">
      <i className="h-2.5 w-2.5 rounded-full" style={{ background: nomi.colori[p] }} />
      {nomi.nomi[p].toLowerCase()}{captured[p] > 0 && <b className="text-text">+{captured[p]}</b>}
      {clockMs > 0 && <Clock ms={left[p]} total={clockMs} active={m.current === p && !m.over} color={p ? 'pink' : 'cyan'} />}
    </span>
  )

  return (
    <Partita
      game="dama"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && result ? result.winners : null}
      mosse={m.history}
      mano={barraH}
      targheALato
      info={info}
      me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={info(viewer)} />}
      barra={
        <>
          <ScoreChip label={nomi.nomi[0]} value={white} />
          <ScoreChip label={nomi.nomi[1]} value={black} color="pink" />
        </>
      }
      scena={
        <>
          <Damiera />
          {case_.filter((sq) => isDark(sq)).map((sq) => {
            const p = casa(sq)
            const meta = arrivi.has(sq)
            return (
              <group key={sq} position={p}>
                {(meta || lastPath.includes(sq)) && (
                  <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
                    <planeGeometry args={[0.98, 0.98]} />
                    <meshBasicMaterial color={meta ? tinta('mio') : tinta('terzo')} transparent opacity={meta ? 0.3 : 0.28} depthWrite={false} />
                  </mesh>
                )}
                {meta && <Meta />}
                <mesh rotation-x={-Math.PI / 2} position-y={0.02} onClick={() => clickSquare(sq)}>
                  <planeGeometry args={[1, 1]} />
                  <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                </mesh>
              </group>
            )
          })}
          {pieces.map((p) => {
            const mossa = !!s.lastMove && p.sq === lastPath[lastPath.length - 1] && lastPath.length > 1
            return (
              <Pedina key={p.id} percorso={mossa ? lastPath.map(casa) : [casa(p.sq)]} k={`${s.moveCount}`} passo={passoDi(s.lastMove?.captures.length ?? 0)} mangia={!!s.lastMove?.captures.length} scelta={sel === p.sq || swapA === p.sq} viva={attivo(p) && (mustCapture || !!power)} onClick={() => clickSquare(p.sq)}>
                <Disco tipo={Math.abs(p.v) === 2 ? (p.v > 0 ? 'dama-ciano' : 'dama-magenta') : p.v > 0 ? 'ciano' : 'magenta'} r={0.43} h={0.2} luce={sel === p.sq || swapA === p.sq ? ORO : attivo(p) && canPlay ? (p.v > 0 ? tinta('mio') : tinta('suo')) : null} />
                {Math.abs(p.v) === 2 && <group position-y={0.2}><Disco tipo={p.v > 0 ? 'dama-ciano' : 'dama-magenta'} r={0.43} h={0.2} /></group>}
                {s.frozen?.sq === p.sq && (
                  <mesh position-y={0.25}>
                    <icosahedronGeometry args={[0.52, 0]} />
                    <meshStandardMaterial color="#ffe6b8" transparent opacity={0.42} roughness={0.1} metalness={0.1} emissive="#ffd98a" emissiveIntensity={0.35} />
                  </mesh>
                )}
                {armored.has(p.sq) && (
                  <mesh position-y={0.12} rotation-x={Math.PI / 2}>
                    <torusGeometry args={[0.47, 0.06, 8, 32]} />
                    <meshBasicMaterial color={ORO} toneMapped={false} />
                  </mesh>
                )}
              </Pedina>
            )
          })}
          {/* pedine mangiate, impilate ai lati */}
          {[0, 1].flatMap((p) => Array.from({ length: Math.min(12, captured[p] - (inVolo?.p === p ? inVolo.n : 0)) }, (_, i) => (
            <group key={`${p}-${i}`} position={pila(p, i).at} scale={pila(p, i).s}>
              <Disco tipo={p === 0 ? 'magenta' : 'ciano'} r={0.42} h={0.2} />
            </group>
          )))}
        </>
      }
    >
      <TastiNascosti mosse={!canPlay ? [] : [...pieces.filter(attivo).map((p) => ({ id: `p${p.sq}`, testo: `Pedina ${p.sq}`, at: casa(p.sq), fai: () => clickSquare(p.sq) })), ...[...arrivi].map((sq) => ({ id: `c${sq}`, testo: `Muovi alla casa ${sq}`, at: casa(sq), fai: () => clickSquare(sq) }))]} />
      {(s.armor ?? []).map((x) => <Ancora key={x.sq} at={[casa(x.sq)[0] + 0.35, 0.6, casa(x.sq)[2] - 0.3]} className="pointer-events-none"><span className="flex items-center rounded-full bg-oro px-1.5 text-xs font-bold text-fondo-950"><Shield size={11} /> {x.left}</span></Ancora>)}
      {crownDrop && <Ancora key={crownDrop.key} at={casa(crownDrop.sq)} className="pointer-events-none z-30"><CrownDrop /></Ancora>}
      <Stamp show={!!stamp} text={stamp ?? ''} color="blue" />
      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-2 pb-2">
        {s.offerta && !m.over && canPlay && (
          <div className="pannello pannello-acceso flex flex-col items-center gap-2 rounded-2xl px-4 py-3" role="alertdialog" aria-label="Proposta di patta">
            <p className="text-sm"><b>{cfg.seats[s.turn].name}</b> propone la patta</p>
            <div className="flex gap-2">
              <Button size="sm" variant="danger" style={{ background: '#2f7d4a', boxShadow: '0 4px 0 #17452a' }} onClick={() => m.submit({ t: 'no' })}>Si gioca</Button>
              <Button size="sm" variant="danger" style={{ background: '#1f6d80', boxShadow: '0 4px 0 #0f3d49' }} onClick={() => m.submit({ t: 'si' })}>Va bene, patta</Button>
            </div>
          </div>
        )}
        {!m.over && !(s.offerta && canPlay) && <p className={clsx('consiglio', suggerimento ? 'text-mio' : 'text-muted')}>{suggerimento ?? (m.current === viewer && !cfg.spectator && cfg.mode !== 'local' ? 'Tocca a te…' : `Tocca a ${cfg.seats[m.current].name}…`)}</p>}
        {s.powers && (
          <PowerBar
            powers={[
              { id: 'armor' as const, name: 'Corazza', text: 'immangiabile 2 turni', icon: <Shield size={18} />, cost: damaCost(s).armor, off: (s.armor ?? []).some((a) => a.owner === bar) },
              { id: 'swap' as const, name: 'Scambio', text: 'due tuoi pezzi', icon: <Repeat size={18} />, cost: damaCost(s).swap },
              { id: 'double' as const, name: 'Doppio passo', text: 'muovi due volte', icon: <FastForward size={18} />, cost: damaCost(s).double, off: !!s.double },
              { id: 'freeze' as const, name: 'Gelo', text: 'un suo pezzo fermo', icon: <Snowflake size={18} />, cost: damaCost(s).freeze, off: !!s.frozen },
              { id: 'retreat' as const, name: 'Ritirata', text: 'pedina indietro', icon: <Undo2 size={18} />, cost: damaCost(s).retreat },
            ].filter((p) => hasPower('dama', s, bar, p.id))}
            energy={s.energy?.[bar] ?? 0}
            max={DAMA_MAX_ENERGY}
            active={power}
            disabled={!canPlay || !!s.offerta || s.double?.stage === 'second'}
            onPick={(p) => {
              if (p === 'double') return m.submit({ t: 'double' })
              setSel(null)
              setSwapA(null)
              setPower(power === p ? null : p)
            }}
            enemyEnergy={cfg.mode === 'local' ? undefined : (s.energy?.[1 - viewer] ?? 0)}
            className="max-w-[560px]"
          />
        )}
      </div>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={1200} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}

/** altezza del piano della damiera */
const ALT = 0.24
const CASE = (() => {
  const chiare: number[] = [], scure: number[] = []
  for (let i = 0; i < 64; i++) (isDark(i) ? scure : chiare).push(i)
  return { chiare, scure }
})()
function Damiera() {
  const tp = useTappeto()
  const metti = (l: number[]) => (im: THREE.InstancedMesh | null) => {
    if (!im) return
    const o = new THREE.Object3D()
    l.forEach((sq, i) => {
      const [r, c] = rc(sq)
      o.position.set(c - 3.5, ALT / 2, r - 3.5)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.instanceMatrix.needsUpdate = true
  }
  return (
    <group>
      <mesh position-y={0.08} castShadow receiveShadow>
        <boxGeometry args={[8.7, 0.28, 8.7]} />
        <Legno color={tp.bordo} luce={1.1} />
      </mesh>
      {[[0, 4.2, 8.44, 0.06], [0, -4.2, 8.44, 0.06], [4.2, 0, 0.06, 8.44], [-4.2, 0, 0.06, 8.44]].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0.24, z]}>
          <boxGeometry args={[w, 0.05, d]} />
          <Ottone color={tp.filo} />
        </mesh>
      ))}
      <instancedMesh ref={metti(CASE.chiare)} args={[undefined, undefined, 32]} receiveShadow>
        <boxGeometry args={[0.985, ALT, 0.985]} />
        <Legno color="#a3825a" vena={0.35} misura={3} lucido={0.42} luce={0.7} />
      </instancedMesh>
      <instancedMesh ref={metti(CASE.scure)} args={[undefined, undefined, 32]} receiveShadow>
        <boxGeometry args={[0.985, ALT, 0.985]} />
        <Legno color="#43210f" vena={0.75} misura={3} asse="z" lucido={0.38} luce={0.7} />
      </instancedMesh>
    </group>
  )
}
/** segno dove può arrivare la pedina scelta */
function Meta() {
  const g = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => g.current?.scale.setScalar(0.9 + Math.sin(clock.elapsedTime * 5) * 0.14))
  return (
    <mesh ref={g} rotation-x={-Math.PI / 2} position-y={0.03}>
      <circleGeometry args={[0.2, 24]} />
      <meshBasicMaterial color={tinta('mio')} toneMapped={false} />
    </mesh>
  )
}
/** pedina che salta da una casa all'altra lungo il percorso */
function Pedina({ percorso, k, passo, mangia, scelta, viva, onClick, children }: { percorso: V3[]; k: string; /** ms per salto */ passo: number; mangia: boolean; scelta: boolean; viva: boolean; onClick: () => void; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const v = useRef({ t: 1, k, seme: Math.random() * 6 })
  const via = useRef(percorso)
  if (v.current.k !== k) {
    v.current.k = k
    v.current.t = percorso.length > 1 ? 0 : 1
  }
  via.current = percorso
  useFrame(({ clock }, dt) => {
    const o = g.current
    if (!o) return
    const p = via.current
    const fine = p[p.length - 1]
    const c = v.current
    const a = 1 - Math.exp(-dt * 13)
    if (c.t < 1 && p.length > 1) {
      const passi = p.length - 1
      c.t = Math.min(1, c.t + dt / (passi * (passo / 1000) * speedFactor()))
      const u = c.t * passi
      const i = Math.min(passi - 1, Math.floor(u))
      const e = u - i
      const m = e * e * (3 - 2 * e)
      o.position.set(p[i][0] + (p[i + 1][0] - p[i][0]) * m, p[i][1] + Math.sin(Math.PI * e) * (mangia ? 1.3 : 0.55), p[i][2] + (p[i + 1][2] - p[i][2]) * m)
      return
    }
    const su = scelta ? 0.4 + Math.sin(clock.elapsedTime * 5) * 0.05 : viva ? 0.07 + Math.sin(clock.elapsedTime * 5 + c.seme) * 0.07 : 0
    o.position.x += (fine[0] - o.position.x) * a
    o.position.z += (fine[2] - o.position.z) * a
    o.position.y += (fine[1] + su - o.position.y) * a
  })
  return (
    <group ref={g} position={percorso[0]} onClick={(e) => { e.stopPropagation(); onClick() }}>
      {children}
    </group>
  )
}

/** Orologio con anello che si svuota; sotto i 30 secondi lampeggia. */
function Clock({ ms, total, active, color }: { ms: number; total: number; active: boolean; color: 'cyan' | 'pink' }) {
  const s = Math.ceil(ms / 1000)
  const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const low = s <= 30
  const c = low ? '#e8452f' : color === 'cyan' ? tinta('mio') : tinta('suo')
  return (
    <motion.span className={clsx('tabular inline-flex items-center gap-1 rounded-full border-2 px-1.5 font-cifre text-[12px]', !active && 'opacity-60')} style={{ borderColor: c, color: c }} animate={active && low ? { scale: [1, 1.1, 1] } : { scale: 1 }} transition={active && low ? { repeat: Infinity, duration: 1 } : undefined}>
      <i className="h-1.5 w-7 overflow-hidden rounded-full bg-white/15"><i className="block h-full rounded-full" style={{ width: `${(ms / total) * 100}%`, background: c }} /></i>
      {text}
    </motion.span>
  )
}
