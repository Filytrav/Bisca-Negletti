import type { CardId } from '../core/cards'
import { setTesa } from '../core/music'
import { eTesa } from '../core/tesa'
import { inPausa as fermata, conMomenti, DUELLO_MS, MODO_MS, useFermo, usePausa } from './pausa'
import { getLiveMatch, setLiveMatch } from '../core/liveMatch'
import { create } from 'zustand'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { BotLevel } from '../core/brand'
import type { Engine, GameId, GameResult } from '../core/engine'
import { moodOf, type MoodChoice } from '../core/moods'
import { speedFactor } from '../core/settings'
import { briscola, cardPoints, caricoTagliato, decisiveTrick, type BriscolaState } from '../games/briscola/engine'
import { dama, type DamaMove } from '../games/dama/engine'
import { forza4 } from '../games/forza4/engine'
import { rubamazzo } from '../games/rubamazzo/engine'
import { chiamata, type ChiamataMove } from '../games/chiamata/engine'
import { navale, type NavaleMove, type NavaleState } from '../games/navale/engine'
import { memory, type MemoryMove, type MemoryState } from '../games/memory/engine'
import { intesa } from '../games/intesa/engine'
import { dadi, type DadiMove } from '../games/dadi/engine'
import { bugie, type BugieMove } from '../games/bugie/engine'
import { isPlay, scopa, type ScopaMove, type ScopaState } from '../games/scopa/engine'
import { settemezzo, type SetteMezzoState, type SMove } from '../games/settemezzo/engine'
import { tombola } from '../games/tombola/engine'
import { blackjack, type BJMove, type BlackjackState } from '../games/blackjack/engine'
import { tressette, ultimaDecisiva, type TressetteState } from '../games/tressette/engine'
import { askBot } from './botClient'
import { useTavoloGuida } from './tavoloGuida'
import { talkAfterMove, talkAtStart } from './BotTalk'
import { saveReplay, useReplayRun } from '../core/replays'
import { matchFacts } from '../core/matchFacts'
import { useAttimo } from '../online/attimo'
import { GIORNO_S } from '../online/calma'
import { AVVIO_MS, AVVIO_POTERI_MS, restaTempo, TEMPO_GRAZIA_MS, tempoVale, useOreServer, useTempo } from '../online/tempo'
import { serverNow } from '../online/clock'

/** spiegazioni che fermano la partita finché sono aperte */
export const useIntroHold = create<{ held: boolean }>(() => ({ held: false }))

export type SeatKind = 'human' | 'bot' | 'remote'
export interface Seat {
  name: string
  kind: SeatKind
  level?: BotLevel
  /** carattere del bot (facoltativo, vedi core/moods.ts) */
  mood?: MoodChoice
  /** pescato a caso: alla prossima partita cambia (vedi `siedono`) */
  sorpresa?: boolean
  uid?: string
  avatar?: string
}

