import { siSfida } from '../core/batti'
import { ConfrontoAmico, sfidaAmico } from './Batti'
import { ORO } from '../core/tinta'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Clapperboard, Crown, Eye, Flame, Play, Zap, GraduationCap, Home, Pause, RotateCcw, Share2, Shield, SlidersHorizontal, Smartphone, Star, Trophy , Swords } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { COMMON_MEDALS, coverUrl, endUrl, medalUrl, MEDALS, PLATINUM_ART, platinumUrl } from '../core/art'
import { GAME_NAMES, LOSE_LINES, WIN_LINES } from '../core/brand'
import { shake, SHAKE } from './shake'
import { teamOf, teamOfIn, type GameId, type GameResult } from '../core/engine'
import { canCoach } from '../core/coachGames'
import { acceso } from '../core/vetrina'
import { loadReplays, useReplayRun, type Replay } from '../core/replays'
import { scenaDi } from '../core/foto'
import { COLPACCIO, colpoDi } from '../core/moviola'
import { Condividi } from '../ui/Condividi'
import { colpoMio, useRicordi } from '../core/ricordi'
import { moviola } from '../tre/momenti/moviola'
import { BONUS_TEXT, isCrushing, isTourGame, teamPoints } from '../core/tournament'
import { sfx, victoryConfetti, vibrate } from '../core/fx'
import { speedFactor, useSettings, type CardBack } from '../core/settings'
import { UseCosmetic } from '../ui/UseCosmetic'
import { CardView } from '../ui/CardView'
import { Roll } from '../ui/Roll'
import { premioAnno, premiVinti } from '../core/accessori'
import { unlockedIds, cosmetic } from '../core/cosmetics'
import { MedalModal } from '../screens/MedalModal'
import { firebaseEnabled } from '../online/config'
import { achievementOf, totalsOf, useStats, type Achievement, type MatchSummary, type Tier } from '../core/stats'
import { Lavagna } from './Lavagna'
import { useAttimo } from '../online/attimo'
import { OrologioMossa } from './Attimo'
import { MenuPausa } from './MenuPausa'
import { usePausa } from './pausa'
import { chiSiede, rivale, useConti, type Cartello } from '../core/conti'
import { nomeDi, TAGLIA, type Chi } from '../core/dialoghi'
import { Conto } from './Conto'
import { MoodReveal } from './BotTalk'
import { MedalPack } from './MedalPack'
import { brindisi } from '../tre/momenti/carte'
import { manifesto } from '../tre/momenti/ricercato'
import { conMomenti, useMomento } from '../tre/momenti/regia'
import { conPremi, FinalePartita, spegniRibalta } from './Premiazione'
import { RematchBar, RematchReady } from './Rematch'
import { Avatar, avatarId } from '../ui/Avatar'
import { Button } from '../ui/Button'
import type { Seat } from './useMatch'
import { usePlayTime } from './playTime'
import { create } from 'zustand'

/** Partita online: rivincita veloce e vittorie della stanza (li imposta la stanza, li mostra il riepilogo). */
export interface OnlineEnd {
  /** giocatori umani con il loro stato "pronto" */
  ready: { name: string; avatar?: string; ok: boolean; me: boolean; /** se non è nella stanza */ note?: string }[]
  mine: boolean
  onVote: (on: boolean) => void
  /** vittorie nella stanza, per giocatore */
  tally: { name: string; wins: number; me: boolean }[]
  /** qualcuno ha chiesto la rivincita e manca ancora qualcuno; run = si può partire con un bot al suo posto */
  wait?: { names: string[]; left: number; run?: () => void } | null
  /** gioco proposto al posto della rivincita */
  next?: GameId | null
  /** Torniamo in stanza: solo chi ospita */
  stanza?: (() => void) | null
  /** Cambia gioco: solo chi ospita */
  swap?: { games: GameId[]; now: GameId; powers: (g: GameId) => boolean; pick: (g: GameId) => void } | null
}
export const useOnlineEnd = create<{ end: OnlineEnd | null; set: (e: OnlineEnd | null) => void }>((set) => ({ end: null, set: (end) => set({ end }) }))

/* ---------------- Reazioni degli avatar ---------------- */

type CheerKind = 'good' | 'bad'
const cheerListeners = new Set<(seat: Seat, kind: CheerKind) => void>()
/** fa "reagire" l'avatar di un giocatore (salto se gli va bene, scossa se gli va male) */
export function cheer(seat: Seat | undefined, kind: CheerKind = 'good') {
  if (seat) cheerListeners.forEach((l) => l(seat, kind))
}

/** i personaggi in 3D ascoltano le stesse reazioni */
export function ascoltaReazioni(l: (seat: Seat, kind: CheerKind) => void) {
  cheerListeners.add(l)
  return () => void cheerListeners.delete(l)
}

const smorfie = new Set<(seat: Seat, kind: CheerKind) => void>()
/** solo la faccia, senza salti: chi ha preso sorride, chi ha perso i punti fa una smorfia */
export const facce = (seats: Seat[], bene: (p: number) => boolean) => seats.forEach((s, p) => smorfie.forEach((l) => l(s, bene(p) ? 'good' : 'bad')))
export function ascoltaFacce(l: (seat: Seat, kind: CheerKind) => void) {
  smorfie.add(l)
  return () => void smorfie.delete(l)
}

/** online: una persona ha scritto o mandato una reazione, il suo personaggio parla */
const parlate = new Set<(uid: string) => void>()
export const parla = (uid: string) => parlate.forEach((l) => l(uid))
export function ascoltaParole(l: (uid: string) => void) {
  parlate.add(l)
  return () => void parlate.delete(l)
}

function useCheer(seat: Seat) {
  const [state, setState] = useState<{ n: number; kind: CheerKind }>({ n: 0, kind: 'good' })
  useEffect(() => {
    const l = (s: Seat, kind: CheerKind) => {
      if (s === seat || (s.uid && s.uid === seat.uid) || (s.name === seat.name && s.kind === seat.kind)) setState((x) => ({ n: x.n + 1, kind }))
    }
    cheerListeners.add(l)
    return () => void cheerListeners.delete(l)
  }, [seat])
  return state
}

/** vero per `ms` dopo ogni cambio di `key` (per effetti brevi, es. scia della presa) */
export function useFlash(key: unknown, ms = 900) {
  const [on, setOn] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setOn(true)
    const t = setTimeout(() => setOn(false), ms * speedFactor())
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return on
}

