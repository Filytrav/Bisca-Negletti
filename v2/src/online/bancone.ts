import { get, ref, remove, set, update } from 'firebase/database'
import { collection, doc, getDoc, getDocs, limit, orderBy, query, runTransaction } from 'firebase/firestore'
import type { DateEvento, StatoBar } from '../core/bar'
import { todayKey } from '../core/daily'
import { TUTTI_I_GIOCHI, type GameId } from '../core/engine'
import type { StatsSnapshot } from '../core/stats'
import { chiaveVia, type Scaffale } from '../core/vetrina'
import { STATS_EPOCH } from '../resetEpoch'
import type { ErrorEntry } from './errorLog'
import { chiaveInvito, getFs, getRtdb } from './firebase'
import { allProfiles, profileTotals, type Profile } from './profiles'
import type { ReportEntry } from './reports'
import type { Room } from './rooms'
import { BANCO } from './sync'

/**
 * Le mosse di chi sta dietro al bancone (screens/Bancone.tsx). Chi può farle lo decidono le regole di Firebase
 * (firebase/genera.mjs e firestore.rules): da un altro account ogni chiamata qui dentro viene rifiutata.
 */
const r = (dove: string) => ref(getRtdb(), dove)
const leggi = async <T,>(dove: string) => (await get(r(dove))).val() as T | null

/** le regole nuove non sono ancora in Firebase, o non sono io */
export const senzaPermesso = (e: unknown) => /permission/i.test(`${(e as { code?: string })?.code} ${(e as Error)?.message}`)

/* ---------------- avviso, bar chiuso, eventi ---------------- */
export const mandaAvviso = (testo: string, fino: number, aperto: boolean) => set(r('bar/stato/avviso'), { id: Date.now().toString(36), testo: testo.trim(), fino, aperto } satisfies StatoBar['avviso'])
export const togliAvviso = () => remove(r('bar/stato/avviso'))
export const chiudiBar = (si: boolean) => set(r('bar/stato/chiuso'), si ? Date.now() : null)
export const cambiaEvento = (id: string, d: DateEvento | null) => set(r(`bar/stato/eventi/${id}`), d)

/* ---------------- la vetrina (core/vetrina.ts) ---------------- */
export const togli = (dove: Scaffale, id: string, si: boolean) => set(r(`bar/stato/via/${dove}/${chiaveVia(id)}`), si || null)
/** 'mano' = si dà a chi si vuole, da Persone */
export const mazzoA = (id: string, chi: 'tutti' | 'nessuno' | 'mano') => set(r(`bar/stato/mazzi/${id}`), chi === 'mano' ? null : chi)
export const perIniziare = (giochi: GameId[] | null) => set(r('bar/stato/inizio'), giochi?.length ? giochi.join(',') : null)
export const nickOgniGiorni = (n: number) => set(r('bar/stato/nickOgni'), n)
/** quando ha cambiato nick l'ultima volta; null = mai, o può già ricambiarlo */
export const ultimoNick = async (uid: string) => (await leggi<number>(`nick/${uid}/at`)) || null
export const nickLibero = (uid: string) => set(r(`nick/${uid}/at`), 0)

/* ---------------- chi entra nella prova ---------------- */
export interface Invitato {
  chiave: string
  nome: string
  at: number
}
export async function invitati(): Promise<Invitato[]> {
  const v = await leggi<Record<string, { nome: string; at: number }>>('bar/invitati')
  return Object.entries(v ?? {}).map(([chiave, x]) => ({ chiave, ...x })).sort((a, b) => b.at - a.at)
}
export const invita = (nick: string) => set(r(`bar/invitati/${chiaveInvito(nick)}`), { nome: nick.trim(), at: Date.now() })
export const togliInvito = (chiave: string) => remove(r(`bar/invitati/${chiave}`))

