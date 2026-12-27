import { tinta } from '../core/tinta'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Bomb, Move, Radar, RotateCw, Shield, Shuffle, Waves } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { createRng } from '../core/rng'
import { speedFactor } from '../core/settings'
import { berths, untouched, crossCells, FLEET, MAX_ENERGY, N, navaleCost, randomFleet, scanCells, SHIP_NAMES, type NavaleMove, type NavalePower, type NavaleState } from '../games/navale/engine'
import { Button } from '../ui/Button'
import { HOT, useHotSeats } from './hot'
import { inGroppa, SILURO_MS } from '../tre/momenti/siluro'
import { conMomenti } from './pausa'
import { cheer, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, useHandoff, isMe } from './common'
import { clutch } from './Clutch'
import type { GameViewProps } from './GameView'
import { useFacts, useMatch } from './useMatch'
import { shake as scossa } from './shake'
import { Ancora } from '../tre/ancore'
import { Angoli, Bolla, caselle, Colpo, Fascio, Mare, Modello, mondo, Nave, Siluro, Velo, type Vasca } from '../tre/mare'
import { Partita, TastiNascosti, usePalco } from '../tre/palco'
import { basso, useVista, type V3 } from '../tre/scena'
import { PowerBar, type PowerDef } from './PowerBar'
import { hasPower, powerLeft } from '../core/picks'

/** secondi (a velocità normale) prima che il colpo tocchi la casella: il siluro ci arriva correndo sulla linea */
const MISSILE = 0.42
const torpedoAt = (steps: number) => 0.15 + steps * 0.08
/** quante caselle fa il siluro prima di arrivare a cell */
const stepsTo = (cell: number, col: boolean) => (col ? Math.floor(cell / N) : cell % N)

const powersFor = (s: { oldCosts?: boolean; costsV2?: boolean; fired?: [boolean, boolean] }, me: number): PowerDef<NavalePower>[] => [
  { id: 'radar', name: 'Radar', text: 'spia un 3×3', icon: <Radar size={18} />, cost: navaleCost(s).radar },
  { id: 'shield', name: 'Scudo', text: 'para un colpo', icon: <Shield size={18} />, cost: navaleCost(s).shield },
  { id: 'bomb', name: 'Bomba', text: '5 caselle a croce', icon: <Bomb size={18} />, cost: navaleCost(s).bomb },
  { id: 'torpedo', name: 'Siluro', text: s.fired ? (s.fired[me] ? 'già lanciato' : 'uno a partita') : 'riga o colonna', icon: <Waves size={18} />, cost: navaleCost(s).torpedo, off: s.fired?.[me] },
  { id: 'move', name: 'Manovra', text: 'sposti una nave', icon: <Move size={18} />, cost: navaleCost(s).move },
]

/** l'ultimo colpo ha mandato a fondo una nave */
const cavalcata = (s: NavaleState) => conMomenti() && !!s.last && (s.last.shots ?? [s.last.shot]).some((x) => x.sunk !== null)