export function PlayerTag({ seat, active, info, align = 'center', offline, narrow }: { seat: Seat; active: boolean; info?: React.ReactNode; align?: 'left' | 'right' | 'center'; offline?: boolean; /** tavoli affollati: sui telefoni piccoli il nome si accorcia */ narrow?: boolean }) {
  const ch = useCheer(seat)
  const index = useEndSeats((e) => e.seats.indexOf(seat))
  return (
    <div data-player-tag data-seat={index} data-uid={seat.uid} data-active={active ? 'true' : undefined} className={clsx('flex items-center gap-2', align === 'right' && 'flex-row-reverse text-right', align === 'center' && 'flex-col text-center')}>
      <div className="relative shrink-0">
      <motion.div
        key={ch.n}
        className="relative"
        initial={false}
        animate={ch.n ? (ch.kind === 'good' ? { y: [0, -14, 0, -6, 0], scale: [1, 1.15, 1, 1.05, 1] } : { x: [0, -6, 6, -4, 4, 0], rotate: [0, -6, 6, -3, 0] }) : {}}
        transition={{ duration: 0.7 }}
      >
        <Avatar className="relative" name={seat.name} avatar={seat.avatar ?? (seat.kind === 'bot' && seat.level ? `bot-${seat.level}` : undefined)} size={40} active={active} bot={seat.kind === 'bot'} offline={offline} />
        {/* chi sta pensando (bot o amico online): puntini che saltellano */}
        <AnimatePresence>
          {active && seat.kind !== 'human' && (
            <motion.span
              className="pointer-events-none absolute -right-3 -top-2 flex gap-0.5 rounded-full border border-filo/50 bg-fondo-950/90 px-1.5 py-1"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              aria-hidden
            >
              {[0, 1, 2].map((i) => (
                <motion.i key={i} className="block h-1 w-1 rounded-full bg-mio" animate={{ y: [0, -3, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12 }} />
              ))}
            </motion.span>
          )}
        </AnimatePresence>
        {ch.n > 0 && ch.kind === 'good' && (
          <motion.span className="pointer-events-none absolute -right-1 -top-2 text-lg" initial={{ opacity: 1, y: 0, scale: 0.5 }} animate={{ opacity: 0, y: -26, scale: 1.3 }} transition={{ duration: 1 }} aria-hidden>
            ✨
          </motion.span>
        )}
      </motion.div>
      </div>
      <div className="relative rounded-lg bg-fondo-950/75 px-1.5 py-0.5 leading-tight">
        <p className={clsx('max-w-[7.5rem] truncate text-sm font-semibold', narrow && 'max-[400px]:max-w-[4.4rem] max-[400px]:text-xs', active ? 'text-mio' : 'text-text')}>{seat.name}</p>
        {info && <p className="text-xs text-text/75">{info}</p>}
      </div>
    </div>
  )
}

/** Barra in alto: esci, nome del gioco, punteggio. */
const SHORT_NAME: Record<GameId, string> = { briscola: 'Briscola', scopa: 'Scopa', tressette: 'Tressette', settemezzo: '7 e mezzo', blackjack: 'Blackjack', tombola: 'Tombola', dama: 'Dama', forza4: 'Forza 4', dadi: 'Dadi', bugie: 'Bugie', rubamazzo: 'Rubamazzo', chiamata: 'Chiamata', navale: 'Navale', memory: 'Memory', intesa: 'Intesa' }

/** cosa succede davvero alla partita se si esce: online continua, da soli resta salvata, il resto si perde */
export function leaveText(pathname: string, game: GameId) {
  if (pathname.startsWith('/stanza/')) return game === 'intesa' ? 'Finché la stanza è aperta puoi rientrare dal menu.' : 'Un bot gioca al posto tuo. Puoi rientrare dal menu: se non torni prima della fine, per la classifica hai perso.'
  if (pathname === '/partita' && game !== 'intesa') return `La partita resta salvata: la ritrovi nel menu finché non ne inizi un’altra a ${GAME_NAMES[game].classic}.`
  return pathname.startsWith('/torneo/') ? 'Il torneo resta salvato: lo riprendi dal menu, da questa partita.' : 'La partita in corso andrà persa.'
}

export function TopBar({ game, children }: { game: GameId; children?: React.ReactNode }) {
  const navigate = useNavigate()
  const aperta = usePausa((p) => p.aperta)
  const puoFermare = useAttimo((x) => !!x.chiedi)
  const { guest, watchers = 0 } = useTourCtx()
  const { pathname } = useLocation()
  const online = pathname.startsWith('/stanza/')
  const apri = () => {
    sfx('tap')
    usePausa.setState({ aperta: true })
  }
  const chiudi = () => usePausa.setState({ aperta: false })
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role=dialog]')) apri()
    }
    window.addEventListener('keydown', k)
    return () => {
      window.removeEventListener('keydown', k)
      chiudi()
    }
  }, [])
  // tasto Indietro di Android e del browser: apre (o chiude) la pausa invece di buttarti fuori dal tavolo
  useEffect(() => {
    if (pathname !== '/partita' && !online) return
    const segna = () => {
      try {
        history.pushState(history.state, '')
      } catch {
        /* riquadri protetti: resta il comportamento normale */
      }
    }
    segna()
    const indietro = () => {
      segna()
      usePausa.setState((p) => ({ aperta: !p.aperta }))
    }
    window.addEventListener('popstate', indietro)
    return () => window.removeEventListener('popstate', indietro)
  }, [pathname, online])
  return (
    <div className="barra-alta relative z-20 flex items-center gap-2.5 px-2 max-[389px]:gap-1.5 pt-[max(0.45rem,env(safe-area-inset-top))]">
      <button onClick={apri} data-pausa aria-label="Pausa: regole, impostazioni, esci" className="tondo tondo-partita">
        <Pause size={19} fill="currentColor" strokeWidth={0} />
      </button>
      {/* in partita un nome corto su una riga: i punteggi a destra lasciano poco spazio */}
      <h1 className={clsx('min-w-0 truncate max-[359px]:hidden whitespace-nowrap font-display leading-tight insegna sm:text-xl', SHORT_NAME[game].length > 8 ? 'text-xs' : 'text-sm')}>{SHORT_NAME[game]}</h1>
      <div className="ml-auto flex shrink-0 items-center gap-2 max-[389px]:gap-1">
        {online && <OrologioMossa />}
        {children}
        {watchers > 0 && (
          <span role="img" aria-label={watchers === 1 ? 'Una persona guarda' : `${watchers} persone guardano`} className="flex items-center gap-1 rounded-full border border-mio/50 px-1.5 py-1 font-cifre text-xs text-mio">
            <Eye size={13} /> {watchers}
          </span>
        )}
        {/* qui, nelle partite online, compare il pulsante di chat e reazioni */}
        <span data-chat-slot className="empty:hidden" />
      </div>
      <MenuPausa
        open={aperta}
        onClose={chiudi}
        game={game}
        nota={online ? `Online il gioco va avanti anche mentre leggi.${puoFermare ? ' Se devi staccare, chiedi un attimo.' : ''}` : game === 'intesa' ? 'Attenzione: a Intesa il tempo continua a scorrere.' : undefined}
        uscita={guest ? undefined : leaveText(pathname, game)}
        onEsci={() => navigate('/')}
      />
    </div>
  )
}

/** "1 carta", "3 carte" */
export const carte = (n: number) => (n === 1 ? '1 carta' : `${n} carte`)

/** Riepilogo di fine smazzata: copre lo schermo sotto la barra in alto (il tavolo sui portatili è basso e lo tagliava). */
export function RoundOverlay({ children, titolo = 'Fine smazzata' }: { children: React.ReactNode; titolo?: string }) {
  return createPortal(
    <motion.div className="riepilogo fixed inset-x-0 bottom-0 top-[calc(3.5rem*var(--hud,1))] z-30 flex overflow-y-auto bg-fondo-950/70 p-4 backdrop-blur-sm [@media(max-height:620px)]:py-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <Lavagna titolo={titolo}>{children}</Lavagna>
    </motion.div>,
    document.body,
  )
}

export function ScoreChip({ label, value, color = 'blue' }: { label: string; value: React.ReactNode; color?: 'blue' | 'pink' }) {
  // il punteggio cambia: le cifre girano e, se sale, il riquadro si accende
  const num = typeof value === 'number' ? value : null
  const prev = useRef(num)
  const [up, setUp] = useState(0)
  useEffect(() => {
    if (num !== null && prev.current !== null && num > prev.current) setUp((x) => x + 1)
    prev.current = num
  }, [num])
  const glow = color === 'blue' ? 'var(--mio)' : 'var(--suo)'
  return (
    <div className={clsx('relative flex items-center gap-1 rounded-full border bg-fondo-900/70 px-2 py-1 text-xs max-[374px]:px-1.5 max-[374px]:text-xs sm:gap-1.5 sm:px-3', color === 'blue' ? 'border-filo/60' : 'border-suo/60')}>
      <span className="max-w-[6.5rem] truncate text-muted max-[374px]:max-w-[4.5rem]">{label}</span>
      <span className={clsx('tabular font-display text-sm', color === 'blue' ? 'text-mio' : 'text-suo')}>{num === null ? value : <Roll value={num} />}</span>
      {up > 0 && <motion.span key={up} aria-hidden className="pointer-events-none absolute -inset-px rounded-full" style={{ boxShadow: `0 0 0 3px ${glow}` }} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.1 }} />}
    </div>
  )
}

/** Banner "tocca a te" che appare e scompare. */
export function TurnBanner({ show, text = 'Tocca a te', low }: { show: boolean; text?: string; /** più in basso, per non coprire il centro del tavolo */ low?: boolean }) {
  const prev = useRef(false)
  useEffect(() => {
    if (show && !prev.current) {
      sfx('myTurn')
      vibrate(30)
    }
    prev.current = show
  }, [show])
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className={clsx('pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 -translate-y-1/2', low ? 'top-[78%]' : 'top-1/2')}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [0.6, 1.05, 1, 1.1] }}
          transition={{ duration: 1.3, times: [0, 0.2, 0.75, 1] }}
        >
          <p className="whitespace-nowrap rounded-full border border-mio/60 bg-fondo-950/85 px-6 py-2 font-display text-3xl text-mio max-[374px]:px-4 max-[374px]:text-2xl">{text}</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Copertura "passa il telefono": nasconde le carte finché il prossimo giocatore non tocca. */
export function HandoffCover({ name, onReady }: { name: string; onReady: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-fondo-950/95 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <Smartphone size={48} className="text-mio" />
      <p className="text-muted">Passa il telefono a</p>
      <p className="font-display text-4xl insegna">{name}</p>
      <Button size="lg" onClick={onReady}>Sono pronto</Button>
    </motion.div>
  )
}

/** Stampa animata tipo timbro ("SCOPA!", "PRESA x3", ...). */
/** partita di un torneo: il riepilogo mostra i punti torneo e porta al tabellone invece della rivincita */
export const useTourCtx = create<{ active: boolean; last: boolean; kind?: 'torneo' | 'lista'; spectator?: boolean; /** guardo da fuori: esco senza conferma */ guest?: boolean; /** quante persone guardano da fuori */ watchers?: number }>(() => ({ active: false, last: false, kind: 'torneo', spectator: false, guest: false, watchers: 0 }))

/** true mentre il riepilogo di fine partita è aperto: timbri e momenti clou si fanno da parte */
export const useEndOpen = create<{ open: boolean }>(() => ({ open: false }))

/** di quanto spostare di lato un timbro largo `w`, alto `h`, a `top` dall'alto, perché non copra la faccia di chi siede in fondo */
function scansaFacce(w: number, h: number, top: number) {
  const W = window.innerWidth
  const facce = [...document.querySelectorAll<HTMLElement>('[data-testa]')].flatMap((e) => {
    const t = e.getBoundingClientRect(), targa = document.querySelector(`[data-player-tag][data-seat="${e.dataset.testa}"]`)?.getBoundingClientRect()
    if (!targa?.width) return []
    const alta = targa.top - t.top, cx = t.left + t.width / 2
    return top < targa.top && top + h > t.top ? [[cx - alta * 0.42, cx + alta * 0.42]] : []
  })
  const libero = (x: number) => x - w / 2 > 6 && x + w / 2 < W - 6 && facce.every(([a, b]) => x + w / 2 < a || x - w / 2 > b)
  const posti = [W / 2, ...facce.flatMap(([a, b]) => [b + w / 2 + 10, a - w / 2 - 10])]
  return (posti.find(libero) ?? W / 2) - W / 2
}

