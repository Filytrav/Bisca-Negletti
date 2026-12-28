import { ORO } from '../core/tinta'
import clsx from 'clsx'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { burst, sfx, vibrate } from '../core/fx'
import { hasPower } from '../core/picks'
import { speedFactor } from '../core/settings'
import { ArrowUpFromLine, Bomb, BrickWall, Lock, Sparkles } from 'lucide-react'
import { CENTER, centerClosed, colonnaBloccata, COLS, dropRow, f4Cost, F4_MAX_ENERGY, JOLLY, ROWS, WALL, type Forza4Move, type Forza4Power, type Forza4State } from '../games/forza4/engine'
import { Ancora } from '../tre/ancore'
import { useTappeto } from '../tre/bisca'
import { Partita, TastiNascosti, usePalco } from '../tre/palco'
import { PEZZI } from '../core/pezzi'
import { Disco } from '../tre/pezzi'
import { formaTonda } from '../tre/risorse'
import { basso, useVista, type V3 } from '../tre/scena'
import { PowerBar, type PowerDef } from './PowerBar'
import { cheer, EndModal, PlayerTag, ScoreChip, Stamp, teamNames } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import { liscia } from '../tre/momenti/regia'
import { suono } from '../tre/momenti/suoni'
import { shake } from './shake'
import { conMomenti } from './pausa'
import { useMatch } from './useMatch'
import { Legno, Ottone } from '../tre/legno'


