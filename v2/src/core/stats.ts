import { segnaNelMese, unisciMesi, type Mesi, type PartitaDelMese } from './mese'
import { mergeDetail, type FaceOffDetail } from './faceoff'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { BRAND, GAME_NAMES } from './brand'
import { GAME_IDS, TUTTI_I_GIOCHI, type GameId } from './engine'
import { isXmas, XMAS_CHALLENGES, xmasCount } from './natale'
import { announceWeekly, announceXmas } from './nataleUi'
import { giroDelBar, IMPOSSIBILI, meglioImpossibili, PIU_BASSO, progressoImpossibile } from './impossibili'
import { themedHits } from './themed'
import { eraDellaUno } from './veterani'
import { unisciVisti, type Visto } from './visti'
import { tolto } from './vetrina'
import { weeklyHits, weeksFull } from './weekly'

export type Tier = 'bronzo' | 'argento' | 'oro' | 'platino'

export interface Achievement {
  id: string
  title: string
  text: string
  /** medaglia di un gioco (le altre sono generali) */
  game?: GameId
  tier?: Tier
  /** tipo, per l'icona della medaglia disegnata */
  kind?: 'veterano' | 'serie' | 'prof' | 'speciale' | 'platino' | 'impossibile'
  /** medaglia di un evento a tempo: finito l'evento la vede solo chi ce l'ha. 'uno' = chi c'era dalla versione 1 */
  limited?: 'natale' | 'uno'
}

/** medaglie generali, valgono per tutti i giochi */
export const GENERAL_ACHIEVEMENTS: Achievement[] = [
  { id: 'first-win', title: 'Primo sangue', text: 'Vinci la tua prima partita' },
  { id: 'scopa-1', title: 'Prima scopa', text: 'Fai la tua prima scopa' },
  { id: 'streak-5', title: 'In serie', text: 'Vinci 5 partite di fila' },
  { id: 'streak-10', title: 'Inarrestabile', text: 'Vinci 10 partite di fila' },
  { id: 'prof', title: 'Bocciato il Professore', text: 'Batti il bot difficile' },
  { id: 'online', title: 'Amici serviti', text: 'Vinci una partita online' },
  { id: 'torneo', title: `Re ${BRAND.delLocale}`, text: 'Vinci un torneo' },
  { id: 'sfida-1', title: 'Sfidante', text: 'Vinci una sfida del giorno' },
  { id: 'sfida-7', title: 'Una settimana da re', text: 'Vinci 7 sfide del giorno' },
  { id: 'poteri-10', title: 'Superpoteri', text: 'Usa 10 poteri nella Sala dei poteri' },
  { id: 'settimana-1', title: 'Settimana piena', text: 'Vinci tutte e 3 le sfide di una settimana' },
  { id: 'settimana-4', title: 'Un mese di fila', text: 'Completa le sfide della settimana 4 volte' },
  { id: 'poteri-finale', title: 'Colpo di scena', text: 'Vinci nella Sala dei poteri con un potere all’ultima mossa' },
  // non sta tra quelle di Briscola: è quasi solo fortuna, e lì sembrava che mancasse per la coppa d'oro
  { id: 'cappotto', title: 'Cappotto', text: 'Vinci a Briscola senza far prendere punti' },
]

/** medaglie di Natale 2026 (a tempo) */
export const XMAS_ACHIEVEMENTS: Achievement[] = [
  { id: 'natale-albero', title: 'Albero completo', text: `Vinci tutte e 12 le sfide dell’Albero ${BRAND.dei}`, limited: 'natale' },
  { id: 'natale-re', title: 'Re del Natale', text: 'Vinci la Coppa di Natale', limited: 'natale' },
  { id: 'natale-2026', title: 'Natale 2026', text: 'Apri il gioco il 25 dicembre 2026 e scarta il regalo', limited: 'natale' },
]

/** per chi c'era dalla versione 1: la vede solo chi ce l'ha (vedi core/veterani.ts) */
export const VETERANO: Achievement = { id: 'dalla-uno', title: 'C’ero dalla 1', text: `Eri al bancone quando ${BRAND.locale} era ancora la versione 1`, limited: 'uno' }

/** sfida del giorno in corso (la imposta la partita): serve a contarla tra le vittorie */
let currentDaily: string | null = null
export const setCurrentDaily = (d: string | null) => {
  currentDaily = d
}