export function Stamp({ text, show: wanted, color = 'pink', at = 'top', accanto }: { text: string; show: boolean; color?: 'pink' | 'blue' | 'gold'; at?: 'center' | 'top'; /** telefono in piedi: il timbro va accanto alla targa di questo posto, non in alto sulla faccia di chi sta davanti */ accanto?: number }) {
  const endOpen = useEndOpen((x) => x.open)
  const show = wanted && !endOpen
  // colpo sordo quando il timbro "batte" (solo all'arrivo di una scritta nuova)
  useEffect(() => {
    if (!show) return
    const t = setTimeout(() => {
      sfx('stamp', 0.4)
      shake(SHAKE.medio)
    }, 140)
    return () => clearTimeout(t)
  }, [show, text])
  const scritta = useRef<HTMLSpanElement>(null)
  const [lato, setLato] = useState(0)
  const [fianco, setFianco] = useState<React.CSSProperties | null>(null)
  useLayoutEffect(() => {
    const e = scritta.current
    if (!show || at !== 'top' || !e) return
    const W = window.innerWidth
    const targa = accanto !== undefined && W < 640 && W < window.innerHeight && document.querySelector(`[data-player-tag][data-seat="${accanto}"]`)?.getBoundingClientRect()
    if (targa && targa.width) {
      const posto = W - targa.right - 24
      setLato(0)
      return setFianco({ position: 'fixed', right: 12, top: targa.top + targa.height / 2 - e.offsetHeight / 2, maxWidth: posto, zoom: Math.min(1, posto / e.offsetWidth) })
    }
    setFianco(null)
    const su = parseFloat(getComputedStyle(e.parentElement!).paddingTop) || 0
    setLato(scansaFacce(e.offsetWidth, e.offsetHeight, su))
  }, [show, text, at, accanto])
  const cls = color === 'pink' ? 'text-suo border-suo' : color === 'gold' ? 'text-oro border-oro' : 'text-mio border-mio'
  const node = (
    <AnimatePresence>
      {show && (
        <motion.div
          className={clsx('pointer-events-none inset-0 z-[45] flex justify-center', at === 'top' ? 'fixed items-start pt-[calc(env(safe-area-inset-top)+4.25rem)] max-sm:portrait:pt-[calc(env(safe-area-inset-top)+0.4rem)]' : 'absolute items-center')}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.3 } }}
        >
          <motion.span
            ref={scritta}
            style={fianco ?? (lato ? { marginLeft: lato * 2 } : undefined)}
            className={clsx('timbro rounded-2xl border-4 font-display', at === 'top' ? 'bg-fondo-950/90 px-5 py-1.5 text-3xl sm:text-5xl' : 'px-6 py-2 text-5xl sm:text-7xl', cls)}
            initial={at === 'top' ? { scale: 1.8, y: -30, rotate: -10, opacity: 0 } : { scale: 3, rotate: -18, opacity: 0 }}
            animate={{ scale: 1, y: 0, rotate: at === 'top' ? -3 : -8, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 380, damping: 14 }}
          >
            {text}
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  )
  // in alto: sopra a tutto lo schermo (fuori dal tavolo, che può muoversi o essere tagliato)
  return at === 'top' ? createPortal(node, document.body) : node
}

/** nel torneo: quanti punti vale la partita appena finita (con il bonus, se c'è) */
function TourPoints({ game, result, viewerTeam }: { game: GameId; result: GameResult; viewerTeam: number }) {
  if (!isTourGame(game)) return null
  const pts = teamPoints(game, result, viewerTeam)
  const bonus = isCrushing(game, result)
  const iWon = result.winners.includes(viewerTeam)
  return (
    <motion.div className="mt-4 rounded-2xl border border-oro/50 bg-oro/10 px-4 py-2" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.2, type: 'spring', stiffness: 300, damping: 16 }}>
      <p className="font-cifre text-xs uppercase tracking-widest text-oro">Punti torneo</p>
      <p className="font-display text-2xl">
        <span className={pts ? 'text-mio' : 'text-muted'}>+{pts}</span>
      </p>
      <p className="flex items-center justify-center gap-1 text-xs text-muted">
        <Zap size={11} className="text-oro" />
        {bonus ? (iWon ? 'Bonus preso: ' : 'Bonus a chi ha vinto: ') : 'Bonus: '}
        {BONUS_TEXT[game]}
      </p>
    </motion.div>
  )
}

/** giocatori della partita in corso (li imposta GameView): servono al podio del riepilogo */
export const useEndSeats = create<{ seats: Seat[]; game: GameId | null; seed: number; /** "Impara giocando" */ guida?: boolean }>(() => ({ seats: [], game: null, seed: 0 }))

