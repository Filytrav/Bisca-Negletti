import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Crown, FastForward, Repeat, Shield, Snowflake, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { damaCost, DAMA_MAX_ENERGY, isDark, isPower, rc, retreatTo, type DamaAnyMove, type DamaMove, type DamaPower, type DamaState } from '../games/dama/engine'
import { cheer, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, teamNames, TopBar, useHandoff } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import { replayClock, serverNow } from '../online/clock'
import { useFacts, useMatch } from './useMatch'
import { PowerBar } from './PowerBar'
import { hasPower } from '../core/picks'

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

/** percorso ad arco: tra una casa e l'altra la pedina si alza (più in alto se mangia) */
function arcFrames(path: (readonly [number, number])[], capture: boolean) {
  const left: string[] = []
  const top: string[] = []
  const scale: number[] = []
  const lift = capture ? 1.4 : 1.18
  path.forEach(([r, c], i) => {
    if (i > 0) {
      const [pr, pc] = path[i - 1]
      left.push(`${((pc + c) / 2) * 12.5}%`)
      top.push(`${((pr + r) / 2) * 12.5 - (capture ? 6 : 3)}%`)
      scale.push(lift)
    }
    left.push(`${c * 12.5}%`)
    top.push(`${r * 12.5}%`)
    scale.push(1)
  })
  return { left, top, scale }
}

/** scintille dove viene mangiato un pezzo */
function Sparks({ left, top, color }: { left: string; top: string; color: string }) {
  return (
    <div className="pointer-events-none absolute z-30" style={{ left, top, width: '12.5%', height: '12.5%' }}>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full"
            style={{ background: i % 3 ? color : '#ffd166', boxShadow: `0 0 8px ${color}` }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1.2 }}
            animate={{ x: Math.cos(a) * 34, y: Math.sin(a) * 34, opacity: 0, scale: 0.3 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        )
      })}
      <motion.span className="absolute inset-[15%] rounded-full" style={{ border: `3px solid ${color}` }} initial={{ scale: 0.4, opacity: 1 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.5 }} />
      {/* (E) la pedina mangiata va in pezzi: schegge luminose che volano, girano e cadono */}
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2 + 0.4
        return (
          <motion.span
            key={`s${i}`}
            className="absolute left-1/2 top-1/2"
            style={{ width: 0, height: 0, borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderBottom: `11px solid ${i % 2 ? color : '#e5f6ff'}`, filter: `drop-shadow(0 0 4px ${color})` }}
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
            animate={{ x: Math.cos(a) * 46, y: [0, Math.sin(a) * 40 - 12, Math.sin(a) * 40 + 26], rotate: 360 + i * 70, opacity: [1, 1, 0] }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
          />
        )
      })}
    </div>
  )
}

/** la corona cade dall'alto sulla pedina appena promossa */
function CrownDrop({ left, top }: { left: string; top: string }) {
  return (
    <div className="pointer-events-none absolute z-30 flex items-center justify-center" style={{ left, top, width: '12.5%', height: '12.5%' }}>
      <motion.div initial={{ y: -120, opacity: 0, rotate: -25, scale: 1.6 }} animate={{ y: [-120, -14, -22, -14], opacity: [0, 1, 1, 0], rotate: 0, scale: 1 }} transition={{ duration: 1.2, times: [0, 0.45, 0.6, 1] }}>
        <Crown className="h-8 w-8 sm:h-10 sm:w-10" style={{ color: '#ffd166', fill: '#ffd16688', filter: 'drop-shadow(0 0 8px #ffd166)' }} />
      </motion.div>
      <motion.span className="absolute inset-0 rounded-full border-4 border-neon-gold" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [0.6, 1.5], opacity: [0, 1, 0] }} transition={{ delay: 0.5, duration: 0.6 }} />
      {/* (F) lampo quando la corona tocca la pedina, con raggi dorati */}
      <motion.span className="absolute -inset-[60%] rounded-full" style={{ background: 'radial-gradient(circle, #fffbe6 0%, #ffd166aa 30%, transparent 65%)' }} initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: [0, 1, 0], scale: [0.3, 1.2, 1.5] }} transition={{ delay: 0.52, duration: 0.55 }} />
      {Array.from({ length: 8 }, (_, i) => (
        <motion.span key={i} className="absolute left-1/2 top-1/2 h-[3px] w-[70%] origin-left rounded-full bg-gradient-to-r from-neon-gold to-transparent" style={{ rotate: `${i * 45}deg` }} initial={{ scaleX: 0, opacity: 0 }} animate={{ scaleX: [0, 1.4], opacity: [0, 1, 0] }} transition={{ delay: 0.55, duration: 0.6 }} />
      ))}
    </div>
  )
}