export interface MatchConfig {
  game: GameId
  seats: Seat[]
  seed: number
  opts?: Record<string, unknown>
  /** bot: tu contro bot · local: passa il telefono · online: stanza Firebase */
  mode: 'bot' | 'local' | 'online' | 'replay'
  roomCode?: string
  isHost?: boolean
  /** posto del giocatore su questo dispositivo (online e contro bot) */
  mySeat?: number
  /** si salva a ogni mossa per poterla riprendere (partite contro i bot e passa il telefono) */
  saveable?: boolean
  /** partita di un torneo coi bot: si riprende dal tabellone, non dalla Home */
  torneo?: boolean
  /** guardo e basta: il tavolo si vede dal primo posto, con le carte in mano coperte */
  spectator?: boolean
  /** guardo da fuori (non ho un posto nella stanza): niente presentazioni, replay e serie */
  guest?: boolean
  /** partita ripresa: mosse già giocate (JSON) */
  resume?: string[]
  /** online: secondi per ogni mossa, poi gioca un bot (0 o niente = senza limite) */
  tempo?: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ENGINES: Record<GameId, Engine<any, any>> = { briscola, scopa, tressette, settemezzo, blackjack, tombola, dama, forza4, dadi, bugie, rubamazzo, chiamata, navale, memory, intesa }

/** chi non sono io cala la carta a modo suo, e il gesto dura un po' di più: la presa aspetta che sia arrivata */
const conGesto = (cfg: MatchConfig, player: number, ms: number) => ms + ((ms === 1150 || ms === 950) && cfg.mode !== 'local' && player !== (cfg.mySeat ?? 0) && conMomenti() ? MODO_MS : 0)
/** Pausa PRIMA di applicare la mossa: la carta resta visibile sul tavolo. */
function stageMs(game: GameId, state: unknown, move: unknown) {
  if (game === 'tressette') {
    const s = state as TressetteState
    return s.table.length === s.n - 1 ? 1150 + (conMomenti() && ultimaDecisiva(s) ? DUELLO_MS : 0) : 0
  }
  if (game === 'briscola') {
    if (typeof move !== 'string') return 0 // poteri: niente carta da mostrare
    const s = state as BriscolaState
    if (s.table.length !== s.n - 1) return 0
    // l'ultima presa decide tutto: prima gli sguardi, poi la carta
    if (decisiveTrick(s)) return 2300 + (conMomenti() ? DUELLO_MS : 0)
    // un carico si guarda da vicino: resta in tavola un po' di più
    const presa = [...s.table, { player: s.turn, card: move as CardId }]
    return cardPoints(presa.map((x) => x.card)) >= 21 || (conMomenti() && caricoTagliato(presa, s.trump)) ? 2100 : 1150
  }
  // l'ultima carta della presa si vede sul tavolo prima di volare via
  if (game === 'chiamata') return (move as ChiamataMove).t === 'play' && (state as { table: unknown[] }).table.length === 4 ? 1150 : 0
  if (game === 'scopa') {
    const s = state as ScopaState
    const m = move as ScopaMove
    if (!isPlay(m) || !m.take.length) return 0
    if (m.take.length === s.table.length) return 1500
    return m.card === 'D7' || m.take.includes('D7') ? 1900 : 950
  }
  return 0
}

/** Pausa DOPO la mossa: tempo per le animazioni (pedine che saltano, prese, riepilogo smazzata). */
function postMs(game: GameId, state: unknown, move: unknown) {
  if (game === 'forza4') return 650 // il gettone cade e rimbalza
  if (game === 'rubamazzo') return 1000
  if (game === 'chiamata') {
    const mv = move as ChiamataMove
    if (mv.t === 'call' || mv.t === 'pass') return 700
    if (mv.t === 'suit') return 1800
    return (state as { table: unknown[] }).table.length === 0 ? 1700 : 650
  }
  if (game === 'memory') {
    const s = state as MemoryState
    const mv = move as MemoryMove
    if (typeof mv !== 'number') return mv.t === 'peek' ? 1900 : 1000 // poteri: tempo per guardare la carta
    if (s.open === null) return 250
    if (s.third && s.open2 == null && s.cards[s.open] !== s.cards[mv]) return 700 // aspetta la terza carta
    if (s.open2 != null) return s.cards[s.open] === s.cards[mv] || s.cards[s.open2] === s.cards[mv] ? 1200 : 1700
    // seconda carta: si guarda la coppia (se è sbagliata un po' di più)
    return s.cards[s.open] === s.cards[mv] ? 900 : 1500
  }
  if (game === 'navale') {
    const t = (move as NavaleMove).t
    // una nave va a fondo: si aspetta che sia scesa quasi tutta
    if (t === 'shot' || t === 'bomb' || t === 'torpedo') {
      const last = navale.apply(state as NavaleState, move as NavaleMove).last
      if ((last?.shots ?? [last?.shot]).some((x) => x && x.sunk !== null)) return t === 'torpedo' ? 2700 : 2200
    }
    return t === 'place' ? 300 : t === 'radar' ? 1500 : t === 'shield' || t === 'move' ? 700 : t === 'torpedo' ? 1800 : 1300
  }
  // si alzano i bicchieri / si girano le carte: tempo per vedere chi ha mentito
  if (game === 'dadi') return (move as DadiMove).t === 'call' ? 5000 : (move as DadiMove).t === 'reroll' ? 1300 : 900
  if (game === 'bugie') return (move as BugieMove).t === 'call' ? 5000 : 1000
  if (game === 'dama') {
    if ('t' in (move as object)) return 600 // poteri (corazza, scambio, doppio passo)
    const m = move as DamaMove
    return (m.path.length - 1) * 300 + (m.captures.length ? 150 : 0)
  }
  if (game === 'briscola') {
    if (typeof move !== 'string') return 500
    const s = state as BriscolaState
    return s.table.length === s.n - 1 ? 650 : 250
  }
  if (game === 'tressette') {
    const s = state as TressetteState
    if (s.table.length !== s.n - 1) return 250
    const lastOfRound = s.hands.every((h) => h.length <= 1) && s.deck.length === 0
    return lastOfRound ? 4200 : 700 // riepilogo smazzata
  }
  // Tombola: i numeri li estrae la vista dell'host, a tempo; le cartelle dei bot vanno veloci
  if (game === 'tombola') return 400
  if (game === 'blackjack') {
    const s = state as BlackjackState
    const m = move as BJMove
    if (m.t === 'bet') return blackjack.apply(s, m).phase === 'play' ? 400 : 500
    // fine mano: il banco scopre e tira, poi si paga
    const after = blackjack.apply(s, m)
    if (after.hand !== s.hand || after.over) return 4500
    // dopo l'ultima puntata si distribuisce una carta alla volta
    return m.t === 'stand' ? 700 : 1100
  }
  if (game === 'settemezzo') {
    const s = state as SetteMezzoState
    const m = move as SMove
    if (m.t === 'bet') return 250
    // fine mano: si scoprono le carte e si pagano le puntate
    const after = settemezzo.apply(s, m)
    if (after.hand !== s.hand || after.over) return 3600
    return m.t === 'card' ? 500 : 300
  }
  const s = state as ScopaState
  const sm = move as ScopaMove
  if (!isPlay(sm)) return 900 // poteri
  const cardsLeft = s.hands.reduce((t, h) => t + h.length, 0)
  if (s.deck.length === 0 && cardsLeft === 1) return 4200 // riepilogo smazzata
  return sm.take.length ? 450 : 250
}

export function useMatch<S, M>(cfg: MatchConfig, remoteMoves?: string[], halted = false) {
  const engine = ENGINES[cfg.game] as Engine<S, M>
  const create = useCallback(() => engine.create(cfg.seed, cfg.seats.length, cfg.opts), [engine, cfg.seed, cfg.seats.length, cfg.opts])
  // partita ripresa: si rigiocano subito le mosse salvate, senza animazioni
  const [resumed] = useState(() => {
    let s = create()
    const hist: { player: number; move: M }[] = []
    let scena = 0
    for (const j of cfg.resume ?? []) {
      try {
        const move = JSON.parse(j) as M
        const player = engine.current(s), prima = s
        s = engine.apply(s, move)
        scena = stageMs(cfg.game, prima, move) + postMs(cfg.game, prima, move)
        hist.push({ player, move })
      } catch {
        break
      }
    }
    return { s, hist, scena }
  })
  const [state, setState] = useState<S>(resumed.s)
  const [pending, setPending] = useState<{ move: M; player: number } | null>(null)
  const [queue, setQueue] = useState<M[]>([])
  const [locked, setLocked] = useState(false)
  /** pausa tra una smazzata e l'altra: nessuno muove (nemmeno i bot) finché non si va avanti */
  const [paused, setPaused] = useState(false)
  /** spiegazione aperta sopra il tavolo (es. prima partita coi poteri): il gioco aspetta. Online no: gli altri non la vedono e l'orologio corre */
  const intro = useIntroHold((h) => h.held) && cfg.mode !== 'online'
  // menu di pausa: si ferma solo se nessun altro sta aspettando da un altro dispositivo
  const inPausa = usePausa(fermata) && (cfg.mode === 'bot' || cfg.mode === 'local')
  // un momento forte in corso (la scopa che spazza, il siluro...): si aspetta che finisca
  const scena = useFermo((x) => x.fermo)
  // "Un attimo": online qualcuno ha chiesto di fermarsi, e si fermano tutti
  const attimo = useAttimo((x) => !!x.attivo) && cfg.mode === 'online'
  const held = intro || inPausa || scena || attimo
  const [waitingEcho, setWaitingEcho] = useState(false)
  const [tick, setTick] = useState(0)
  const [history, setHistory] = useState<{ player: number; move: M }[]>(resumed.hist)
  // chi entra a guardare parte dalle mosse già giocate: dal database servono solo le successive
  const enqueuedRef = useRef(cfg.mode === 'online' ? resumed.hist.length : 0)
  /** le mosse già prese dal database, com'erano scritte: se poi cambiano il tavolo si rifà */
  const visteRef = useRef(cfg.mode === 'online' ? (cfg.resume ?? []).slice(0, resumed.hist.length) : [])
  const appliedRef = useRef(resumed.hist.length)
  /** cresce quando il tavolo riparte: quello che un bot stava pensando prima non vale più */
  const giroRef = useRef(0)
  const thinkingRef = useRef(false)
  /** a che punto della partita il bot ha già mandato la sua mossa: sui telefoni lenti poteva mandarla due volte */
  const botSentRef = useRef(-1)
  /** per l'orologio della mossa: quanto dura la scena dell'ultima mossa e quando è finito l'ultimo riepilogo */
  const scenaRef = useRef(resumed.scena)
  const ripresaRef = useRef({ n: -1, ora: 0 })
  const timers = useRef<number[]>([])

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  // nuova partita (rivincita) quando cambia il seed
  const seedRef = useRef(cfg.seed)
  useEffect(() => {
    if (seedRef.current === cfg.seed) return
    seedRef.current = cfg.seed
    timers.current.forEach(clearTimeout)
    timers.current = []
    setState(create())
    setQueue([])
    setPending(null)
    setLocked(false)
    setPaused(false)
    setHistory([])
    enqueuedRef.current = 0
    visteRef.current = []
    giroRef.current++
    appliedRef.current = 0
    thinkingRef.current = false
    botSentRef.current = -1
    scenaRef.current = 0
    ripresaRef.current = { n: -1, ora: 0 }
  }, [cfg.seed, create])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // i bot con un carattere salutano (non se la partita è già cominciata)
  useEffect(() => {
    if (appliedRef.current) return
    const t = setTimeout(() => talkAtStart(cfg), 900)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.seed])

  /** rimette il tavolo com'era dopo queste mosse, senza animazioni */
  const rifai = (mosse: string[]) => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    let s = create()
    const hist: { player: number; move: M }[] = []
    for (const j of mosse) {
      // una mossa che non vale si salta, come quando arriva dal vivo
      try {
        const move = JSON.parse(j) as M
        const player = engine.current(s)
        s = engine.apply(s, move)
        hist.push({ player, move })
      } catch { /* niente */ }
    }
    setState(s)
    setHistory(hist)
    setQueue([])
    setPending(null)
    setLocked(false)
    setWaitingEcho(false)
    enqueuedRef.current = mosse.length
    visteRef.current = mosse
    appliedRef.current = hist.length
    giroRef.current++
    thinkingRef.current = false
    botSentRef.current = -1
    scenaRef.current = 0
    setTick((t) => t + 1)
  }