/** Podio finale: l'avatar di chi vince sale sul gradino più alto. */
function WinnerPodium({ winners, names }: { winners: number[]; names: string[] }) {
  const { seats, game } = useEndSeats()
  if (!winners.length || !game || !seats.length) return null
  const n = seats.length
  // in Chiamata le squadre cambiano a ogni mano: lì solo il nome
  const who = game === 'chiamata' ? [] : seats.map((st, i) => ({ st, team: teamOfIn(game, i, n) })).filter((x) => winners.includes(x.team)).slice(0, 3)
  return (
    <div className="mx-auto mt-3 flex w-48 flex-col items-center" aria-hidden>
      <div className="relative z-10 flex items-end justify-center -space-x-3">
        {who.map(({ st }, k) => (
          <motion.div key={k} initial={{ y: 70, opacity: 0, scale: 0.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: 1.2 + k * 0.12, type: 'spring', stiffness: 240, damping: 13 }}>
            <Avatar name={st.name} avatar={st.avatar ?? (st.kind === 'bot' && st.level ? `bot-${st.level}` : undefined)} bot={st.kind === 'bot'} size={who.length > 1 ? 40 : 52} />
          </motion.div>
        ))}
        {!who.length && (
          <motion.p className="max-w-[12rem] truncate font-display text-lg text-oro" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.2, type: 'spring', stiffness: 240, damping: 13 }}>
            {winners.map((w) => names[w]).join(' e ')}
          </motion.p>
        )}
      </div>
      {/* tre gradini: il più alto al centro */}
      <div className="flex w-full items-end gap-1">
        {[0.45, 1, 0.3].map((h, k) => (
          <motion.div
            key={k}
            className={clsx('flex flex-1 items-start justify-center rounded-t-md border-x border-t pt-0.5 font-display text-xs', k === 1 ? 'border-oro/70 bg-oro/20 text-oro' : 'border-white/15 bg-white/5 text-muted')}
            style={{ originY: 1 }}
            initial={{ height: 0 }}
            animate={{ height: 28 * h + 6 }}
            transition={{ delay: 0.9 + (k === 1 ? 0 : 0.1), type: 'spring', stiffness: 200, damping: 18 }}
          >
            {k === 1 ? '1' : k === 0 ? '2' : '3'}
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export interface EndInfo {
  result: GameResult
  viewerTeam: number
  teamNames: string[]
  details?: React.ReactNode
  summary: Omit<MatchSummary, 'outcome'>
  /** conteggi presi al momento del riepilogo: così vale anche l'ultima mossa della partita */
  live?: () => Partial<MatchSummary>
  elo?: { delta: number; elo: number } | null
}

export interface SeriesInfo {
  /** vittorie per squadra */
  wins: number[]
  /** vittorie necessarie (2 nel meglio di 3) */
  target: number
  game: number
}

export function EndModal({ open: wanted, info, onRematch, rematchLabel, series, delay = 0, tally }: { /** conta dei punti prima del riepilogo; chiama done quando ha finito */ tally?: (done: () => void) => React.ReactNode;  open: boolean; info: EndInfo | null; onRematch?: () => void; rematchLabel?: string; series?: SeriesInfo | null; /** ms di attesa prima di comparire (per lasciar finire l'ultima animazione) */ delay?: number }) {
  const end = useEndSeats()
  const lite = useSettings((x) => x.lite)
  const tour = useTourCtx()
  /** medaglia nuova aperta in grande */
  const [medalOpen, setMedalOpen] = useState<string | null>(null)
  // nel replay niente riepilogo (e niente statistiche): la partita è già contata
  const replaying = useReplayRun((x) => x.active)
  // il riepilogo aspetta che l'ultima mossa si veda (quaterna, presa, ecc.)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!wanted) {
      setReady(false)
      return
    }
    const t = setTimeout(() => setReady(true), delay * speedFactor())
    return () => clearTimeout(t)
  }, [wanted, delay])
  // ...e che sia finito il momento forte in scena, se ce n'è uno
  const inScena = useMomento((x) => !!x.m)
  const partito = useRef(false)
  if (!wanted || !ready) partito.current = false
  else if (!inScena) partito.current = true
  const fine = wanted && partito.current && !replaying
  // la moviola: da sola prima dei punti se è stato un colpaccio, altrimenti dal tasto nel riepilogo
  const colpo = useMemo(() => {
    const r = fine && !tour.spectator && conMomenti() ? loadReplays().find((x) => x.seed === end.seed && x.game === end.game) : null
    return r ? colpoDi(r) : null
  }, [fine, end, tour.spectator])
  const [gira, setGira] = useState<'no' | 'gira' | 'vista'>('no')
  useEffect(() => {
    if (!wanted) setGira('no')
  }, [wanted])
  // una foto per il muro dei ricordi, se il colpo è mio
  useEffect(() => {
    if (fine && !tour.spectator) useRicordi.getState().scatta(loadReplays().slice(0, 1))
  }, [fine, tour.spectator])
  // la partita appena finita, per la foto da mandare
  const scatto = useMemo(() => {
    const r = fine && !tour.spectator && end.game !== 'intesa' ? loadReplays().find((x) => x.seed === end.seed && x.game === end.game) : null
    return r && scenaDi(r) ? r : null
  }, [fine, end, tour.spectator])
  const [condivido, setCondivido] = useState<Replay | null>(null)
  // "Batti la mia mano": la stessa partita, con le stesse carte, da mandare a un amico. Solo coi bot, che si può ripetere uguale
  const mano = useMemo(() => {
    const r = fine && !tour.active && !tour.spectator && info && !info.summary.online ? loadReplays().find((x) => x.seed === end.seed && x.game === end.game) : null
    return r && !r.online ? r : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fine, end, tour.spectator, tour.active])
  const amico = mano?.opts?.batti
  const [sfidato, setSfidato] = useState<'mandato' | 'copiato' | null>(null)
  const sfida = async () => setSfidato(await sfidaAmico(mano!, end.seats, { scores: info!.result.teamScores, winners: info!.result.winners, team: info!.viewerTeam }).catch(() => null))
  const sola = fine && !!colpo && colpo.peso >= COLPACCIO && gira === 'no'
  const inMoviola = fine && !!colpo && (sola || gira === 'gira')
  useEffect(() => {
    if (!inMoviola) return
    // da sola aspetta che si spengano le scritte e i punti dell'ultima presa
    let chiudi = () => {}
    const t = setTimeout(() => (chiudi = moviola(colpo!, end.seats, () => setGira('vista'))), sola ? 1500 * speedFactor() : 0)
    return () => {
      clearTimeout(t)
      chiudi()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inMoviola])
  const open = fine
  // prima la conta dei punti (se il gioco ce l'ha), poi il riepilogo. La partita si registra subito, così chi esce non la perde
  const [counted, setCounted] = useState(false)
  useEffect(() => {
    if (!wanted) setCounted(false)
  }, [wanted])
  // medaglie e oggetti nuovi arrivano in un pacchetto da aprire
  const [unpacked, setUnpacked] = useState(false)
  useEffect(() => {
    if (!wanted) setUnpacked(false)
  }, [wanted])
  const counting = open && !inMoviola && !!tally && !counted && !lite
  // poi la scena di chi ha vinto e chi ha perso, coi loro personaggi
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    if (!wanted) setVisto(false)
  }, [wanted])
  const vincono = useMemo(() => (!info || info.result.teamScores.length < 2 || !end.game || !conPremi() ? [] : end.seats.filter((_, i) => info.result.winners.includes(teamOfIn(end.game!, i, end.seats.length)))), [open, end]) // eslint-disable-line react-hooks/exhaustive-deps
  const perdono = useMemo(() => end.seats.filter((x) => !vincono.includes(x)), [end, vincono])
  const finale = open && !inMoviola && !counting && !visto && vincono.length > 0 && perdono.length > 0
  // pareggio: si brinda
  const pari = open && !inMoviola && !counting && !visto && !!info && info.result.winners.length === 0 && info.result.teamScores.length > 1 && end.seats.length > 1 && conPremi()
  // il manifesto: esce alla terza sconfitta di fila con lo stesso avversario, e si riscuote quando lo batti
  const [cartello, setCartello] = useState<Cartello | null>(null)
  const [affisso, setAffisso] = useState(false)
  useEffect(() => {
    if (wanted) return
    setCartello(null)
    setAffisso(false)
  }, [wanted])
  const affigge = open && !inMoviola && !counting && !finale && !pari && !!cartello && !affisso
  useEffect(() => {
    if (affigge) return manifesto(cartello!, () => setAffisso(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [affigge])
  const shown = open && !inMoviola && !counting && !finale && !pari && !affigge
  useEffect(() => {
    if (!pari) return
    const chiudi = brindisi(end.seats, () => setVisto(true))
    return chiudi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pari])
  // la scena resta accesa dietro al riepilogo, finché si torna al tavolo
  useEffect(() => {
    if (open) return spegniRibalta
  }, [open])
  useEffect(() => {
    if (!open) return
    useEndOpen.setState({ open: true })
    return () => useEndOpen.setState({ open: false })
  }, [open])
  const seconds = usePlayTime(!wanted)
  const online = useOnlineEnd((x) => x.end)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const record = useStats((s) => s.record)
  const [earned, setEarned] = useState<Achievement[]>([])
  const [party, setParty] = useState<Achievement | null>(null)
  const [newCos, setNewCos] = useState<string[]>([])
  const mioAvatar = useSettings((s) => s.avatar)
  const cappello = useSettings((s) => s.hat)
  const [conto, setConto] = useState<{ chi: Chi; n: [number, number]; nuova: 'tu' | 'lui' } | null>(null)
  // una partita si registra una volta sola: info viene ricreato a ogni render, quindi conta l'apertura
  const recorded = useRef(false)
  /** novità di questa partita, per i suoni quando il riepilogo si vede */
  const news = useRef<{ got: Achievement[]; cos: number }>({ got: [], cos: 0 })

  // nella serata chi guarda non vince né perde
  const outcome: MatchSummary['outcome'] | null = info ? (tour.spectator || info.result.winners.length === 0 ? 'draw' : info.result.winners.includes(info.viewerTeam) ? 'win' : 'lose') : null
  const [line] = useState(() => Math.random())

  useEffect(() => {
    if (!wanted) recorded.current = false
  }, [wanted])
  useEffect(() => {
    if (!open || !info || recorded.current) return
    recorded.current = true
    if (tour.spectator) return // ha solo guardato: niente statistiche
    const sc = info.result.teamScores
    const vinti = () => { const t = totalsOf(useStats.getState()); return [...unlockedIds(t), ...premiVinti(t)] }
    const before = vinti()
    const got = record({ ...info.summary, ...info.live?.(), guida: end.guida, seconds: seconds(!!info.summary.online), outcome: outcome!, myScore: sc[info.viewerTeam], oppScore: Math.max(...sc.filter((_, i) => i !== info.viewerTeam)) })
    // i conti del mese: chi mi ha battuto conta solo se non eravamo in squadra
    if (!end.guida && end.game) {
      const r = loadReplays().find((x) => x.seed === end.seed && x.game === end.game)
      useStats.getState().segnaMese({
        game: info.summary.game, esito: outcome!, colpo: r && colpoMio(r),
        da: end.seats.flatMap((x, i) => {
          const sua = teamOfIn(end.game!, i, end.seats.length)
          if (sua === info.viewerTeam || !info.result.winners.includes(sua)) return []
          const chi = chiSiede(end.game!, x)
          return [chi ? `bot-${chi}` : `n:${x.name}`]
        }),
      })
    }
    // i numeri del bancone: quelle online le conta la stanza, una volta sola
    if (!info.summary.online && firebaseEnabled) import('../online/bar').then((m) => m.contaPartita(info.summary.game, 'qui')).catch(() => {})
    // retri, tavoli e accessori appena sbloccati
    const cos = vinti().filter((id) => !before.includes(id))
    setNewCos(cos)
    // una tacca in più sul conto in sospeso con chi c'era al tavolo
    if (info.summary.vsBotLevel && end.game && outcome !== 'draw') {
      const mia = info.viewerTeam, visti = new Set<string>(), cartelli: (Cartello | null)[] = []
      end.seats.forEach((x, i) => {
        const chi = chiSiede(end.game!, x), sua = teamOfIn(end.game!, i, end.seats.length)
        if (!chi || visti.has(chi) || sua === mia || (outcome === 'lose' && !info.result.winners.includes(sua))) return
        visti.add(chi)
        cartelli.push(useConti.getState().segna(chi, outcome === 'win', end.game!))
      })
      setCartello(cartelli.find((x) => x) ?? null)
      const r = rivale(end.game, end.seats, useConti.getState().c, visti)
      setConto(r && { chi: r.chi, n: r.n, nuova: outcome === 'win' ? 'tu' : 'lui' })
    } else setConto(null)
    setEarned(got)
    news.current = { got, cos: cos.length }
  }, [open, info, outcome, record])
  // festa e suoni delle novità: quando il riepilogo si vede
  const cheered = useRef(false)
  useEffect(() => {
    if (!wanted) cheered.current = false
    if (!shown || !recorded.current || cheered.current) return
    cheered.current = true
    if (tour.spectator) return
    const { got, cos } = news.current
    const plat = got.find((a) => a.tier === 'platino')
    if (lite && got.length && !plat) setTimeout(() => sfx('medal'), 1100)
    if (lite && cos) setTimeout(() => sfx('unlock'), 1250)
    if (lite && plat) setTimeout(() => setParty(plat), 1300)
    if (visto) return // la fanfara (o il brindisi) c'è già stata
    if (outcome === 'win' || outcome === 'lose') fanfara()
    else if (info && info.result.teamScores.length > 1) sfx('draw')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, shown, info])

  const fanfara = () => {
    if (tour.spectator) return
    if (outcome === 'win') {
      sfx('win')
      // la scena al bancone basta da sola: niente che cade sopra ai personaggi
      if (!finale) victoryConfetti()
      vibrate([60, 40, 120])
    } else if (outcome === 'lose') sfx('lose')
  }

  if (!info) return null
  const packed = !lite && !unpacked && earned.length + newCos.length > 0
  /** secondi prima che entrino le medaglie: appena aperto il pacchetto, subito */
  const late = lite ? 1 : 0
  const lines = outcome === 'win' ? WIN_LINES : LOSE_LINES
  const seriesDone = series ? Math.max(...series.wins) >= series.target : false
  /** da soli o passandosi il telefono: si torna alla scheda del gioco, già com'era. Non a metà di una serie */
  const cambia = pathname === '/partita' && (!series || seriesDone)
  const seriesWon = series ? series.wins[info.viewerTeam] >= series.target : false
  const label = rematchLabel ?? (series ? (seriesDone ? 'Nuova serie' : `Partita ${series.game + 1}`) : 'Rivincita')
  const title = tour.spectator ? 'Fine partita' : outcome === 'win' ? 'Vittoria!' : outcome === 'lose' ? 'Sconfitta' : info?.result.teamScores.length === 1 ? 'Fine partita' : 'Pareggio'

  return (
    <>
    {finale && (
      <FinalePartita
        vince={vincono}
        perde={perdono}
        vinta={outcome === 'win'}
        persa={outcome === 'lose'}
        titolo={outcome === 'win' && (info.summary.online || end.seats.filter((x) => x.kind === 'human').length < 2) ? 'Hai vinto!' : `${vincono.length > 1 ? 'Vincono' : 'Vince'} ${vincono.map((x) => x.name).join(' e ')}`}
        sotto={info.result.teamScores.length === 2 ? `${info.result.teamScores[info.viewerTeam]} a ${info.result.teamScores[1 - info.viewerTeam]}` : undefined}
        onSuono={fanfara}
        onDone={() => setVisto(true)}
      />
    )}
    <PlatinumParty a={party} onClose={() => setParty(null)} />
    <Condividi r={condivido} onClose={() => setCondivido(null)} />
    <AnimatePresence>
      {counting && (
        <motion.div key="conta" className="fine-velo fixed inset-0 z-50 flex overflow-y-auto p-4" onClick={() => setCounted(true)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <Lavagna titolo="Contiamo i punti">
            {tally!(() => setCounted(true))}
            <button className="mx-auto mt-3 block px-4 py-1 text-sm text-muted underline underline-offset-4">Salta</button>
          </Lavagna>
        </motion.div>
      )}
      {shown && (
        <motion.div key="fine" className="fixed inset-0 z-50 flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className={clsx('fine-velo absolute inset-0', outcome === 'lose' ? 'is-persa' : outcome === 'win' && 'is-vinta')}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          />
          <motion.div
            className="pannello pannello-acceso relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overflow-x-hidden overscroll-contain rounded-3xl p-6 pt-9 text-center bassa:p-5 bassa:pt-5 duecol:max-w-3xl duecol:pt-6 [@media(max-height:480px)]:!pt-4"
            initial={{ scale: 0.7, y: 40, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }}
          >
            {/* da PC due colonne: a sinistra com'è andata, a destra punti e premi */}
            <div className="duecol:grid duecol:grid-cols-2 duecol:items-center duecol:gap-7 [@media(max-height:480px)]:duecol:items-start">
            <div className="min-w-0">
            <div className="relative mx-auto mb-3 flex items-center justify-center bassa:mb-1.5">
              {/* vittoria: raggi di luce che girano dietro e corona che cade. Dopo la scena al bancone i raggi non servono */}
              {outcome === 'win' && !lite && !visto && (
                <motion.div
                  className="end-rays pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1, rotate: 360 }}
                  transition={{ opacity: { delay: 0.5, duration: 0.6 }, scale: { delay: 0.5, duration: 0.6 }, rotate: { duration: 18, repeat: Infinity, ease: 'linear' } }}
                />
              )}
              <motion.div
                initial={{ scale: 0, rotate: -30 }}
                animate={outcome === 'lose' ? { scale: 1, rotate: 0, x: [0, -6, 5, -3, 0] } : { scale: 1, rotate: 0 }}
                transition={outcome === 'lose' ? { scale: { type: 'spring', delay: 0.4, stiffness: 300, damping: 12 }, x: { delay: 0.9, duration: 0.4 } } : { type: 'spring', delay: 0.4, stiffness: 300, damping: 12 }}
                className={clsx('relative flex items-center justify-center', outcome === 'draw' && title !== 'Pareggio' ? 'h-16 w-16' : 'h-32 w-32 sm:h-40 sm:w-40 [@media(max-height:760px)]:h-20 [@media(max-height:760px)]:w-20 bassa:!h-16 bassa:!w-16 [@media(max-height:480px)]:!h-14 [@media(max-height:480px)]:!w-14', outcome === 'lose' && 'end-glitch')}
              >
                {outcome === 'draw' && title !== 'Pareggio' ? <Crown size={48} className="text-muted" /> : <img src={endUrl(outcome ?? 'draw')} alt="" className="h-full w-full rounded-2xl object-cover shadow-[0_6px_16px_rgb(0_0_0/0.45)]" />}
                {outcome === 'win' && (
                  /* la testa del vincitore nel disegno è a sinistra del centro (39%) e il cappello arriva al 23% dall'alto */
                  <motion.div className="absolute bottom-[72%] left-[39%] w-[32%] -translate-x-1/2 text-oro" style={{ filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / .55))' }} initial={{ y: -80, opacity: 0, rotate: -25 }} animate={{ y: 0, opacity: 1, rotate: -8 }} transition={{ delay: 0.95, type: 'spring', stiffness: 380, damping: 11 }}>
                    <Crown className="h-auto w-full" fill="currentColor" stroke="#3a1d00" strokeWidth={1.2} />
                  </motion.div>
                )}
              </motion.div>
            </div>
            {outcome === 'lose' ? (
              <h2 className="is-persa font-display text-4xl insegna">{title}</h2>
            ) : (
              <h2 className="font-display text-4xl insegna" aria-label={title}>
                {title.split('').map((ch, i) => (
                  <motion.span key={i} className="inline-block" initial={visto ? false : { y: -40, opacity: 0, scale: 1.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: 0.55 + i * 0.05, type: 'spring', stiffness: 500, damping: 14 }}>
                    {ch === ' ' ? '\u00a0' : ch}
                  </motion.span>
                ))}
              </h2>
            )}
            <p className="mt-1 text-muted">{tour.spectator ? 'Questa l’hai guardata dalla panchina.' : lines[Math.floor(line * lines.length)]}</p>
            {!visto && <WinnerPodium winners={info.result.winners} names={info.teamNames} />}
            {end.game && <MoodReveal seats={end.seats} game={end.game} seed={end.seed} won={(i) => info.result.winners.includes(teamOfIn(end.game!, i, end.seats.length))} />}
            {conto && <Conto {...conto} className="lavagnetta-largo mx-auto mt-3" />}
            {cartello && <p className="mt-2 text-sm font-semibold text-oro" data-cartello={cartello.che}>{cartello.che === 'preso' ? `Preso! ${nomeDi(cartello.chi)} paga ${TAGLIA}` : `${nomeDi(cartello.chi)} è ricercato: il manifesto è nel tuo Profilo`}</p>}
            {series && (
              <motion.div className="mt-3 rounded-2xl border border-oro/60 bg-oro/10 px-4 py-2" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.6 }}>
                <p className="font-cifre text-xs uppercase tracking-widest text-oro">Al meglio di {series.target * 2 - 1}</p>
                <p className="font-display text-2xl">
                  <span className="text-mio">{series.wins[info.viewerTeam]}</span> – <span className="text-suo">{series.wins[1 - info.viewerTeam]}</span>
                </p>
                {seriesDone && <p className="text-sm font-semibold text-oro">{seriesWon ? 'Serie vinta!' : 'Serie persa'}</p>}
              </motion.div>
            )}

            </div>
            <div className="min-w-0">
            <div className={clsx('mt-5 grid grid-cols-2 gap-3', info.teamNames.length > 2 ? 'gap-y-5' : 'max-sm:mt-6')}>
              {info.teamNames.map((n, i) => {
                const top = info.result.winners.includes(i)
                const draw = info.result.winners.length === 0
                return (
                  // podio: chi vince sale, chi perde scende un po'
                  <motion.div
                    key={i}
                    className={clsx('relative rounded-2xl border p-3', i === info.viewerTeam ? 'border-mio/60 bg-filo/10' : 'border-suo/50 bg-suo/10')}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: draw || info.teamNames.length > 2 ? 0 : top ? -8 : 6, opacity: draw || top ? 1 : 0.75, scale: top && !draw ? 1.04 : 1 }}
                    transition={{ y: { delay: 2.1, type: 'spring', stiffness: 260, damping: 14 }, opacity: { delay: 0.7 }, scale: { delay: 2.1 } }}
                    style={top && !draw ? { boxShadow: '0 6px 16px rgb(0 0 0 / .45)' } : undefined}
                  >
                    {top && !draw && (
                      <motion.span className="absolute -top-3 left-1/2 -translate-x-1/2 text-oro" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 2.2, type: 'spring', stiffness: 400, damping: 12 }}>
                        <Crown size={18} fill="currentColor" />
                      </motion.span>
                    )}
                    <p className="line-clamp-2 text-xs text-balance text-muted">{n}</p>
                    <CountUp to={info.result.teamScores[i]} delay={0.8} ticks={i === info.viewerTeam} className={clsx('font-display text-3xl', i === info.viewerTeam ? 'text-mio' : 'text-suo')} />
                  </motion.div>
                )
              })}
            </div>
            {info.details && <div className="mt-4 text-left text-sm">{info.details}</div>}
            {info.elo && (
              <p className="mt-4 font-display text-lg">
                ELO <span className="text-text">{info.elo.elo}</span>{' '}
                <span className={info.elo.delta >= 0 ? 'text-mio' : 'text-suo'}>
                  ({info.elo.delta >= 0 ? '+' : ''}
                  {info.elo.delta})
                </span>
              </p>
            )}
            {tour.active && tour.kind !== 'lista' && (
              <TourPoints game={info.summary.game} result={info.result} viewerTeam={info.viewerTeam} />
            )}
            {!!amico && <ConfrontoAmico k={String(amico)} mio={{ scores: info.result.teamScores, winners: info.result.winners, team: info.viewerTeam }} />}
            {end.guida && <p className="mt-4 text-xs text-muted">Questa era per imparare: non conta per medaglie e statistiche.</p>}
            {packed && (
              <MedalPack
                count={earned.length + newCos.length}
                onOpen={() => {
                  setUnpacked(true)
                  const plat = earned.find((a) => a.tier === 'platino')
                  if (plat) setTimeout(() => setParty(plat), 700)
                  else setTimeout(() => sfx(earned.length ? 'medal' : 'unlock'), 250)
                }}
              />
            )}
            {!packed && newCos.length > 0 && (
              <div className="mt-4 space-y-2">
                {newCos.map((id, i) => {
                  const p = premioAnno(id)
                  const c = p ? null : cosmetic(id)!
                  return (
                    <motion.div key={id} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: (lite ? 1.2 : 0.2) + i * 0.3, type: 'spring', stiffness: 300, damping: 18 }} className="flex items-center gap-3 rounded-xl border border-suo/60 bg-suo/10 px-3 py-2 text-left">
                      {!c ? <Avatar name="" avatar={`${avatarId(mioAvatar)}~~${id}`} size={40} /> : c.kind === 'back' ? <CardView faceUp={false} back={id as CardBack} width={34} /> : <div data-table-preview={id} className="table-swatch panno felt h-10 w-14 rounded-lg" />}
                      <div className="min-w-0 flex-1">
                        <p className="font-cifre text-xs uppercase tracking-widest text-suo">Sbloccato!</p>
                        <p className="text-sm font-semibold">{c ? `${c.kind === 'back' ? 'Dorso' : 'Tavolo'} ${c.name}` : p!.accessory.name}</p>
                        <p className="text-xs text-muted">Sfida: {(c ?? p!).text}</p>
                      </div>
                      {c ? <UseCosmetic c={c} className="shrink-0" /> : <Button size="sm" variant={cappello === id ? 'ghost' : 'pieno'} className="shrink-0" disabled={cappello === id} onClick={() => useSettings.getState().set({ hat: id })}>{cappello === id ? 'Indossato' : 'Indossa'}</Button>}
                    </motion.div>
                  )
                })}
              </div>
            )}
            <MedalModal id={medalOpen} onClose={() => setMedalOpen(null)} onPick={setMedalOpen} />
            {!packed && earned.length > 0 && (
              <div className="mt-4 space-y-2">
                {earned.map((a, i) => (
                  <motion.button key={a.id} onClick={() => setMedalOpen(a.id)} initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: late + i * 0.35 }} className={clsx('relative flex w-full items-center gap-3 overflow-hidden rounded-xl border px-3 py-2 text-left', a.tier === 'platino' ? 'border-mio bg-gradient-to-r from-mio/20 via-white/10 to-suo/20 shadow-[0_6px_16px_rgb(0_0_0/0.45)]' : 'border-oro/60 bg-oro/10')}>
                    {/* medaglia nuova: entra girando e brilla */}
                    <motion.div
                      initial={{ rotateY: 540, scale: 0.3 }}
                      animate={{ rotateY: 0, scale: [0.3, 1.25, 1] }}
                      transition={{ delay: late + 0.1 + i * 0.35, duration: 0.9, ease: 'easeOut' }}
                      style={{ filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / .55))' }}
                    >
                      <Medal id={a.id} size={a.tier === 'platino' ? 64 : 48} />
                    </motion.div>
                    <motion.span
                      className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                      initial={{ left: '-40%' }}
                      animate={{ left: '140%' }}
                      transition={{ delay: late + 0.6 + i * 0.35, duration: 0.8 }}
                    />
                    <div>
                      {a.tier === 'platino' && <p className="font-cifre text-xs uppercase tracking-widest text-mio">Coppa d’oro!</p>}
                      <p className={clsx('text-sm font-semibold', a.tier === 'platino' ? 'text-white' : 'text-oro')}>{a.title}</p>
                      <p className="text-xs text-muted">{a.text}</p>
                      <p className="mt-0.5 text-xs text-mio">Tocca per vederla</p>
                    </div>
                  </motion.button>
                ))}
              </div>
            )}
            {scatto && (online || tour.active) && (
              <button onClick={() => setCondivido(scatto)} className="mx-auto mt-4 flex items-center gap-1.5 py-1 text-xs text-oro">
                <Share2 size={13} /> Condividi il momento
              </button>
            )}
            {!online && !tour.active && !tour.spectator && info?.summary.game !== 'intesa' && (
              <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-1">
                {scatto && (
                  <button onClick={() => setCondivido(scatto)} className="inline-flex items-center gap-1.5 py-1 text-xs text-oro">
                    <Share2 size={13} /> Condividi
                  </button>
                )}
                {mano && !amico && siSfida(mano.game, mano.opts, end.seats) && (
                  <button onClick={() => void sfida()} className="inline-flex items-center gap-1.5 py-1 text-xs text-oro">
                    <Swords size={13} /> {sfidato === 'copiato' ? 'Link copiato' : 'Sfida un amico'}
                  </button>
                )}
                <button onClick={() => navigate('/replay')} className="inline-flex items-center gap-1.5 py-1 text-xs text-mio">
                  <Play size={12} /> Rivedi la partita
                </button>
                {colpo && (
                  <button onClick={() => setGira('gira')} className="inline-flex items-center gap-1.5 py-1 text-xs text-suo">
                    <Clapperboard size={13} /> Moviola
                  </button>
                )}
                {end.game && acceso('allenatore') && canCoach({ game: end.game, opts: info.summary.powers ? { poteri: true } : undefined }) && (
                  <button
                    onClick={() => {
                      const r = loadReplays().find((x) => x.seed === end.seed && x.game === end.game)
                      navigate(r ? `/allenatore/${encodeURIComponent(r.id)}` : '/replay')
                    }}
                    className="inline-flex items-center gap-1.5 py-1 text-xs text-oro"
                  >
                    <GraduationCap size={14} /> Allenatore
                  </button>
                )}
              </div>
            )}
            </div>
            </div>
            {online && !rematchLabel && (
              <div className="mt-4">
                <p className="mb-2 text-xs text-muted">
                  {online.ready.every((r) => r.ok) ? 'Tutti pronti, si riparte!' : `Pronti per la rivincita: ${online.ready.filter((r) => r.ok).length}/${online.ready.length}`}
                </p>
                <RematchReady online={online} />
                {online.tally.some((t) => t.wins > 0) && (
                  <div className="mt-4 rounded-2xl border border-oro/40 bg-oro/5 px-3 py-2">
                    <p className="font-cifre text-xs uppercase tracking-widest text-oro">Vittorie in questa stanza</p>
                    <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
                      {online.tally.map((t, i) => (
                        <span key={i} className={t.me ? 'text-mio' : 'text-text'}>
                          {t.name} <b className="font-display">{t.wins}</b>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {/* sempre in vista: sugli schermi bassi il riepilogo scorre sotto */}
            <div className="sticky -bottom-6 z-10 -mx-6 -mb-6 mt-4 flex flex-wrap justify-center gap-2 fine-barra px-4 sm:gap-3 sm:px-6 py-4">
              {!(online && !rematchLabel && !tour.active) && (cambia ? (
                <>
                  <Button variant="ghost" className="shrink-0 !px-3.5" aria-label="Menu" icon={<Home size={18} />} onClick={() => navigate('/')} />
                  <Button variant="outline" className="!px-3.5 max-[430px]:!px-2.5 max-[430px]:!text-sm" aria-label="Cambia avversario o regole" icon={<SlidersHorizontal size={17} className="max-[430px]:hidden" />} onClick={() => navigate(`/${info.summary.powers ? 'poteri' : 'gioco'}/${info.summary.game}`)}>Cambia regole</Button>
                </>
              ) : (
                <Button variant="ghost" icon={<Home size={18} />} onClick={() => navigate('/')}>Menu</Button>
              ))}
              {tour.active ? (
                onRematch ? (
                  <Button onClick={onRematch}>
                    <span className="flex items-center gap-2">
                      {tour.kind === 'lista' ? (tour.last ? 'Fine serata' : 'Prossimo gioco') : tour.last ? 'Classifica finale' : 'Vai al tabellone'}
                      {tour.last ? <Trophy size={18} /> : <ArrowRight size={18} />}
                    </span>
                  </Button>
                ) : (
                  <p className="self-center text-sm text-muted">{tour.kind === 'lista' ? 'Chi ospita fa partire il prossimo gioco…' : 'Chi ospita apre il tabellone…'}</p>
                )
              ) : online && !rematchLabel ? (
                <RematchBar online={online} />
              ) : (
                onRematch && <Button className={cambia ? 'max-[430px]:flex-auto max-[430px]:!px-2.5 max-[430px]:!text-sm' : undefined} icon={<RotateCcw size={18} className={cambia ? 'max-[379px]:hidden' : undefined} />} onClick={onRematch}>{label}</Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  )
}

/** Medaglia di un obiettivo (immagine se c'è, altrimenti il trofeo). */
const TIER_RING: Record<Tier, string> = {
  bronzo: 'conic-gradient(from 200deg, #f0b27a, #8a4b1c, #e3955a, #6b3510, #f0b27a)',
  argento: 'conic-gradient(from 200deg, #ffffff, #8d96a8, #e6e9f0, #6b7386, #ffffff)',
  oro: 'conic-gradient(from 200deg, #fff3b0, #b8860b, var(--oro), #8a6508, #fff3b0)',
  platino: 'conic-gradient(from 0deg, #fbf4e6, #b9c4c9, #ffffff, #d9b878, #fbf4e6, #8d989d, #fbf4e6)',
}
const TIER_GLOW: Record<Tier, string> = { bronzo: '#e3955a', argento: '#e6e9f0', oro: ORO, platino: '#f3ead8' }
const KIND_ICON = { veterano: Shield, serie: Flame, prof: GraduationCap, speciale: Star, platino: Crown, impossibile: Star } as const

/** Medaglia di un obiettivo: illustrazione se c'è, altrimenti disegnata (copertina del gioco nell'anello del suo metallo). */
export function Medal({ id, size = 40, locked }: { id: string; size?: number; locked?: boolean }) {
  const a = achievementOf(id)
  if (MEDALS.has(id) && a?.tier !== 'platino') return <img src={medalUrl(id)} alt="" width={size} height={size} loading="lazy" className={clsx('shrink-0', locked && 'opacity-40 grayscale')} />
  if (!a?.game || !a.tier) return <Trophy size={size * 0.5} className={locked ? 'text-muted' : 'text-oro'} />
  if (a.tier === 'platino' && PLATINUM_ART.has(a.game))
    return (
      <div className={clsx('relative shrink-0', locked && 'opacity-40 grayscale')} style={{ width: size, height: size }}>
        <img src={platinumUrl(a.game)} alt="" loading="lazy" className="h-full w-full object-contain" style={{ filter: locked ? 'none' : `drop-shadow(0 2px 3px rgb(0 0 0 / .55))` }} />
        {/* il riflesso passa solo sulla coppa, non intorno */}
        {!locked && (
          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ WebkitMask: `url(${platinumUrl(a.game)}) center / 100% 100%`, mask: `url(${platinumUrl(a.game)}) center / 100% 100%` }}>
            <div className="medal-shine absolute inset-[15%] overflow-hidden rounded-full opacity-60" />
          </div>
        )}
      </div>
    )
  if (a.kind === 'veterano' || a.kind === 'serie' || a.kind === 'prof') {
    // il tondino in basso dice di che gioco è: le medaglie sono uguali per tutti
    return (
      <div className={clsx('relative shrink-0', locked && 'opacity-40 grayscale')} style={{ width: size, height: size }}>
        <img src={medalUrl(COMMON_MEDALS[a.kind])} alt="" loading="lazy" className="absolute inset-0 h-full w-full" />
        <img src={coverUrl(a.game)} alt="" loading="lazy" className="absolute rounded-full object-cover" style={{ right: -size * 0.04, bottom: -size * 0.04, width: size * 0.44, height: size * 0.44, border: `${Math.max(1, size * 0.025)}px solid #e2b04a`, boxShadow: '0 1px 4px rgb(18 11 8 / 0.7)' }} />
      </div>
    )
  }
  const Icon = KIND_ICON[a.kind ?? 'speciale']
  const plat = a.tier === 'platino'
  return (
    <div className={clsx('relative shrink-0', locked && 'opacity-40 grayscale')} style={{ width: size, height: size }}>
      {/* anello di metallo (il platino gira) */}
      <motion.div className="absolute inset-0 rounded-full" style={{ background: TIER_RING[a.tier], boxShadow: locked ? 'none' : `0 0 ${size * 0.18}px ${TIER_GLOW[a.tier]}99` }} animate={plat && !locked ? { rotate: 360 } : undefined} transition={{ repeat: Infinity, duration: 6, ease: 'linear' }} />
      <div className="absolute rounded-full bg-fondo-950" style={{ inset: size * 0.09 }} />
      <img src={coverUrl(a.game)} alt="" loading="lazy" className="absolute rounded-full object-cover" style={{ inset: size * 0.12, width: size * 0.76, height: size * 0.76 }} />
      {plat && !locked && <div className="medal-shine absolute overflow-hidden rounded-full" style={{ inset: size * 0.12 }} />}
      <span className="absolute flex items-center justify-center rounded-full border border-fondo-950" style={{ right: -size * 0.02, bottom: -size * 0.02, width: size * 0.4, height: size * 0.4, background: TIER_RING[a.tier] }}>
        <Icon size={size * 0.22} className="text-fondo-950" strokeWidth={2.6} />
      </span>
    </div>
  )
}

export function CountUp({ to, className, duration = 1.2, delay = 0, ticks = false }: { to: number; className?: string; duration?: number; delay?: number; /** ticchettio mentre conta */ ticks?: boolean }) {
  const [v, setV] = useState(0)
  const visto = useRef(0)
  useEffect(() => {
    let raf = 0
    // se il numero cambia riparte da quello che si vede, non da zero
    const da = visto.current
    let last = da
    let lastTick = 0
    const start = performance.now() + delay * 1000
    const step = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - start) / (duration * 1000)))
      const nv = Math.round(da + (to - da) * (1 - (1 - p) ** 3))
      if (ticks && nv !== last && t - lastTick > 55) {
        sfx('count')
        lastTick = t
      }
      last = visto.current = nv
      setV(nv)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to, duration, delay, ticks])
  return <span className={clsx('tabular', className)}>{v}</span>
}

/** sono io? Chi guarda soltanto vede il tavolo dal primo posto, ma non è lui a giocare. */
export const isMe = (i: number, viewer: number) => i === viewer && !useTourCtx.getState().spectator

/** Nomi delle squadre: "Tu" / "Tu e Marco" / nome avversario. */
export function teamNames(seats: Seat[], viewer: number) {
  const n = seats.length
  const names = [0, 1].map((team) =>
    seats
      .map((s, i) => ({ s, i }))
      .filter(({ i }) => teamOf(i, n) === team)
      .map(({ s, i }) => (isMe(i, viewer) ? 'Tu' : s.name))
      .join(' e '),
  )
  return names
}

/** Posizione relativa al giocatore che guarda: 0 sotto, poi in senso antiorario. */
export function relPos(seat: number, viewer: number, n: number): 'bottom' | 'right' | 'top' | 'left' {
  const r = (seat - viewer + n) % n
  if (n === 2) return r === 0 ? 'bottom' : 'top'
  return (['bottom', 'right', 'top', 'left'] as const)[r]
}

export function useHandoff(mode: string, humanSeat: number | null) {
  const [ready, setReady] = useState<number | null>(null)
  const needCover = mode === 'local' && humanSeat !== null && ready !== humanSeat
  return { needCover, confirm: () => setReady(humanSeat) }
}

/* ---------------- Mescolata e distribuzione ---------------- */

const INTRO_MS = 1500
const DEAL_MS = 1100

/**
 * A ogni nuova mano (key): prima la mescolata a centro tavolo, poi le carte che arrivano nelle mani.
 * Blocca bot e giocatori finché non è finita.
 */
export function useDealIntro(key: string | number, hold: (ms: number) => void, /** attesa in più dopo la distribuzione */ extra = 0) {
  const [phase, setPhase] = useState<'intro' | 'dealing' | 'idle'>('intro')
  useEffect(() => {
    const f = speedFactor()
    setPhase('intro')
    sfx('shuffle')
    hold((INTRO_MS + DEAL_MS + extra) * f)
    const t1 = setTimeout(() => setPhase('dealing'), INTRO_MS * f)
    const ticks = Array.from({ length: 6 }, (_, i) => setTimeout(() => sfx('deal'), (INTRO_MS + 80 + i * 140) * f))
    const t2 = setTimeout(() => setPhase('idle'), (INTRO_MS + DEAL_MS) * f)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      ticks.forEach(clearTimeout)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return { intro: phase === 'intro', dealing: phase === 'dealing' }
}

/** Mazzo che si divide in due e si mescola a riffle, al centro del tavolo. */
export function ShuffleIntro({ show, width = 64 }: { show: boolean; width?: number }) {
  const f = speedFactor()
  const N = 6
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.25 } }}>
          {/* riffle: due metà inclinate che si intrecciano carta per carta, poi il ponte che le ricompatta */}
          <motion.div
            className="relative"
            style={{ width, height: width * 1.6, transformPerspective: 600 }}
            animate={{ scaleY: [1, 1, 1, 0.9, 1.04, 1], y: [0, 0, 0, -6, 0, 0] }}
            transition={{ duration: 1.3 * f, times: [0, 0.5, 0.88, 0.93, 0.97, 1] }}
          >
            {Array.from({ length: N * 2 }, (_, i) => {
              const side = i % 2 === 0 ? -1 : 1
              const k = Math.floor(i / 2)
              const drop = 0.48 + (i / (N * 2)) * 0.38
              return (
                <motion.div
                  key={i}
                  className="absolute inset-0"
                  initial={{ x: 0, y: -k * 1.5, rotate: 0, rotateY: 0 }}
                  animate={{
                    x: [0, side * width * 1.1, side * width * 0.62, side * width * 0.62, 0],
                    y: [-k * 1.5, -k * 1.5, -8 - k * 1.5, -8 - k * 1.5, -i * 1.2],
                    rotate: [0, side * 14, side * 8, side * 8, 0],
                    rotateY: [0, 0, side * -32, side * -32, 0],
                  }}
                  transition={{ duration: 1.3 * f, times: [0, 0.25, 0.4, drop, Math.min(0.9, drop + 0.06)], ease: 'easeInOut' }}
                  style={{ zIndex: i }}
                >
                  <CardView faceUp={false} width={width} />
                </motion.div>
              )
            })}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Avvolge una carta: durante la distribuzione arriva dal centro del tavolo, una dopo l'altra. */
export function DealIn({ dealing, i, from, children, className, style }: { dealing: boolean; i: number; from: 'top' | 'bottom' | 'left' | 'right' | 'center'; children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const off = { top: { x: 0, y: 260 }, bottom: { x: 0, y: -300 }, left: { x: 260, y: 0 }, right: { x: -260, y: 0 }, center: { x: 0, y: -40 } }[from]
  return (
    <motion.div
      className={className}
      style={style}
      initial={dealing ? { opacity: 0, x: off.x, y: off.y, scale: 0.6, rotate: -20 } : false}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
      // x e y con molle diverse: la carta arriva con un arco invece che in linea retta, e si assesta con un piccolo rimbalzo
      transition={{
        delay: dealing ? i * 0.08 * speedFactor() : 0,
        type: 'spring',
        stiffness: 220,
        damping: 22,
        x: { type: 'spring', stiffness: 150, damping: 20, delay: dealing ? i * 0.08 * speedFactor() : 0 },
        y: { type: 'spring', stiffness: 260, damping: 17, delay: dealing ? i * 0.08 * speedFactor() : 0 },
        rotate: { type: 'spring', stiffness: 180, damping: 12, delay: dealing ? i * 0.08 * speedFactor() : 0 },
      }}
    >
      {children}
    </motion.div>
  )
}

/** Accende/spegne la musica senza uscire dalla partita. */
/** posizioni degli avversari (centro in %, dall'alto) per i giochi fino a 6: i laterali scendono sui fianchi */
export function seatSpots(k: number): { x: number; y: number }[] {
  const L: Record<number, [number, number][]> = {
    1: [[50, 0]],
    2: [[27, 0], [73, 0]],
    3: [[17, 0], [50, 0], [83, 0]],
    4: [[11, 21], [33, 0], [67, 0], [89, 21]],
    5: [[11, 23], [26, 0], [50, 0], [74, 0], [89, 23]],
  }
  return (L[k] ?? L[5]).map(([x, y]) => ({ x, y }))
}

/** Fumetto urlato sopra un giocatore (es. "BUGIARDO!" quando va a vedere) */
export function Shout({ text = 'BUGIARDO!', className }: { text?: string; className?: string }) {
  useEffect(() => shake(SHAKE.medio), [])
  return (
    <motion.div
      className={clsx('pointer-events-none absolute z-30 whitespace-nowrap rounded-2xl border-2 border-suo bg-fondo-950/95 px-3 py-1 font-display text-sm text-suo shadow-[0_6px_16px_rgb(0_0_0/0.45)] sm:text-base', className)}
      initial={{ scale: 0, rotate: -12, opacity: 0 }}
      animate={{ scale: [0, 1.35, 1], rotate: [-12, 6, -3], opacity: [0, 1, 1, 0] }}
      transition={{ duration: 1.6, times: [0, 0.15, 0.3, 1], opacity: { duration: 1.6, times: [0, 0.1, 0.8, 1] } }}
    >
      {text}
      <span className="absolute -bottom-2 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-suo bg-fondo-950" />
    </motion.div>
  )
}

/**
 * Luce di scena: un cono di luce morbido che segue il giocatore di turno, ovunque sia seduto.
 * Si posiziona da solo cercando l'etichetta attiva sul tavolo.
 */
export function TableSpotlight() {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    let last = ''
    const t = setInterval(() => {
      const el = document.querySelector('[data-player-tag][data-active="true"]') as HTMLElement | null
      if (!el) {
        if (last) setPos(null)
        last = ''
        return
      }
      const r = el.getBoundingClientRect()
      const key = `${Math.round(r.left)},${Math.round(r.top)}`
      if (key === last) return
      last = key
      setPos({ x: r.left + r.width / 2, y: r.top + Math.min(r.height, 60) / 2 })
    }, 250)
    return () => clearInterval(t)
  }, [])
  return (
    <AnimatePresence>
      {pos && (
        <motion.div
          // si sposta con transform (niente ricalcolo del layout) e senza fusione dei colori, più leggera
          className="pointer-events-none fixed left-0 top-0 z-[11] h-[340px] w-[340px] rounded-full will-change-transform"
          style={{ marginLeft: -170, marginTop: -170, background: 'radial-gradient(circle, color-mix(in srgb,var(--mio) 16%,transparent), color-mix(in srgb,var(--terzo) 7%,transparent) 40%, transparent 70%)' }}
          initial={{ opacity: 0, x: pos.x, y: pos.y }}
          animate={{ opacity: 1, x: pos.x, y: pos.y }}
          exit={{ opacity: 0 }}
          transition={{ type: 'spring', stiffness: 90, damping: 18 }}
        />
      )}
    </AnimatePresence>
  )
}

/** Festa a schermo intero quando vinci la coppa d'oro di un gioco: trofeo che scende, raggi di luce, coriandoli, cornice da indossare. */
export function PlatinumParty({ a, onClose }: { a: Achievement | null; onClose: () => void }) {
  const { set, frame, avatar, nickname } = useSettings()
  useEffect(() => {
    if (!a) return
    sfx('platinum')
    vibrate([80, 50, 80, 50, 160])
    const festa = setTimeout(victoryConfetti, 900)
    return () => clearTimeout(festa)
  }, [a])
  const g = a?.game
  return createPortal(
    <AnimatePresence>
      {a && g && (
        <motion.div className="fixed inset-0 z-[80] flex flex-col items-center justify-center overflow-hidden bg-fondo-950/92 p-6 text-center backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          {/* raggi di luce che girano */}
          <motion.div aria-hidden className="absolute left-1/2 top-[38%] h-[160vmax] w-[160vmax] -translate-x-1/2 -translate-y-1/2" style={{ background: 'repeating-conic-gradient(from 0deg, color-mix(in srgb,var(--mio) 16%,transparent) 0deg 8deg, transparent 8deg 20deg, color-mix(in srgb,var(--suo) 12%,transparent) 20deg 28deg, transparent 28deg 40deg)', WebkitMask: 'radial-gradient(circle, #000 0%, transparent 55%)', mask: 'radial-gradient(circle, #000 0%, transparent 55%)' }} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1, rotate: 360 }} transition={{ opacity: { delay: 0.5, duration: 0.6 }, scale: { delay: 0.5, duration: 0.8 }, rotate: { repeat: Infinity, duration: 30, ease: 'linear' } }} />
          {/* bagliore */}
          <motion.div aria-hidden className="absolute left-1/2 top-[38%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mio/30 blur-3xl" animate={{ scale: [1, 1.25, 1], opacity: [0.6, 1, 0.6] }} transition={{ repeat: Infinity, duration: 2.4 }} />
          <motion.p className="relative font-display text-xl text-text" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }}>
            Tutte le medaglie vinte
          </motion.p>
          {/* il trofeo cade dall'alto e rimbalza */}
          <motion.div className="relative my-5" initial={{ y: '-70vh', rotate: -25, scale: 0.6 }} animate={{ y: 0, rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 11, delay: 0.25 }}>
            <motion.div animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 2.6, delay: 1.6, ease: 'easeInOut' }}>
              <Medal id={a.id} size={190} />
            </motion.div>
          </motion.div>
          <motion.h2 className="scritta relative font-display text-5xl sm:text-6xl" initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.9, type: 'spring', stiffness: 220, damping: 14 }}>
            COPPA D’ORO!
          </motion.h2>
          <motion.p className="relative mt-1 font-display text-xl text-mio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }}>
            {GAME_NAMES[g].classic}
          </motion.p>
          <motion.div className="relative mt-6 flex flex-col items-center gap-3" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.8 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-4 rounded-2xl border border-mio/50 bg-fondo-900/80 px-5 py-3">
              <Avatar name={nickname || 'Tu'} avatar={`${avatarId(avatar)}~${g}`} size={52} />
              <p className="text-left text-sm">
                Hai sbloccato la <b className="text-mio">cornice di {GAME_NAMES[g].classic}</b>
              </p>
            </div>
            <div className="flex gap-3">
              {frame !== g && (
                <Button
                  onClick={() => {
                    set({ frame: g })
                    onClose()
                  }}
                >
                  Indossala
                </Button>
              )}
              <Button variant="ghost" onClick={onClose}>
                Continua
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
