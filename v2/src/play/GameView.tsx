import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { partitaColSeme, saveSeries } from '../core/savedGame'
import { lazyWithReload as lazy } from '../core/lazy'
import type { GameId, GameResult } from '../core/engine'
import { localPicks } from '../core/picks'
import { powerEvery, POWER_CHARGE, POWER_INFO } from '../core/powers'
import { useEndSeats, type SeriesInfo } from './common'
import { useIntroHold, type MatchConfig } from './useMatch'
import { useInGameScale } from '../ui/uiScale'
import { AnimatePresence, motion } from 'motion/react'
import { VsIntro } from './VsIntro'
import { ClutchLayer } from './Clutch'
import { BotTalk } from './BotTalk'
import { LanciAiBot } from './Throws'
import { Guida } from './guide'
import { Bottiglia, conBottiglia, segnaTavolo, TavoloPronto } from './Bottiglia'
import { CoinToss } from './CoinToss'
import { VoliDiPunti } from '../tre/punti'
import { preparaPersonaggio } from '../tre/giocatori'
import { useQualita } from '../tre/scena'
import { Momenti } from '../tre/momenti/regia'
import { conPremi } from './Premiazione'
import { usePausa } from './pausa'
import { AvvisoSchermo, useAvvisoSchermo } from './AvvisoSchermo'
import { setTimed } from './playTime'
import { SCENE_OF, setMusicScene } from '../core/music'
import { useSchermoAcceso } from '../core/schermoAcceso'
import { useStatoDiscord } from '../discord/stato'
import { brusioInPartita } from '../core/brusio'

export interface GameViewProps {
  cfg: MatchConfig
  remoteMoves?: string[]
  /** online: ora del server di ogni mossa e dell'inizio (orologio della Dama) */
  remoteTimes?: (number | undefined)[]
  startedAt?: number
  onRematch?: () => void
  /** variazione ELO a fine partita online */
  elo?: { delta: number; elo: number } | null
  onOver?: (result: GameResult, viewerTeam: number) => void
  /** posti dei giocatori disconnessi */
  offline?: number[]
  /** serie al meglio di N, gestita da GameView */
  series?: SeriesInfo | null
  /** testo del pulsante a fine partita al posto di "Rivincita" (es. nel torneo) */
  nextLabel?: string
}

const LOADERS = {
  briscola: () => import('./BriscolaView'),
  scopa: () => import('./ScopaView'),
  tressette: () => import('./TressetteView'),
  settemezzo: () => import('./SetteMezzoView'),
  blackjack: () => import('./BlackjackView'),
  tombola: () => import('./TombolaView'),
  dama: () => import('./DamaView'),
  forza4: () => import('./Forza4View'),
  rubamazzo: () => import('./RubamazzoView'),
  chiamata: () => import('./ChiamataView'),
  navale: () => import('./NavaleView'),
  memory: () => import('./MemoryView'),
  dadi: () => import('./DadiView'),
  bugie: () => import('./BugieView'),
  intesa: () => import('./IntesaView'),
}
const VIEWS = Object.fromEntries(Object.entries(LOADERS).map(([k, l]) => [k, lazy(l)])) as Record<keyof typeof LOADERS, ReturnType<typeof lazy>>

/** Prima di sedersi si guarda se il tavolo sta bene sullo schermo. Dopo, il consiglio torna solo se si gira il telefono dalla parte stretta. */
export function GameView(props: GameViewProps) {
  // online lo scrive la stanza, che sa in quanti siamo
  const { cfg } = props
  useStatoDiscord(cfg.mode === 'bot' || cfg.mode === 'local' ? { come: cfg.mode, game: cfg.game, poteri: !!cfg.opts?.poteri } : null)
  useSchermoAcceso(cfg.mode !== 'replay')
  const { avviso, chiudi } = useAvvisoSchermo(props.cfg.game, props.cfg.seats.length)
  // online il tavolo si apre subito sotto all'avviso: gli altri stanno aspettando, e chi ospita muove anche i bot
  const [seduti, setSeduti] = useState(!avviso || props.cfg.mode === 'online')
  if (!seduti && !avviso) setSeduti(true)
  // girando il telefono mentre si aprono le porte o vola la moneta, l'avviso aspetta che si possa fermare la partita
  const [inGioco, setInGioco] = useState(false)
  const mostra = !!avviso && (!seduti || inGioco || props.cfg.mode === 'online')
  // a partita iniziata bot e tempi aspettano che si legga. Online no: dall'altra parte c'è gente
  useEffect(() => {
    usePausa.setState({ avviso: mostra })
    return () => usePausa.setState({ avviso: false })
  }, [mostra])
  return (
    <>
      {seduti && <AlTavolo {...props} onInGioco={setInGioco} />}
      {mostra && <AvvisoSchermo avviso={avviso} onChiudi={chiudi} />}
    </>
  )
}

