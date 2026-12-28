import { BRAND } from '../tema'
import { dateDi } from './bar'
import { todayKey } from './daily'
import type { GameId } from './engine'
import type { MatchSummary, StatsSnapshot } from './stats'

/**
 * Natale dei Negletti: evento a tempo (16 dicembre 2026 – 6 gennaio 2027, ora di Roma).
 * I progressi stanno in StatsSnapshot.natale (id → data in ms), così si sommano tra i dispositivi:
 * n1…n12 = sfide dell'albero, cappello = cappello ricevuto, visto = gioco aperto il 25/12, aperto = regalo aperto.
 * Finito l'evento le sfide non contano più; quello che si è vinto resta.
 */
export const XMAS = { from: '2026-12-16', to: '2027-01-06', day: '2026-12-25' } as const
export const HAT = 'natale26'

/** come si chiama tra le date cambiate da dietro al bancone */
export const XMAS_ID = 'natale26'
export const xmasDate = () => dateDi(XMAS_ID, XMAS.from, XMAS.to)
export const isXmas = (d = new Date()) => {
  const k = todayKey(d), { from, to } = xmasDate()
  return k >= from && k <= to
}
export const isXmasDay = (d = new Date()) => todayKey(d) === XMAS.day
/** giorni che mancano alla fine, oggi compreso */
export const xmasDaysLeft = (d = new Date()) => Math.max(0, Math.round((Date.parse(xmasDate().to) - Date.parse(todayKey(d))) / 86_400_000) + 1)

const art = `${import.meta.env.BASE_URL}art/natale/`
export const XMAS_ART = { tree: `${art}albero.webp`, banner: `${art}banner.webp`, gift: `${art}regalo.webp`, hat: `${art}cappello.webp` }

export interface XmasChallenge {
  id: string
  icon: string
  title: string
  text: string
  game?: GameId
  /** dove si gioca */
  to: string
  /** vero se la partita appena finita la completa (la serata si controlla a parte, nella stanza) */
  test?: (m: MatchSummary) => boolean
}

const win = (m: MatchSummary) => m.outcome === 'win'
const flag = (m: MatchSummary, f: string) => !!m.flags?.includes(f)

