import clsx from 'clsx'
import { ORO, tinta } from '../core/tinta'
import { AnimatePresence } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { bugie, KIND_NAME, KIND_PLURAL, START_LIVES, type BugieMove, type BugieReveal, type BugieState, type Kind } from '../games/bugie/engine'
import { lampada } from '../tre/momenti/tavolo'
import { conMomenti } from './pausa'
import { Ancora } from '../tre/ancore'
import { Carte, useMano } from '../tre/carte'
import { disponi } from '../tre/disponi'
import { forseTic } from '../tre/giocatori'
import { Comandi, ConVoce, Partita, usePalco } from '../tre/palco'
import { basso, useVista, type V3 } from '../tre/scena'
import { Button } from '../ui/Button'
import { FRENCH_SUITS, type FrenchFigure, type FrenchSuit } from '../ui/FrenchCard'
import { carte, cheer, Shout, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, useHandoff, isMe } from './common'
import type { GameViewProps } from './GameView'
import type { MatchConfig } from './useMatch'
import { useFacts, useMatch } from './useMatch'
import { GateButton, useRoundGate } from './roundGate'

/** mazzo francese fisso: Fanti, Donne (la C del motore) e Re, seme dal numero della carta */
const FIG: Record<Exclude<Kind, 'J'>, FrenchFigure> = { F: 'J', C: 'Q', R: 'K' }
const TABLE_SUIT: Record<Exclude<Kind, 'J'>, FrenchSuit> = { F: 'c', C: 'h', R: 'd' }
const WITH_ART: Record<Kind, string> = { F: 'il Fante', C: 'la Donna', R: 'il Re', J: 'il Jolly' }
const NUM = ['', 'Un', 'Due', 'Tre']
const claim = (k: number, table: Kind) => `${k === 1 && table === 'C' ? 'Una' : NUM[k]} ${k === 1 ? KIND_NAME[table] : KIND_PLURAL[table]}`

const GETTONE = `${import.meta.env.BASE_URL}art/gettone.webp`

function Lives({ n, size = 13 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {Array.from({ length: START_LIVES }, (_, i) => (
        <img key={i} src={GETTONE} alt="" width={size * 1.4} height={size * 1.4} className={i < n ? 'drop-shadow-[0_2px_3px_rgb(0_0_0/0.55)]' : 'opacity-25 grayscale'} />
      ))}
    </span>
  )
}