/* ---------------- segnalazioni ed errori ---------------- */
export type Voce = { id: string; uid: string; nome: string; at: number; risolta: boolean } & ({ tipo: 'segnalazione'; x: ReportEntry } | { tipo: 'errore'; x: ErrorEntry })

/** dal diario di ognuno, e dal profilo per chi usa ancora la 1 */
export async function segnalazioni(profili: Profile[]): Promise<Voce[]> {
  type Diario = { reports?: ReportEntry[]; errors?: ErrorEntry[] }
  const risolte = (await leggi<Record<string, number>>('banco/risolte')) ?? {}
  const tutte = await Promise.all(
    profili.map(async (p) => {
      const d = ((await getDoc(doc(getFs(), 'users', p.uid, 'privato', 'diario'))).data() ?? {}) as Diario
      const v = p as Profile & Diario
      const base = (at: number, id: string) => ({ id, uid: p.uid, nome: p.name, at, risolta: !!risolte[id] })
      return [
        ...[...(v.reports ?? []), ...(d.reports ?? [])].map((x): Voce => ({ ...base(x.at, chiaveVoce(p.uid, x.at)), tipo: 'segnalazione', x })),
        ...[...(v.errors ?? []), ...(d.errors ?? [])].map((x): Voce => ({ ...base(x.at, `e-${chiaveVoce(p.uid, x.at)}`), tipo: 'errore', x })),
      ]
    }),
  )
  // la stessa può stare in tutti e due i posti
  const voci = [...new Map(tutte.flat().map((x) => [x.id, x])).values()].sort((a, b) => b.at - a.at)
  // i diari tengono solo le ultime: le spunte di quelle sparite non servono più
  const vecchie = Object.keys(risolte).filter((id) => !voci.some((x) => x.id === id))
  if (vecchie.length) update(r('banco/risolte'), Object.fromEntries(vecchie.map((id) => [id, null]))).catch(() => {})
  return voci
}
const chiaveVoce = (uid: string, at: number) => `${uid}-${at}`
export const segnaRisolta = (id: string, si: boolean) => set(r(`banco/risolte/${id}`), si ? Date.now() : null)

/* ---------------- stanze ---------------- */
type Cruda = Partial<Omit<Room, 'seats' | 'moves'>> & { createdAt?: number; seats?: Record<string, { kind?: string; name?: string } | null>; moves?: Record<string, { t?: number }> }
export interface StanzaVista {
  code: string
  /** niente gioco: da scegliere, o avanzo di una stanza già buttata */
  game: GameId | null
  stato: 'attesa' | 'gioco' | 'finita' | 'avanzo'
  nomi: string[]
  posti: number
  /** quanti ci sono dentro adesso */
  dentro: number
  /** ultima cosa successa (ms), 0 se non si sa */
  ultima: number
  calma: boolean
  /** torneo o serata: si può riprendere anche nei giorni dopo */
  lista: boolean
  ferma: boolean
}
const ORA = 3_600_000
/** ferma: non c'è dentro nessuno e non succede niente da ore. Partite con calma, tornei e serate hanno una settimana */
export function guardaStanza(code: string, x: Cruda, ora: number): StanzaVista {
  const nomi = Object.values(x.seats ?? {}).flatMap((s) => (s?.kind === 'human' && s.name ? [s.name] : []))
  const ultima = Math.max(x.createdAt ?? 0, x.startedAt ?? 0, ...Object.values(x.moves ?? {}).map((m) => m?.t ?? 0))
  const dentro = Object.keys(x.presence ?? {}).length
  const calma = (x.tempo ?? 0) >= 86_400, lista = !!(x.tour ?? x.playlist)
  const stato = !x.host ? 'avanzo' : x.status === 'finished' || (x.finita !== undefined && x.finita === x.seed) ? 'finita' : x.status === 'playing' ? 'gioco' : 'attesa'
  const pazienza = stato === 'avanzo' || stato === 'finita' ? ORA : calma ? Math.max(7 * 24 * ORA, 2 * x.tempo! * 1000) : lista ? 7 * 24 * ORA : 3 * ORA
  return { code, game: x.daScegliere ? null : (x.game ?? null), stato, nomi, posti: x.n ?? 0, dentro, ultima, calma, lista, ferma: !dentro && ora - ultima > pazienza }
}
export async function stanze(ora = Date.now()): Promise<StanzaVista[]> {
  const v = (await leggi<Record<string, Cruda>>('rooms')) ?? {}
  return Object.entries(v).map(([code, x]) => guardaStanza(code, x, ora)).sort((a, b) => Number(b.ferma) - Number(a.ferma) || b.ultima - a.ultima)
}
/** Butta le stanze, anche dagli elenchi. `soloFerme`: si riguarda un attimo prima, se nel frattempo è entrato qualcuno resta. Dice quante ne ha chiuse. */
export async function chiudiStanze(codici: string[], soloFerme: boolean) {
  const via = soloFerme ? (await Promise.all(codici.map(async (c) => ((x) => !!x && guardaStanza(c, x, Date.now()).ferma)(await leggi<Cruda>(`rooms/${c}`))))).flatMap((si, i) => (si ? [codici[i]] : [])) : codici
  if (!via.length) return 0
  const caselle = (await leggi<Record<string, Record<string, unknown>>>('stanzeAmici')) ?? {}
  await update(ref(getRtdb()), Object.fromEntries([
    ...via.flatMap((c) => [[`rooms/${c}`, null], [`publicRooms/${c}`, null]]),
    ...Object.entries(caselle).flatMap(([uid, l]) => via.filter((c) => c in l).map((c) => [`stanzeAmici/${uid}/${c}`, null])),
  ]))
  return via.length
}

