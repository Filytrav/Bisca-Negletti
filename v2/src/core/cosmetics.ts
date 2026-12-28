import { BRAND } from './brand'
import { GAME_IDS } from './engine'
import { BANCO } from '../tema'
import { isXmas, xmasCount, xmasCupPlace } from './natale'
import { PLATINUM, type StatsSnapshot } from './stats'
import { tolto } from './vetrina'

/** Retri delle carte e tavoli che si sbloccano giocando (medaglie, coppe d'oro, vittorie, sfide, tornei). */
export type CosmeticKind = 'back' | 'table'
export interface Cosmetic {
  id: string
  kind: CosmeticKind
  name: string
  /** cosa serve per sbloccarlo */
  text: string
  need: (t: StatsSnapshot) => number
  target: number
  /** premio di un evento a tempo: finito l'evento lo vede solo chi l'ha vinto */
  limited?: boolean
  /** si vince contando questi: la scheda li elenca */
  conta?: 'medaglie' | 'coppe'
}

const medals = (t: StatsSnapshot) => Object.keys(t.unlocked ?? {}).length
const plats = (t: StatsSnapshot) => GAME_IDS.filter((g) => t.unlocked?.[PLATINUM[g].id]).length
const wins = (t: StatsSnapshot) => GAME_IDS.reduce((s, g) => s + (t.games?.[g]?.won ?? 0), 0)

export const COSMETICS: Cosmetic[] = [
  { id: 'slot', kind: 'back', name: 'La slot', text: 'Sblocca 10 medaglie', need: medals, target: 10, conta: 'medaglie' },
  { id: 'espresso', kind: 'back', name: 'L’espresso', text: 'Vinci 15 partite', need: wins, target: 15 },
  { id: 'biliardo', kind: 'back', name: 'Il biliardo', text: 'Vinci 25 partite', need: wins, target: 25 },
  { id: 'oste', kind: 'back', name: BANCO, text: 'Vinci 5 sfide della settimana', need: (t) => Object.keys(t.weekly ?? {}).length, target: 5 },
  { id: 'stecche', kind: 'back', name: 'Stecche e dadi', text: 'Vinci 10 sfide del giorno', need: (t) => t.dailyWins ?? 0, target: 10 },
  { id: 'scheletro', kind: 'back', name: 'Lo scheletro', text: 'Vinci 2 coppe d’oro', need: plats, target: 2, conta: 'coppe' },
  { id: 'lazo', kind: 'back', name: 'Il cowboy col lazo', text: 'Vinci 8 coppe d’oro', need: plats, target: 8, conta: 'coppe' },
  { id: 'pupazzo', kind: 'back', name: 'Il pupazzo di neve', text: 'Vinci 4 sfide dell’Albero o arriva 2° o 3° alla Coppa di Natale', need: (t) => ((t.trophies ?? []).some((x) => x.natale && (x.place === 2 || x.place === 3)) ? 4 : xmasCount(t)), target: 4, limited: true },
  { id: 'maglione', kind: 'back', name: 'Maglione brutto', text: 'Vinci tutte e 12 le sfide dell’Albero', need: xmasCount, target: 12, limited: true },
  { id: 'gatto', kind: 'back', name: 'Il gatto nella calza', text: 'Vinci la Coppa di Natale', need: (t) => (xmasCupPlace(t) === 1 ? 1 : 0), target: 1, limited: true },
  { id: 'velluto', kind: 'table', name: 'Velluto rosso', text: 'Sblocca 5 medaglie', need: medals, target: 5, conta: 'medaglie' },
  { id: 'banco', kind: 'table', name: `Il banco di ${BANCO}`, text: 'Vinci 3 sfide del giorno', need: (t) => t.dailyWins ?? 0, target: 3 },
  { id: 'rodeo', kind: 'table', name: 'Il rodeo', text: 'Vinci 40 partite', need: wins, target: 40 },
  { id: 'salone', kind: 'table', name: 'Il salone', text: 'Sblocca 30 medaglie', need: medals, target: 30, conta: 'medaglie' },
  { id: 'salaoro', kind: 'table', name: 'Sala d’oro', text: 'Vinci 3 tornei', need: (t) => t.tournamentsWon ?? 0, target: 3 },
  { id: 'saloon', kind: 'table', name: 'Il saloon', text: 'Vinci 4 coppe d’oro', need: plats, target: 4, conta: 'coppe' },
  { id: 'baita', kind: 'table', name: 'Baita di Natale', text: `Vinci 8 sfide dell’Albero ${BRAND.dei}`, need: xmasCount, target: 8, limited: true },
]

/** tavolo e dorso che stanno bene insieme: chi li ha tutti e due li mette con un tocco solo */
export interface Abbinato {
  id: string
  nome: string
  /** null = il panno verde, che hanno tutti */
  tavolo: string | null
  dorso: string
}
export const SET: Abbinato[] = [
  { id: 'biliardo', nome: 'La sala biliardo', tavolo: null, dorso: 'biliardo' },
  { id: 'banco', nome: 'Il banco', tavolo: 'banco', dorso: 'oste' },
  { id: 'rodeo', nome: 'Il rodeo', tavolo: 'rodeo', dorso: 'espresso' },
  { id: 'salone', nome: 'Il salone', tavolo: 'salone', dorso: 'stecche' },
  { id: 'oro', nome: 'La sala d’oro', tavolo: 'salaoro', dorso: 'slot' },
  { id: 'saloon', nome: 'Il saloon', tavolo: 'saloon', dorso: 'scheletro' },
  { id: 'natale', nome: 'Il Natale', tavolo: 'baita', dorso: 'pupazzo' },
]
/** i pezzi da vincere di un set (il panno verde non conta) */
export const pezziDi = (s: Abbinato) => [s.tavolo, s.dorso].flatMap((id) => (id ? [cosmetic(id)!] : []))

export const isUnlocked = (c: Cosmetic, t: StatsSnapshot) => c.need(t) >= c.target
/** non tolto dal bancone. Chi lo sta usando se lo tiene finché non lo cambia */
const inVetrina = (c: Cosmetic) => !tolto(c.kind === 'back' ? 'dorsi' : 'tavoli', c.id)
/** da mostrare nell'elenco: quelli a tempo solo durante l'evento o se vinti */
export const isListed = (c: Cosmetic, t: StatsSnapshot) => inVetrina(c) && (!c.limited || isXmas() || isUnlocked(c, t))
export const unlockedIds = (t: StatsSnapshot) => COSMETICS.filter((c) => inVetrina(c) && isUnlocked(c, t)).map((c) => c.id)
export const cosmetic = (id: string) => COSMETICS.find((c) => c.id === id)

/** dorsi con l'illustrazione in public/art/backs */
export const BACK_ART = new Set<string>(COSMETICS.filter((c) => c.kind === 'back').map((c) => c.id))