const fromBoard = (b: number[]) => b.flatMap((v, sq) => (v ? [{ id: sq, sq, v }] : []))

export default function DamaView({ cfg, remoteMoves, remoteTimes, startedAt, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  // orologio: minuti a testa, chi arriva a zero perde
  const clockMs = Number(cfg.opts?.clock ?? 0) * 60_000
  const online = cfg.mode === 'online'
  const [left, setLeft] = useState([clockMs, clockMs])
  const [flag, setFlag] = useState<number | null>(null)

  // online: il tempo si calcola dalle ore del server delle mosse, così è uguale su tutti i telefoni.
  // Una mossa arrivata dopo lo scadere non conta: chi era di turno ha perso per tempo.
  const timed = online && clockMs > 0 && startedAt !== undefined
  const onlineClock = useMemo(() => {
    if (!timed || !remoteMoves) return null
    return replayClock(remoteTimes ?? [], remoteMoves.length, startedAt!, clockMs, Number(cfg.opts?.first ?? 0) % 2)
  }, [timed, remoteMoves, remoteTimes, startedAt, clockMs, cfg.opts?.first])
  const movesForMatch = onlineClock ? remoteMoves!.slice(0, onlineClock.valid) : remoteMoves

  const m = useMatch<DamaState, DamaAnyMove>(cfg, movesForMatch, flag !== null)
  const s = m.state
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
      const run = Math.max(0, serverNow() - onlineClock.last)
      const next = [clockMs - onlineClock.used[0], clockMs - onlineClock.used[1]]
      next[onlineClock.turn] = Math.max(0, next[onlineClock.turn] - run)
      setLeft(next)
      if (next[onlineClock.turn] === 0) setFlag(onlineClock.turn)
    }
    tick()
    const id = setInterval(tick, 200)
    return () => clearInterval(id)
  }, [onlineClock, clockMs, m.over])
  // ultimi 10 secondi: tic-tac
  const secs = Math.ceil(left[m.current] / 1000)
  useEffect(() => {
    if (clockMs && !m.over && secs <= 10 && secs > 0) sfx(secs <= 5 ? 'tickUrgent' : 'tick')
  }, [secs, clockMs, m.over])

  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : 0) : (cfg.mySeat ?? 0)
  const handoff = useHandoff(cfg.mode, null) // a dama le informazioni sono tutte pubbliche: niente copertura
  const flip = cfg.mode !== 'local' && viewer === 1
  const canPlay = m.canAct && !handoff.needCover

  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => setSel(null), [s.moveCount])
  const legal = useMemo(() => (canPlay ? m.engine.legalMoves(s).filter((x): x is DamaMove => !isPower(x)) : []), [canPlay, m.engine, s])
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
  const [stamp, setStamp] = useState<string | null>(null)
  const [sparks, setSparks] = useState<{ key: number; sq: number; color: string }[]>([])
  const [crownDrop, setCrownDrop] = useState<{ key: number; sq: number } | null>(null)
  useEffect(() => {
    if (!s.lastMove || !s.moveCount) return
    const mv = s.lastMove
    const f = speedFactor()
    const timers: number[] = []
    mv.path.slice(1).forEach((_, i) => timers.push(window.setTimeout(() => sfx(mv.captures.length ? 'eat' : 'hop'), i * 300 * f + 200 * f)))
    const moverWhite = s.board[mv.path[mv.path.length - 1]] > 0 // il pezzo che si è mosso
    const moverSeat = moverWhite ? 0 : 1
    // ogni pezzo mangiato esplode quando la pedina ci passa sopra
    mv.captures.forEach((sq, i) =>
      timers.push(
        window.setTimeout(() => {
          const key = Math.random()
          setSparks((x) => [...x, { key, sq, color: moverWhite ? '#ff2bd6' : '#3ff0ff' }])
          timers.push(window.setTimeout(() => setSparks((x) => x.filter((y) => y.key !== key)), 700))
        }, (i + 0.5) * 300 * f),
      ),
    )
    if (mv.captures.length >= 2) cheer(cfg.seats[moverSeat])
    if (mv.captures.length >= 3) timers.push(window.setTimeout(() => clutch(`PRESA MULTIPLA ×${mv.captures.length}`, moverSeat === viewer ? 'cyan' : 'pink'), 150))
    else if (m.over && mv.captures.length) timers.push(window.setTimeout(() => clutch('ULTIMA PEDINA!', moverSeat === viewer ? 'gold' : 'pink'), 150))
    if (mv.captures.length === 2) {
      timers.push(window.setTimeout(() => {
        setStamp(`COMBO ×${mv.captures.length}`)
        burst(0.5, 0.5, 50)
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
      }, (mv.path.length - 1) * 300 * f + 100))
      timers.push(window.setTimeout(() => setCrownDrop(null), (mv.path.length - 1) * 300 * f + 1400))
    }
    timers.push(window.setTimeout(() => setStamp(null), (mv.path.length * 300 + 1200) * f))
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])
  // poteri: timbro e suono
  useEffect(() => {
    const lp = s.lastPower
    if (!lp) return
    sfx(lp.t === 'swap' || lp.t === 'retreat' ? 'whoosh' : 'unlock')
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
      teamNames: names.map((nm, i) => `${nm} (${i === 0 ? 'Ciano' : 'Magenta'})`),
      details: <p className="text-center text-muted">{flag !== null ? 'Tempo scaduto!' : result.winners.length ? 'Pezzi rimasti sulla damiera' : 'Patta: 40 mosse a testa senza prese'}</p>,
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
        return { kingsMade: x.kingsMade, bestCapture: x.bestCapture }
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result, flag])
  useEffect(() => {
    if (result) onOver?.(result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result, flag])

  const view = (sq: number) => (flip ? 63 - sq : sq)
  const pct = (sq: number) => {
    const [r, c] = rc(view(sq))
    return { left: `${c * 12.5}%`, top: `${r * 12.5}%` }
  }
  const top = flip ? 0 : 1
  const bottom = 1 - top

  const lastPath = s.lastMove?.path ?? []
  const powerHint = power === 'armor' ? 'Tocca il pezzo da corazzare' : power === 'swap' ? (swapA === null ? 'Tocca il primo pezzo' : 'Tocca il secondo (diverso)') : power === 'freeze' ? 'Tocca il pezzo da gelare' : power === 'retreat' ? (swapA === null ? 'Tocca la pedina' : 'Tocca la casa dietro') : canPlay && s.frozen?.owner === m.current ? 'Un tuo pezzo è gelato' : s.double?.stage === 'second' && s.double.by === m.current ? 'Doppio passo: muovi ancora!' : null
  const f = speedFactor()

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="dama">
        <ScoreChip label="Ciano" value={white} />
        <ScoreChip label="Magenta" value={black} color="pink" />
      </TopBar>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-3">
        <SeatRow clock={clockMs ? { ms: left[top], total: clockMs } : undefined} seat={cfg.seats[top]} active={m.current === top && !m.over} color={top === 0 ? 'cyan' : 'pink'} hint={canPlay && m.current === top ? powerHint ?? (mustCapture ? 'Presa obbligatoria!' : 'Tocca a te') : undefined} offline={offline?.includes(top)} captured={captured[top]} />

        <div className={clsx('relative aspect-square max-w-[900px]', s.powers ? 'w-[min(94vw,calc(100dvh-20rem))]' : 'w-[min(94vw,calc(100dvh-13rem))]')}>
          {/* cornice */}
          <div className="absolute -inset-2 rounded-2xl border-2 border-neon-purple shadow-[0_0_30px_rgb(155_48_255/0.45)]" />
          <div className="relative h-full w-full overflow-hidden rounded-xl">
            {Array.from({ length: 64 }, (_, i) => {
              const sq = flip ? 63 - i : i
              const dark = isDark(sq)
              const isTarget = targets.some((x) => x.path[x.path.length - 1] === sq)
              const inPath = lastPath.includes(sq)
              return (
                <button
                  key={i}
                  aria-label={`Casa ${i}`}
                  onClick={() => clickSquare(sq)}
                  className={clsx('absolute', dark ? 'board-dark' : 'board-light')}
                  style={{ ...pct(sq), width: '12.5%', height: '12.5%' }}
                >
                  {dark && <span className="absolute inset-0 border border-neon-blue/15" />}
                  {inPath && dark && <span className="absolute inset-0 bg-neon-purple/20" />}
                  {isTarget && (
                    <motion.span
                      className="absolute inset-[30%] rounded-full bg-neon-cyan/70 shadow-[0_0_14px_#3ff0ff]"
                      animate={{ scale: [0.8, 1.1, 0.8] }}
                      transition={{ repeat: Infinity, duration: 1.1 }}
                    />
                  )}
                </button>
              )
            })}

            <AnimatePresence>
              {pieces.map((p) => {
                const moved = s.lastMove && p.sq === lastPath[lastPath.length - 1] && lastPath.length > 1
                const frames = moved ? arcFrames(lastPath.map((q) => rc(view(q))), s.lastMove!.captures.length > 0) : null
                const selectable = movable.has(p.sq)
                return (
                  <motion.div
                    key={p.id}
                    className="pointer-events-none absolute p-[1.2%]"
                    style={{ width: '12.5%', height: '12.5%' }}
                    initial={false}
                    animate={
                      frames
                        ? { left: frames.left, top: frames.top, scale: frames.scale, zIndex: 20 }
                        : { ...pct(p.sq), scale: 1, zIndex: 1 }
                    }
                    transition={{ duration: frames ? (lastPath.length - 1) * 0.3 * f : 0.25, ease: 'easeInOut' }}
                    exit={{ scale: 0, opacity: 0, rotate: 90, transition: { delay: (lastPath.length - 1) * 0.3 * f * 0.6, duration: 0.3 } }}
                  >
                    <PieceView v={p.v} selected={sel === p.sq || swapA === p.sq} hint={(selectable && mustCapture && !power) || (canPlay && (power === 'armor' || power === 'swap' ? p.v * mySign > 0 : power === 'freeze' ? p.v * mySign < 0 : power === 'retreat' && retreatTo(s, p.sq).length > 0))} />
                    {s.frozen?.sq === p.sq && (
                      <motion.span className="absolute inset-[4%] flex items-center justify-center rounded-full border-[3px] border-[#bff9ff] bg-[#bff9ff]/40" style={{ boxShadow: '0 0 12px #bff9ff' }} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                        <Snowflake className="h-1/2 w-1/2 text-white drop-shadow-[0_0_4px_#0a1e3c]" />
                      </motion.span>
                    )}
                    {armored.has(p.sq) && (
                      <motion.span className="absolute inset-[4%] flex items-start justify-end rounded-full border-[3px] border-neon-gold" style={{ boxShadow: '0 0 12px #ffd166, inset 0 0 10px #ffd16688' }} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                        <span className="-mr-1 -mt-1 flex items-center rounded-full bg-neon-gold px-1 text-[10px] font-bold text-night-950">
                          <Shield size={10} /> {armored.get(p.sq)!.left}
                        </span>
                      </motion.span>
                    )}
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
          <AnimatePresence>
            {sparks.map((sp) => (
              <Sparks key={sp.key} {...pct(sp.sq)} color={sp.color} />
            ))}
            {crownDrop && <CrownDrop key={crownDrop.key} {...pct(crownDrop.sq)} />}
            {/* (G) presa multipla: resta per un attimo la scia luminosa del percorso */}
            {s.lastMove && s.lastMove.captures.length >= 2 && (
              <motion.svg key={`trail-${s.moveCount}`} className="pointer-events-none absolute inset-0 z-20 h-full w-full" viewBox="0 0 8 8" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: (lastPath.length - 1) * 0.3 * speedFactor() + 0.6, duration: 0.8 }}>
                <motion.polyline
                  points={lastPath.map((q) => { const [r, c] = rc(view(q)); return `${c + 0.5},${r + 0.5}` }).join(' ')}
                  fill="none"
                  stroke={s.board[lastPath[lastPath.length - 1]] > 0 ? '#3ff0ff' : '#ff2bd6'}
                  strokeWidth={0.12}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: 'drop-shadow(0 0 0.15px #fff)' }}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: (lastPath.length - 1) * 0.3 * speedFactor(), ease: 'easeInOut' }}
                />
              </motion.svg>
            )}
          </AnimatePresence>
          <Stamp show={!!stamp} text={stamp ?? ''} color="blue" />
        </div>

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
            disabled={!canPlay || s.double?.stage === 'second'}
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
        <SeatRow clock={clockMs ? { ms: left[bottom], total: clockMs } : undefined} seat={cfg.seats[bottom]} active={m.current === bottom && !m.over} color={bottom === 0 ? 'cyan' : 'pink'} hint={canPlay && m.current === bottom ? powerHint ?? (mustCapture ? 'Presa obbligatoria!' : 'Tocca a te') : undefined} offline={offline?.includes(bottom)} captured={captured[bottom]} />
      </div>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={1200} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}