/** le medaglie speciali di ogni gioco: due, a Briscola una */
const SPECIAL: Record<GameId, [string, string, string][]> = {
  briscola: [['centoventi', 'Oltre i 90', 'Fai almeno 90 punti in una partita']],
  scopa: [['scopa-3', 'Spazzino', 'Fai 3 scope nella stessa partita'], ['settebello', 'Il bello dei sette', 'Prendi il settebello 10 volte']],
  tressette: [['napoli', 'Smazzata perfetta', 'Fai almeno 9 punti in una smazzata'], ['tressette-lezione', 'Lezione di Tressette', 'Vinci facendo almeno il doppio dei punti dell’avversario']],
  settemezzo: [['reale', 'Sette e mezzo reale', 'Fai 7½ con due carte'], ['settemezzo-raddoppio', 'Fiches raddoppiate', 'Vinci finendo con almeno 200 fiches']],
  tombola: [['tombola-tombola', 'Tombola!', 'Fai tombola'], ['tombola-cinquina', 'Cinquina d’oro', 'Fai cinquina con una cartella sola']],
  blackjack: [['blackjack-21', 'Blackjack!', 'Fai 21 con le prime due carte'], ['blackjack-banco', 'Banco rotto', 'Vinci finendo con almeno 160 fiches']],
  dama: [['presa-3', 'Combo x3', 'Mangia 3 pezzi in una mossa'], ['dama-5', 'Fabbrica di dame', 'Fai 5 dame in una partita']],
  forza4: [['forza4-lampo', 'Forza 4 lampo', 'Vinci usando al massimo 6 gettoni'], ['forza4-diagonale', 'Colpo d’angolo', 'Vinci con un quattro in diagonale']],
  dadi: [['occhio-falco', 'Occhio di falco', 'Smaschera 3 bugiardi in una partita'], ['dadi-ultimo', 'Ultimo dado', 'Vinci con un solo dado rimasto']],
  bugie: [['faccia-bronzo', 'Faccia di bronzo', 'Bluffa 3 volte senza farti scoprire in una partita'], ['bugie-intatto', 'Senza un graffio', 'Vinci senza perdere nemmeno una vita']],
  rubamazzo: [['rubamazzo-ladro', 'Ladro di mazzi', 'Ruba 3 mazzetti nella stessa partita'], ['rubamazzo-gigante', 'Mazzo gigante', 'Finisci con almeno 26 carte']],
  chiamata: [['chiamata-chiamante', 'Chiamata vincente', 'Vinci l’asta e vinci la mano col tuo compagno'], ['chiamata-socio', 'Socio segreto', 'Vinci da compagno segreto del chiamante']],
  memory: [['memory-filotto', 'Filotto', 'Trova 4 coppie di fila nello stesso turno'], ['memory-elefante', 'Memoria d’elefante', 'Vinci prendendo almeno due terzi delle coppie']],
  intesa: [['intesa-telepatia', 'Telepatia', 'Indovina una parola in meno di 3 secondi'], ['intesa-dieci', 'Intesa vincente', 'Indovina 7 parole in una manche']],
  navale: [['navale-intatta', 'Flotta a galla', 'Vinci con almeno 4 navi ancora a galla'], ['navale-cecchino', 'Cecchino', 'Vinci sparando al massimo 45 colpi']],
}

/** medaglie di ogni gioco: 15 vittorie, 5 di fila, le due speciali, il bot difficile */
export const GAME_ACHIEVEMENTS: Record<GameId, Achievement[]> = Object.fromEntries(
  TUTTI_I_GIOCHI.map((g) => {
    const name = GAME_NAMES[g].classic
    return [
      g,
      [
        { id: `${g}-veterano`, title: `Veterano di ${name}`, text: `Vinci 15 partite a ${name}`, game: g, tier: 'bronzo', kind: 'veterano' },
        { id: `${g}-serie`, title: `${name} in serie`, text: `Vinci 5 partite di fila a ${name}`, game: g, tier: 'argento', kind: 'serie' },
        ...SPECIAL[g].map(([id, title, text]) => ({ id, title, text, game: g, tier: 'oro' as Tier, kind: 'speciale' as const })),
        // Intesa non ha bot: niente Professore
        ...(g === 'intesa' ? [] : [{ id: `${g}-prof`, title: `Professore di ${name}`, text: `Batti il bot difficile a ${name}`, game: g, tier: 'oro' as Tier, kind: 'prof' as const }]),
      ],
    ]
  }),
) as Record<GameId, Achievement[]>

/** la coppa d'oro (nel codice e nei dati salvati si chiama ancora platino): tutte le medaglie del gioco */
export const PLATINUM: Record<GameId, Achievement> = Object.fromEntries(
  TUTTI_I_GIOCHI.map((g) => [g, { id: `${g}-platino`, title: `Coppa d’oro: ${GAME_NAMES[g].classic}`, text: `Sblocca tutte le medaglie di ${GAME_NAMES[g].classic}`, game: g, tier: 'platino', kind: 'platino' }]),
) as Record<GameId, Achievement>

export const ACHIEVEMENTS: Achievement[] = [...GENERAL_ACHIEVEMENTS, VETERANO, ...IMPOSSIBILI, ...XMAS_ACHIEVEMENTS, ...GAME_IDS.flatMap((g) => [...GAME_ACHIEVEMENTS[g], PLATINUM[g]])]
export const achievementOf = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)
/** le medaglie a tempo si contano solo durante l'evento o se si hanno già */
export const visibleMedal = (a: Achievement, unlocked: Record<string, number>) => !!unlocked[a.id] || (!a.limited && !(a.game && tolto('giochi', a.game))) || (a.limited === 'natale' && isXmas())

export interface GameStats {
  played: number
  won: number
  streak: number
  bestStreak: number
  lost?: number
  draws?: number
  /** online: [giocate, vinte] */
  online?: [number, number]
  /** Sala dei poteri: [giocate, vinte] (non entrano in giocate/vinte del gioco classico) */
  powers?: [number, number]
  /** contro i bot per livello: [giocate, vinte] */
  bots?: Partial<Record<'facile' | 'medio' | 'difficile', [number, number]>>
  /** ultima partita (ms) */
  last?: number
  /** durata: [partite misurate, secondi in tutto] (dalla v104; senza i poteri) */
  time?: [number, number]
  /** partita più lunga, in secondi */
  longest?: number
}

/** una riga della cronologia (solo su questo dispositivo) */
export interface HistoryEntry {
  g: GameId
  o: 'win' | 'lose' | 'draw'
  t: number
  online?: boolean
  bot?: 'facile' | 'medio' | 'difficile'
  /** punti miei e migliore avversario */
  me?: number
  opp?: number
  /** Sala dei poteri */
  p?: true
  /** partita per imparare */
  l?: true
}

