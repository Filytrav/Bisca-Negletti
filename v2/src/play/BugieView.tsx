import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { burst, sfx, vibrate } from '../core/fx'
import { speedFactor } from '../core/settings'
import { bugie, KIND_NAME, KIND_PLURAL, START_LIVES, type BugieMove, type BugieReveal, type BugieState, type Kind } from '../games/bugie/engine'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { FRENCH_SUITS, FrenchCard, type FrenchFigure, type FrenchSuit } from '../ui/FrenchCard'
import { carte, cheer, seatSpots, Shout, EndModal, HandoffCover, PlayerTag, ScoreChip, Stamp, TopBar, TurnBanner, useHandoff, isMe } from './common'
import type { GameViewProps } from './GameView'
import type { MatchConfig } from './useMatch'
import { useFacts, useMatch } from './useMatch'
import { TiltBox } from '../ui/TiltBox'
import { GateButton, useRoundGate } from './roundGate'
import { useCardSize } from './useCardSize'

/** mazzo francese fisso: Fanti, Donne (la C del motore) e Re, seme dal numero della carta */
const FIG: Record<Exclude<Kind, 'J'>, FrenchFigure> = { F: 'J', C: 'Q', R: 'K' }
const TABLE_SUIT: Record<Exclude<Kind, 'J'>, FrenchSuit> = { F: 'c', C: 'h', R: 'd' }
const WITH_ART: Record<Kind, string> = { F: 'il Fante', C: 'la Donna', R: 'il Re', J: 'il Jolly' }
const NUM = ['', 'Un', 'Due', 'Tre']
const claim = (k: number, table: Kind) => `${k === 1 && table === 'C' ? 'Una' : NUM[k]} ${k === 1 ? KIND_NAME[table] : KIND_PLURAL[table]}`

const JOLLY_IMG = `${import.meta.env.BASE_URL}decks/negletti/jolly.webp`
const LOGO = `${import.meta.env.BASE_URL}brand/negletti-512.png`
const GETTONE = `${import.meta.env.BASE_URL}art/gettone.webp`

/** il Jolly: carta speciale (immagine dedicata se c'è, altrimenti il logo) */
function JollyFace({ width, highlight }: { width: number; highlight?: boolean }) {
  const [img, setImg] = useState(JOLLY_IMG)
  return (
    <div
      className={clsx('relative flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-[10%/6.25%] border-2 border-neon-gold bg-night-900', highlight ? 'shadow-[0_0_18px_#ffd166]' : 'shadow-[0_0_10px_rgb(255_209_102/0.45)]')}
      style={{ width, height: width * 1.6 }}
    >
      {img === JOLLY_IMG ? (
        <img src={img} alt="Jolly" onError={() => setImg(LOGO)} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          <img src={img} alt="" className="w-[85%] rounded-lg" />
          <span className="mt-1 font-display text-[10px] tracking-widest text-neon-gold">JOLLY</span>
        </>
      )}
    </div>
  )
}

function BCard({ id, kind, faceUp = true, width, highlight }: { id: number; kind: Kind; faceUp?: boolean; width: number; highlight?: 'blue' | 'pink' | 'gold' | null }) {
  if (!faceUp) return <CardView faceUp={false} width={width} highlight={highlight} />
  if (kind === 'J')
    return (
      <motion.div initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ duration: 0.3 }}>
        <JollyFace width={width} highlight={highlight === 'gold'} />
      </motion.div>
    )
  return <FrenchCard figure={FIG[kind]} suit={FRENCH_SUITS[id % 4]} width={width} highlight={highlight} />
}

