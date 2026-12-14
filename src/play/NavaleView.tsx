import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Shuffle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { createRng } from '../core/rng'
import { speedFactor } from '../core/settings'
import { FLEET, N, randomFleet, SHIP_NAMES, type NavaleMove, type NavaleState, type Shot } from '../games/navale/engine'
import { Button } from '../ui/Button'
import { cheer, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TopBar, useHandoff } from './common'
import type { GameViewProps } from './GameView'
import { useMatch } from './useMatch'

const pct = (i: number) => ({ left: `${(i % N) * 10}%`, top: `${Math.floor(i / N) * 10}%`, width: '10%', height: '10%' })

/** immagini delle navi (public/art/ships/ship-5.webp …): se mancano si disegnano col codice */
const shipImg = (size: number) => `${import.meta.env.BASE_URL}art/ships/ship-${size}.webp`
const shipOk: Record<number, boolean | undefined> = {}
function useShipImage(size: number) {
  const [ok, setOk] = useState(shipOk[size])
  useEffect(() => {
    if (shipOk[size] !== undefined) return
    const img = new Image()
    img.onload = () => setOk((shipOk[size] = true))
    img.onerror = () => setOk((shipOk[size] = false))
    img.src = shipImg(size)
  }, [size])
  return ok
}

/** una nave sopra le caselle che occupa */
function Ship({ cells, sunk, color }: { cells: number[]; sunk?: boolean; color: string }) {
  const sorted = cells.slice().sort((a, b) => a - b)
  const horiz = sorted.length > 1 && sorted[1] - sorted[0] === 1
  const a = sorted[0]
  const img = useShipImage(sorted.length)
  const len = sorted.length
  return (
    <motion.div
      className="pointer-events-none absolute p-[1.2%]"
      style={{ left: `${(a % N) * 10}%`, top: `${Math.floor(a / N) * 10}%`, width: `${horiz ? len * 10 : 10}%`, height: `${horiz ? 10 : len * 10}%` }}
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
    >
      {img ? (
        // disegno orizzontale: per le navi verticali lo giro di 90°
        <div className="relative h-full w-full">
          <img
            src={shipImg(len)}
            alt=""
            draggable={false}
            className="absolute left-1/2 top-1/2 max-w-none object-contain"
            style={{
              width: horiz ? '100%' : `${len * 100}%`,
              height: horiz ? '100%' : `${100 / len}%`,
              transform: `translate(-50%, -50%) ${horiz ? '' : 'rotate(90deg)'}`,
              filter: sunk ? 'grayscale(.6) sepia(.6) hue-rotate(-30deg) saturate(2.2) brightness(.75) drop-shadow(0 0 8px #ff5d3b)' : `drop-shadow(0 0 6px ${color}aa)`,
            }}
          />
        </div>
      ) : (
        <div
          className="h-full w-full rounded-full border-2"
          style={{
            borderColor: sunk ? '#ff5d3b' : color,
            background: sunk ? 'linear-gradient(135deg, #3a1610, #1a0b08)' : `linear-gradient(${horiz ? '180deg' : '90deg'}, #2a3360, #141a3c)`,
            boxShadow: sunk ? '0 0 12px #ff5d3b' : `0 0 8px ${color}88, inset 0 0 8px ${color}55`,
          }}
        />
      )}
    </motion.div>
  )
}