/* ---------------- numeri ---------------- */
export interface Numeri {
  /** gente col gioco aperto adesso: più o meno i collegamenti che conta Firebase */
  inLinea: number
  /** gli ultimi 7 giorni, oggi per ultimo */
  giorni: { giorno: string; online: number; qui: number }[]
  /** giochi più fatti in quei giorni */
  giochi: [GameId, number][]
}
export function contiDi(v: Record<string, Partial<Record<GameId, { online?: number; qui?: number }>>>, oggi = new Date()): Omit<Numeri, 'inLinea'> {
  const chiavi = Array.from({ length: 7 }, (_, i) => todayKey(new Date(oggi.getTime() - (6 - i) * 86_400_000)))
  const giochi = new Map<GameId, number>()
  const giorni = chiavi.map((giorno) => {
    let online = 0, qui = 0
    for (const [g, x] of Object.entries(v[giorno] ?? {}) as [GameId, { online?: number; qui?: number }][]) {
      if (!TUTTI_I_GIOCHI.includes(g)) continue
      online += x.online ?? 0
      qui += x.qui ?? 0
      giochi.set(g, (giochi.get(g) ?? 0) + (x.online ?? 0) + (x.qui ?? 0))
    }
    return { giorno, online, qui }
  })
  return { giorni, giochi: [...giochi].sort((a, b) => b[1] - a[1]) }
}
export async function numeri(): Promise<Numeri> {
  const [online, conti] = await Promise.all([leggi<Record<string, unknown>>('online'), leggi<Parameters<typeof contiDi>[0]>('conti')])
  return { inLinea: Object.keys(online ?? {}).length, ...contiDi(conti ?? {}) }
}

/* ---------------- giocatori ---------------- */
export const giocatori = () => allProfiles()
/** ultima volta che ha salvato qualcosa, senza contare le medaglie date da qui */
export const vistoIl = (p: Profile) => Math.max(0, ...Object.entries(p.progress?.devices ?? {}).flatMap(([id, d]) => (id === BANCO ? [] : [(d as { updatedAt?: number }).updatedAt ?? 0])))