function Lives({ n, size = 13 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {Array.from({ length: START_LIVES }, (_, i) => (
        <img key={i} src={GETTONE} alt="" width={size * 1.4} height={size * 1.4} className={i < n ? 'drop-shadow-[0_0_4px_#ffd166]' : 'opacity-25 grayscale'} />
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
  useEffect(() => {
    if (calls <= seen.current || !s.last) return
    seen.current = calls
    const r = s.last
    setReveal(r)
    sfx('dubito')
    const t: number[] = []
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
      setCanGo(false)
      t.push(window.setTimeout(() => setCanGo(true), 2500 * f))
    }
    return () => t.forEach(clearTimeout)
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
    if (s.lastPlay) sfx('card')
  }, [s.lastPlay])

  const shown = reveal ?? (s.last && calls > seen.current ? s.last : null)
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
        return { flags: [...(s.lives[viewer] === 3 ? ['vite-intatte'] : []), ...(x.caught >= 3 ? ['smaschera-3'] : [])], bluffs: x.bluffs }
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])
  useEffect(() => {
    if (m.result) onOver?.(m.result, viewer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.result])

  const others = Array.from({ length: n - 1 }, (_, k) => (viewer + 1 + k) % n)
  const table = shown ? shown.table : s.table
  const cardSize = useCardSize()
  const tableRef = useRef<HTMLDivElement>(null)
  const W = Math.round(cardSize * (n > 4 ? 0.88 : 0.98))
  const hand = shown ? [] : s.hands[viewer]
  const meOut = s.lives[viewer] === 0 && !shown
  // durante la sfida la pila resta com'era prima della nuova distribuzione
  const lastCards = shown ? shown.cards : (s.lastPlay?.cards ?? [])
  const lastBy = shown ? shown.by : s.lastPlay?.by
  const pileCount = shown ? Math.max(lastCards.length, 3) : s.pile.length
  const under = Math.max(0, Math.min(5, pileCount - lastCards.length))
  // le carte partono dal posto di chi le gioca
  const from = (() => {
    const t = tableRef.current
    const w = t?.clientWidth ?? 360
    const h = t?.clientHeight ?? 560
    if (lastBy === undefined || lastBy === viewer) return { x: 0, y: h * 0.6 }
    const k = others.indexOf(lastBy)
    const spot = seatSpots(others.length)[k] ?? { x: 50, y: 0 }
    return { x: ((spot.x - 50) / 100) * w, y: (spot.y / 100) * h + 40 - h * 0.42 }
  })()

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <TopBar game="bugie">
        <ScoreChip label="Tavolo" value={KIND_PLURAL[table]} />
        <ScoreChip label={cfg.spectator ? cfg.seats[viewer].name : 'Gettoni'} value={s.lives[viewer]} color="pink" />
      </TopBar>

      <div ref={tableRef} className="neon-table felt relative m-2 flex-1 overflow-hidden rounded-[2rem] sm:m-4">
        {/* avversari */}
        <div className="absolute inset-x-0 top-2 bottom-0">
          {others.map((p, k) => {
            const spot = seatSpots(others.length)[k]
            const out = s.lives[p] === 0 && !(shown && shown.loser === p)
            return (
              <div key={p} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} className={clsx('absolute w-[5.6rem] -translate-x-1/2 flex min-w-[4.5rem] flex-col items-center gap-0.5', others.length > 1 ? '[&_p]:max-w-[5.4rem]' : 'whitespace-nowrap', out && 'opacity-35 grayscale')}>
                {shown && shown.caller === p && <Shout key={calls} className="top-5 left-1/2 -translate-x-1/2" />}
                <PlayerTag seat={cfg.seats[p]} active={m.current === p && !m.over && !busy} offline={offline?.includes(p)} info={out ? 'eliminato' : carte(s.hands[p].length)} />
                <motion.span key={s.lives[p]} animate={shown?.loser === p ? { scale: [1, 1.3, 1] } : {}}>
                  <Lives n={s.lives[p]} />
                </motion.span>
              </div>
            )
          })}
        </div>

        {/* carta del tavolo e pila */}
        <div className="absolute inset-x-0 top-[42%] flex -translate-y-1/2 items-center justify-center gap-8">
          <div className="flex flex-col items-center gap-1">
            <motion.div key={`${s.round}-${table}`} initial={{ rotateY: 90, scale: 0.6 }} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}>
              <FrenchCard figure={FIG[table as Exclude<Kind, 'J'>]} suit={TABLE_SUIT[table as Exclude<Kind, 'J'>]} width={Math.round(W * 0.85)} style={{ rotate: -6 }} highlight="gold" />
            </motion.div>
            <span className="relative z-10 whitespace-nowrap rounded-full bg-night-950/85 px-2.5 py-0.5 text-xs font-semibold text-neon-gold">Si gioca {WITH_ART[table]}</span>
          </div>
          <div className="relative" style={{ width: W * 1.6, height: W * 1.6 + 24 }}>
            {Array.from({ length: under }, (_, i) => (
              <CardView key={i} faceUp={false} width={W * 0.85} className="absolute" style={{ left: i * 3, top: i * 2, rotate: (i - 2) * 7 }} />
            ))}
            <AnimatePresence>
              {lastCards.map((c, i) => (
                <motion.div
                  key={`${s.round}-${c}`}
                  className="absolute"
                  initial={{ x: from.x, y: from.y, opacity: 0, rotate: -30, scale: 0.6 }}
                  animate={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 8 + i * 8, left: 16 + i * 18, top: 10 + i * 4 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                >
                  <BCard id={c} kind={s.kinds[c]} faceUp={!!shown} width={W * 0.85} highlight={shown ? (s.kinds[c] === table || s.kinds[c] === 'J' ? 'gold' : 'pink') : 'pink'} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* cosa è successo */}
        <div className="absolute inset-x-0 top-[64%] flex flex-col items-center gap-1 px-4">
          {shown ? (
            <motion.p className="rounded-full bg-neon-gold px-4 py-1 text-center font-display text-sm text-night-950" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.9 * f }}>
              {names[shown.loser]} {shown.loser === viewer && !cfg.spectator ? 'perdi' : 'perde'} un gettone
            </motion.p>
          ) : s.lastPlay ? (
            <motion.div key={s.moveCount} className="rounded-2xl bg-night-950/75 px-4 py-1.5 text-center" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <p className="text-xs text-muted">{names[s.lastPlay.by]} {s.lastPlay.by === viewer && !cfg.spectator ? 'hai giocato' : 'gioca'} {s.lastPlay.cards.length} {s.lastPlay.cards.length === 1 ? 'carta coperta' : 'carte coperte'}</p>
              <p className="font-display text-lg">“{claim(s.lastPlay.cards.length, s.table)}!”</p>
            </motion.div>
          ) : (
            !busy && <p className="rounded-2xl bg-night-950/70 px-4 py-1.5 text-sm">{myTurn ? 'Apri tu il giro' : `Apre ${cfg.seats[m.current].name}…`}</p>
          )}
          {shown && reveal && !s.over && canGo && <GateButton gate={gate} label="Prossimo giro" />}
        </div>
        <Stamp show={!!stamp} text={stamp?.text ?? ''} color={stamp?.color ?? 'pink'} />
        <TurnBanner show={myTurn} />
      </div>

      {/* la mia mano */}
      <div className="flex min-h-[10rem] flex-col items-center justify-end gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="relative flex items-center gap-2 text-xs text-muted">
          {shown && shown.caller === viewer && <Shout key={calls} className="-top-10 left-1/2 -translate-x-1/2" />}
          {names[viewer] === 'Tu' ? 'Tu' : names[viewer]} <Lives n={s.lives[viewer]} />
          {myTurn && canPlay && <span>· scegli da 1 a 3 carte da dire “{KIND_NAME[s.table]}”</span>}
          {myTurn && !canPlay && <span className="text-neon-pink">· nessuno ha più carte: devi andare a vedere</span>}
        </div>
        {meOut ? (
          <p className="text-sm text-muted">{cfg.spectator ? `${cfg.seats[viewer].name} è fuori` : 'Sei fuori: goditi le bugie degli altri'}</p>
        ) : handoff.needCover || cfg.spectator ? (
          <div className="flex -space-x-8">{hand.map((c) => <CardView key={c} faceUp={false} width={W} />)}</div>
        ) : (
          <div className="flex justify-center" style={{ height: W * 1.6 + 18 }}>
            <AnimatePresence>
              {hand.map((c, i) => {
                const on = sel.includes(c)
                const mid = (hand.length - 1) / 2
                return (
                  <motion.button
                    key={`${s.round}-${c}`}
                    aria-label={s.kinds[c] === 'J' ? 'Jolly' : KIND_NAME[s.kinds[c]]}
                    aria-pressed={on}
                    onClick={() => toggle(c)}
                    className="mx-[-5px]"
                    style={{ transformOrigin: 'bottom center' }}
                    initial={{ y: 120, opacity: 0 }}
                    animate={{ y: on ? -18 : Math.abs(i - mid) * 5, rotate: (i - mid) * 6, opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.2 } }}
                    transition={{ type: 'spring', stiffness: 300, damping: 22, delay: dealing ? i * 0.06 : 0 }}
                  >
                    <TiltBox on={canPlay}><BCard id={c} kind={s.kinds[c]} width={W} highlight={on ? 'pink' : s.kinds[c] === s.table || s.kinds[c] === 'J' ? 'gold' : null} /></TiltBox>
                  </motion.button>
                )
              })}
            </AnimatePresence>
          </div>
        )}
        <div className="flex min-h-[2.75rem] gap-3">
          {myTurn && canPlay && (
            <Button disabled={!sel.length} onClick={() => m.submit({ t: 'play', cards: sel.slice().sort((a, b) => a - b) })}>
              {sel.length ? `Gioca ${sel.length}: “${claim(sel.length, s.table)}”` : 'Scegli le carte'}
            </Button>
          )}
          {myTurn && canCall && (
            <Button variant="danger" onClick={() => m.submit({ t: 'call' })}>BUGIARDO!</Button>
          )}
          {!myTurn && !m.over && !busy && <p className="self-center text-sm text-muted">{m.current === viewer && !cfg.spectator ? 'Tocca a te…' : `Tocca a ${cfg.seats[m.current].name}…`}</p>}
        </div>
      </div>

      <AnimatePresence>{handoff.needCover && <HandoffCover name={cfg.seats[m.current].name} onReady={handoff.confirm} />}</AnimatePresence>
      <EndModal open={m.over && !shown} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} />
    </div>
  )
}