/** un colpo sulla griglia: spruzzo blu se acqua, fuoco se colpito */
function Mark({ shot, fresh, small }: { shot: Shot; fresh: boolean; small?: boolean }) {
  return (
    <div className="pointer-events-none absolute flex items-center justify-center" style={pct(shot.cell)}>
      {fresh && (
        // il missile scende dall'alto
        <motion.span className="absolute h-[70%] w-[18%] rounded-full bg-gradient-to-b from-transparent via-white to-neon-gold" initial={{ y: small ? -60 : -220, opacity: 1 }} animate={{ y: 0, opacity: 0 }} transition={{ duration: 0.45, ease: 'easeIn' }} />
      )}
      {shot.hit ? (
        <>
          {fresh && <motion.span className="absolute inset-[-40%] rounded-full" style={{ background: 'radial-gradient(circle, #fff6c2, #ff9a3b 35%, #ff3b3b 55%, transparent 70%)' }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.4, 1.8], opacity: [0, 1, 0] }} transition={{ delay: 0.4, duration: 0.6 }} />}
          <motion.span className="h-[60%] w-[60%] rounded-full" style={{ background: 'radial-gradient(circle, #ffd166, #ff5d3b 60%, #8a1a10)', boxShadow: '0 0 10px #ff5d3b' }} initial={fresh ? { scale: 0 } : false} animate={{ scale: [1, 1.12, 1] }} transition={{ delay: fresh ? 0.4 : 0, scale: { repeat: Infinity, duration: 0.9 } }} />
        </>
      ) : (
        <>
          {fresh && [0, 1].map((k) => <motion.span key={k} className="absolute inset-[10%] rounded-full border-2 border-neon-cyan" initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: 1.6, opacity: [0, 1, 0] }} transition={{ delay: 0.42 + k * 0.15, duration: 0.7 }} />)}
          <motion.span className="h-[26%] w-[26%] rounded-full bg-neon-cyan/70" initial={fresh ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ delay: fresh ? 0.45 : 0 }} />
        </>
      )}
    </div>
  )
}