const settebelliOf = (m: { settebello?: boolean; settebelli?: number }) => m.settebelli ?? (m.settebello ? 1 : 0)

export interface MatchSummary {
  game: GameId
  outcome: 'win' | 'lose' | 'draw'
  vsBotLevel?: 'facile' | 'medio' | 'difficile'
  online?: boolean
  /** statistiche specifiche */
  briscolaPoints?: number
  opponentPoints?: number
  scope?: number
  settebello?: boolean
  /** smazzate in cui ho preso il settebello (Scopa a più smazzate) */
  settebelli?: number
  kingsMade?: number
  reale?: boolean
  bestRound?: number
  bestCapture?: number
  /** gettoni usati per vincere a Forza 4 */
  discsUsed?: number
  /** bugiardi smascherati ai Dadi */
  caught?: number
  /** bluff passati lisci alle Carte bugiarde */
  bluffs?: number
  /** Dadi e Carte bugiarde: almeno un mio bluff è passato liscio */
  bluffato?: boolean
  /** punteggio finale: mio e del miglior avversario */
  myScore?: number
  oppScore?: number
  /** fatti speciali della partita, per le medaglie (es. 'diagonale', 'ultimo-dado') */
  flags?: string[]
  /** partita della Sala dei poteri: non conta per le medaglie dei giochi classici */
  powers?: boolean
  /** "Impara giocando": resta nelle ultime partite e basta, niente medaglie né conteggi */
  guida?: boolean
  /** poteri usati in questa partita */
  powersUsed?: number
  /** per le medaglie quasi impossibili: conteggi di tutta la partita */
  reali?: number
  blackjack?: number
  /** Memory: coppie di fila nello stesso turno */
  fila?: number
  /** Battaglia navale: colpi sparati */
  colpi?: number
  /** Dama: pezzi persi */
  persi?: number
  /** quanto è durata, in secondi (assente se la partita è stata ripresa a metà) */
  seconds?: number
}

/** Le statistiche di un dispositivo (quelle degli altri arrivano dalla sincronizzazione online). */
export interface StatsSnapshot {
  games: Record<GameId, GameStats>
  streak: number
  totalScope: number
  totalSettebelli: number
  bestCapture: number
  unlocked: Record<string, number>
  tournamentsWon?: number
  /** sfide del giorno vinte */
  dailyWins?: number
  /** coppe e targhe di tornei ed eventi (bacheca trofei) */
  trophies?: Trophy[]
  /** record personali per le medaglie da fare in una partita (id medaglia → miglior valore); 'streak' = serie più lunga */
  records?: Record<string, number>
  /** poteri usati in tutto (Sala dei poteri) */
  powersUsed?: number
  /** vittorie bluffando, a Dadi e Carte bugiarde (per gli occhiali da baro) */
  bluffWins?: number
  /** i conti mese per mese (core/mese.ts) */
  mesi?: Mesi
  /** le ultime persone con cui ho giocato online, per uid (compagni compresi) */
  visti?: Record<string, Visto>
  /** testa a testa online: per avversario (uid) il nome e, per gioco, [vinte, perse, pari] */
  h2h?: Record<string, H2H>
  /** Natale dei Negletti: sfide e regali, con la data (vedi core/natale.ts) */
  natale?: Record<string, number>
  /** sfide della settimana vinte ("lunedì:id" → data, vedi core/weekly.ts) */
  weekly?: Record<string, number>
  /** sfide degli eventi a tema vinte ("evento:id" → data, vedi core/themed.ts) */
  themed?: Record<string, number>
  /** vetrina: i trofei che vedono gli altri (al massimo 8), con la data della scelta */
  showcase?: { ids: string[]; at: number }
  /** medaglie tolte da dietro al bancone: restano tolte finché non vengono ridate (solo nella voce del bancone, vedi online/bancone.ts) */
  tolte?: Record<string, number>
  /** mazzi di carte dati a mano, con la data (solo nella voce del bancone, vedi core/mazzi.ts) */
  mazzi?: Record<string, number>
}
/** la voce del bancone tra i dispositivi di un giocatore: medaglie e mazzi dati a mano (online/bancone.ts). La z la mette in fondo */
export const BANCONE = 'zbanco'

export interface H2H extends FaceOffDetail {
  name: string
  g: Partial<Record<GameId, [number, number, number]>>
}

/** Una coppa (o targa) vinta in un torneo o in un evento. */
export interface Trophy {
  /** unico: per un evento è l'id dell'evento, così non si conta due volte */
  id: string
  name: string
  kind: 'torneo' | 'evento'
  /** 1 = vinto; per gli eventi anche 2, 3… (targa) */
  place: number
  /** quanti partecipanti */
  of: number
  date: number
  games: GameId[]
  /** colore della coppa scelto dall'organizzatore */
  color?: TrophyColor
  /** gioco il cui simbolo va sul medaglione */
  /** emblema del medaglione (vedi ui/Emblem): simbolo, sigla, foto, logo o gioco */
  emblem?: string
  emblemBg?: string
  vs?: string
  /** Coppa di Natale: coppa e targa illustrate */
  natale?: boolean
  /** targa di un evento a tema completato (Carnevale, Pasqua...) */
  tema?: boolean
  /** cornice dell'avatar vinta con la coppa (es. "ev-oro") */
  frame?: string
}
export type TrophyColor = 'oro' | 'argento' | 'bronzo' | 'neon' | 'rubino' | 'smeraldo'