  // online: le mosse arrivano dal database, nell'ordine
  useEffect(() => {
    if ((cfg.mode !== 'online' && cfg.mode !== 'replay') || !remoteMoves) return
    if (cfg.mode === 'online') {
      // Firebase mostra subito la propria mossa, prima che il server dica sì. Se nello stesso istante ne era arrivata un'altra
      // (il bot a tempo scaduto, o due che ospitano insieme) vale quella: si torna al punto in cui le mosse sono uguali per tutti
      const diversa = visteRef.current.findIndex((m, i) => remoteMoves[i] !== m)
      if (diversa >= 0) rifai(remoteMoves.slice(0, diversa))
    }
    if (remoteMoves.length > enqueuedRef.current) {
      const nuove = remoteMoves.slice(enqueuedRef.current)
      const fresh = nuove.flatMap((j) => {
        try { return [JSON.parse(j) as M] } catch { return [] }
      })
      enqueuedRef.current = remoteMoves.length
      visteRef.current = [...visteRef.current, ...nuove]
      setWaitingEcho(false)
      setQueue((q) => [...q, ...fresh])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.mode, remoteMoves])

  // esecuzione della coda, una mossa alla volta, con le pause per le animazioni
  useEffect(() => {
    if (pending || locked || paused || held || !queue.length) return
    const move = queue[0]
    setQueue((q) => q.slice(1))
    const player = engine.current(state)
    const before = state
    const f = speedFactor()
    const apply = () => {
      // calcolata qui e non dentro setState: una mossa che non vale si scarta, senza rompere il tavolo
      let next: S
      try {
        next = engine.apply(before, move)
      } catch (e) {
        console.error(e)
        botSentRef.current = -1
        setTick((t) => t + 1)
        return
      }
      setState(next)
      scenaRef.current = conGesto(cfg, player, stageMs(cfg.game, before, move)) + postMs(cfg.game, before, move)
      appliedRef.current++
      setHistory((h) => [...h, { player, move }])
      talkAfterMove(cfg, player, move, appliedRef.current)
      const post = postMs(cfg.game, before, move) * f
      if (post > 0) {
        setLocked(true)
        later(() => setLocked(false), post)
      }
    }
    const stage = conGesto(cfg, player, stageMs(cfg.game, before, move)) * f
    if (stage > 0) {
      setPending({ move, player })
      later(() => {
        setPending(null)
        apply()
      }, stage)
    } else apply()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue, pending, locked, paused, held, state])

  const engineOver = engine.isOver(state) && !pending && !queue.length
  /** halted: partita chiusa da fuori (es. tempo scaduto) */
  const over = engineOver || halted
  const current = engine.current(state)
  // ultimo tratto punto a punto: la musica si riempie. Nei replay e nella partita guidata no
  const tesa = !over && cfg.mode !== 'replay' && !cfg.opts?.guida && eTesa(cfg.game, state)
  useEffect(() => {
    setTesa(tesa)
    return () => setTesa(false)
  }, [tesa])
  const busy = !!pending || locked || paused || held || queue.length > 0 || waitingEcho

  const enqueue = useCallback(
    (move: M) => {
      if (cfg.mode === 'online' && cfg.roomCode) {
        setWaitingEcho(true)
        const index = enqueuedRef.current
        const code = cfg.roomCode
        import('../online/rooms')
          .then(({ pushMove }) => pushMove(code, index, move))
          .catch(() => {
            botSentRef.current = -1
            setWaitingEcho(false)
          })
      } else setQueue((q) => [...q, move])
    },
    [cfg.mode, cfg.roomCode],
  )

  // turno dei bot (online li muove solo l'host). Tocca a un bot anche quando prende il posto di chi è uscito proprio al suo turno,
  // o quando chi ospita se ne va e comincio a muoverli io
  const toccaBot = cfg.seats[current]?.kind === 'bot' && (cfg.mode !== 'online' || !!cfg.isHost)
  useEffect(() => {
    if (over || busy || thinkingRef.current || botSentRef.current === appliedRef.current) return
    if (!toccaBot) return
    const seat = cfg.seats[current]
    thinkingRef.current = true
    const key = appliedRef.current, giro = giroRef.current
    const started = performance.now()
    askBot<M>(cfg.game, seat.level ?? 'medio', state, moodOf(cfg.game, seat.mood)).then((move) => {
      if (giroRef.current !== giro) return
      const think = (650 + Math.random() * 700) * speedFactor()
      later(() => {
        thinkingRef.current = false
        if (appliedRef.current === key) {
          botSentRef.current = key
          enqueue(move)
        } else setTick((t) => t + 1)
      }, Math.max(0, think - (performance.now() - started)))
    }).catch((e) => {
      // il pezzo dei bot non si è caricato: si riprova tra poco
      console.error(e)
      if (giroRef.current !== giro) return
      later(() => {
        thinkingRef.current = false
        setTick((t) => t + 1)
      }, 3000)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, busy, over, current, tick, toccaBot])

  // tempo massimo per mossa: scaduto, chi ospita fa giocare un bot al posto di chi non risponde (anche al suo)
  const nome = cfg.seats[current]?.kind === 'bot' ? undefined : cfg.seats[current]?.name
  const tempo = cfg.mode === 'online' && nome && tempoVale(cfg.game, cfg.opts) ? (cfg.tempo ?? 0) * 1000 : 0
  const ultima = useOreServer((o) => (enqueuedRef.current ? o.mosse[enqueuedRef.current - 1] : o.inizio && o.inizio + (cfg.opts?.poteri ? AVVIO_POTERI_MS : AVVIO_MS)))
  const fermi = useAttimo((x) => x.fermi)
  // finito il riepilogo si riparte: tutti hanno premuto Avanti, l'ora è la stessa per tutti
  const eraPausa = useRef(false)
  useEffect(() => {
    if (eraPausa.current && !paused) ripresaRef.current = { n: enqueuedRef.current, ora: serverNow() }
    eraPausa.current = paused
  }, [paused])
  // chi ospita è appena arrivato (o ha appena ricaricato): prima di far giocare un bot si lasciano dieci secondi
  const arrivo = useRef(0)
  useEffect(() => void (arrivo.current = Date.now()), [cfg.isHost, cfg.seed])
  useEffect(() => {
    if (!tempo || over || busy) return
    const n = enqueuedRef.current
    const resta = restaTempo({ tempo, ultima: ultima ?? serverNow(), scena: n ? scenaRef.current : 0, ripresa: ripresaRef.current.n === n ? ripresaRef.current.ora : 0, fermi }, serverNow())
    useTempo.setState({ pieno: tempo / 1000, fine: Date.now() + Math.max(0, resta), mio: !cfg.spectator && current === (cfg.mySeat ?? 0) })
    const key = appliedRef.current, giro = giroRef.current
    const conCalma = tempo >= GIORNO_S * 1000
    const t = setTimeout(() => {
      if (!conCalma) useTempo.setState({ scaduto: nome })
      if (!cfg.isHost || botSentRef.current === key) return
      // con calma: chi è tornato, anche in ritardo, la sua mossa la fa lui
      if (conCalma && (cfg.seats[current]?.kind === 'human' || useOreServer.getState().qui.includes(cfg.seats[current]?.uid ?? ''))) return
      botSentRef.current = key
      askBot<M>(cfg.game, 'medio', state, undefined).then((move) => {
        // intanto la mossa vera può essere arrivata
        if (giroRef.current !== giro) return
        if (appliedRef.current === key && enqueuedRef.current === n) enqueue(move)
        else botSentRef.current = -1
      }, () => (botSentRef.current = -1))
    }, Math.max(resta, n || resumed.hist.length ? arrivo.current + 10_000 - Date.now() : 0) + TEMPO_GRAZIA_MS)
    return () => {
      clearTimeout(t)
      useTempo.setState({ fine: null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, busy, over, current, tempo, cfg.isHost, ultima, fermi])

  const isHumanHere = (seat: number) =>
    cfg.mode === 'local' ? cfg.seats[seat]?.kind === 'human' : seat === (cfg.mySeat ?? 0) && cfg.seats[seat]?.kind === 'human'

  const canAct = !over && !busy && isHumanHere(current)

  // un tasto che sta svanendo si può ancora toccare: vale solo il permesso di adesso, e una mossa sola per volta
  const puoi = useRef(canAct)
  puoi.current = canAct
  const submit = useCallback(
    (move: M) => {
      if (!canAct || !puoi.current) return false
      puoi.current = false
      enqueue(move)
      return true
    },
    [canAct, enqueue],
  )

  /** blocca mosse e bot per un po' (animazioni di mescolata e distribuzione) */
  const hold = useCallback((ms: number) => {
    setLocked(true)
    later(() => setLocked(false), ms)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // la partita guidata guarda il tavolo
  useEffect(() => {
    if (cfg.opts?.guida) useTavoloGuida.setState({ stato: state, tocca: canAct, mosse: history.length })
  }, [cfg.opts, state, canAct, history.length])

  // il tasto Segnala sa che partita c'è sullo schermo
  useEffect(() => {
    const m = { cfg, moves: history.map((h) => h.move) }
    setLiveMatch(m)
    return () => {
      if (getLiveMatch() === m) setLiveMatch(null)
    }
  }, [cfg, history])

  // salvataggio a ogni mossa; a partita finita la si toglie
  useEffect(() => {
    if (!cfg.saveable) return
    import('../core/savedGame').then(({ saveGame, clearSaved }) => {
      if (engine.isOver(state)) clearSaved(cfg.seed)
      else if (history.length) saveGame({ cfg: { ...cfg, resume: undefined }, moves: history.map((h) => JSON.stringify(h.move)) })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history.length, cfg.seed])

  const result: GameResult | null = useMemo(() => (engineOver ? engine.result(state) : null), [engineOver, engine, state])

  // replay: la schermata del replay sa quando il tavolo è fermo e quante mosse sono state giocate
  useEffect(() => {
    if (cfg.mode === 'replay') useReplayRun.setState({ busy: busy || queue.length > 0, applied: history.length })
  }, [cfg.mode, busy, queue.length, history.length])

  // a partita finita la si salva per rivederla (non i replay stessi)
  const savedReplay = useRef<number | null>(null)
  useEffect(() => {
    if (!engineOver || cfg.guest || cfg.mode === 'replay' || savedReplay.current === cfg.seed || !history.length) return
    savedReplay.current = cfg.seed
    const r = engine.result(state)
    saveReplay({
      id: `${cfg.seed}-${history.length}`,
      at: Date.now(),
      game: cfg.game,
      seed: cfg.seed,
      opts: cfg.opts,
      seats: cfg.seats.map((x) => ({ name: x.name, avatar: x.avatar, bot: x.kind === 'bot' })),
      mySeat: cfg.mySeat ?? 0,
      moves: history.map((h) => JSON.stringify(h.move)),
      scores: r.teamScores,
      winners: r.winners,
      online: cfg.mode === 'online',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineOver])

  return { state, pending, busy, over, result, current, canAct, submit, isHumanHere, history, engine, hold, pause: setPaused }
}

/**
 * Conteggi di tutta la partita (scope, furti, bluff...) rifatti dalle mosse:
 * valgono per tutte le smazzate e anche per le partite riprese. Si leggono al momento del riepilogo.
 */
export function useFacts(cfg: MatchConfig, history: { player: number; move: unknown }[], viewer: number) {
  const ref = useRef({ cfg, history, viewer })
  ref.current = { cfg, history, viewer }
  return useCallback(() => {
    const { cfg: c, history: h, viewer: v } = ref.current
    return matchFacts({ game: c.game, seed: c.seed, seats: c.seats.length, opts: c.opts, moves: h, viewer: v })
  }, [])
}