export default function NavaleView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<NavaleState, NavaleMove>(cfg, remoteMoves)
  const s = m.state
  const f = speedFactor()
  const local = cfg.mode === 'local'

  // passa il telefono: il cambio di giocatore arriva dopo aver visto l'esito del proprio colpo
  const [shownTurn, setShownTurn] = useState(s.turn)
  useEffect(() => {
    if (!local) return setShownTurn(s.turn)
    const t = setTimeout(() => setShownTurn(s.turn), (s.phase === 'battle' && s.last ? 1700 : 0) * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.turn, s.phase])
  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = local ? (m.isHumanHere(shownTurn) ? shownTurn : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, local && m.isHumanHere(shownTurn) && !m.over ? shownTurn : null)
  const enemy = 1 - viewer
  const myTurn = m.canAct && m.current === viewer && shownTurn === m.current && !handoff.needCover

  // schieramento: flotta proposta, si può rimescolare
  const [draft, setDraft] = useState(() => randomFleet(createRng((cfg.seed ^ (viewer * 7919)) >>> 0)))
  const placing = s.phase === 'place' && myTurn && !s.ships[viewer]

  // effetti del colpo appena sparato
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'pink' | 'blue' } | null>(null)
  const shotsKey = s.shots[0].length + s.shots[1].length
  useEffect(() => {
    if (!s.last) return
    const { shot, by } = s.last
    const t: number[] = []
    sfx('move')
    t.push(window.setTimeout(() => {
      if (shot.hit) {
        sfx('capture')
        vibrate(shot.sunk !== null ? [60, 40, 90] : 40)
        if (shot.sunk !== null) {
          const size = s.ships[1 - by]![shot.sunk].length
          setStamp({ text: `${SHIP_NAMES[size].toUpperCase()} AFFONDATA!`, color: 'pink' })
          cheer(cfg.seats[by])
          cheer(cfg.seats[1 - by], 'bad')
          if (by === viewer) burst(0.5, 0.45, 50)
        } else setStamp({ text: 'COLPITO!', color: 'gold' })
      } else {
        sfx('card')
        setStamp({ text: 'ACQUA', color: 'blue' })
      }
    }, 420 * f))
    t.push(window.setTimeout(() => setStamp(null), 1500 * f))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shotsKey])

  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: [0, 1].map((p) => (p === viewer && !local ? 'Tu' : cfg.seats[p].name)),
      details: <p className="text-center text-muted">Punti = pezzi di nave nemica colpiti (su {FLEET.reduce((a, b) => a + b, 0)})</p>,
      summary: { game: 'navale' as const, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const myShips = s.ships[viewer] ?? (s.phase === 'place' ? draft : null)
  const enemyShips = s.ships[enemy]
  const myShots = s.shots[viewer]
  const theirShots = s.shots[enemy]
  const sunkOfEnemy = new Set(myShots.filter((x) => x.sunk !== null).map((x) => x.sunk!))
  const sunkOfMine = new Set(theirShots.filter((x) => x.sunk !== null).map((x) => x.sunk!))
  const freshCell = s.last ? `${s.last.by}-${s.last.shot.cell}` : ''
  const shotSet = new Set(myShots.map((x) => x.cell))
  const fleetLeft = (ships: number[][] | null, sunk: Set<number>) => (ships ? ships.length - sunk.size : FLEET.length)

  const grid = (big: boolean, children: React.ReactNode, clickable?: (i: number) => boolean) => (
    <div className={clsx('navale-sea relative aspect-square rounded-2xl', big ? 'w-[min(92vw,calc(100dvh-20rem))] max-w-[680px]' : 'w-[min(44vw,calc(100dvh-30rem))] max-w-[300px] min-w-[150px]')}>
      <div className="absolute inset-[2%]">
        <div className="navale-grid absolute inset-0" />
        {clickable &&
          Array.from({ length: N * N }, (_, i) => (
            <button key={i} aria-label={`Spara in ${String.fromCharCode(65 + Math.floor(i / N))}${(i % N) + 1}`} disabled={!clickable(i)} onClick={() => m.submit({ t: 'shot', cell: i })} className="absolute hover:bg-neon-pink/25 disabled:hover:bg-transparent" style={pct(i)} />
          ))}
        {children}
      </div>
    </div>
  )

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="navale">
        <ScoreChip label="Le tue navi" value={fleetLeft(s.ships[viewer], sunkOfMine)} />
        <ScoreChip label="Nemiche" value={fleetLeft(enemyShips, sunkOfEnemy)} color="pink" />
      </TopBar>

      {s.phase === 'place' ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-3">
          <p className="font-display text-xl neon-text">{placing ? 'Schiera la tua flotta' : `${cfg.seats[m.current].name} schiera la flotta…`}</p>
          {placing && (
            <>
              {grid(true, draft.map((cells, k) => <Ship key={`${k}-${cells.join()}`} cells={cells} color="#3ff0ff" />))}
              <p className="text-center text-xs text-muted">Portaerei 5 · Corazzata 4 · due Incrociatori 3 · Cacciatorpediniere 2</p>
              <div className="flex gap-3">
                <Button variant="ghost" icon={<Shuffle size={16} />} onClick={() => setDraft(randomFleet(createRng(Math.floor(Math.random() * 1e9))))}>Rimescola</Button>
                <Button onClick={() => m.submit({ t: 'place', ships: draft })}>Pronto!</Button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-3 lg:flex-row lg:gap-10">
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-3">
              <PlayerTag seat={cfg.seats[enemy]} active={m.current === enemy && !m.over} align="left" offline={offline?.includes(enemy)} />
              <span className="font-tech text-[10px] uppercase tracking-widest text-neon-pink">acque nemiche</span>
            </div>
            {grid(
              true,
              <>
                {enemyShips?.map((cells, k) => (sunkOfEnemy.has(k) || m.over ? <Ship key={k} cells={cells} sunk={sunkOfEnemy.has(k)} color="#ff2bd6" /> : null))}
                {myShots.map((x) => <Mark key={x.cell} shot={x} fresh={freshCell === `${viewer}-${x.cell}`} />)}
              </>,
              (i) => myTurn && !shotSet.has(i),
            )}
          </div>
          <div className="flex items-center gap-4 lg:flex-col">
            {grid(
              false,
              <>
                {myShips?.map((cells, k) => <Ship key={k} cells={cells} sunk={sunkOfMine.has(k)} color="#3ff0ff" />)}
                {theirShots.map((x) => <Mark key={x.cell} shot={x} small fresh={freshCell === `${enemy}-${x.cell}`} />)}
              </>,
            )}
            <div className="flex flex-col gap-2">
              <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" />
              <span className="font-tech text-[10px] uppercase tracking-widest text-neon-cyan">la tua flotta</span>
              {myTurn && <motion.span className="font-display text-sm text-neon-cyan glow-blue" animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.2 }}>Fuoco! Scegli dove sparare</motion.span>}
            </div>
          </div>
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
        <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color === 'blue' ? 'blue' : stamp?.color === 'pink' ? 'pink' : 'gold'} />
      </div>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[shownTurn].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={1800} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}
