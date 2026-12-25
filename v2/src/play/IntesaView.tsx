import { tinta } from '../core/tinta'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { teamOfIn } from '../core/engine'
import { burst, sfx, vibrate } from '../core/fx'
import { indiziDi } from '../games/intesa/indizi'
import { setAttempt } from '../core/daily'
import { current, diTurno, GIUDIZIO_MS, INDIZIO_MS, indizioValido, intesa, RISPOSTA_MS, roleOf, timeLeft, type IntesaMove, type IntesaState } from '../games/intesa/engine'
import { Ancora } from '../tre/ancore'
import { Partita, TastiNascosti, usePalco } from '../tre/palco'
import { basso, useVista, type V3 } from '../tre/scena'
import { conMomenti, useOra } from './pausa'
import { Clessidra } from '../tre/momenti/tavolo'
import { EndModal, PlayerTag, ScoreChip, Stamp } from './common'
import type { GameViewProps } from './GameView'
import { Legno, Ottone } from '../tre/legno'

type Act = IntesaMove extends infer T ? (T extends IntesaMove ? Omit<T, 'at'> : never) : never

/** Intesa dei Negletti: "Sul tavolo" (un telefono solo) e "In voce" (ognuno col suo telefono). */
export default function IntesaView({ cfg, remoteMoves, onRematch, elo, onOver, series, nextLabel }: GameViewProps) {
  const online = cfg.mode === 'online'
  const n = cfg.seats.length
  const [local, setLocal] = useState<string[]>([])
  const moves = online ? (remoteMoves ?? []) : local
  const s: IntesaState = useMemo(
    () => moves.reduce((st, j) => intesa.apply(st, JSON.parse(j) as IntesaMove), intesa.create(cfg.seed, n, cfg.opts)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [moves, cfg.seed],
  )
  const ora = useOra(cfg.mode === 'bot' || cfg.mode === 'local')
  const [now, setNow] = useState(ora)
  useEffect(() => {
    const t = setInterval(() => setNow(ora()), 150)
    return () => clearInterval(t)
  }, [])

  // una mossa alla volta: online la prima che arriva vince, le altre si scartano da sole
  const sent = useRef(-1)
  const push = (mv: Act) => {
    const full = { ...mv, at: Math.round(ora()) } as IntesaMove
    const daily = cfg.opts?.daily as string | undefined
    if (daily && mv.t === 'via' && !moves.length) setAttempt({ date: daily, done: false, started: true })
    if (!online) return setLocal((l) => [...l, JSON.stringify(full)])
    if (sent.current === moves.length || !cfg.roomCode) return
    sent.current = moves.length
    const code = cfg.roomCode
    import('../online/rooms').then(({ pushMove }) => pushMove(code, moves.length, full)).catch(() => (sent.current = -1))
  }

  const man = current(s)
  const left = timeLeft(s, now)
  const counting = s.phase === 'gioco' && now < s.runFrom
  /** tempo pieno della manche, per l'anello attorno al pulsante */
  const massimo = useRef(1)
  const nManche = s.manches.length
  const mancheVista = useRef(-1)
  if (mancheVista.current !== nManche) { mancheVista.current = nManche; massimo.current = left } else massimo.current = Math.max(massimo.current, left)
  const bot = cfg.mode === 'bot'
  /** si scrive: risposta (Allenamento e scritta) e indizi (scritta) */
  const typed = bot || s.scritta
  const viewer = online || bot ? (cfg.mySeat ?? 0) : null
  const role = viewer === null ? 'tavolo' : roleOf(s, viewer)
  const names = cfg.seats.map((x, i) => (i === viewer ? 'Tu' : x.name))

  // tempo scaduto e giudizio non dato: ci pensa il telefono
  useEffect(() => {
    if (s.phase === 'gioco' && left <= 0) push({ t: 'tempo' })
    else if (s.phase === 'prenotato' && s.bookedAt !== null && now - s.bookedAt >= (typed ? RISPOSTA_MS : GIUDIZIO_MS)) push({ t: 'esito', ok: !typed })
    else if (s.scritta && s.phase === 'gioco' && now >= s.runFrom && now - Math.max(s.clueFrom, s.runFrom) >= INDIZIO_MS) push({ t: 'salta' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, s.phase])

  // suoni del conto alla rovescia
  const sec = Math.ceil(left / 1000)
  const lastSec = useRef(sec)
  useEffect(() => {
    if (sec === lastSec.current) return
    lastSec.current = sec
    if (s.phase === 'gioco' && !counting && sec <= 10 && sec > 0) sfx(sec <= 5 ? 'tickUrgent' : 'tick')
    if (counting) sfx('count')
  }, [sec, s.phase, counting])

  // l'ultima parola giudicata: timbro e suono
  const [stamp, setStamp] = useState<{ text: string; color: 'pink' | 'blue' | 'gold' } | null>(null)
  const words = s.manches.reduce((t, m) => t + m.parole.length, 0)
  const seenWords = useRef(words)
  useEffect(() => {
    if (words <= seenWords.current) return
    seenWords.current = words
    const last = s.manches.flatMap((m) => m.parole).at(-1)
    if (!last) return
    const map = { giusta: ['GIUSTA!', 'gold', 'right'], sbagliata: ['SBAGLIATA', 'pink', 'miss'], passo: ['PASSO', 'blue', 'whoosh'], irregolare: ['IRREGOLARE!', 'pink', 'buzzer'] } as const
    const [text, color, sound] = map[last.esito]
    setStamp({ text: last.doppia ? `${text} ×2` : text, color })
    sfx(sound)
    if (last.esito === 'giusta') burst(0.5, 0.4, 40)
    else vibrate(60)
    const t = setTimeout(() => setStamp(null), 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words])

  // fine partita
  const result = s.phase === 'fine' ? intesa.result(s) : null
  const me = viewer ?? 0
  const myTeam = teamOfIn('intesa', me, n)
  const told = useRef(false)
  useEffect(() => {
    if (!result || told.current) return
    told.current = true
    onOver?.(result, myTeam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!result])
  const teamNames = s.coop ? ['Voi'] : s.teams.map((t, i) => `Squadra ${i + 1} (${t.map((p) => names[p]).join(', ')})`)
  const endInfo = useMemo(() => {
    if (!result) return null
    const mine = s.manches.filter((m) => m.guesser === me)
    const flags = [
      ...(mine.some((m) => m.parole.some((p) => p.esito === 'giusta' && (p.ms ?? 99999) < 3000)) ? ['telepatia'] : []),
      ...(mine.some((m) => !m.spareggio && m.parole.filter((p) => p.esito === 'giusta').length >= 10) ? ['dieci'] : []),
    ]
    return {
      result,
      viewerTeam: myTeam,
      teamNames,
      details: (
        <>
          {bot && <Record score={s.scores[0]} daily={!!cfg.opts?.daily} />}
          <Riepilogo s={s} names={names} />
        </>
      ),
      summary: { game: 'intesa' as const, flags, online, myScore: s.scores[s.coop ? 0 : myTeam], oppScore: s.coop ? 0 : s.scores[1 - myTeam] },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!result])

  const total = s.teams.length * s.manchePerSquadra
  const played = s.manches.filter((m) => !m.spareggio).length
  const next = s.phase === 'pronti' ? nextPlan(s) : null
  const turnTeam = man && s.phase !== 'pronti' ? man.team : next?.team
  const canDouble = s.raddoppio && !s.double && turnTeam !== undefined && s.doubles[turnTeam] > 0 && (s.phase === 'pronti' || (s.phase === 'gioco' && !counting))
  const isMyTeam = (team?: number) => viewer === null || (team !== undefined && s.teams[team].includes(viewer))
  const showWord = s.phase !== 'pronti' && s.phase !== 'fine' && !counting && role !== 'indovino'
  const urgent = s.phase === 'gioco' && !counting && sec <= 10

  /* ---------------- tavolo in 3D ---------------- */
  const prenota = !typed && s.phase === 'gioco' && !counting && (role === 'indovino' || role === 'tavolo')
  const viste = cfg.seats.map((_, i) => i).filter((i) => i !== viewer)
  const posti = (alto: boolean, w: number, d: number) => {
    const passo = Math.min(alto ? 2.5 : 3.1, (w + (alto ? 0.4 : 2)) / viste.length)
    return Object.fromEntries(viste.map((p, i) => {
      const k = i - (viste.length - 1) / 2
      return [p, { at: [k * passo, -0.42, -d / 2 - 0.95 + Math.abs(k) * 0.18] as V3, yaw: -k * 0.08, s: alto ? (viste.length > 4 ? 0.8 : viste.length > 3 ? 0.95 : 1.2) : 1.35, place: 'top' as const }]
    }))
  }
  const barraH = s.phase === 'pronti' ? 230 : typed ? 150 : 170
  const corto = useVista((v) => basso(v.w, v.h))
  const stretto = useVista((v) => basso(v.w, v.h) && v.w < 760)
  const palco = usePalco(n, viewer ?? -1, { mano: barraH, posti, gradi: [29, 40], largo: [13, 7], alto: [7.6, 8.4] })
  const ruolo = (i: number) => {
    const r = s.phase === 'pronti' ? (next?.guesser === i ? 'indovino' : next && s.teams[next.team].includes(i) ? 'suggeritore' : 'avversario') : roleOf(s, i)
    return <span className={clsx('font-cifre uppercase', r === 'indovino' ? 'text-oro' : r === 'suggeritore' ? 'text-mio' : 'text-muted')}>{s.coop || r !== 'avversario' ? r : `sq. ${teamOfIn('intesa', i, n) + 1}`}</span>
  }
  const intero = s.phase === 'gioco' || s.phase === 'prenotato' ? Math.max(0, Math.min(1, left / Math.max(1, massimo.current))) : 1
  const soloIndizi = stretto && typed && !counting && !showWord
  const bottone: V3 = corto ? [palco.w * (stretto ? 0.42 : 0.37), 0, palco.d * 0.2] : palco.alto ? [0, 0, palco.d * 0.33] : [palco.w * 0.4, 0, palco.d * 0.14]
  const clessidra: V3 = corto ? [-palco.w * 0.39, 0, palco.d * 0.2] : palco.alto ? [palco.w / 2 - 0.95, 0, bottone[2] - 0.1] : [-palco.w * 0.4, 0, palco.d * 0.14]
  return (
    <Partita
      game="intesa"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer ?? -1}
      current={s.phase === 'pronti' ? (next?.guesser ?? -1) : (man?.guesser ?? -1)}
      over={s.phase === 'fine'}
      vincitori={result ? cfg.seats.map((_, i) => i).filter((i) => s.coop || result.winners.includes(teamOfIn('intesa', i, n))) : null}
      mano={barraH}
      info={ruolo}
      me={viewer === null ? <span className="hidden" /> : <PlayerTag seat={cfg.seats[viewer]} active={role === 'indovino'} align="left" info={ruolo(viewer)} />}
      barra={
        s.coop ? (
          <ScoreChip label="Parole" value={s.scores[0]} />
        ) : (
          <>
            <ScoreChip label="Sq. 1" value={s.scores[0]} />
            <ScoreChip label="Sq. 2" value={s.scores[1]} color="pink" />
          </>
        )
      }
      scena={<>
        <Clessidra at={clessidra} s={corto ? 0.42 : palco.alto ? 0.46 : 0.56} resta={intero} corre={s.phase === 'gioco' && !counting} urgente={urgent && conMomenti()} giro={nManche} />
        <Pulsantone at={bottone} s={palco.alto ? 1 : 0.86} resta={intero} acceso={prenota} urgente={urgent} premuto={s.phase === 'prenotato'} onClick={prenota ? () => push({ t: 'prenoto' }) : undefined} />
      </>}
    >
      {s.phase !== 'pronti' && s.phase !== 'fine' && (
        <>
          {/* parte dal bordo lontano e cresce verso di noi: così non sale mai sulle targhette */}
          <Ancora at={[0, 0.1, -palco.d * (palco.alto ? 0.41 : 0.4)]} verso="giu" className="z-20">
            <div className="flex w-[min(90vw,34rem)] landscape:w-[28rem] [@media(max-height:480px)_and_(orientation:landscape)]:w-[19rem] flex-col items-center gap-1.5 text-center">
              {/* telefono piccolo di lato: a chi indovina bastano gli indizi, l'insegna ruberebbe il loro posto */}
              {soloIndizi ? s.double && <span className="rounded-full bg-oro px-2 font-display text-xs text-fondo-950">×2</span> : <div className="insegna-parola relative flex min-h-14 w-full items-center justify-center px-4 py-1 [@media(max-height:480px)_and_(orientation:landscape)]:min-h-11 [@media(max-height:480px)_and_(orientation:landscape)]:py-0.5">
                <AnimatePresence mode="wait">
                  <motion.p key={counting ? 'pronti' : showWord ? s.word : 'nascosta'} className={clsx('break-words font-display uppercase', showWord ? 'text-3xl text-white sm:text-4xl' : 'text-xl text-muted sm:text-3xl')} initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ rotateX: -90, opacity: 0 }} transition={{ duration: 0.18 }}>
                    {counting ? 'Pronti…' : showWord ? s.word : typed ? 'Leggi gli indizi…' : 'Ascolta gli indizi…'}
                  </motion.p>
                </AnimatePresence>
                {s.double && <span className="absolute right-2 top-1 rounded-full bg-oro px-2 py-0.5 font-display text-xs text-fondo-950">×2</span>}
              </div>}
              {typed && !counting && <Clues s={s} now={now} bot={bot} names={names} stretti={corto || palco.alto} />}
            </div>
          </Ancora>
          <Ancora at={[bottone[0], 0.75, bottone[2]]} className="pointer-events-none z-20">
            <div className="text-center font-display text-white drop-shadow-[0_2px_0_#000]">
              <p className={clsx('tabular text-4xl leading-none', urgent && 'text-oro')}>{counting ? Math.ceil((s.runFrom - now) / 1000) : sec}</p>
              {prenota && <p className="text-sm">PRENOTO</p>}
            </div>
          </Ancora>
        </>
      )}
      {prenota && <TastiNascosti mosse={[{ id: 'prenoto', testo: 'Prenoto', fai: () => push({ t: 'prenoto' }) }]} />}

      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        {s.phase === 'pronti' && next ? (
          <motion.div key={`p-${s.manches.length}`} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="pannello w-full max-w-md rounded-3xl p-4 text-center">
            <p className="font-cifre text-xs uppercase tracking-widest text-muted">{next.spareggio ? 'Spareggio · 15 secondi, una parola' : `Manche ${Math.min(played + 1, total)} di ${total}`}{!s.coop ? ` · Squadra ${next.team + 1}` : ''}</p>
            <p className="font-display text-xl">Indovina {names[next.guesser]}</p>
            <p className="mt-1 text-sm text-muted">
              {viewer === null
                ? `${cfg.seats[next.guesser].name}, non guardare lo schermo! Il telefono va a chi suggerisce: ${s.teams[next.team].filter((p) => p !== next.guesser).map((p) => cfg.seats[p].name).join(' e ')}.`
                : viewer === next.guesser
                  ? typed ? 'Tu indovini: leggi gli indizi e scrivi la risposta (quando inizi a scrivere il tempo si ferma, hai 10 secondi).' : 'Tu indovini: ascolta gli indizi e premi il pulsante rosso quando hai la risposta.'
                  : isMyTeam(next.team)
                    ? typed ? 'Tu suggerisci: scrivi una parola a testa, a turno, entro 10 secondi.' : 'Tu suggerisci: una parola a testa, a turno.'
                    : 'Tocca agli altri: controlla che gli indizi siano regolari.'}
            </p>
            {s.manches.length > 0 && <p className="mt-1 text-xs text-muted">Ultima manche: {current(s)?.parole.filter((p) => p.esito === 'giusta').length ?? 0} parole indovinate.</p>}
            <div className="mt-3 flex gap-2">
              {isMyTeam(next.team) && <button data-mossa="via" onClick={() => push({ t: 'via' })} className="tasto flex-1 rounded-2xl py-3 font-display text-lg">Via!</button>}
              {canDouble && isMyTeam(next.team) && !next.spareggio && <DoubleBtn left={s.doubles[next.team]} onClick={() => push({ t: 'raddoppio' })} />}
            </div>
            {s.double && <p className="mt-2 text-sm text-oro">La prima parola vale doppio!</p>}
          </motion.div>
        ) : s.phase !== 'fine' ? (
          <>
            {/* di lato sui telefoni piccoli lo spazio serve agli indizi: il conto sta già in alto a destra */}
            <p className={clsx('consiglio !py-1 !text-xs text-muted', stretto && 'hidden')}>
              {man?.spareggio ? 'Spareggio, una parola' : `Manche ${Math.min(played, total)} di ${total}`}{turnTeam !== undefined && !s.coop ? ` · Squadra ${turnTeam + 1}` : ''} · Indovinate: {man?.parole.filter((p) => p.esito === 'giusta').length ?? 0}
            </p>
            {typed ? (
              <Typed s={s} role={role} viewer={viewer ?? 0} bot={bot} counting={counting} names={names} now={now} push={push} canDouble={canDouble} />
            ) : s.phase === 'prenotato' ? (
              <Judge role={role} guesser={names[man!.guesser]} left={GIUDIZIO_MS - (now - (s.bookedAt ?? now))} onJudge={(ok) => push({ t: 'esito', ok })} />
            ) : (
              <div className="flex w-full max-w-md flex-col items-center gap-2 [@media(max-height:480px)]:max-w-[48vw]">
                {(role === 'suggeritore' || role === 'tavolo') && (
                  <div className="flex w-full gap-2">
                    {!man?.spareggio && (
                      <button data-mossa="passo" disabled={counting || s.passes <= 0} onClick={() => push({ t: 'passo' })} className="flex-1 rounded-2xl border-2 border-filo/60 bg-fondo-950/85 py-2.5 font-display text-mio disabled:opacity-40">
                        Passo ({s.passes})
                      </button>
                    )}
                    {canDouble && !man?.spareggio && <DoubleBtn left={s.doubles[man!.team]} onClick={() => push({ t: 'raddoppio' })} />}
                  </div>
                )}
                {!s.coop && (role === 'avversario' || role === 'tavolo') && (
                  <button disabled={counting} onClick={() => push({ t: 'irregolare' })} className="w-full rounded-2xl border-2 border-suo/70 bg-fondo-950/85 py-2.5 font-display text-suo disabled:opacity-40">
                    Irregolare! <span className="text-xs text-muted">(-1 punto)</span>
                  </button>
                )}
              </div>
            )}
          </>
        ) : null}
      </div>

      <Stamp text={stamp?.text ?? ''} show={!!stamp} color={stamp?.color} at="center" />
      <EndModal open={!!result} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} delay={900} />
    </Partita>
  )
}

/** il pulsante rosso al centro del tavolo, con l'anello del tempo che si consuma */
function Pulsantone({ at, s, resta, acceso, urgente, premuto, onClick }: { at: V3; s: number; resta: number; acceso: boolean; urgente: boolean; premuto: boolean; onClick?: () => void }) {
  const testa = useRef<THREE.Group>(null)
  const m = useRef<THREE.MeshStandardMaterial>(null)
  const spicchi = 60
  const vivi = Math.ceil(resta * spicchi)
  const im = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const viva = new THREE.Color(urgente ? tinta('suo') : tinta('mio')), morta = new THREE.Color('#3a2416')
    for (let i = 0; i < spicchi; i++) {
      const a = (i / spicchi) * Math.PI * 2
      o.position.set(Math.sin(a) * 1.42, 0.06, -Math.cos(a) * 1.42)
      o.rotation.y = -a
      o.updateMatrix()
      im.current?.setMatrixAt(i, o.matrix)
      im.current?.setColorAt(i, i < vivi ? viva : morta)
    }
    if (im.current) {
      im.current.instanceMatrix.needsUpdate = true
      if (im.current.instanceColor) im.current.instanceColor.needsUpdate = true
    }
  }, [vivi, urgente])
  useFrame(({ clock }, dt) => {
    if (testa.current) testa.current.position.y += ((premuto ? 0.2 : 0.38) - testa.current.position.y) * Math.min(1, dt * 18)
    if (m.current) m.current.emissiveIntensity = acceso ? 0.7 + Math.sin(clock.elapsedTime * 5) * 0.3 : premuto ? 1.2 : 0.1
  })
  return (
    <group position={at} scale={s}>
      <instancedMesh ref={im} args={[undefined, undefined, spicchi]}><boxGeometry args={[0.1, 0.06, 0.24]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
      <mesh position-y={0.16} castShadow><cylinderGeometry args={[1.16, 1.24, 0.32, 40]} /><Legno color="#5a2c14" /></mesh>
      <mesh position-y={0.33} rotation-x={Math.PI / 2}><torusGeometry args={[1.06, 0.05, 8, 48]} /><Ottone /></mesh>
      <group ref={testa} position-y={0.38} onClick={onClick && ((e) => { e.stopPropagation(); onClick() })}>
        <mesh castShadow><cylinderGeometry args={[0.92, 0.94, 0.3, 40]} /><meshStandardMaterial color="#6e1a12" roughness={0.3} /></mesh>
        <mesh position-y={0.14} scale={[1, 0.34, 1]} castShadow><sphereGeometry args={[0.92, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial ref={m} color="#b8291c" emissive="#e0402a" roughness={0.22} /></mesh>
      </group>
    </group>
  )
}

/** chi gioca la prossima manche (lo stesso calcolo del motore, senza toccare lo stato) */
function nextPlan(s: IntesaState) {
  const probe = intesa.apply(s, { t: 'via', at: 0 })
  return probe.manches.length > s.manches.length ? current(probe) ?? null : null
}

function DoubleBtn({ left, onClick }: { left: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex-1 rounded-2xl border-2 border-oro/70 bg-fondo-950/85 px-3 py-2.5 font-display text-oro">
      Raddoppio ({left})
    </button>
  )
}

function Judge({ role, guesser, left, onJudge }: { role: string; guesser: string; left: number; onJudge: (ok: boolean) => void }) {
  const judge = role === 'suggeritore' || role === 'tavolo'
  return (
    <div className="w-full max-w-md text-center">
      <p className="font-display text-lg">Prenotato! Risponde {guesser}</p>
      <div className="mx-auto mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-oro transition-[width] duration-150" style={{ width: `${Math.max(0, left / GIUDIZIO_MS) * 100}%` }} />
      </div>
      {judge ? (
        <div className="mt-3 flex gap-2">
          <button onClick={() => onJudge(true)} className="tasto flex-1 rounded-2xl py-3 font-display text-lg">
            Giusta
          </button>
          <button onClick={() => onJudge(false)} className="flex-1 rounded-2xl border border-suo/70 py-3 font-display text-lg text-suo">
            Sbagliata
          </button>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">Decidono i suggeritori (se nessuno tocca, vale come giusta).</p>
      )}
    </div>
  )
}

function Riepilogo({ s, names }: { s: IntesaState; names: string[] }) {
  return (
    <div className="max-h-48 space-y-1.5 overflow-y-auto text-left text-sm">
      {s.manches.map((m, i) => (
        <p key={i}>
          <b className="text-mio">{m.spareggio ? 'Spareggio' : s.coop ? `Manche ${i + 1}` : `Sq. ${m.team + 1}`}</b> · {names[m.guesser]}: {m.parole.filter((p) => p.esito === 'giusta').map((p) => p.w).join(', ') || 'nessuna'}
          {!m.spareggio && <span className="text-muted"> ({m.punti > 0 ? '+' : ''}{m.punti})</span>}
        </p>
      ))}
    </div>
  )
}

/** gli indizi della parola in corso: scritti dai suggeritori o detti dai bot, una parola ogni 2,5 secondi */
function Clues({ s, now, bot, names, stretti }: { s: IntesaState; now: number; bot: boolean; names: string[]; /** poco spazio: dal quarto indizio in poi scritte più piccole */ stretti?: boolean }) {
  const list = bot ? botClues(s, now).map((w, i) => ({ by: 1 + (i % 2), w })) : s.clues
  return (
    <div className="flex min-h-7 w-full flex-wrap justify-center gap-1">
      <AnimatePresence>
        {list.map((c, i) => (
          <motion.span key={`${s.word}-${i}`} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={clsx('rounded-full border-2 bg-fondo-950/90 font-semibold', list.length > (stretti ? 2 : 5) ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm', i % 2 ? 'border-suo/60 text-suo' : 'border-filo/60 text-mio')} title={names[c.by]}>
            {c.w}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  )
}

export const BOT_CLUE_MS = 2500
/** quante parole delle frasi dei bot si vedono: il tempo della parola in corso (fermo col Prenoto) diviso 2,5 s */
export function botClues(s: IntesaState, now: number) {
  const all = indiziDi(s.word ?? '')
  const running = s.phase === 'gioco' && now > s.runFrom ? now - s.runFrom : 0
  const spent = s.usedMs + running - s.wordStart
  return all.slice(0, Math.min(all.length, Math.floor(spent / BOT_CLUE_MS) + 1))
}

type Push = (mv: Act) => void
/** comandi di Allenamento e scritta: si scrivono risposta e indizi */
function Typed({ s, role, viewer, bot, counting, names, now, push, canDouble }: { s: IntesaState; role: string; viewer: number; bot: boolean; counting: boolean; names: string[]; now: number; push: Push; canDouble: boolean }) {
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  const man = current(s)
  const word = s.word ?? ''
  useEffect(() => setText(''), [word])
  if (!man) return null
  const guesser = role === 'indovino'
  const myClue = !guesser && diTurno(s) === viewer
  const booked = s.phase === 'prenotato'
  const send = () => {
    const w = text.trim()
    if (!w) return
    if (guesser) {
      if (!booked) push({ t: 'prenoto' })
      push({ t: 'risposta', w })
      setText('')
    } else if (indizioValido(word, w)) {
      push({ t: 'indizio', w, by: viewer })
      setText('')
    } else {
      setBad(true)
      setTimeout(() => setBad(false), 1500)
    }
  }
  const turnLeft = Math.max(0, INDIZIO_MS - (now - Math.max(s.clueFrom, s.runFrom)))
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-2 [@media(max-height:480px)]:max-w-[48vw]">
      {booked && <div className="h-1.5 w-40 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-oro" style={{ width: `${(Math.max(0, RISPOSTA_MS - (now - (s.bookedAt ?? now))) / RISPOSTA_MS) * 100}%` }} /></div>}
      {(guesser || myClue) && !counting ? (
        <form
          className="flex w-full gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <input
            value={text}
            autoFocus
            enterKeyHint="send"
            autoCapitalize="off"
            autoComplete="off"
            onChange={(e) => {
              setText(e.target.value)
              // l'indovino che inizia a scrivere prenota: il tempo si ferma, 10 secondi per rispondere
              if (guesser && !booked && e.target.value.trim()) push({ t: 'prenoto' })
            }}
            placeholder={guesser ? 'Scrivi la risposta…' : 'Il tuo indizio (una parola)'}
            aria-label={guesser ? 'Risposta' : 'Indizio'}
            className={clsx('min-w-0 flex-1 rounded-2xl border bg-fondo-950/80 px-4 py-3 text-lg outline-none', bad ? 'border-suo' : 'border-filo/60 focus:border-mio')}
          />
          <button type="submit" className="tasto rounded-2xl px-4 font-display">
            {guesser ? 'Rispondi' : 'Invia'}
          </button>
        </form>
      ) : (
        <p className="text-sm text-muted">{booked ? `${names[man.guesser]} sta scrivendo la risposta…` : counting ? '' : `Tocca a ${names[diTurno(s)] ?? '…'} scrivere l’indizio (${Math.ceil(turnLeft / 1000)} s)`}</p>
      )}
      {bad && <p className="text-xs text-suo">Una parola sola, e senza pezzi della parola segreta.</p>}
      {myClue && !counting && <p className="text-xs text-muted">Tocca a te: {Math.ceil(turnLeft / 1000)} secondi</p>}
      {!booked && !man.spareggio && (bot ? guesser : !guesser && role === 'suggeritore') && (
        <div className="flex w-full gap-2">
          <button disabled={counting || s.passes <= 0} onClick={() => push({ t: 'passo' })} className="flex-1 rounded-2xl border-2 border-filo/60 bg-fondo-950/85 py-2.5 font-display text-mio disabled:opacity-40">
            Passo ({s.passes})
          </button>
          {canDouble && <DoubleBtn left={s.doubles[man.team]} onClick={() => push({ t: 'raddoppio' })} />}
        </div>
      )}
    </div>
  )
}

const RECORD_KEY = 'bisca-negletti:intesa-record'
/** Allenamento: il record di punti su questo telefono */
function Record({ score, daily }: { score: number; daily: boolean }) {
  const [prev] = useState(() => Number(localStorage.getItem(RECORD_KEY) ?? 0) || 0)
  useEffect(() => {
    if (score > prev) localStorage.setItem(RECORD_KEY, String(score))
  }, [score, prev])
  return (
    <p className="mb-2 text-center font-display text-lg">
      {score} {Math.abs(score) === 1 ? 'punto' : 'punti'}{daily ? ' nella Sfida del giorno' : ''} ·{' '}
      {score > prev ? <span className="text-oro">nuovo record!</span> : <span className="text-muted">record {prev}</span>}
    </p>
  )
}