export const XMAS_CHALLENGES: XmasChallenge[] = [
  { id: 'n1', icon: '🎁', title: 'Regalo sotto l’albero', text: 'Vinci a Scopa prendendo il settebello', game: 'scopa', to: '/gioco/scopa', test: (m) => m.game === 'scopa' && win(m) && !!m.settebello },
  { id: 'n2', icon: '🍗', title: 'Cenone abbondante', text: 'Fai almeno 80 punti in una partita a Briscola', game: 'briscola', to: '/gioco/briscola', test: (m) => m.game === 'briscola' && !m.powers && (m.briscolaPoints ?? 0) >= 80 },
  { id: 'n3', icon: '🌿', title: 'Il Professore sotto il vischio', text: 'Batti il Professore Glitch a Briscola', game: 'briscola', to: '/gioco/briscola', test: (m) => m.game === 'briscola' && !m.powers && win(m) && m.vsBotLevel === 'difficile' },
  { id: 'n4', icon: '🦌', title: 'Renne in fila', text: 'Vinci a Forza 4 con un quattro in diagonale', game: 'forza4', to: '/gioco/forza4', test: (m) => m.game === 'forza4' && win(m) && flag(m, 'diagonale') },
  { id: 'n5', icon: '💣', title: 'Pacco bomba', text: 'Battaglia navale coi poteri: affonda una nave con la bomba', game: 'navale', to: '/poteri/navale', test: (m) => m.game === 'navale' && !!m.powers && flag(m, 'affonda-bomba') },
  { id: 'n6', icon: '🧹', title: 'Tris di regali', text: 'Fai almeno 3 scope in una partita a Scopa', game: 'scopa', to: '/gioco/scopa', test: (m) => m.game === 'scopa' && (m.scope ?? 0) >= 3 },
  { id: 'n7', icon: '🤥', title: 'Babbo Bugiardo', text: 'Smaschera 3 bugiardi in una partita a Carte bugiarde', game: 'bugie', to: '/gioco/bugie', test: (m) => m.game === 'bugie' && flag(m, 'smaschera-3') },
  { id: 'n8', icon: '🎲', title: 'Tombola mancata', text: 'Vinci a Dadi bugiardi contro almeno 3 bot', game: 'dadi', to: '/gioco/dadi', test: (m) => m.game === 'dadi' && win(m) && flag(m, 'tre-bot') },
  { id: 'n9', icon: '🧠', title: 'Memoria di renna', text: 'Trova 3 coppie di fila a Memory', game: 'memory', to: '/gioco/memory', test: (m) => m.game === 'memory' && flag(m, 'tre-di-fila') },
  { id: 'n10', icon: '🧦', title: 'Ladro di regali', text: 'Ruba il mazzetto 3 volte in una partita a Rubamazzo', game: 'rubamazzo', to: '/gioco/rubamazzo', test: (m) => m.game === 'rubamazzo' && flag(m, 'ladro') },
  { id: 'n11', icon: '⛄', title: 'Dama con la neve', text: 'Mangia 3 pezzi in una mossa sola a Dama', game: 'dama', to: '/gioco/dama', test: (m) => m.game === 'dama' && (m.bestCapture ?? 0) >= 3 },
  { id: 'n12', icon: '🎉', title: 'Tombolata tra amici', text: 'Finisci una Serata online con almeno 3 giochi', to: '/serata' },
]
/** giochi minimi della serata per l'ultima sfida */
export const SERATA_MIN = 3

type Snap = Pick<StatsSnapshot, 'natale' | 'trophies'> | null | undefined

export const xmasDone = (t: Snap, id: string) => !!t?.natale?.[id]
export const xmasCount = (t: Snap) => XMAS_CHALLENGES.filter((c) => xmasDone(t, c.id)).length
/** miglior piazzamento in una Coppa di Natale (0 = mai piazzato) */
export const xmasCupPlace = (t: Snap) => Math.min(...(t?.trophies ?? []).filter((x) => x.natale).map((x) => x.place), Infinity)

/** premi dell'albero, in ordine */
export const XMAS_REWARDS = [
  { at: 1, kind: 'frame', id: 'natale-ghirlanda', name: 'Cornice Ghirlanda', where: 'Profilo' },
  { at: 4, kind: 'back', id: 'pupazzo', name: 'Dorso Il pupazzo di neve', where: 'Armadio' },
  { at: 8, kind: 'table', id: 'baita', name: 'Tavolo Baita di Natale', where: 'Armadio' },
  { at: 12, kind: 'back', id: 'maglione', name: 'Dorso Maglione brutto', where: 'Armadio' },
] as const

/** cornici di Natale che il giocatore può indossare */
export const xmasFrames = (t: Snap) => [...(xmasCount(t) >= 1 ? ['natale-ghirlanda'] : []), ...(xmasCupPlace(t) === 1 ? ['natale-re'] : [])]
export const XMAS_FRAME_NAMES: Record<string, string> = { 'natale-ghirlanda': 'Ghirlanda', 'natale-re': 'Re del Natale' }

/** sticker del regalo del 25 dicembre */
export const XMAS_STICKERS: Record<string, string> = { 'natale-babbo': `Babbo ${BRAND.uno}`, 'natale-panettone': 'Panettone', 'natale-renna': 'Renna' }

/** il regalo è lì da aprire: il gioco è stato aperto il 25 e il pacco no */
export const giftWaiting = (t: Snap) => xmasDone(t, 'visto') && !xmasDone(t, 'aperto')
export const giftOpened = (t: Snap) => xmasDone(t, 'aperto')