interface StatsState extends StatsSnapshot {
  /** statistiche degli altri dispositivi dello stesso account, per id dispositivo */
  remote: Record<string, StatsSnapshot>
  history: HistoryEntry[]
  record: (m: MatchSummary) => Achievement[]
  /** fine torneo: restituisce gli obiettivi sbloccati */
  recordTournament: (won: boolean, trophy?: Trophy) => Achievement[]
  /** aggiunge una coppa/targa alla bacheca (una volta sola per id) */
  addTrophy: (t: Trophy) => void
  /** assegna le medaglie raggiunte sommando i dispositivi; restituisce quelle nuove */
  claimOwed: () => string[]
  /** segna sfide o regali di Natale; restituisce solo quelli nuovi */
  markXmas: (ids: string[]) => string[]
  /** segna sfide della settimana; restituisce solo quelle nuove */
  markWeekly: (ids: string[]) => string[]
  /** segna sfide dell'evento a tema; restituisce solo quelle nuove */
  markThemed: (ids: string[]) => string[]
  /** testa a testa dopo una partita online */
  recordH2H: (opponents: { uid: string; name: string; detail?: FaceOffDetail }[], game: GameId, outcome: 'win' | 'lose' | 'draw') => void
  /** segna con chi ho appena giocato online */
  segnaVisti: (chi: { uid: string; name: string; avatar?: string }[], game: GameId) => void
  /** una partita nei conti del mese */
  segnaMese: (p: PartitaDelMese) => void
  /** sceglie i trofei della vetrina */
  setShowcase: (ids: string[]) => void
}

/** quanti trofei stanno nella vetrina (due mensole da 4) */
export const SHOWCASE_MAX = 8

export const snapshotOf = (s: StatsSnapshot): StatsSnapshot => ({
  games: s.games,
  streak: s.streak,
  totalScope: s.totalScope,
  totalSettebelli: s.totalSettebelli,
  bestCapture: s.bestCapture,
  unlocked: s.unlocked,
  tournamentsWon: s.tournamentsWon ?? 0,
  dailyWins: s.dailyWins ?? 0,
  trophies: s.trophies ?? [],
  records: s.records ?? {},
  powersUsed: s.powersUsed ?? 0,
  bluffWins: s.bluffWins ?? 0,
  mesi: s.mesi ?? {},
  visti: s.visti ?? {},
  h2h: s.h2h ?? {},
  natale: s.natale ?? {},
  weekly: s.weekly ?? {},
  themed: s.themed ?? {},
  ...(s.showcase ? { showcase: s.showcase } : {}),
})

/** record dove vale il valore più basso (meno punti concessi, meno gettoni) */
const LOWER_BETTER = new Set(['cappotto', 'forza4-lampo', ...PIU_BASSO])

/** Avanzamento verso una medaglia: conteggio (9/15) o record personale (tuo record 2 su 3). */
export interface Progress {
  cur: number
  goal: number
  /** true: è il meglio fatto in una sola partita, non un totale */
  record?: boolean
  /** true: più basso è meglio (es. gettoni usati) */
  lower?: boolean
  unit?: string
}

export function progressOf(id: string, t: StatsSnapshot): Progress | null {
  const r = t.records ?? {}
  const rec = (goal: number, unit?: string): Progress | null => (r[id] === undefined ? { cur: 0, goal, record: true, unit, lower: LOWER_BETTER.has(id) } : { cur: r[id], goal, record: true, unit, lower: LOWER_BETTER.has(id) })
  const wins = GAME_IDS.reduce((a, g) => a + (t.games[g]?.won ?? 0), 0)
  const bestStreak = Math.max(r.streak ?? 0, ...GAME_IDS.map((g) => t.games[g]?.bestStreak ?? 0))
  switch (id) {
    case 'first-win': return { cur: Math.min(wins, 1), goal: 1 }
    case 'natale-albero': return isXmas() ? { cur: xmasCount(t), goal: 12, unit: 'sfide' } : null
    case 'streak-5': return { cur: bestStreak, goal: 5, record: true, unit: 'di fila' }
    case 'streak-10': return { cur: bestStreak, goal: 10, record: true, unit: 'di fila' }
    case 'sfida-1': return { cur: t.dailyWins ?? 0, goal: 1 }
    case 'sfida-7': return { cur: t.dailyWins ?? 0, goal: 7 }
    case 'settimana-1': return { cur: weeksFull(t), goal: 1, unit: 'settimane' }
    case 'settimana-4': return { cur: weeksFull(t), goal: 4, unit: 'settimane' }
    case 'poteri-10': return { cur: t.powersUsed ?? 0, goal: 10, unit: 'poteri' }
    case 'torneo': return { cur: t.tournamentsWon ?? 0, goal: 1 }
    case 'scopa-1': return { cur: t.totalScope ?? 0, goal: 1 }
    case 'settebello': return { cur: t.totalSettebelli ?? 0, goal: 10 }
    case 'presa-3': return { cur: t.bestCapture ?? 0, goal: 3, record: true, unit: 'pezzi' }
    case 'scopa-3': return rec(3, 'scope')
    case 'centoventi': return rec(90, 'punti')
    case 'cappotto': return r[id] === undefined ? null : rec(0, 'punti concessi')
    case 'dama-5': return rec(5, 'dame')
    case 'napoli': return rec(9, 'punti')
    case 'occhio-falco': return rec(3, 'bugiardi')
    case 'faccia-bronzo': return rec(3, 'bluff')
    case 'settemezzo-raddoppio': return rec(200, 'fiches')
    case 'blackjack-banco': return rec(160, 'fiches')
    case 'rubamazzo-gigante': return rec(26, 'carte')
    case 'forza4-lampo': return r[id] === undefined ? null : rec(6, 'gettoni')
  }
  const imp = progressoImpossibile(id, t)
  if (imp !== undefined) return imp
  for (const g of GAME_IDS) {
    if (id === `${g}-veterano`) return { cur: t.games[g]?.won ?? 0, goal: 15, unit: 'vittorie' }
    if (id === `${g}-serie`) return { cur: t.games[g]?.bestStreak ?? 0, goal: 5, record: true, unit: 'di fila' }
    if (id === `${g}-platino`) return { cur: GAME_ACHIEVEMENTS[g].filter((a) => t.unlocked[a.id]).length, goal: GAME_ACHIEVEMENTS[g].length, unit: 'medaglie' }
  }
  return null
}

