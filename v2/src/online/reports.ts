import { doc, runTransaction } from 'firebase/firestore'
import { APP_VERSION } from '../core/appVersion'
import { getLiveMatch, type LiveMatch } from '../core/liveMatch'
import { useSettings } from '../core/settings'
import { lastErrors } from './errorLog'
import { ensureUser, firebaseEnabled, getFs } from './firebase'

/**
 * Tasto Segnala: un tocco salva cosa c'era sullo schermo sul profilo di chi segnala
 * (Firestore, users/<uid>.reports, le ultime 6), accanto al registro errori.
 * Niente foto: il profilo lo leggono anche le classifiche e deve restare leggero. Si salvano seme, regole e
 * mosse, che rifanno la partita identica, più misure dello schermo, scritte visibili e cose fuori posto.
 */
export interface ReportEntry {
  id: string
  at: number
  v: number
  where: string
  ua: string
  /** larghezza, altezza e densità dello schermo */
  screen: [number, number, number]
  look: Record<string, unknown>
  room?: string
  /** partita aperta, in JSON: seme, regole, posti e mosse */
  match?: string
  /** scritte sullo schermo, dall'alto in basso */
  texts: string[]
  /** elementi che escono dallo schermo o scritte tagliate */
  off: string[]
  errors?: string[]
  /** cosa non va, scritto da chi segnala (facoltativo) */
  note?: string
}

/** lunghezza massima della descrizione */
export const NOTE_MAX = 200
const KEEP = 6
const MAX_MATCH = 12_000
const QUEUE = 'bisca-negletti:segnalazioni'

export function matchJson(m: LiveMatch): string {
  const { cfg, moves } = m
  const base = {
    game: cfg.game,
    seed: cfg.seed,
    opts: cfg.opts ?? {},
    mode: cfg.mode,
    mySeat: cfg.mySeat ?? 0,
    guest: !!(cfg.guest || cfg.spectator),
    seats: cfg.seats.map((s) => ({ name: s.name, kind: s.kind, ...(s.level ? { level: s.level } : {}), ...(s.mood ? { mood: s.mood } : {}) })),
    n: moves.length,
  }
  const full = JSON.stringify({ ...base, moves })
  // partita lunghissima: meglio sapere quante mosse erano che perdere tutta la segnalazione
  return full.length <= MAX_MATCH ? full : JSON.stringify(base)
}

/** cosa si vede: scritte visibili ed elementi tagliati o fuori dallo schermo */
export function scanScreen(root: HTMLElement = document.body) {
  const W = window.innerWidth
  const H = window.innerHeight
  const texts: string[] = []
  const off: string[] = []
  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    if (el.closest('[data-report]')) continue
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? '').join('').trim()
    if (!text) continue
    const r = el.getBoundingClientRect()
    if (r.width < 3 || r.height < 3 || r.bottom <= 0 || r.top >= H) continue
    const at = `${text.slice(0, 50)} @${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`
    if (texts.length < 40) texts.push(at)
    const out = r.left < -1 || r.right > W + 1
    const cut = el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'hidden'
    if ((out || cut) && off.length < 12) off.push(`${out ? 'fuori' : 'tagliata'}: ${at}`)
  }
  return { texts, off }
}

export function buildReport(): ReportEntry {
  const s = useSettings.getState()
  const m = getLiveMatch()
  const errors = lastErrors()
  return {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    v: APP_VERSION,
    where: (location.hash || '/').slice(0, 80),
    ua: navigator.userAgent.slice(0, 160),
    screen: [window.innerWidth, window.innerHeight, window.devicePixelRatio || 1],
    look: { theme: s.theme, table: s.table, deckId: s.deckId, cardBack: s.cardBack, cardStyle: s.cardStyle, artLayout: s.artLayout, animSpeed: s.animSpeed, lite: s.lite },
    ...(m?.cfg.roomCode ? { room: m.cfg.roomCode } : {}),
    ...(m ? { match: matchJson(m) } : {}),
    ...scanScreen(),
    ...(errors.length ? { errors } : {}),
  }
}

export function queued(): ReportEntry[] {
  try {
    const l = JSON.parse(localStorage.getItem(QUEUE) ?? '[]')
    return Array.isArray(l) ? l : []
  } catch {
    return []
  }
}
const setQueue = (l: ReportEntry[]) => localStorage.setItem(QUEUE, JSON.stringify(l.slice(-KEEP)))

/** le nuove in fondo; una già mandata che torna con la descrizione prende il posto della vecchia */
export function mergeReports(cur: ReportEntry[], list: ReportEntry[]): ReportEntry[] {
  const fresh = list.filter((x) => !cur.some((y) => y.id === x.id))
  return [...cur.map((x) => list.find((y) => y.id === x.id) ?? x), ...fresh].slice(-KEEP)
}

async function flush(): Promise<boolean> {
  try {
    const list = queued()
    if (!list.length) return true
    if (!firebaseEnabled) return false
    const u = await ensureUser()
    const ref = doc(getFs(), 'users', u.uid)
    await runTransaction(getFs(), async (tx) => {
      const cur = ((await tx.get(ref)).data()?.reports ?? []) as ReportEntry[]
      tx.set(ref, { reports: mergeReports(cur, list) }, { merge: true })
    })
    // intanto può esserne arrivata un'altra: si tolgono solo quelle mandate
    const left = queued().filter((x) => !list.some((y) => y.id === x.id && y.note === x.note))
    setQueue(left)
    return !left.length
  } catch {
    return false
  }
}

let sending: Promise<boolean> = Promise.resolve(true)
/** manda quelle in attesa, un giro alla volta; true se non resta niente da mandare */
export const flushReports = () => (sending = sending.then(flush))

/** Aggiunge la descrizione a una segnalazione appena fatta: la foto della schermata resta quella del tocco. */
export const addNote = (entry: ReportEntry, note: string) => sendReport({ ...entry, note: note.trim().slice(0, NOTE_MAX) })

/** Prima si salva sul telefono, poi si manda: senza rete parte alla prossima occasione. */
export async function sendReport(entry = buildReport()): Promise<'mandata' | 'in attesa'> {
  setQueue([...queued().filter((x) => x.id !== entry.id), entry])
  const ok = await Promise.race([flushReports(), new Promise<boolean>((r) => setTimeout(() => r(false), 6000))])
  return ok ? 'mandata' : 'in attesa'
}