function AlTavolo({ onInGioco, ...props }: GameViewProps & { /** le carte sono in tavola: porte e moneta sono passate */ onInGioco: (si: boolean) => void }) {
  useInGameScale()
  const View = VIEWS[props.cfg.game]
  useEffect(() => {
    useEndSeats.setState({ seats: props.cfg.seats, game: props.cfg.game, seed: props.cfg.seed, guida: props.cfg.opts?.guida === true && props.cfg.mode === 'bot' })
  }, [props.cfg.seats, props.cfg.game, props.cfg.seed])
  const alta = useQualita() === 'alta'
  useEffect(() => {
    const io = props.cfg.seats[props.cfg.mySeat ?? 0]
    const t = io && conPremi() ? setTimeout(() => preparaPersonaggio(io, alta), 4000) : undefined
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.cfg.seed, alta])
  // durata: una partita ripresa (o ritrovata online dopo un ricarico) non si misura, si saprebbe solo l'ultimo pezzo
  const [partial] = useState(() => (props.cfg.resume?.length || props.remoteMoves?.length ? props.cfg.seed : null))
  useEffect(() => setTimed(props.cfg.seed !== partial), [props.cfg.seed, partial])
  // presentazione della sfida all'inizio (non nel torneo, che ha la sua)
  const resuming = !!props.cfg.resume || props.cfg.mode === 'replay' || !!props.cfg.guest
  const [vs, setVs] = useState<'chiuse' | 'aperte' | null>(props.nextLabel === undefined && !resuming ? 'chiuse' : null)
  // lancio della moneta per decidere chi inizia: solo partite a due, non nel torneo, solo la prima partita
  const canToss = props.nextLabel === undefined && props.cfg.seats.length === 2 && props.cfg.game !== 'settemezzo' && props.cfg.game !== 'blackjack' && props.cfg.game !== 'tombola' && props.cfg.game !== 'intesa' && !resuming && !props.cfg.opts?.daily && !props.cfg.opts?.batti
  const [tossing, setTossing] = useState(canToss)
  // in tre o più chi comincia lo dice la bottiglia: solo la prima partita che si fa insieme
  const [gira, setGira] = useState(() => props.nextLabel === undefined && !resuming && !props.remoteMoves?.length && conBottiglia(props.cfg))
  const [girata] = useState(gira)
  useEffect(() => {
    if (!gira && !resuming) segnaTavolo(props.cfg)
    return () => { if (!resuming) segnaTavolo(props.cfg) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gira, props.cfg.seed])
  const inGioco = !vs && !tossing && !gira
  useEffect(() => onInGioco(inGioco), [inGioco, onInGioco])
  const [toss, setToss] = useState<{ seed: number; first: number } | null>(null)
  // poteri scelti prima della partita: online arrivano dalla stanza, qui si leggono all'inizio di ogni partita
  const { game: gid, seed, seats, mode, opts } = props.cfg
  const picks = useMemo(
    () => (opts?.poteri && !opts.picks && !props.cfg.resume && (mode === 'bot' || mode === 'local') ? localPicks(gid, seed, seats) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gid, seed],
  )
  const viewCfg = useMemo(() => {
    const first = toss && toss.seed === props.cfg.seed ? { first: toss.first } : null
    return first || picks ? { ...props.cfg, opts: { ...props.cfg.opts, ...first, ...(picks ? { picks } : {}) } } : props.cfg
  }, [props.cfg, toss, picks])
  useEffect(() => {
    brusioInPartita(true)
    return () => brusioInPartita(false)
  }, [])
  // musica del gioco, poi si torna a quella del menu. Nei tornei e nelle serate ci pensa la pagina che li ospita
  useEffect(() => {
    if (props.nextLabel !== undefined) return
    setMusicScene(SCENE_OF[props.cfg.game])
    return () => setMusicScene('menu')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.cfg.game])
  useEffect(() => {
    LOADERS[props.cfg.game]().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const bestOf = Number(props.cfg.opts?.bestOf ?? 1)
  const target = Math.ceil(bestOf / 2)
  const saved = resuming && props.cfg.mode !== 'online' ? partitaColSeme(props.cfg.seed) : null
  const [wins, setWins] = useState(saved?.series?.wins ?? [0, 0])
  const [game, setGame] = useState(saved?.series?.game ?? 1)
  // la serie si salva insieme alla partita
  useEffect(() => {
    if (props.cfg.saveable && bestOf > 1) saveSeries(props.cfg.seed, { wins, game })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wins, game])
  const counted = useRef<number | null>(null)
  const done = Math.max(...wins) >= target

  // nuova partita: se la serie era finita se ne inizia un'altra
  const prevSeed = useRef(props.cfg.seed)
  useEffect(() => {
    if (prevSeed.current === props.cfg.seed) return
    prevSeed.current = props.cfg.seed
    if (done) {
      setWins([0, 0])
      setGame(1)
    } else setGame((g) => g + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.cfg.seed])

  const onOver = (result: GameResult, viewerTeam: number) => {
    props.onOver?.(result, viewerTeam)
    if (bestOf <= 1 || counted.current === props.cfg.seed) return
    counted.current = props.cfg.seed
    if (result.winners.length === 1) setWins((w) => w.map((v, i) => (i === result.winners[0] ? v + 1 : v)))
  }

  // le porte restano davanti mentre si aprono: dietro c'è già quello che viene dopo
  const porte = vs && <VsIntro key="porte" cfg={props.cfg} onApri={() => setVs('aperte')} onDone={() => setVs(null)} />
  if (vs === 'chiuse') return <>{porte}</>
  if (tossing)
    return (
      <>
        {porte}
        <CoinToss
          cfg={props.cfg}
          onDone={(first) => {
            setToss({ seed: props.cfg.seed, first })
            setTossing(false)
          }}
        />
      </>
    )
  if (gira)
    return (
      <>
        {porte}
        <Bottiglia cfg={viewCfg} onDone={() => setGira(false)} />
      </>
    )
  return (
    <>
    {porte}
    <Suspense fallback={girata ? <TavoloPronto cfg={viewCfg} /> : <div className="relative z-10 flex min-h-dvh items-center justify-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-filo/30 border-t-suo" /></div>}>
      <VoliDiPunti />
      <>
        {/* key: alla rivincita il tavolo riparte da zero. Senza, restava il conto delle mani già viste e i riepiloghi venivano saltati */}
        <View key={props.cfg.seed} {...props} cfg={viewCfg} onOver={onOver} series={bestOf > 1 && !props.cfg.guest ? { wins, target, game } : null} />
      </>
      <ClutchLayer />
      <BotTalk />
      {props.cfg.mode === 'bot' && props.cfg.opts?.guida !== true && <LanciAiBot seats={props.cfg.seats} />}
      <Momenti />
      {props.cfg.opts?.guida === true && props.cfg.mode === 'bot' && <Guida key={props.cfg.seed} cfg={props.cfg} />}
      {props.cfg.opts?.poteri && props.cfg.mode !== 'replay' && !props.cfg.guest ? <PowersIntro game={props.cfg.game} picks={(viewCfg.opts?.picks as string[][] | undefined)?.[props.cfg.mySeat ?? 0]} /> : null}
    </Suspense>
    </>
  )
}

const SEEN_KEY = 'bisca-negletti:poteri-visti'
/** La prima partita coi poteri di un gioco: spiegazione veloce di energia e poteri (una volta per gioco). */
function PowersIntro({ game, picks }: { game: GameId; picks?: string[] }) {
  const [open, setOpen] = useState(() => {
    try {
      return !(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]).includes(game)
    } catch {
      return false
    }
  })
  // finché la spiegazione è aperta la partita è ferma (anche i bot)
  useEffect(() => {
    useIntroHold.setState({ held: open })
    return () => useIntroHold.setState({ held: false })
  }, [open])
  const close = () => {
    setOpen(false)
    try {
      const seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]
      localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seen, game])]))
    } catch {
      /* ignora */
    }
  }
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-fondo-950/80 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="power-panel ingrandita flex max-h-full w-full max-w-md flex-col rounded-3xl p-5 max-sm:p-4 [@media(max-height:480px)]:max-w-3xl" initial={{ scale: 0.8, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }}>
            <p className="font-cifre text-xs uppercase tracking-widest text-oro">Sala dei poteri · prima partita</p>
            <h2 className="mt-1 flex items-center gap-2 font-display text-2xl">⚡ Come funziona</h2>
            <p className="mt-2 text-sm text-muted [@media(max-height:480px)]:mt-1 [@media(max-height:480px)]:text-xs">
              Sotto il tavolo c’è la barra dell’<b className="text-oro">energia</b> (massimo 6): +1 {powerEvery(game)} e {POWER_CHARGE[game]}. Quando un potere si accende, toccalo e poi scegli dove usarlo. Si ricaricano: li usi tutte le volte che vuoi.
            </p>
            {/* sui telefoni piccoli scorre l’elenco: il tasto per cominciare si vede sempre */}
            <ul className="mt-3 grid min-h-0 flex-1 gap-1.5 overflow-y-auto overscroll-contain [@media(max-height:480px)]:grid-cols-2">
              {(POWER_INFO[game] ?? []).filter((p) => !picks || picks.includes(p.id)).map((p) => (
                <li key={p.id} className="rounded-xl bg-fondo-950/60 px-3 py-2 text-sm">
                  <b className="text-mio">{p.name} ⚡{p.cost}</b> <span className="text-muted">{p.text}</span>
                </li>
              ))}
            </ul>
            <button onClick={close} className="tasto mt-4 w-full shrink-0 rounded-2xl py-3 font-display text-lg [@media(max-height:480px)]:mt-2 [@media(max-height:480px)]:py-2">
              Ho capito, si gioca!
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