export default function BugieView({ cfg, remoteMoves, onRematch, elo, onOver, offline, series, nextLabel }: GameViewProps) {
  const m = useMatch<BugieState, BugieMove>(cfg as MatchConfig, remoteMoves)
  const s = m.state
  const n = s.n
  const f = speedFactor()

  const lastViewer = useRef(cfg.mySeat ?? 0)
  const viewer = cfg.mode === 'local' ? (m.isHumanHere(m.current) ? m.current : lastViewer.current) : (cfg.mySeat ?? 0)
  lastViewer.current = viewer
  const handoff = useHandoff(cfg.mode, cfg.mode === 'local' && m.isHumanHere(m.current) && !m.over ? m.current : null)

  // la sfida: si girano le carte e chi ha torto perde un gettone
  const calls = s.round + (s.over && s.last ? 1 : 0)
  const seen = useRef(calls)
  const [reveal, setReveal] = useState<BugieReveal | null>(null)
  const [stamp, setStamp] = useState<{ text: string; color: 'pink' | 'gold' } | null>(null)
  const [dealing, setDealing] = useState(true)
  /** prima si guarda in faccia l'accusato, poi si girano le carte */
  const [svelato, setSvelato] = useState(true)
  const interrogati = useRef(0)
  useEffect(() => {
    if (calls <= seen.current || !s.last) return
    seen.current = calls
    const r = s.last
    setReveal(r)
    // subito, non dopo la lampada: il tasto del giro prima si poteva ancora toccare e la partita restava ferma per sempre
    setCanGo(false)
    sfx('dubito')
    const t: number[] = []
    const scopri = () => {
    setSvelato(true)
    t.push(window.setTimeout(() => {
      setStamp(r.liar ? { text: 'BUGIARDO!', color: 'pink' } : { text: 'SINCERO!', color: 'gold' })
      sfx('reveal')
      window.setTimeout(() => sfx(r.loser === viewer ? 'miss' : 'chips'), 500)
      vibrate(r.loser === viewer ? [60, 40, 60] : 30)
      cheer(cfg.seats[r.loser], 'bad')
      cheer(cfg.seats[r.loser === r.caller ? r.by : r.caller])
      if (r.loser !== viewer && (r.caller === viewer || r.by === viewer)) burst(0.5, 0.5, 40)
    }, 1100 * f))
    t.push(window.setTimeout(() => setStamp(null), 2500 * f))
    // a fine partita il riepilogo arriva da solo; negli altri giri si va avanti col tasto
    if (s.over)
      t.push(window.setTimeout(() => {
        setReveal(null)
        setDealing(true)
      }, 3900 * f))
    else {
      m.pause(true)
      t.push(window.setTimeout(() => setCanGo(true), 2500 * f))
    }
    }
    // sotto la lampada: solo se ci sei di mezzo tu, la prima volta o quando qualcuno è all'ultimo gettone
    const vite = (p: number) => s.lives[p] + (p === r.loser ? 1 : 0)
    if (!conMomenti() || (!cfg.spectator && r.caller !== viewer && r.by !== viewer) || (interrogati.current && Math.min(vite(r.caller), vite(r.by)) > 1)) {
      scopri()
      return () => t.forEach(clearTimeout)
    }
    interrogati.current++
    setSvelato(false)
    if (!s.over) m.pause(true)
    let vivo = true
    const via = lampada(cfg.seats[r.by], `${claim(r.cards.length, r.table)}!`, () => vivo && scopri())
    return () => {
      vivo = false
      t.forEach(clearTimeout)
      via()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calls])
  const [canGo, setCanGo] = useState(false)
  const gate = useRoundGate(cfg, reveal && !s.over && canGo ? `giro-${calls}` : null, 1400)
  useEffect(() => {
    if (!reveal || s.over || !canGo || !gate.done) return
    setReveal(null)
    setDealing(true)
    m.pause(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.done, reveal, canGo])
  useEffect(() => {
    if (!dealing) return
    sfx('deal')
    const t = setTimeout(() => setDealing(false), 800 * f)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealing])
  // solo quando si ricomincia: alla prima apertura (partita ripresa, pagina ricaricata) i giri già visti
  // restano visti, se no l'ultima sfida copriva il tavolo e non si poteva più giocare
  const seedNow = useRef(cfg.seed)
  useEffect(() => {
    if (seedNow.current === cfg.seed) return
    seedNow.current = cfg.seed
    seen.current = 0
    setReveal(null)
    setDealing(true)
  }, [cfg.seed])
  useEffect(() => {
    if (!s.lastPlay) return
    sfx('card')
    const { by } = s.lastPlay
    if (by !== viewer) forseTic(cfg.seats[by], by, cfg.seed, s.moveCount)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.lastPlay])

  const shown = reveal ?? (s.last && calls > seen.current ? s.last : null)
  const aperto = !!shown && svelato
  const busy = !!shown || dealing
  const myTurn = m.canAct && m.current === viewer && !handoff.needCover && !busy
  const legal = useMemo(() => (myTurn ? bugie.legalMoves(s) : []), [myTurn, s])
  const canCall = legal.some((x) => x.t === 'call')
  const canPlay = legal.some((x) => x.t === 'play')

  const [sel, setSel] = useState<number[]>([])
  useEffect(() => setSel([]), [s.moveCount])
  const toggle = (c: number) => {
    if (!canPlay) return
    sfx('click')
    setSel((x) => (x.includes(c) ? x.filter((y) => y !== c) : x.length < 3 ? [...x, c] : x))
  }

  const names = cfg.seats.map((x, i) => (isMe(i, viewer) ? 'Tu' : x.name))
  const facts = useFacts(cfg, m.history, viewer)
  const endInfo = useMemo(() => {
    if (!m.result) return null
    const order = [...s.out].reverse()
    return {
      result: m.result,
      viewerTeam: viewer,
      teamNames: names,
      details: <p className="text-center text-muted">Punti = gettoni rimasti{order.length ? ` · usciti: ${order.map((p) => names[p]).join(', ')}` : ''}</p>,
      summary: { game: 'bugie' as const, vsBotLevel: cfg.mode === 'bot' ? cfg.seats.find((x) => x.kind === 'bot')?.level : undefined, online: cfg.mode === 'online' },
      live: () => {
        const x = facts()
        return { flags: [...(s.lives[viewer] === 3 ? ['vite-intatte'] : []), ...(x.caught >= 3 ? ['smaschera-3'] : []), ...(cfg.mode === 'bot' && cfg.seats.filter((y) => y.kind === 'bot' && y.level === 'difficile').length >= 3 ? ['tre-prof'] : [])], bluffs: x.bluffs, bluffato: x.bluffs > 0 }
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const table = shown ? shown.table : s.table
  const hand = shown || dealing ? [] : s.hands[viewer]
  const meOut = s.lives[viewer] === 0 && !shown

  /* ---------------- tavolo in 3D ---------------- */
  const mano = useMano(Math.max(3, s.hands[viewer].length), { maxW: 124, sopra: 64 })
  const corto = useVista((v) => basso(v.w, v.h))
  const piccolo = useVista((v) => v.w < v.h && v.h < 600)
  const palco = usePalco(n, viewer, { mano: mano.alta })
  const T = disponi(palco, { n, viewer, spettatore: cfg.spectator || handoff.needCover })
  // durante la sfida la pila resta com'era prima della nuova distribuzione
  const pilaPrima = useRef<number[]>([])
  if (!shown) pilaPrima.current = s.pile
  const ultime = shown ? shown.cards : (s.lastPlay?.cards ?? [])
  const sotto = pilaPrima.current.filter((c) => !ultime.includes(c))
  const centro: V3 = palco.alto ? [1.15, 0, n > 3 ? 0.5 : -0.6] : [1.7, 0, corto ? -0.75 : 0.1]
  const carta: V3 = palco.alto ? [n > 3 ? -1.5 : -1.75, 0, n > 3 ? 0.5 : -0.6] : [-2.3, 0, corto ? -0.8 : 0.05]
  const G = palco.alto ? 1.5 : 1.75
  const faccia = (c: number) => (s.kinds[c] === 'J' ? 'jolly' : `${FIG[s.kinds[c] as Exclude<Kind, 'J'>]}-${FRENCH_SUITS[c % 4]}`)
  T.metti('tavolo', { faccia: `${FIG[table as Exclude<Kind, 'J'>]}-${TABLE_SUIT[table as Exclude<Kind, 'J'>]}`, su: !dealing, p: carta, rot: 7, s: G, luce: ORO, da: [0, 0, 0] })
  if (dealing) T.mescola(s.kinds.map((_, i) => `b${i}`), () => undefined)
  else {
    sotto.forEach((c, i) => T.metti(`b${c}`, { faccia: faccia(c), su: false, p: [centro[0] + Math.sin(c * 5) * 0.12, 0.01 + i * 0.016, centro[2] + Math.cos(c * 3) * 0.12], rot: ((c * 53) % 50) - 25, s: G * 0.88 }))
    ultime.forEach((c, i) => {
      const k = i - (ultime.length - 1) / 2
      const vera = s.kinds[c] === table || s.kinds[c] === 'J'
      T.metti(`b${c}`, { faccia: faccia(c), su: aperto, p: aperto ? [centro[0] + k * G * (palco.alto ? 0.62 : 0.85), 0.3 + i * 0.03, centro[2]] : [centro[0] + k * 0.34, 0.03 + (sotto.length + i) * 0.016, centro[2] + 0.1], rot: -k * (shown ? 6 : 14), s: G * (shown ? 1 : 0.88), attesa: shown ? 500 + i * 230 : i * 70, luce: shown ? (vera ? ORO : tinta('suo')) : tinta('suo') })
    })
    if (!shown) {
      for (let p = 0; p < n; p++) if (p !== viewer) T.altrui(p, s.hands[p].map((c) => `b${c}`), () => ({ faccia: undefined }))
      T.mia(hand.map((c) => `b${c}`), mano, (id, i) => {
        const c = hand[i]
        const on = sel.includes(c)
        return { faccia: faccia(c), etichetta: s.kinds[c] === 'J' ? 'Jolly' : KIND_NAME[s.kinds[c]], alza: on ? 30 : 0, luce: on ? tinta('suo') : s.kinds[c] === s.table || s.kinds[c] === 'J' ? ORO : null, subito: true, onTap: canPlay ? () => toggle(c) : undefined, attesa: i * 60, id }
      })
    }
  }

  return (
    <Partita
      game="bugie"
      palco={palco}
      seats={cfg.seats}
      viewer={viewer}
      current={busy ? -1 : m.current}
      over={m.over}
      offline={[...(offline ?? []), ...cfg.seats.flatMap((_, p) => (s.lives[p] === 0 && !(shown && shown.loser === p) ? [p] : []))]}
      vincitori={m.over && m.result ? m.result.winners : null}
      mosse={m.history}
      mano={mano.alta + (palco.alto ? 24 : 0)}
      info={(p) => <span className="flex flex-col items-center">{s.lives[p] === 0 && !(shown && shown.loser === p) ? 'eliminato' : carte(s.hands[p].length)}<Lives n={s.lives[p]} size={11} /></span>}
      extra={(p) => shown && shown.caller === p && <Shout key={calls} className="bottom-full left-1/2 -translate-x-1/2" />}
      me={
        <ConVoce
          palco={palco}
          chiave={shown && aperto ? 'esito' : s.moveCount}
          className={clsx('text-left', shown && aperto && '!border-oro')}
          voce={shown && aperto ? (
            <span className="block text-balance font-display text-sm text-oro">{names[shown.loser]} {shown.loser === viewer && !cfg.spectator ? 'perdi' : 'perde'} un gettone</span>
          ) : s.lastPlay && (
            <>
              <span className="block text-xs text-muted">{names[s.lastPlay.by]} {s.lastPlay.by === viewer && !cfg.spectator ? 'hai giocato' : 'gioca'} {s.lastPlay.cards.length} {s.lastPlay.cards.length === 1 ? 'carta' : 'carte'}</span>
              <span className="block font-display text-lg leading-tight">“{claim(s.lastPlay.cards.length, s.table)}!”</span>
            </>
          )}
        >
          <PlayerTag seat={cfg.seats[viewer]} active={m.current === viewer && !m.over && !busy} align="left" info={<Lives n={s.lives[viewer]} />} />
        </ConVoce>
      }
      barra={
        <>
          <span className="chip chip-oro"><span className="text-muted max-sm:hidden">Si gioca</span> {KIND_PLURAL[table]}</span>
          <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Gettoni'} value={s.lives[viewer]} color="pink" />
        </>
      }
    >
      <Carte carte={T.tutte} />
      {/* sui telefoni bassi qui sotto c'è la mia targhetta: cosa si gioca lo dice già la barra in alto */}
      {(!s.lastPlay || shown) && !piccolo && <Ancora at={[carta[0], 0, carta[2] + G * 0.8]} verso="giu" className="pointer-events-none"><span className="mazzetto mazzetto-oro !text-xs">Si gioca {WITH_ART[table]}</span></Ancora>}
      {!s.lastPlay && !shown && !busy && <Ancora at={[palco.alto ? 0 : centro[0], 0.1, centro[2] + (palco.alto ? G * 1.75 : 0)]} className="pointer-events-none z-20"><p className="consiglio whitespace-nowrap">{myTurn ? 'Apri tu il giro' : `Apre ${cfg.seats[m.current].name}…`}</p></Ancora>}
      <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
      
      {shown && shown.caller === viewer && <div className="absolute inset-x-0 z-30 flex justify-center" style={{ bottom: mano.alta }}><Shout key={calls} className="bottom-0" /></div>}
      <div className="absolute inset-x-0 bottom-0 z-30 fila-tasti flex min-h-[62px] items-center justify-center gap-2 px-2 pb-2">
        {meOut && <p className="consiglio text-muted">{cfg.spectator ? `${cfg.seats[viewer].name} è fuori` : 'Sei fuori: goditi le bugie degli altri'}</p>}
        {myTurn && canPlay && (
          <Button data-mossa className="max-[400px]:!px-3 max-[400px]:!text-sm" disabled={!sel.length} onClick={() => m.submit({ t: 'play', cards: sel.slice().sort((a, b) => a - b) })}>
            {sel.length ? `Gioca ${sel.length}: “${claim(sel.length, s.table)}”` : 'Scegli 1, 2 o 3 carte'}
          </Button>
        )}
        {myTurn && canCall && (
          <Button data-mossa className="max-[400px]:!px-3 max-[400px]:!text-sm" variant="danger" onClick={() => m.submit({ t: 'call' })}>BUGIARDO!</Button>
        )}
        {shown && reveal && !s.over && canGo && <GateButton gate={gate} label="Prossimo giro" />}
        {!meOut && !myTurn && !m.over && !busy && <p className="consiglio text-muted">{m.current === viewer && !cfg.spectator ? 'Tocca a te…' : `Tocca a ${cfg.seats[m.current].name}…`}</p>}
      </div>
      {myTurn && !canPlay && <Comandi mano={mano.alta}><p className="consiglio text-suo">Nessuno ha più carte: devi andare a vedere</p></Comandi>}
      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over && !shown} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </Partita>
  )
}