/** quanto manca, da 0 a 1 */
export const progressRatio = (p: Progress) => (p.lower ? (p.cur <= p.goal ? 1 : p.goal / p.cur || 0) : Math.min(1, p.cur / p.goal))


/**
 * Medaglie già raggiunte ma mai assegnate. Le vittorie si sommano tra i dispositivi, quindi la quindicesima
 * può arrivare senza che nessun dispositivo, da solo, sia a 15. Usa gli stessi conti della barra del progresso:
 * così una barra piena e una medaglia spenta non possono più stare insieme.
 */
export function owedMedals(t: StatsSnapshot): string[] {
  const unlocked = { ...t.unlocked }
  const out: string[] = []
  const give = (id: string, ok: boolean) => {
    if (!ok || unlocked[id] || t.tolte?.[id]) return
    unlocked[id] = 1
    out.push(id)
  }
  const reached = (id: string) => {
    const p = progressOf(id, { ...t, unlocked })
    return !!p && progressRatio(p) >= 1
  }
  for (const a of ACHIEVEMENTS) if (a.kind !== 'platino' && !a.limited) give(a.id, reached(a.id))
  for (const g of GAME_IDS) give(`${g}-prof`, (t.games[g]?.bots?.difficile?.[1] ?? 0) > 0)
  give('prof', GAME_IDS.some((g) => unlocked[`${g}-prof`]))
  give('online', GAME_IDS.some((g) => (t.games[g]?.online?.[1] ?? 0) > 0))
  // i platini per ultimi: contano anche le medaglie appena date
  for (const g of GAME_IDS) give(PLATINUM[g].id, reached(PLATINUM[g].id))
  give('imp-platini', reached('imp-platini'))
  give(VETERANO.id, eraDellaUno(t))
  return out
}

/** Totali su tutti i dispositivi: partite e vittorie si sommano, i record prendono il massimo. */
export function totalsOf(s: StatsState): StatsSnapshot {
  return mergeSnapshots([snapshotOf(s), ...Object.values(s.remote ?? {})], s.streak)
}

/** Unisce i progressi di più dispositivi (anche quelli di un altro giocatore, letti dal suo profilo online). */
export function mergeSnapshots(all: StatsSnapshot[], streak = all[0]?.streak ?? 0): StatsSnapshot {
  const games = Object.fromEntries(
    TUTTI_I_GIOCHI.map((g) => {
      const list = all.map((x) => x.games?.[g] ?? empty())
      const pair = (f: (x: GameStats) => [number, number] | undefined): [number, number] => [sum(list.map((x) => f(x)?.[0] ?? 0)), sum(list.map((x) => f(x)?.[1] ?? 0))]
      const st: GameStats = {
        played: sum(list.map((x) => x.played)),
        won: sum(list.map((x) => x.won)),
        streak: all[0]?.games?.[g]?.streak ?? 0,
        bestStreak: Math.max(...list.map((x) => x.bestStreak)),
        lost: sum(list.map((x) => x.lost ?? 0)),
        draws: sum(list.map((x) => x.draws ?? 0)),
        online: pair((x) => x.online),
        powers: pair((x) => x.powers),
        bots: { facile: pair((x) => x.bots?.facile), medio: pair((x) => x.bots?.medio), difficile: pair((x) => x.bots?.difficile) },
        last: Math.max(0, ...list.map((x) => x.last ?? 0)),
        time: pair((x) => x.time),
        longest: Math.max(0, ...list.map((x) => x.longest ?? 0)),
      }
      return [g, st]
    }),
  ) as Record<GameId, GameStats>
  const tolte: Record<string, number> = Object.assign({}, ...all.map((x) => x.tolte ?? {}))
  return {
    games,
    streak,
    totalScope: sum(all.map((x) => x.totalScope ?? 0)),
    totalSettebelli: sum(all.map((x) => x.totalSettebelli ?? 0)),
    bestCapture: Math.max(...all.map((x) => x.bestCapture ?? 0)),
    unlocked: Object.fromEntries(Object.entries<number>(Object.assign({}, ...all.map((x) => x.unlocked ?? {}))).filter(([id]) => !tolte[id])),
    ...(Object.keys(tolte).length ? { tolte } : {}),
    tournamentsWon: sum(all.map((x) => x.tournamentsWon ?? 0)),
    dailyWins: sum(all.map((x) => x.dailyWins ?? 0)),
    trophies: [...new Map(all.flatMap((x) => x.trophies ?? []).map((t) => [t.id, t])).values()].sort((a, b) => b.date - a.date),
    records: mergeRecords(all.map((x) => x.records ?? {})),
    powersUsed: sum(all.map((x) => x.powersUsed ?? 0)),
    bluffWins: sum(all.map((x) => x.bluffWins ?? 0)),
    mesi: unisciMesi(all.map((x) => x.mesi ?? {})),
    visti: unisciVisti(all.map((x) => x.visti ?? {})),
    h2h: mergeH2H(all.map((x) => x.h2h ?? {})),
    natale: mergeDates(all.map((x) => x.natale ?? {})),
    weekly: mergeDates(all.map((x) => x.weekly ?? {})),
    themed: mergeDates(all.map((x) => x.themed ?? {})),
    // vetrina: vale l'ultima scelta fatta, su qualunque dispositivo
    showcase: all.map((x) => x.showcase).filter((x): x is { ids: string[]; at: number } => !!x).sort((a, b) => b.at - a.at)[0],
  }
}
/** stessa cosa fatta su più dispositivi: vale la prima volta */
function mergeDates(list: Record<string, number>[]) {
  const out: Record<string, number> = {}
  for (const r of list) for (const [k, v] of Object.entries(r)) out[k] = out[k] === undefined ? v : Math.min(out[k], v)
  return out
}
function mergeH2H(list: Record<string, H2H>[]) {
  const out: Record<string, H2H> = {}
  for (const h of list)
    for (const [uid, v] of Object.entries(h)) {
      const { name, g: old } = out[uid] ?? { name: v.name, g: {} }
      const o: H2H = (out[uid] = { ...mergeDetail(out[uid] ?? {}, v), name: v.name || name, g: old })
      for (const [g, t] of Object.entries(v.g ?? {}) as [GameId, [number, number, number]][]) {
        const cur = o.g[g] ?? [0, 0, 0]
        o.g[g] = [cur[0] + (t[0] ?? 0), cur[1] + (t[1] ?? 0), cur[2] + (t[2] ?? 0)]
      }
    }
  return out
}