const vuota = (ora: number, buona: Partial<StatsSnapshot>, cambia: Partial<StatsSnapshot>) =>
  // la 1 legge anche questa voce: i conti ci sono tutti, a zero
  ({ games: {} as StatsSnapshot['games'], streak: 0, totalScope: 0, totalSettebelli: 0, bestCapture: 0, unlocked: buona.unlocked ?? {}, tolte: buona.tolte ?? {}, ...(buona.mazzi ? { mazzi: buona.mazzi } : {}), ...cambia, epoch: STATS_EPOCH, updatedAt: ora })
/** quello che ho già scritto io nel suo profilo */
const miaVoce = (p: Profile): Partial<StatsSnapshot> => {
  const v = (p.progress?.devices?.[BANCO] ?? {}) as Partial<StatsSnapshot> & { epoch?: string }
  return v.epoch === STATS_EPOCH ? v : {}
}
/** i mazzi che gli ho dato (core/mazzi.ts) */
export const mazziDi = (p: Profile) => miaVoce(p).mazzi ?? {}
/** la voce del bancone dopo aver dato o tolto un mazzo; null se non cambia niente */
export function vocePerMazzo(p: Profile, id: string, dai: boolean, ora: number) {
  const mia = miaVoce(p), mazzi = { ...mia.mazzi }
  if (!!mazzi[id] === dai) return null
  if (dai) mazzi[id] = ora
  else delete mazzi[id]
  return vuota(ora, mia, { mazzi })
}
/** la voce del bancone dopo aver dato o tolto una medaglia; null se non cambia niente */
export function vocePer(p: Profile, id: string, dai: boolean, ora: number) {
  const devices = p.progress?.devices ?? {}
  const mia = miaVoce(p)
  const unlocked = { ...mia.unlocked }, tolte = { ...mia.tolte }
  const ha = !!profileTotals(p)?.unlocked[id]
  if (ha === dai) return null
  // vinta giocando, su uno dei suoi dispositivi
  const sua = Object.entries(devices).some(([d, x]) => d !== BANCO && (x as { epoch?: string }).epoch === STATS_EPOCH && x.unlocked?.[id])
  if (dai) {
    delete tolte[id]
    if (!sua) unlocked[id] = ora
  } else {
    delete unlocked[id]
    if (sua) tolte[id] = ora
  }
  return vuota(ora, mia, { unlocked, tolte })
}
/** nel registro un mazzo si scrive "mazzo:<id>", al posto della medaglia */
export const MAZZO = 'mazzo:'
/** Dà o toglie una medaglia (o un mazzo, "mazzo:<id>") e lo scrive nel registro, insieme: o tutte e due le cose o nessuna. */
export async function medaglia(uid: string, id: string, dai: boolean): Promise<Profile> {
  const chi = doc(getFs(), 'users', uid)
  return runTransaction(getFs(), async (tx) => {
    const p = (await tx.get(chi)).data() as Profile | undefined
    if (!p) throw new Error('Questo giocatore non c’è più')
    const ora = Date.now()
    const voce = id.startsWith(MAZZO) ? vocePerMazzo(p, id.slice(MAZZO.length), dai, ora) : vocePer(p, id, dai, ora)
    if (!voce) return p
    tx.update(chi, { [`progress.devices.${BANCO}`]: voce })
    tx.set(doc(collection(getFs(), 'registro')), { at: ora, uid, medaglia: id, che: dai ? 'data' : 'tolta' })
    return { ...p, uid, progress: { ...p.progress, devices: { ...p.progress?.devices, [BANCO]: voce } } }
  })
}
export interface Riga {
  id: string
  at: number
  uid: string
  medaglia: string
  che: 'data' | 'tolta'
}
export const registro = async () => (await getDocs(query(collection(getFs(), 'registro'), orderBy('at', 'desc'), limit(50)))).docs.map((d) => ({ ...(d.data() as Omit<Riga, 'id'>), id: d.id }))