export default function Forza4View({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<Forza4State, Forza4Move>(cfg, remoteMoves)
  const s = m.state
  // a Forza 4 tutto è pubblico: nel passa-telefono si gioca a turno senza coprire nulla
  const viewer = cfg.mode === 'local' ? 0 : (cfg.mySeat ?? 0)
  const canPlay = m.canAct
  const closed = centerClosed(m.state)
  const place = closed ? 'Non al centro' : 'Tocca una colonna'
  const legal = useMemo(() => (canPlay ? m.engine.legalMoves(s).filter((x): x is number => typeof x === 'number') : []), [canPlay, m.engine, s])
  // poteri
  const [power, setPower] = useState<Forza4Power | null>(null)
  useEffect(() => setPower(null), [s.moveCount, canPlay])
  const me = m.current
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => setHover(null), [s.moveCount])
  const f = speedFactor()

  // effetti: suono all'atterraggio, quaterna, patta
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'blue' } | null>(null)
  useEffect(() => {
    if (!s.last) return
    const t: number[] = []
    if (s.last.power === 'bomb') {
      sfx('boom')
      vibrate([50, 30, 70])
      setStamp({ text: 'BOMBA!', color: 'gold' })
      t.push(window.setTimeout(() => setStamp(null), 1100 * f))
    } else if (s.last.power) {
      sfx(s.last.power === 'jolly' ? 'power' : s.last.power === 'wall' ? 'wall' : 'whoosh')
      setStamp({ text: s.last.power === 'jolly' ? 'JOLLY!' : s.last.power === 'wall' ? 'MURO!' : 'DAL BASSO!', color: 'gold' })
      t.push(window.setTimeout(() => setStamp(null), 1100 * f))
    } else sfx('drop')
    if (s.line) {
      const winner = s.winner!
      t.push(window.setTimeout(() => {
        sfx(winner === viewer || cfg.mode === 'local' ? 'sette' : 'bust')
        clutch('QUATERNA!', winner === viewer ? 'gold' : 'pink', s.line!.flatMap((i) => { const [x, y] = [(i % COLS) - (COLS - 1) / 2, GH - 0.72 - Math.floor(i / COLS)]; return [[x - 1, y - 0.8, 0], [x + 1, y + 0.8, 0]] as V3[] }))
        if (winner === viewer || cfg.mode === 'local') burst(0.5, 0.45, 70)
        vibrate([40, 40, 80])
        cheer(cfg.seats[winner])
        cheer(cfg.seats[1 - winner], 'bad')
      }, 500 * f))
    } else if (s.over) {
      t.push(window.setTimeout(() => setStamp({ text: 'PATTA', color: 'blue' }), 500 * f))
    }
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.moveCount])
  useEffect(() => setStamp(null), [cfg.seed])
  // a partita finita si apre la sbarra sotto e la griglia si svuota, come quella vera
  const [svuota, setSvuota] = useState(false)
  useEffect(() => {
    setSvuota(false)
    if (!s.over || !s.last || !conMomenti()) return
    const t = [
      window.setTimeout(() => setSvuota(true), SVUOTA_MS * f),
      window.setTimeout(() => {
        suono('leva')
        shake(0.35)
      }, (SVUOTA_MS + 180) * f),
    ]
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.over, cfg.seed])
  // sull’unica colonna rimasta il blocco non vale: niente lucchetto
  const blocco = s.blocked && (s.blocked.for !== s.turn || colonnaBloccata(s) >= 0) ? s.blocked : null
  const blockedKey = s.blocked ? `${s.blocked.col}-${s.blocked.for}` : ''
  useEffect(() => {
    if (!s.blocked) return
    sfx('wall')
    setStamp({ text: 'COLONNA BLOCCATA', color: 'blue' })
    const t = setTimeout(() => setStamp(null), 1100 * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blockedKey])

  const pezzi = PEZZI
  const names = teamNames(cfg.seats, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names.map((nm, i) => `${nm} (${pezzi.nomi[i]})`),
      details: <p className="text-center text-muted">{m.result.winners.length ? `Quaterna in ${s.moveCount} mosse · punti = gettoni avanzati` : 'Griglia piena, nessuna quaterna'}</p>,
      summary: { game: 'forza4' as const, powers: !!s.powers, powersUsed: s.used?.[viewer] ?? 0, flags: s.powers ? (s.winner === viewer && s.last?.power ? ['potere-finale'] : []) : s.winner === viewer && s.line && [6, 8].includes(Math.abs(s.line[1] - s.line[0])) ? ['diagonale'] : [], discsUsed: s.board.filter((x) => x === viewer + 1).length, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const play = (c: number) => {
    if (power === 'block') {
      if (!s.board[c]) m.submit({ t: 'block', col: c })
      return setPower(null)
    }
    if (!legal.includes(c)) return
    m.submit(power === 'jolly' || power === 'wall' || power === 'under' ? { t: power, col: c } : c)
    setPower(null)
  }
  const ALL: PowerDef<Forza4Power>[] = [
    { id: 'block', name: 'Blocco', text: 'chiudi una colonna', icon: <Lock size={18} />, cost: f4Cost(s).block, off: !!s.blocked },
    { id: 'bomb', name: 'Bomba', text: 'via un gettone suo', icon: <Bomb size={18} />, cost: f4Cost(s).bomb },
    { id: 'jolly', name: 'Jolly', text: 'vale per tutti e due', icon: <Sparkles size={18} />, cost: f4Cost(s).jolly },
    { id: 'wall', name: 'Muro', text: 'non vale per nessuno', icon: <BrickWall size={18} />, cost: f4Cost(s).wall },
    { id: 'under', name: 'Dal basso', text: 'la colonna sale', icon: <ArrowUpFromLine size={18} />, cost: f4Cost(s).under },
  ]
  // la barra resta la mia anche nel turno dell'avversario
  const bar = cfg.mode === 'local' ? me : viewer
  const POWERS = ALL.filter((p) => hasPower('forza4', s, bar, p.id))
  const under = s.last?.power === 'under'
  const discs = s.board.flatMap((v, i) => (v ? [{ i, v, r: Math.floor(i / COLS), c: i % COLS }] : []))
  const left = [0, 1].map((p) => 21 - discs.filter((d) => d.v === p + 1).length)
  const avversario = 1 - viewer
  const puntata = hover !== null && canPlay && (power === 'block' ? !s.board[hover] : legal.includes(hover)) ? hover : null
  const ghost = puntata !== null && power !== 'block' ? { c: puntata, r: power === 'under' ? ROWS - 1 : dropRow(s.board, puntata) } : null

  /* ---------------- tavolo in 3D ---------------- */
  const corto = useVista((v) => basso(v.w, v.h))
  const barraH = s.powers && !corto ? 138 : 56
  const palco = usePalco(2, viewer, {
    mano: barraH, gradi: [17, 17], largo: [12.4, 6.4], alto: [8.6, 6.4],
    posti: (alto, w, d) => ({ [avversario]: alto ? { at: [0, GH - 0.55, -d / 2 - 0.4], yaw: 0, s: 1.35, place: 'top' } : { at: [-w * 0.44, 0.2, -d / 2 - 0.6], yaw: 0.35, s: 1.75, place: 'topLeft' } }),
    punti: (alto) => alto ? [[4, 0, 0.6], [-4, 0, 0.6], [4, GH + 0.5, 0], [-4, GH + 0.5, 0], [0, GH + 3.4, -2.6], [0, -0.6, 3]] : [[6.4, 0, 2.6], [-6.4, 0, 2.6], [0, GH + 1.35, 0], [6.4, 4.6, -3]],
  })
  const cella = (r: number, c: number): V3 => [c - (COLS - 1) / 2, GH - 0.72 - r, 0]
  const suggerimento = canPlay ? (power === 'bomb' ? 'Tocca un gettone avversario' : power === 'block' ? 'Quale colonna blocchi?' : power === 'jolly' ? 'Dove cade il jolly?' : power === 'wall' ? 'Dove metti il muro?' : power === 'under' ? 'Quale colonna sale?' : place) : null
  const tipi = ['ciano', 'magenta'] as const

  return (
    <Partita
      game="forza4"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? m.result.winners : null}
      mosse={m.history}
      mano={barraH}
      info={(p) => <Colore p={p} />}
      me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={<Colore p={viewer} />} />}
      barra={
        <>
          <ScoreChip label={pezzi.nomi[0]} value={left[0]} />
          <ScoreChip label={pezzi.nomi[1]} value={left[1]} color="pink" />
        </>
      }
      scena={
        <group rotation-x={-0.06}>
          <Griglia aperta={svuota} />
          {discs.map((d) => {
            const fresh = s.last && !under && !s.last.power?.startsWith('bomb') && s.last.col === d.c && s.last.row === d.r
            const fell = s.last?.fell?.includes(d.i) || (under && s.last!.col === d.c && s.last!.row === d.r)
            const winAt = s.line ? [...s.line].sort((a, b) => a - b).indexOf(d.i) : -1
            const bersaglio = power === 'bomb' && d.v === 2 - me && canPlay
            return (
              <Cade key={`${cfg.seed}-${d.i}-${d.v}-${fell ? s.moveCount : 0}`} at={cella(d.r, d.c)} da={fresh ? GH + 0.6 : fell ? cella(d.r, d.c)[1] + (under ? -1 : 1) : null} su={!!under} vince={winAt} via={svuota ? d.i : null} onClick={bersaglio ? () => { m.submit({ t: 'bomb', cell: d.i }); setPower(null) } : undefined}>
                <Disco tipo={d.v === JOLLY ? 'jolly' : d.v === WALL ? 'muro' : tipi[d.v - 1]} r={0.45} h={0.24} luce={winAt >= 0 || bersaglio ? ORO : null} spento={!!s.line && winAt < 0} />
              </Cade>
            )
          })}
          {/* gettone pronto sopra la colonna e ombra di dove cadrà */}
          {canPlay && power !== 'bomb' && power !== 'block' && (
            <Pronto x={(puntata ?? 3) - 3} vivo={puntata !== null}>
              <Disco tipo={power === 'jolly' ? 'jolly' : power === 'wall' ? 'muro' : tipi[m.current]} r={0.45} h={0.24} />
            </Pronto>
          )}
          {ghost && ghost.r >= 0 && (
            <mesh position={[cella(ghost.r, ghost.c)[0], cella(ghost.r, ghost.c)[1], 0.05]}>
              <ringGeometry args={[0.3, 0.42, 32]} />
              <meshBasicMaterial color={pezzi.colori[m.current]} transparent opacity={0.8} toneMapped={false} />
            </mesh>
          )}
          {/* colonna bloccata, o centro chiuso al primo gettone */}
          {[...(blocco ? [{ c: blocco.col, k: '#ff3b3b' }] : []), ...(closed && canPlay ? [{ c: CENTER, k: ORO }] : [])].map((x) => (
            <mesh key={x.c + x.k} position={[x.c - 3, GH / 2, 0.24]}>
              <planeGeometry args={[0.98, GH - 0.5]} />
              <meshBasicMaterial color={x.k} transparent opacity={0.24} depthWrite={false} />
            </mesh>
          ))}
          {/* la quaterna: un tubo dorato che attraversa i quattro gettoni */}
          {s.line && !svuota && <Quaterna a={cella(Math.floor(s.line[0] / COLS), s.line[0] % COLS)} b={cella(Math.floor(s.line[s.line.length - 1] / COLS), s.line[s.line.length - 1] % COLS)} />}
          {/* colonne da toccare */}
          {power !== 'bomb' && Array.from({ length: COLS }, (_, c) => (
            <mesh key={c} position={[c - 3, GH / 2 + 0.3, 0.3]} onPointerMove={(e) => { if (e.pointerType === 'mouse') setHover(c); document.body.style.cursor = canPlay ? 'pointer' : '' }} onPointerOut={() => { setHover((h) => (h === c ? null : h)); document.body.style.cursor = '' }} onPointerDown={() => setHover(c)} onClick={() => play(c)}>
              <planeGeometry args={[1, GH + 1.2]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          ))}
        </group>
      }
    >
      <TastiNascosti mosse={power === 'bomb' ? discs.filter((d) => d.v === 2 - me && canPlay).map((d) => ({ id: d.i, testo: 'Fai saltare questo gettone', at: cella(d.r, d.c), fai: () => { m.submit({ t: 'bomb', cell: d.i }); setPower(null) } })) : Array.from({ length: COLS }, (_, c) => c).filter((c) => canPlay && (power === 'block' ? !s.board[c] : legal.includes(c))).map((c) => ({ id: c, testo: `Colonna ${c + 1}`, at: [c - 3, GH + 0.3, 0.3] as V3, fai: () => play(c) }))} />
      {(blocco || (closed && canPlay)) && <Ancora at={[(blocco?.col ?? CENTER) - 3, GH - 0.2, 0.4]} className="pointer-events-none"><span className="block rounded-full p-1.5 text-fondo-950" style={{ background: blocco ? '#ff6b6b' : ORO }}><Lock size={16} /></span></Ancora>}
      <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'gold'} />
      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-2 pb-2">
        {(suggerimento || !m.over) && <p className={clsx('consiglio', suggerimento ? 'text-mio' : 'text-muted')}>{suggerimento ?? (m.current === viewer && !cfg.spectator && cfg.mode !== 'local' ? 'Tocca a te…' : `Tocca a ${cfg.seats[m.current].name}…`)}</p>}
        {s.powers && (
          <PowerBar
            powers={POWERS}
            energy={s.energy?.[bar] ?? 0}
            max={F4_MAX_ENERGY}
            active={power}
            disabled={!canPlay}
            onPick={(p) => setPower(power === p ? null : p)}
            enemyEnergy={cfg.mode === 'local' ? undefined : (s.energy?.[1 - viewer] ?? 0)}
            className="max-w-[560px]"
          />
        )}
      </div>
      <EndModal open={m.over} delay={conMomenti() ? SVUOTA_MS + 1900 : 1900} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}

const Colore = ({ p }: { p: number }) => {
  const { nomi, colori } = PEZZI
  return <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full" style={{ background: colori[p] }} />{nomi[p].toLowerCase()}</span>
}

/** quando si apre la sbarra: prima si guarda la quaterna */
const SVUOTA_MS = 2500
/** altezza della griglia */
const GH = 6.44
/** griglia in piedi sul tavolo, coi buchi veri: i gettoni ci cadono dentro */
const CORPO = (() => {
  const s = formaTonda(COLS + 0.5, GH, 0.35)
  for (let i = 0; i < COLS * ROWS; i++) {
    const h = new THREE.Path()
    h.absarc((i % COLS) - 3, GH / 2 - 0.72 - Math.floor(i / COLS), 0.41, 0, Math.PI * 2, true)
    s.holes.push(h)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 20 })
  return g
})()
const FILO = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(formaTonda(COLS + 0.62, GH + 0.12, 0.4).getSpacedPoints(80).slice(0, -1).map((p) => new THREE.Vector3(p.x, p.y, 0)), true), 160, 0.045, 6, true)
function Griglia({ aperta }: { aperta: boolean }) {
  const sbarra = useRef<THREE.Mesh>(null)
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current = aperta ? Math.min(1, t.current + dt / 0.3 / speedFactor()) : 0
    if (sbarra.current) sbarra.current.position.x = liscia(t.current) * 7.6
  })
  const tp = useTappeto()
  const c = '#6e3517'
  return (
    <group position={[0, GH / 2, 0]}>
      {[0.13, -0.26].map((z) => (
        <mesh key={z} geometry={CORPO} position-z={z} castShadow>
          <Legno color={c} misura={5} luce={1.3} />
        </mesh>
      ))}
      <mesh geometry={FILO} position-z={0}>
        <Ottone color={tp.filo} />
      </mesh>
      {/* la sbarra che tiene su i gettoni */}
      <mesh ref={sbarra} position={[0, -GH / 2 + 0.1, 0]} castShadow>
        <boxGeometry args={[COLS + 0.2, 0.12, 0.34]} />
        <Ottone color={tp.filo} />
      </mesh>
      {[-1, 1].map((l) => (
        <mesh key={l} position={[l * 3.86, -GH / 2 + 0.9, 0]} castShadow>
          <boxGeometry args={[0.3, 1.8, 2.1]} />
          <Legno color={c} asse="y" />
        </mesh>
      ))}
    </group>
  )
}
/** gettone che cade nella colonna e rimbalza */
function Cade({ at, da, su, vince, via, children, onClick }: { at: V3; da: number | null; su: boolean; vince: number; /** la griglia si svuota: il numero serve a non farli cadere tutti uguali */ via: number | null; children: React.ReactNode; onClick?: () => void }) {
  const g = useRef<THREE.Group>(null)
  const v = useRef({ y: da ?? at[1], v: 0, fermo: da === null, t: 0 })
  const libero = useRef<{ t: number; p: THREE.Vector3; v: THREE.Vector3; giro: number; fermo: boolean } | null>(null)
  useFrame(({ clock }, dt) => {
    const o = g.current
    if (!o) return
    const c = v.current
    if (via !== null) {
      const d = Math.min(dt, 0.04) / speedFactor(), w = (libero.current ??= { t: 0, p: new THREE.Vector3(at[0], at[1], o.position.z), v: new THREE.Vector3(), giro: 0, fermo: false })
      w.t += d
      if (w.fermo || w.t < 0.22 + (ROWS - 1 - Math.floor(via / COLS)) * 0.035 + ((via * 7) % 5) * 0.012) return
      w.v.y -= 21 * d
      w.p.addScaledVector(w.v, d)
      // sotto la griglia: rimbalza, si corica e rotola verso chi guarda
      if (w.p.y < 0.16) {
        w.p.y = 0.16
        if (Math.abs(w.v.y) > 2 && via % 3 === 0) sfx('drop', 0.5)
        w.v.set((Math.sin(via * 9.7) * 3.2 + w.v.x) * 0.62, Math.abs(w.v.y) * 0.38, w.v.z ? w.v.z * 0.6 : 1.7 + ((via * 37) % 30) / 9)
        if (w.v.y < 0.9) w.fermo = true
      }
      const piega = w.fermo ? 1 : Math.min(1, Math.max(0, w.p.z * 1.4))
      o.position.copy(w.p)
      o.scale.setScalar(1)
      o.rotation.set(-piega * (Math.PI / 2), 0, 0)
      return
    }
    libero.current = null
    o.rotation.x = 0
    if (!c.fermo) {
      const d = Math.min(dt, 0.04) / speedFactor()
      if (su) {
        c.y += (at[1] - c.y) * Math.min(1, d * 9)
        if (Math.abs(at[1] - c.y) < 0.01) c.fermo = true
      } else {
        c.v -= 34 * d
        c.y += c.v * d
        if (c.y <= at[1]) {
          c.y = at[1]
          c.v = -c.v * 0.32
          if (c.v < 1.1) c.fermo = true
        }
      }
    } else c.y = at[1]
    o.position.set(at[0], c.y, 0)
    if (vince >= 0) {
      c.t += dt
      const k = Math.max(0, c.t - (0.45 + vince * 0.2) * speedFactor())
      o.position.z = k > 0 ? Math.min(0.22, k) : 0
      o.scale.setScalar(k > 0 ? 1 + Math.sin(clock.elapsedTime * 6 - vince) * 0.05 : 1)
    }
  })
  return (
    <group ref={g} position={[at[0], da ?? at[1], 0]} onClick={onClick && ((e) => { e.stopPropagation(); onClick() })}>
      <group rotation-x={Math.PI / 2} position-z={-0.12}>{children}</group>
    </group>
  )
}
function Pronto({ x, vivo, children }: { x: number; vivo: boolean; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    g.current.position.x += (x - g.current.position.x) * (1 - Math.exp(-dt * 16))
    g.current.position.y = GH + 0.62 + Math.sin(clock.elapsedTime * 4) * 0.07
    g.current.rotation.y = vivo ? 0 : Math.sin(clock.elapsedTime * 1.6) * 0.6
  })
  return <group ref={g} position={[x, GH + 0.62, 0]}><group rotation-x={Math.PI / 2} position-z={-0.12}>{children}</group></group>
}
function Quaterna({ a, b }: { a: V3; b: V3 }) {
  const m = useRef<THREE.Mesh>(null)
  const t = useRef(0)
  const [A, d, q] = useMemo(() => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
    const d = B.clone().sub(A)
    return [A, d, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())] as const
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.join(), b.join()])
  useFrame((_, dt) => {
    if (!m.current) return
    t.current += dt / speedFactor()
    const k = Math.max(0.001, Math.min(1, (t.current - 0.5) / 0.75))
    m.current.scale.y = k
    m.current.position.copy(A).addScaledVector(d, k / 2)
    m.current.position.z = 0.5
  })
  return (
    <mesh ref={m} quaternion={q}>
      <capsuleGeometry args={[0.07, d.length(), 4, 10]} />
      <meshBasicMaterial color="#ffe39a" toneMapped={false} />
    </mesh>
  )
}