function mergeRecords(list: Record<string, number>[]) {
  const out: Record<string, number> = {}
  for (const r of list)
    for (const [k, v] of Object.entries(r)) {
      if (typeof v !== 'number') continue
      out[k] = out[k] === undefined ? v : LOWER_BETTER.has(k) ? Math.min(out[k], v) : Math.max(out[k], v)
    }
  return out
}
const sum = (a: number[]) => a.reduce((t, v) => t + v, 0)

const empty = (): GameStats => ({ played: 0, won: 0, streak: 0, bestStreak: 0 })

export const useStats = create<StatsState>()(
  persist(
    (set, get) => ({
      games: Object.fromEntries(TUTTI_I_GIOCHI.map((g) => [g, empty()])) as Record<GameId, GameStats>,
      streak: 0,
      totalScope: 0,
      totalSettebelli: 0,
      bestCapture: 0,
      unlocked: {},
      remote: {},
      history: [],
      tournamentsWon: 0,
      recordH2H(opponents, game, outcome) {
        const h2h = { ...(get().h2h ?? {}) }
        const k = outcome === 'win' ? 0 : outcome === 'lose' ? 1 : 2
        for (const o of opponents) {
          const cur = h2h[o.uid] ?? { name: o.name, g: {} }
          const t = (cur.g[game] ?? [0, 0, 0]).slice() as [number, number, number]
          t[k]++
          h2h[o.uid] = { ...mergeDetail(cur, o.detail ?? {}), name: o.name, g: { ...cur.g, [game]: t } }
        }
        set({ h2h })
      },
      segnaVisti(chi, game) {
        const t = Date.now()
        // niente campi "undefined": Firestore li rifiuta
        set({ visti: unisciVisti([get().visti ?? {}, Object.fromEntries(chi.map((x) => [x.uid, { name: x.name, ...(x.avatar ? { avatar: x.avatar } : {}), t, g: game }]))]) })
      },
      addTrophy(t) {
        const s = get()
        if (totalsOf(s).trophies?.some((x) => x.id === t.id)) return
        const king = t.natale && t.place === 1 && !totalsOf(s).unlocked['natale-re']
        set({ trophies: [...(s.trophies ?? []), t], ...(king ? { unlocked: { ...s.unlocked, 'natale-re': Date.now() } } : {}) })
      },
      segnaMese: (p) => set((s) => ({ mesi: segnaNelMese(s.mesi, p) })),
      setShowcase(ids) {
        set({ showcase: { ids: ids.slice(0, SHOWCASE_MAX), at: Date.now() } })
      },
      claimOwed() {
        const s = get()
        const ids = owedMedals(totalsOf(s))
        if (ids.length) set({ unlocked: { ...s.unlocked, ...Object.fromEntries(ids.map((id) => [id, Date.now()])) } })
        return ids
      },
      markXmas(ids) {
        const s = get()
        const all = totalsOf(s)
        const fresh = ids.filter((id) => !all.natale?.[id])
        const now = Date.now()
        const natale = { ...(s.natale ?? {}), ...Object.fromEntries(fresh.map((id) => [id, now])) }
        const medals = [
          ...(xmasCount({ natale: { ...all.natale, ...natale } }) === XMAS_CHALLENGES.length ? ['natale-albero'] : []),
          ...(all.natale?.aperto || natale.aperto ? ['natale-2026'] : []),
        ].filter((id) => !all.unlocked[id])
        if (fresh.length || medals.length) set({ natale, unlocked: { ...s.unlocked, ...Object.fromEntries(medals.map((id) => [id, now])) } })
        announceXmas(fresh.filter((id) => XMAS_CHALLENGES.some((c) => c.id === id)))
        return fresh
      },
      markWeekly(ids) {
        const s = get()
        const all = totalsOf(s)
        const fresh = ids.filter((id) => !all.weekly?.[id])
        if (fresh.length) set({ weekly: { ...(s.weekly ?? {}), ...Object.fromEntries(fresh.map((id) => [id, Date.now()])) } })
        announceWeekly(fresh)
        return fresh
      },
      markThemed(ids) {
        const s = get()
        const fresh = ids.filter((id) => !totalsOf(s).themed?.[id])
        if (fresh.length) set({ themed: { ...(s.themed ?? {}), ...Object.fromEntries(fresh.map((id) => [id, Date.now()])) } })
        announceWeekly(fresh)
        return fresh
      },
      recordTournament(won, trophy) {
        // chi vince prende la coppa, gli altri la targa del piazzamento
        if (trophy) get().addTrophy(trophy)
        if (!won) return []
        const s = get()
        const { unlocked, tolte } = totalsOf(s)
        const first = !unlocked.torneo && !tolte?.torneo
        set({ tournamentsWon: (s.tournamentsWon ?? 0) + 1, unlocked: first ? { ...s.unlocked, torneo: Date.now() } : s.unlocked })
        return first ? ACHIEVEMENTS.filter((a) => a.id === 'torneo') : []
      },
      record(m) {
        const s = get()
        if (m.guida) {
          // vittorie e serie portano medaglie più avanti: una partita per imparare non le tocca, e nemmeno le sfide
          set({ history: [{ g: m.game, o: m.outcome, t: Date.now(), ...(m.vsBotLevel ? { bot: m.vsBotLevel } : {}), ...(m.myScore !== undefined ? { me: m.myScore, opp: m.oppScore } : {}), l: true as const }, ...(s.history ?? [])].slice(0, 60) })
          return []
        }
        const g = { ...(s.games[m.game] ?? empty()) }
        const win = m.outcome === 'win'
        const bump = (p?: [number, number]): [number, number] => [(p?.[0] ?? 0) + 1, (p?.[1] ?? 0) + (win ? 1 : 0)]
        if (m.powers) {
          // Sala dei poteri: conteggio a parte, il gioco classico non cambia
          g.powers = bump(g.powers)
        } else {
          g.played++
          if (win) g.won++
          if (m.outcome === 'lose') g.lost = (g.lost ?? 0) + 1
          if (m.outcome === 'draw') g.draws = (g.draws ?? 0) + 1
          if (m.online) g.online = bump(g.online)
          if (m.vsBotLevel) g.bots = { ...g.bots, [m.vsBotLevel]: bump(g.bots?.[m.vsBotLevel]) }
          g.streak = win ? g.streak + 1 : 0
          g.bestStreak = Math.max(g.bestStreak, g.streak)
          if (m.seconds) {
            g.time = [(g.time?.[0] ?? 0) + 1, (g.time?.[1] ?? 0) + m.seconds]
            g.longest = Math.max(g.longest ?? 0, m.seconds)
          }
        }
        g.last = Date.now()
        const streak = win ? s.streak + 1 : 0
        const totalScope = s.totalScope + (m.scope ?? 0)
        const totalSettebelli = s.totalSettebelli + settebelliOf(m)
        const bestCapture = Math.max(s.bestCapture, m.powers ? 0 : (m.bestCapture ?? 0))

        // record personali (il meglio fatto in una partita)
        const records = { ...(s.records ?? {}) }
        const best = (id: string, v: number | undefined, when = true) => {
          if (v === undefined || !when || (m.powers && id !== 'streak')) return
          const old = records[id]
          if (old === undefined || (LOWER_BETTER.has(id) ? v < old : v > old)) records[id] = v
        }
        const sc0 = m.myScore
        best('streak', streak)
        best('scopa-3', m.scope)
        best('centoventi', m.game === 'briscola' ? m.briscolaPoints : undefined)
        best('cappotto', m.opponentPoints, win && m.game === 'briscola')
        best('dama-5', m.kingsMade)
        best('napoli', m.bestRound)
        best('occhio-falco', m.caught)
        best('faccia-bronzo', m.bluffs)
        best('settemezzo-raddoppio', sc0, win && m.game === 'settemezzo')
        best('blackjack-banco', sc0, win && m.game === 'blackjack')
        best('rubamazzo-gigante', sc0, m.game === 'rubamazzo')
        best('forza4-lampo', m.discsUsed, win && m.game === 'forza4')
        const now = Date.now()
        const entry: HistoryEntry = { g: m.game, o: m.outcome, t: now, ...(m.online ? { online: true } : {}), ...(m.vsBotLevel ? { bot: m.vsBotLevel } : {}), ...(m.myScore !== undefined ? { me: m.myScore, opp: m.oppScore } : {}), ...(m.powers ? { p: true } : {}) }
        const history = [entry, ...(s.history ?? [])].slice(0, 60)
        // le quasi impossibili arrivano da qui: claimOwed guarda i record
        for (const [id, v] of Object.entries(meglioImpossibili(m))) best(id, v)
        best('imp-giro', giroDelBar(history))

        const earned: string[] = []
        const { unlocked: everywhere, tolte } = totalsOf(s)
        const powersUsed = (s.powersUsed ?? 0) + (m.powersUsed ?? 0)
        // nella Sala dei poteri contano solo le medaglie generali (e quelle dei poteri)
        const gameMedal = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)?.game
        const check = (id: string, cond: boolean | undefined) => cond && !(m.powers && gameMedal(id)) && !everywhere[id] && !tolte?.[id] && earned.push(id)
        check('poteri-10', totalsOf(s).powersUsed! + (m.powersUsed ?? 0) >= 10)
        check('poteri-finale', win && m.powers && !!m.flags?.includes('potere-finale'))
        check('first-win', win)
        check('cappotto', win && m.game === 'briscola' && m.opponentPoints === 0)
        check('centoventi', m.game === 'briscola' && (m.briscolaPoints ?? 0) >= 90)
        check('scopa-1', (m.scope ?? 0) >= 1)
        check('scopa-3', (m.scope ?? 0) >= 3)
        check('settebello', totalsOf(s).totalSettebelli + settebelliOf(m) >= 10)
        check('presa-3', (m.bestCapture ?? 0) >= 3)
        check('dama-5', (m.kingsMade ?? 0) >= 5)
        check('streak-5', streak >= 5)
        check('streak-10', streak >= 10)
        check('prof', win && m.vsBotLevel === 'difficile')
        check('online', win && m.online)
        check('reale', m.reale)
        check('napoli', (m.bestRound ?? 0) >= 9)
        check('forza4-lampo', win && m.game === 'forza4' && (m.discsUsed ?? 99) <= 6)
        check('occhio-falco', (m.caught ?? 0) >= 3)
        check('faccia-bronzo', (m.bluffs ?? 0) >= 3)
        const flag = (f: string) => !!m.flags?.includes(f)
        const sc = m.myScore ?? 0
        check('tressette-lezione', win && m.game === 'tressette' && sc >= 2 * (m.oppScore ?? 0))
        check('settemezzo-raddoppio', win && m.game === 'settemezzo' && sc >= 200)
        check('tombola-tombola', m.game === 'tombola' && flag('tombola'))
        check('tombola-cinquina', m.game === 'tombola' && flag('cinquina') && flag('una-cartella'))
        check('blackjack-21', m.game === 'blackjack' && flag('blackjack'))
        check('blackjack-banco', win && m.game === 'blackjack' && sc >= 160)
        check('forza4-diagonale', win && m.game === 'forza4' && flag('diagonale'))
        check('dadi-ultimo', win && m.game === 'dadi' && flag('ultimo-dado'))
        check('bugie-intatto', win && m.game === 'bugie' && flag('vite-intatte'))
        check('rubamazzo-ladro', m.game === 'rubamazzo' && flag('ladro'))
        check('rubamazzo-gigante', m.game === 'rubamazzo' && sc >= 26)
        check('chiamata-chiamante', win && m.game === 'chiamata' && flag('chiamante'))
        check('chiamata-socio', win && m.game === 'chiamata' && flag('socio'))
        check('memory-filotto', m.game === 'memory' && flag('filotto'))
        check('memory-elefante', win && m.game === 'memory' && flag('elefante'))
        check('navale-intatta', win && m.game === 'navale' && flag('flotta-intatta'))
        check('navale-cecchino', win && m.game === 'navale' && flag('cecchino'))
        check('intesa-telepatia', m.game === 'intesa' && flag('telepatia'))
        check('intesa-dieci', m.game === 'intesa' && flag('dieci'))
        // medaglie comuni a tutti i giochi (contano bot, amici e partite in locale)
        // sfida del giorno
        const dailyWins = (s.dailyWins ?? 0) + (currentDaily && win ? 1 : 0)
        check('sfida-1', dailyWins >= 1)
        check('sfida-7', dailyWins >= 7)
        check(`${m.game}-veterano`, g.won >= 15)
        check(`${m.game}-serie`, g.streak >= 5)
        check(`${m.game}-prof`, win && m.vsBotLevel === 'difficile')
        // platino: tutte le medaglie del gioco (controllo tutti i giochi, alcune medaglie si sommano nel tempo)
        for (const gid of GAME_IDS) {
          const have = (id: string) => everywhere[id] || earned.includes(id)
          check(`${gid}-platino`, GAME_ACHIEVEMENTS[gid].every((a) => have(a.id)))
        }

        set({
          dailyWins,
          history,
          games: { ...s.games, [m.game]: g },
          streak,
          totalScope,
          totalSettebelli,
          bestCapture,
          unlocked: { ...s.unlocked, ...Object.fromEntries(earned.map((id) => [id, now])) },
          records,
          powersUsed,
          bluffWins: (s.bluffWins ?? 0) + (win && m.bluffato && !m.powers ? 1 : 0),
        })
        // sfide della settimana (prima delle medaglie: le settimane piene ne danno due)
        get().markWeekly(weeklyHits(m))
        get().markThemed(themedHits(m))
        // vittorie, settebelli, sfide del giorno… si contano su tutti i dispositivi
        earned.push(...get().claimOwed())
        // Albero dei Negletti: la partita può valere per più sfide insieme
        if (isXmas()) {
          const before = !!totalsOf(get()).unlocked['natale-albero']
          get().markXmas(XMAS_CHALLENGES.filter((c) => c.test?.(m)).map((c) => c.id))
          if (!before && get().unlocked['natale-albero']) earned.push('natale-albero')
        }
        return ACHIEVEMENTS.filter((a) => earned.includes(a.id))
      },
    }),
    { name: 'bisca-negletti:stats', partialize: ({ record: _r, recordTournament: _t, addTrophy: _a, recordH2H: _h, setShowcase: _sc, segnaVisti: _v, markXmas: _m, markWeekly: _w, markThemed: _th, segnaMese: _me, claimOwed: _c, ...rest }) => rest },
  ),
)