export default function NavaleView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<NavaleState, NavaleMove>(cfg, remoteMoves)
  const s = m.state
  const f = speedFactor()
  const local = cfg.mode === 'local'

  // passa il telefono: il cambio di giocatore arriva dopo aver visto l'esito del proprio colpo
  const [shownTurn, setShownTurn] = useState(s.turn)
  useEffect(() => {
    if (!local) return setShownTurn(s.turn)
    const t = setTimeout(() => setShownTurn(s.turn), (s.phase === 'battle' && s.last ? 1700 + (cavalcata(s) ? SILURO_MS : 0) : 0) * f)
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
  const [sel, setSel] = useState<number | null>(null)
  const [drag, setDrag] = useState<{ k: number; off: number; start: number; moved: boolean; preview: number[] | null } | null>(null)
  const nonVa = () => { scossa(0.2); vibrate(30) }
  const isHoriz = (cells: number[]) => cells.length > 1 && Math.abs(cells[1] - cells[0]) === 1
  const shipAt = (cells: number[], anchor: number, horiz: boolean) => {
    const r = Math.floor(anchor / N)
    const c = anchor % N
    const len = cells.length
    if (r < 0 || c < 0 || (horiz ? c + len > N : r + len > N) || r >= N) return null
    return Array.from({ length: len }, (_, i) => (horiz ? anchor + i : anchor + i * N))
  }
  const fits = (k: number, cells: number[] | null) => !!cells && !draft.some((o, j) => j !== k && o.some((x) => cells.includes(x)))
  const setShip = (k: number, cells: number[]) => setDraft((d) => d.map((o, j) => (j === k ? cells : o)))
  const rotate = (k: number) => {
    const cells = draft[k].slice().sort((a, b) => a - b)
    const horiz = !isHoriz(cells)
    // prova a ruotare sul posto, se non ci sta sposta un po' indietro
    for (let back = 0; back < cells.length; back++) {
      const a = horiz ? cells[0] - back : cells[0] - back * N
      if (a < 0 || (horiz && Math.floor(a / N) !== Math.floor(cells[0] / N))) break
      const cand = shipAt(cells, a, horiz)
      if (fits(k, cand)) { setShip(k, cand!); sfx('shipPlace'); return }
    }
    nonVa()
  }
  const onDown = (cell: number) => {
    const k = draft.findIndex((o) => o.includes(cell))
    if (k < 0) {
      // tocco su acqua con una nave selezionata: la sposto lì
      if (sel !== null) {
        const cells = draft[sel].slice().sort((a, b) => a - b)
        const cand = shipAt(cells, cell, isHoriz(cells))
        if (fits(sel, cand)) { setShip(sel, cand!); sfx('shipPlace') } else nonVa()
      }
      return
    }
    const sorted = draft[k].slice().sort((a, b) => a - b)
    setDrag({ k, off: sorted.indexOf(cell), start: cell, moved: false, preview: null })
  }
  const onMove = (cx: number, cy: number) => {
    if (!drag) return
    const cell = Math.max(0, Math.min(N - 1, cy)) * N + Math.max(0, Math.min(N - 1, cx))
    if (cell === drag.start && !drag.moved) return
    const sorted = draft[drag.k].slice().sort((a, b) => a - b)
    const horiz = isHoriz(sorted)
    const r = Math.floor(cell / N) - (horiz ? 0 : drag.off)
    const c = (cell % N) - (horiz ? drag.off : 0)
    const rr = Math.max(0, Math.min(N - (horiz ? 1 : sorted.length), r))
    const cc = Math.max(0, Math.min(N - (horiz ? sorted.length : 1), c))
    setDrag({ ...drag, moved: true, preview: shipAt(sorted, rr * N + cc, horiz) })
  }
  const onUp = () => {
    if (!drag) return
    if (!drag.moved) {
      // tocco: la prima volta seleziona, la seconda ruota
      if (sel === drag.k) rotate(drag.k)
      else setSel(drag.k)
    } else if (drag.preview && fits(drag.k, drag.preview)) {
      setShip(drag.k, drag.preview)
      setSel(drag.k)
      sfx('shipPlace')
    } else {
      nonVa()
    }
    setDrag(null)
  }

  // come arriva l'ultimo colpo: il missile cade, la bomba si allarga dal centro, il siluro corre sulla linea
  const lastMove = m.history.at(-1)?.move
  const torpedoCol = lastMove?.t === 'torpedo' && 'col' in lastMove
  const bombAt = lastMove?.t === 'bomb' ? lastMove.cell : null
  const impactOf = (cell: number) => (s.last?.power === 'torpedo' ? torpedoAt(stepsTo(cell, torpedoCol)) : s.last?.power === 'bomb' && cell !== bombAt ? MISSILE + 0.12 : MISSILE)
  /** navi affondate dall'ultima mossa, con i secondi che mancano all'impatto */
  const sinking = (by: number, ship: number) => {
    const x = s.last?.by === by ? (s.last.shots ?? [s.last.shot]).find((k) => k.sunk === ship) : undefined
    return x && impactOf(x.cell)
  }
  /** i colpi del giocatore by sulla vasca dell'altro */
  const marks = (by: number) => {
    const target = s.ships[1 - by]
    const sunkCells = new Map(s.shots[by].filter((x) => x.sunk !== null).flatMap((x) => (target?.[x.sunk!] ?? []).map((c) => [c, x.sunk!] as const)))
    const now = new Set(s.last?.by === by ? (s.last.shots ?? [s.last.shot]).map((x) => x.cell) : [])
    return s.shots[by].map((x) => {
      const ship = sunkCells.get(x.cell)
      return <Colpo key={x.cell} shot={x} verso={by === viewer ? 1 : -1} fresco={now.has(x.cell)} at={impactOf(x.cell)} modo={s.last?.power === 'torpedo' ? 'torpedo' : s.last?.power === 'bomb' && x.cell !== bombAt ? 'blast' : 'missile'} relitto={ship !== undefined} relittoFra={ship === undefined ? undefined : sinking(by, ship)} />
    })
  }
  const torpedoRun = (by: number) => {
    const end = s.last?.by === by && s.last.power === 'torpedo' ? s.last.shots?.at(-1) : undefined
    return end && <Siluro key={`t${s.shots[by].length}`} to={end.cell} col={torpedoCol} dura={torpedoAt(stepsTo(end.cell, torpedoCol))} />
  }

  // effetti del colpo appena sparato
  const [stamp, setStamp] = useState<{ text: string; color: 'gold' | 'pink' | 'blue' } | null>(null)
  const shotsKey = s.shots[0].length + s.shots[1].length
  useEffect(() => {
    if (!s.last) return
    const { shot, by } = s.last
    const t: number[] = []
    // una nave a fondo: si va dietro al siluro, e sul tavolo si torna a cose fatte
    if (cavalcata(s) && (by === viewer || local || cfg.spectator || s.winner !== null)) {
      const len = s.ships[1 - by]![(s.last.shots ?? [shot]).find((x) => x.sunk !== null)!.sunk!].length
      let vivo = true
      const via = inGroppa(len, `${SHIP_NAMES[len]} a fondo!`, () => {
        if (!vivo) return
        if (s.winner !== null) clutch('FLOTTA AFFONDATA!', by === viewer ? 'gold' : 'pink')
        cheer(cfg.seats[by])
        cheer(cfg.seats[1 - by], 'bad')
        vibrate([60, 40, 90])
        if (by === viewer) burst(0.5, 0.45, 50)
      })
      return () => {
        vivo = false
        via()
      }
    }
    const hitMs = impactOf(shot.cell) * 1000 * f
    if (s.last.blocked) {
      sfx('wall')
      setStamp({ text: 'SCUDO!', color: 'blue' })
      t.push(window.setTimeout(() => setStamp(null), 1300 * f))
      if (!s.last.shots?.length) return () => t.forEach(clearTimeout)
    }
    sfx(s.last.power === 'torpedo' ? 'torpedo' : 'missile')
    t.push(window.setTimeout(() => {
      if (shot.hit) {
        sfx(shot.sunk !== null ? 'sink' : 'boom')
        vibrate(shot.sunk !== null ? [60, 40, 90] : 40)
        if (shot.sunk !== null) {
          scossa(0.5)
          if (s.winner !== null) clutch('FLOTTA AFFONDATA!', by === viewer ? 'gold' : 'pink')
          const size = s.ships[1 - by]![shot.sunk].length
          setStamp({ text: `${SHIP_NAMES[size].toUpperCase()} AFFONDAT${size > 3 ? 'A' : 'O'}!`, color: 'pink' })
          cheer(cfg.seats[by])
          cheer(cfg.seats[1 - by], 'bad')
          if (by === viewer) burst(0.5, 0.45, 50)
        } else { scossa(0.2); setStamp({ text: 'COLPITO!', color: 'gold' }) }
      } else {
        sfx('splash')
        setStamp({ text: 'ACQUA', color: 'blue' })
      }
    }, hitMs))
    t.push(window.setTimeout(() => setStamp(null), hitMs + 1080 * f))
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shotsKey])

  // poteri che non sparano (radar, scudo): timbro e suono
  const usedKey = (s.used?.[0] ?? 0) + (s.used?.[1] ?? 0)
  const scansKey = (s.scans?.[0].length ?? 0) + (s.scans?.[1].length ?? 0)
  const shieldKey = `${s.shield?.[0]}-${s.shield?.[1]}`
  const prevScans = useRef(scansKey)
  const moveKey = s.lastMoveBy?.n ?? 0
  const prevMove = useRef(moveKey)
  const prevShield = useRef(shieldKey)
  useEffect(() => {
    if (scansKey > prevScans.current) {
      sfx('sonar')
      setStamp({ text: 'RADAR', color: 'blue' })
      setTimeout(() => setStamp(null), 1100 * f)
    } else if (shieldKey !== prevShield.current && (s.shield?.[0] !== null || s.shield?.[1] !== null) && !s.last?.blocked) {
      sfx('power')
      setStamp({ text: 'SCUDO ATTIVO', color: 'blue' })
      setTimeout(() => setStamp(null), 1100 * f)
    }
    if (moveKey > prevMove.current) {
      sfx('whoosh')
      setStamp({ text: 'MANOVRA!', color: 'blue' })
      setTimeout(() => setStamp(null), 1100 * f)
    }
    prevMove.current = moveKey
    prevScans.current = scansKey
    prevShield.current = shieldKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usedKey])

  // cinque colpi a segno di fila: in fiamme finché non si sbaglia
  useHotSeats(m.over ? [] : [0, 1].filter((k) => s.shots[k].length >= HOT.navale() && s.shots[k].slice(-HOT.navale()).every((x) => x.hit)), 1100 * f)

  // potere scelto e in attesa del bersaglio
  const [power, setPower] = useState<NavalePower | null>(null)
  /** siluro: lungo la riga (da sinistra) o lungo la colonna (dall'alto) */
  const [torpedoDir, setTorpedoDir] = useState<'row' | 'col'>('row')
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    if (!myTurn) setPower(null)
  }, [myTurn])
  // manovra: la griglia grande mostra la mia flotta, scelgo la nave e poi il posto
  const [mv, setMv] = useState<{ ship: number; cells: number[] | null } | null>(null)
  useEffect(() => setMv(null), [power, myTurn])
  const spots = mv ? berths(s, viewer, mv.ship) : []
  const pickMove = (cell: number) => {
    const ship = s.ships[viewer]!.findIndex((sh) => sh.includes(cell))
    if (ship >= 0 && ship !== mv?.ship) {
      if (!untouched(s, viewer, ship)) return vibrate(30)
      sfx('shipPlace')
      return setMv({ ship, cells: null })
    }
    if (!mv) return
    // toccando di nuovo lo stesso posto la nave gira
    const here = spots.filter((c) => c.includes(cell))
    if (!here.length) return vibrate(30)
    const same = mv.cells?.includes(cell) ? isHoriz(mv.cells) : null
    const dir = same === null ? isHoriz(mv.cells ?? s.ships[viewer]![mv.ship]) : !same
    sfx('shipPlace')
    setMv({ ...mv, cells: here.filter((c) => isHoriz(c) === dir).sort((a, b) => a.indexOf(cell) - b.indexOf(cell))[0] ?? (same === null ? here[0] : mv.cells) })
  }
  const moving = power === 'move' && myTurn
  const energy = s.energy?.[viewer] ?? 0
  const fire = (cell: number) => {
    if (moving) return pickMove(cell)
    if (power === 'bomb') m.submit({ t: 'bomb', cell })
    else if (power === 'radar') m.submit({ t: 'radar', cell })
    else if (power === 'torpedo') m.submit(torpedoDir === 'col' ? { t: 'torpedo', col: cell % N } : { t: 'torpedo', row: Math.floor(cell / N) })
    else m.submit({ t: 'shot', cell })
    setPower(null)
  }
  /** caselle evidenziate dal potere sotto il dito */
  const preview = hover === null || !power ? [] : power === 'bomb' ? crossCells(hover) : power === 'radar' ? scanCells(hover) : power === 'torpedo' ? Array.from({ length: N }, (_, k) => (torpedoDir === 'col' ? k * N + (hover % N) : Math.floor(hover / N) * N + k)) : []


  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: [0, 1].map((p) => (isMe(p, viewer) && !local ? 'Tu' : cfg.seats[p].name)),
      details: <p className="text-center text-muted">Punti = pezzi di nave nemica colpiti (su {FLEET.reduce((a, b) => a + b, 0)})</p>,
      summary: { game: 'navale' as const, powers: !!s.powers, powersUsed: s.used?.[viewer] ?? 0, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
      live: () => ({ flags: [...(s.powers && s.winner === viewer && s.last?.power && s.last.by === viewer ? ['potere-finale'] : []), ...(new Set(s.shots[1 - viewer].flatMap((x) => (x.sunk === null ? [] : [x.sunk]))).size <= FLEET.length - 4 ? ['flotta-intatta'] : []), ...(s.shots[viewer].length <= 45 ? ['cecchino'] : []), ...(facts().bombSunk ? ['affonda-bomba'] : [])], colpi: s.shots[viewer].length }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const myShips = s.ships[viewer] ?? (s.phase === 'place' ? draft : null)
  const enemyShips = s.ships[enemy]
  /** chi guarda non vede dove sono le navi ancora a galla */
  const hideMine = !!cfg.spectator && !m.over
  const myShots = s.shots[viewer]
  const theirShots = s.shots[enemy]
  const sunkOfEnemy = new Set(myShots.filter((x) => x.sunk !== null).map((x) => x.sunk!))
  const sunkOfMine = new Set(theirShots.filter((x) => x.sunk !== null).map((x) => x.sunk!))
  const shotSet = new Set(myShots.map((x) => x.cell))
  const fleetLeft = (ships: number[][] | null, sunk: Set<number>) => (ships ? ships.length - sunk.size : FLEET.length)

  /* ---------------- tavolo in 3D ---------------- */
  const gioco = s.phase === 'battle'
  /** in verticale la mia targhetta sta sotto al tavolo: sopra copriva la mia flotta */
  const verticale = useVista((v) => v.w < v.h)
  const corto = useVista((v) => basso(v.w, v.h))
  const barraH = s.powers && gioco && !corto ? 146 : gioco ? 56 : 116
  const palco = usePalco(2, viewer, { mano: barraH + (verticale ? 30 : 0), gradi: [52, 60], largo: [19.4, 11.8], alto: [11.2, 17.2], punti: (alto, w, d) => (alto ? [[w / 2 + 0.1, 0, d / 2], [-w / 2 - 0.1, 0, d / 2], [0, 2.6, -d / 2 - 1]] : [[w / 2 - 0.6, 0, d / 2], [-w / 2 + 0.6, 0, d / 2], [0, 3.3, -d / 2 - 0.9]]) })
  const GRANDE: Vasca = palco.alto ? { at: [0, 0, -2.75], s: 0.96 } : { at: [-3.45, 0, 0.1], s: 0.98 }
  const PICCOLA: Vasca = palco.alto ? { at: [-2.45, 0, 5.55], s: 0.5 } : { at: [5.9, 0, 2.35], s: 0.56 }
  const MEZZO: Vasca = palco.alto ? { at: [0, 0, 0.4], s: 0.96 } : { at: [0, 0, 0.1], s: 1 }
  const vMia = !gioco ? MEZZO : moving ? GRANDE : PICCOLA
  const vSua: Vasca = !gioco ? { at: [GRANDE.at[0], -1.2, GRANDE.at[2]], s: 0.001 } : moving ? PICCOLA : GRANDE
  const LISTA = palco.alto ? { at: [2.95, 0, 3.75] as V3, passo: 0.86, s: 0.72 } : { at: [5.9, 0, -4.7] as V3, passo: 0.84, s: 0.72 }
  const passa = (i: number | null) => setHover(i)
  const puo = (i: number) => myTurn && (moving || power === 'torpedo' ? true : !shotSet.has(i))
  const nomeCasa = (i: number) => `${String.fromCharCode(65 + Math.floor(i / N))}${(i % N) + 1}`
  const consiglio = !gioco
    ? placing ? 'Trascina le navi. Toccane una per sceglierla, ancora per girarla.' : `${cfg.seats[m.current].name} schiera la flotta…`
    : myTurn
      ? moving ? (!mv ? 'Tocca la nave da spostare (mai colpita)' : !mv.cells ? 'Tocca dove metterla' : 'Tocca ancora per girarla, poi conferma') : power === 'shield' ? 'Tocca una tua nave da proteggere' : power === 'torpedo' ? (torpedoDir === 'col' ? 'Scegli la colonna del siluro' : 'Scegli la riga del siluro') : power === 'bomb' ? 'Dove sganci la bomba?' : power === 'radar' ? 'Dove guardi col radar?' : 'Fuoco! Scegli dove sparare'
      : m.over || m.current === viewer ? null : `Tocca a ${cfg.seats[m.current].name}…`
  /** radar ancora utili: spariscono da soli quando lì dentro non c'è più niente da scoprire */
  const radar = hideMine ? [] : (s.scans?.[viewer] ?? []).flatMap((sc, k, all) => {
    const area = scanCells(sc.cell)
    const left = Math.max(0, sc.count - myShots.slice(sc.after ?? 0).filter((x) => x.hit && area.includes(x.cell)).length)
    const live = !m.over && k === all.length - 1 && sc.after === myShots.length
    if (!live && ((sc.count > 0 && !left) || area.every((c) => shotSet.has(c)) || m.over)) return []
    return [{ k, cell: sc.cell, da: Math.min(...area), a: Math.max(...area), count: sc.count, left, live }]
  })
  const conScudo = s.shield?.[viewer]

  return (
    <Partita
      game="navale"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={m.current}
      over={m.over}
      offline={offline}
      vincitori={m.over && m.result ? m.result.winners : null}
      mosse={m.history}
      mano={barraH}
      info={() => (cfg.spectator ? 'la sua flotta' : 'acque nemiche')}
      me={<PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over} align="left" info={cfg.spectator ? 'la sua flotta' : 'la tua flotta'} />}
      barra={
        <>
          <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Le tue navi'} value={fleetLeft(s.ships[viewer], sunkOfMine)} />
          <ScoreChip label={cfg.spectator ? cfg.seats[enemy].name : 'Nemiche'} value={fleetLeft(enemyShips, sunkOfEnemy)} color="pink" />
        </>
      }
      scena={
        <>
          {/* la mia flotta */}
          <Mare
            vasca={vMia}
            colore={tinta('mio')}
            fondo="#123033"
            attiva={placing || moving || power === 'shield'}
            onCasella={moving && myTurn ? fire : power === 'shield' ? (i) => {
              const k = myShips?.findIndex((x, j) => x.includes(i) && !sunkOfMine.has(j)) ?? -1
              if (k >= 0) { m.submit({ t: 'shield', ship: k }); setPower(null) }
            } : undefined}
            onGiu={placing ? onDown : undefined}
            onMuovi={placing ? onMove : undefined}
            onSu={placing ? onUp : undefined}
          >
            {!gioco
              ? placing && (
                <>
                  {draft.map((cells, k) => (drag?.k === k && drag.preview ? null : <Nave key={k} cells={cells} colore={tinta('mio')} scelta={sel === k} />))}
                  {drag?.preview && <Nave key={`g${drag.k}`} cells={drag.preview} colore={tinta('mio')} stato={fits(drag.k, drag.preview) ? 'ok' : 'bad'} />}
                </>
              )
              : myShips?.map((cells, k) => ((hideMine && !sunkOfMine.has(k)) || (moving && mv?.ship === k && mv.cells) ? null : <Nave key={`${k}-${cells[0]}-${cells[1]}`} cells={cells} sunk={sunkOfMine.has(k)} fra={sinking(enemy, k)} colore={tinta('mio')} scelta={(power === 'shield' && !sunkOfMine.has(k)) || (moving && (mv ? mv.ship === k : untouched(s, viewer, k)))} />))}
            {moving && mv?.cells && <Nave key={`g${mv.cells.join()}`} cells={mv.cells} colore={tinta('mio')} stato="ok" />}
            {!hideMine && conScudo != null && myShips?.[conScudo] && <Bolla cells={myShips[conScudo]} />}
            {gioco && marks(enemy)}
            {torpedoRun(enemy)}
            {/* l'avversario sta mirando: radar che gira sulla tua flotta */}
            {gioco && !m.over && m.current === enemy && <Fascio at={[0, 0.2, 0]} r={4.9} c={tinta('suo')} />}
          </Mare>
          {/* acque nemiche */}
          <Mare vasca={vSua} colore={'#e08a5a'} fondo={'#1f2c33'} attiva={myTurn && !moving && power !== 'shield'} onCasella={myTurn && !moving && power !== 'shield' ? (i) => puo(i) && fire(i) : undefined} onPassa={passa}>
            {enemyShips?.map((cells, k) => (sunkOfEnemy.has(k) || m.over ? <Nave key={k} cells={cells} sunk={sunkOfEnemy.has(k)} fra={sinking(viewer, k)} colore={tinta('suo')} /> : null))}
            {gioco && marks(viewer)}
            {torpedoRun(viewer)}
            {radar.map((r) => (
              <group key={r.k}>
                <Angoli da={r.da} a={r.a} o={r.live || power === 'radar' ? 0.95 : 0.5} />
                {r.live && <Fascio at={caselle(r.cell)} r={1.45} c={tinta('mio')} />}
              </group>
            ))}
            {preview.map((c) => <Velo key={c} i={c} />)}
            {!power && hover !== null && myTurn && puo(hover) && <Velo i={hover} c="#ffc765" o={0.45} />}
          </Mare>
          {/* navi nemiche ancora da trovare */}
          {gioco && FLEET.map((len, k) => {
            const gia = enemyShips ? [...sunkOfEnemy].filter((x) => enemyShips[x].length === len).length : 0
            const prima = FLEET.slice(0, k).filter((x) => x === len).length
            return <group key={k} position={[LISTA.at[0], 0.02, LISTA.at[2] + k * LISTA.passo]} scale={LISTA.s}><Modello len={len} colore={tinta('suo')} spenta={prima < gia} /></group>
          })}
        </>
      }
    >
      <TastiNascosti mosse={!myTurn || !gioco ? [] : power === 'shield' ? (myShips ?? []).flatMap((cells, k) => (sunkOfMine.has(k) ? [] : [{ id: `s${k}`, testo: `Scudo su ${SHIP_NAMES[cells.length]}`, at: mondo(vMia, cells[Math.floor(cells.length / 2)], 0.1), fai: () => { m.submit({ t: 'shield', ship: k }); setPower(null) } }])) : Array.from({ length: N * N }, (_, i) => i).filter(puo).map((i) => ({ id: i, testo: `${moving ? 'Casella' : 'Spara in'} ${nomeCasa(i)}`, at: mondo(moving ? vMia : vSua, i, 0.1), fai: () => fire(i) }))} />
      {gioco && !moving && radar.map((r) => (
        <Ancora key={`${r.k}${r.live}`} at={mondo(vSua, r.cell, 0.4)} className="pointer-events-none">
          {r.live
            ? <motion.span className="block font-display text-5xl text-white" style={{ textShadow: '0 3px 0 #0c1a1b, 0 6px 12px rgb(0 0 0 / .6)' }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.35, 1], opacity: 1 }} transition={{ delay: 0.9 * f, duration: 0.4 }}>{r.count}</motion.span>
            : <span className={clsx('flex h-5 min-w-5 items-center justify-center rounded-full border bg-[#10201f]/90 px-1 font-display text-xs leading-none', r.left ? 'border-mio text-mio' : 'border-white/30 text-white/70')}>{r.left}</span>}
        </Ancora>
      ))}
      <div className="pointer-events-none fixed inset-0 z-30">
        <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color === 'blue' ? 'blue' : stamp?.color === 'pink' ? 'pink' : 'gold'} at="top" />
      </div>
      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-2 pb-2">
        {moving && mv?.cells && <Button size="sm" onClick={() => { m.submit({ t: 'move', ship: mv.ship, cells: mv.cells! }); setPower(null) }}>Sposta qui</Button>}
        {myTurn && power === 'torpedo' && (
          <div className="flex gap-2" role="group" aria-label="Direzione del siluro">
            {([['row', '↔ Riga, da sinistra'], ['col', '↕ Colonna, dall’alto']] as const).map(([d, label]) => (
              <button key={d} onClick={() => setTorpedoDir(d)} aria-pressed={torpedoDir === d} className={clsx('min-h-10 rounded-xl border bg-fondo-950/85 px-3 text-xs font-semibold transition', torpedoDir === d ? 'border-mio text-mio' : 'border-white/15 text-muted')}>
                {label}
              </button>
            ))}
          </div>
        )}
        {consiglio && <p className={clsx('consiglio', myTurn ? 'text-mio' : 'text-muted')}>{consiglio}</p>}
        {placing && (
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant="ghost" icon={<Shuffle size={16} />} onClick={() => { setSel(null); setDraft(randomFleet(createRng(Math.floor(Math.random() * 1e9)))) }}>Rimescola</Button>
            {sel !== null && <Button size="sm" variant="ghost" icon={<RotateCw size={16} />} onClick={() => rotate(sel)}>Ruota</Button>}
            <Button size="sm" data-mossa="pronto" onClick={() => m.submit({ t: 'place', ships: draft })}>Pronto!</Button>
          </div>
        )}
        {s.powers && gioco && (
          <PowerBar
            powers={powersFor(s, viewer).filter((p) => hasPower('navale', s, viewer, p.id)).map((p) => ({ ...p, left: powerLeft('navale', s, viewer, p.id) })).map((p) => (p.id === 'shield' && s.shield?.[viewer] != null ? { ...p, text: 'attivo', off: true } : p))}
            energy={energy}
            max={MAX_ENERGY}
            active={power}
            disabled={!myTurn}
            onPick={(p) => setPower(power === p ? null : p)}
            enemyEnergy={s.energy?.[enemy] ?? 0}
            className="max-w-[640px]"
          />
        )}
      </div>
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[shownTurn].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over} delay={2700} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}