function SeatRow({ seat, active, color, hint, offline, clock, captured = 0 }: { seat: GameViewProps['cfg']['seats'][number]; active: boolean; color: 'cyan' | 'pink'; hint?: string; offline?: boolean; clock?: { ms: number; total: number }; captured?: number }) {
  return (
    <div className="flex w-full max-w-[900px] items-center gap-3">
      <PlayerTag seat={seat} active={active} align="left" offline={offline} />
      <span className={clsx('h-4 w-4 shrink-0 rounded-full', color === 'cyan' ? 'bg-neon-cyan shadow-[0_0_10px_#3ff0ff]' : 'bg-neon-pink shadow-[0_0_10px_#ff2bd6]')} />
      <CapturedTray n={captured} color={color === 'cyan' ? 'pink' : 'cyan'} />
      {hint && <span className="ml-auto min-w-0 text-balance text-right font-display text-sm leading-tight max-[359px]:text-xs text-neon-cyan glow-blue">{hint}</span>}
      {clock && !hint && <span className="ml-auto" />}
      {clock && <Clock {...clock} active={active} color={color} />}
    </div>
  )
}

/** Vassoio delle pedine mangiate all'avversario: le pedine si impilano e ognuna nuova arriva con un rimbalzo e un «+1». */
function CapturedTray({ n, color }: { n: number; color: 'cyan' | 'pink' }) {
  const prev = useRef(n)
  const [plus, setPlus] = useState(0)
  useEffect(() => {
    if (n > prev.current) setPlus((p) => p + 1)
    prev.current = n
  }, [n])
  if (!n) return null
  const src = color === 'cyan' ? PIECE_IMG.cyan : PIECE_IMG.pink
  return (
    <div className="relative flex items-center" aria-label={`${n} pedine mangiate`}>
      <div className="flex items-center">
        {Array.from({ length: Math.min(n, 8) }, (_, i) => (
          <motion.img
            key={i}
            src={src}
            alt=""
            draggable={false}
            className="h-5 w-5 rounded-full sm:h-6 sm:w-6"
            style={{ marginLeft: i ? -10 : 0, zIndex: i }}
            initial={{ scale: 0, y: -24, rotate: -40 }}
            animate={{ scale: 1, y: 0, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 14 }}
          />
        ))}
      </div>
      <span className={clsx('ml-1.5 font-display text-sm tabular sm:text-base', color === 'cyan' ? 'text-neon-cyan' : 'text-neon-pink')}>×{n}</span>
      <AnimatePresence>
        {plus > 0 && (
          <motion.span key={plus} className="pointer-events-none absolute -top-4 right-0 font-display text-xs text-neon-gold" initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: -14 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            +1
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Orologio con anello che si svuota; sotto i 30 secondi lampeggia. */
function Clock({ ms, total, active, color }: { ms: number; total: number; active: boolean; color: 'cyan' | 'pink' }) {
  const s = Math.ceil(ms / 1000)
  const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const low = s <= 30
  const c = low ? '#ff2b5e' : color === 'cyan' ? '#3ff0ff' : '#ff2bd6'
  const R = 15
  const C = 2 * Math.PI * R
  return (
    <motion.div
      className={clsx('flex items-center gap-2 rounded-full border bg-night-900/70 py-1 pl-1 pr-3', !active && 'opacity-50', glowIf(active))}
      style={{ borderColor: c }}
      animate={active && low ? { scale: [1, 1.06, 1] } : { scale: 1 }}
      transition={active && low ? { repeat: Infinity, duration: 1 } : undefined}
    >
      <svg width="36" height="36" viewBox="0 0 36 36" className="-rotate-90">
        <circle cx="18" cy="18" r={R} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="3" />
        <circle cx="18" cy="18" r={R} fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - ms / total)} style={{ transition: 'stroke-dashoffset 0.2s linear' }} />
      </svg>
      <span className="tabular font-tech text-sm" style={{ color: c }}>{text}</span>
    </motion.div>
  )
}

const glowIf = (active: boolean) => (active ? 'shadow-[0_0_12px_currentColor]' : '')

const PIECE_IMG = {
  cyan: `${import.meta.env.BASE_URL}pieces/pedina-ciano.webp`,
  pink: `${import.meta.env.BASE_URL}pieces/pedina-magenta.webp`,
  cyanKing: `${import.meta.env.BASE_URL}pieces/dama-ciano.webp`,
  pinkKing: `${import.meta.env.BASE_URL}pieces/dama-magenta.webp`,
}

function PieceView({ v, selected, hint }: { v: number; selected: boolean; hint: boolean }) {
  const cyan = v > 0
  const c = cyan ? '#3ff0ff' : '#ff2bd6'
  const [imgOk, setImgOk] = useState(true)
  return (
    <motion.div
      className="relative flex h-full w-full items-center justify-center rounded-full"
      style={{
        background: imgOk ? undefined : `radial-gradient(circle at 35% 30%, ${c}55, #0a0a1f 70%)`,
        border: imgOk ? undefined : `3px solid ${c}`,
        boxShadow: imgOk ? (selected ? `0 0 22px ${c}` : undefined) : `0 0 ${selected ? 22 : 10}px ${c}, inset 0 0 12px ${c}88`,
      }}
      animate={selected ? { scale: 1.12, y: -4 } : hint ? { scale: [1, 1.06, 1] } : { scale: 1, y: 0 }}
      transition={hint && !selected ? { repeat: Infinity, duration: 1 } : { type: 'spring', stiffness: 400, damping: 18 }}
    >
      {imgOk ? (
        <img
          src={Math.abs(v) === 2 ? (cyan ? PIECE_IMG.cyanKing : PIECE_IMG.pinkKing) : cyan ? PIECE_IMG.cyan : PIECE_IMG.pink}
          alt=""
          draggable={false}
          onError={() => setImgOk(false)}
          className="absolute inset-[4%] h-[92%] w-[92%] object-contain drop-shadow-[0_3px_3px_rgb(0_0_0/0.6)]"
        />
      ) : (
        <div className="absolute inset-[22%] rounded-full border" style={{ borderColor: `${c}88` }} />
      )}
      <AnimatePresence>
        {Math.abs(v) === 2 && !imgOk && (
          <motion.div
            className="absolute -top-[30%] z-10"
            initial={{ y: -40, opacity: 0, rotate: -40 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 12 }}
          >
            <Crown className="h-6 w-6 sm:h-8 sm:w-8" style={{ color: '#ffd166', fill: '#ffd16655', filter: 'drop-shadow(0 0 5px #ffd166) drop-shadow(0 2px 2px #000)' }} />
          </motion.div>
        )}
      </AnimatePresence>
      {Math.abs(v) === 2 && !imgOk && <span className="pointer-events-none absolute -inset-[3px] rounded-full border-2 border-neon-gold shadow-[0_0_10px_#ffd166]" />}
    </motion.div>
  )
}
