import { set, update } from 'firebase/database'
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, runTransaction, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { sfideScritte } from '../core/bar'
import type { DateEvento, EventoNuovo, Scelta, StatoBar } from '../core/bar'
import { todayKey } from '../core/daily'
import { TUTTI_I_GIOCHI, type GameId } from '../core/engine'
import type { StatsSnapshot } from '../core/stats'
import { chiaveVia, type Scaffale } from '../core/vetrina'
import { STATS_EPOCH } from '../resetEpoch'
import type { ErrorEntry } from './errorLog'
import { chiaveInvito, getFs } from './firebase'
import { profileTotals, tuttiProfili, type Profile } from './profiles'
import { leggi, r, riga, scrivi, segna } from './registro'
import type { ReportEntry } from './reports'
import type { Room } from './rooms'
import { BANCO } from './sync'

/**
 * Le mosse di chi sta dietro al bancone (screens/Bancone.tsx). Chi può farle lo decidono le regole di Firebase
 * (firebase/genera.mjs e firestore.rules): da un altro account ogni chiamata qui dentro viene rifiutata.
 */
export { annulla, modifiche, pulisciModifiche, type Modifica } from './registro'
/** le regole nuove non sono ancora in Firebase, o non sono io */
export const senzaPermesso = (e: unknown) => /permission/i.test(`${(e as { code?: string })?.code} ${(e as Error)?.message}`)

/* ---------------- avviso, bar chiuso, eventi ---------------- */
export const mandaAvviso = (testo: string, fino: number, aperto: boolean) => scrivi('bar/stato/avviso', { id: Date.now().toString(36), testo: testo.trim(), fino, aperto } satisfies StatoBar['avviso'], `Avviso: «${testo.trim()}»`)
export const togliAvviso = () => scrivi('bar/stato/avviso', null, 'Avviso tolto')
export const chiudiBar = (si: boolean) => scrivi('bar/stato/chiuso', si ? Date.now() : null, si ? 'Bar chiuso' : 'Bar riaperto')
export const cambiaEvento = (id: string, d: DateEvento | null, nome: string) => scrivi(`bar/stato/eventi/${id}`, d, d?.spento ? `Evento spento: ${nome}` : d ? `Date di ${nome}: dal ${d.da} al ${d.a}` : `Date di partenza per ${nome}`)
/** un evento nuovo, o uno fatto da qui e non ancora cominciato. null = si butta */
export const salvaEvento = (id: string, e: EventoNuovo | null, nome: string) => scrivi(`bar/stato/nuovi/${id}`, e && (({ ogni: _o, ...x }) => ({ ...x, sfide: sfideScritte(e) }))(e), e ? `Evento «${nome}» salvato` : `Evento «${nome}» buttato`)

/* ---------------- la vetrina (core/vetrina.ts) ---------------- */
const SCAFFALI: Record<Scaffale, string> = { giochi: 'gioco', dorsi: 'dorso', tavoli: 'tavolo', set: 'set', accessori: 'accessorio', personaggi: 'personaggio', reazioni: 'reazione', funzioni: 'funzione' }
/** true = tolto, "da|a" = tolto in quei giorni, null = si vede */
export const togli = (dove: Scaffale, id: string, regola: true | string | null, nome: string) => scrivi(`bar/stato/via/${dove}/${chiaveVia(id)}`, regola, `${SCAFFALI[dove]} «${nome}» ${!regola ? 'rimesso' : regola === true ? 'tolto' : 'messo a tempo'}`.replace(/^./, (c) => c.toUpperCase()))
/** 'mano' = si dà a chi si vuole, da Persone */
export const mazzoA = (id: string, chi: 'tutti' | 'nessuno' | 'mano') => scrivi(`bar/stato/mazzi/${id}`, chi === 'mano' ? null : chi, `Mazzo ${id}: ${chi === 'mano' ? 'si dà a mano' : chi === 'tutti' ? 'a tutti' : 'a nessuno'}`)
export const perIniziare = (giochi: GameId[] | null) => scrivi('bar/stato/inizio', giochi?.length ? giochi.join(',') : null, 'Giochi per cominciare')
export const nickOgniGiorni = (n: number) => scrivi('bar/stato/nickOgni', n, n ? `Cambio nick ogni ${n} giorni` : 'Cambio nick sempre')
/** come si apre la scheda di un gioco (core/partenze.ts); null = come prima */
export const cambiaPartenza = (g: GameId, chiave: string, v: Scelta | null, cosa: string) => scrivi(`bar/stato/partenze/${g}/${chiave}`, v, cosa)
/** benvenuto, Novità, crediti e privacy (core/testi.ts); null = i testi del gioco */
export const salvaTesto = (quale: string, v: unknown, cosa: string) => scrivi(`bar/testi/${quale}`, v === null ? null : JSON.stringify(v), cosa)
/** quando ha cambiato nick l'ultima volta; null = mai, o può già ricambiarlo */
export const ultimoNick = async (uid: string) => (await leggi<number>(`nick/${uid}/at`)) || null
export const nickLibero = (uid: string, nome: string) => set(r(`nick/${uid}/at`), 0).then(() => segna(`${nome} può cambiare nick subito`))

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
export const invita = (nick: string) => scrivi(`bar/invitati/${chiaveInvito(nick)}`, { nome: nick.trim(), at: Date.now() }, `${nick.trim()} può entrare nella prova`)
export const togliInvito = (chiave: string, nome: string) => scrivi(`bar/invitati/${chiave}`, null, `${nome} non entra più nella prova`)

/* ---------------- bloccare, e cambiare un nick brutto ---------------- */
/** Bloccato: non gioca più online, coi bot sì. Sta nei due database, perché non si leggono tra loro. */
export async function blocca(uid: string, nome: string, si: boolean) {
  const qui = doc(getFs(), 'bloccati', uid)
  await (si ? setDoc(qui, { at: Date.now() }) : deleteDoc(qui))
  await update(r('/'), { [`bar/bloccati/${uid}`]: si ? { nome, at: Date.now() } : null, ...riga(si ? `${nome} bloccato online` : `${nome} sbloccato`) })
}
export const bloccato = async (uid: string) => !!(await leggi(`bar/bloccati/${uid}`))
/** Il nick nuovo si vede subito in classifica; il suo gioco lo prende la prossima volta che si apre (online/nick.ts). null = ci ripenso */
export async function imponiNick(uid: string, vecchio: string, nuovo: string | null) {
  const ha = await leggi(`nick/${uid}`)
  await update(r('/'), { [`bar/imposti/${uid}`]: nuovo && { nome: nuovo, at: Date.now() }, ...(nuovo && ha ? { [`nick/${uid}/at`]: 0 } : {}), ...riga(nuovo ? `Nick cambiato: ${vecchio} diventa ${nuovo}` : `Cambio di nick ritirato per ${vecchio}`) })
  if (nuovo) await updateDoc(doc(getFs(), 'users', uid), { name: nuovo })
}
export const nickImposto = async (uid: string) => (await leggi<{ nome: string }>(`bar/imposti/${uid}`))?.nome ?? null

/* ---------------- cancellare un profilo ---------------- */
/**
 * Toglie profilo, segnalazioni e ultime partite, tutto insieme o niente. Non si torna indietro. Nick e password restano in Firebase
 * (Authentication): da qui non si possono togliere. Se quel dispositivo riapre il gioco, il profilo si rifà con quello che ha salvato lì.
 */
export async function cancellaProfilo(uid: string, nome: string) {
  const fs = getFs(), via = writeBatch(fs)
  for (const che of ['diario', 'cronologia']) via.delete(doc(fs, 'users', uid, 'privato', che))
  via.delete(doc(fs, 'users', uid))
  await via.commit()
  await segna(`Profilo cancellato: ${nome} (${uid.slice(0, 6)})`)
}

/* ---------------- copia dei dati ---------------- */
/** Tutto quello che il bancone può leggere, per un file da tenere al sicuro. Le password non ci sono: le ha solo Google. */
export async function copia() {
  const raccolta = async (nome: string) => Object.fromEntries((await getDocs(collection(getFs(), nome))).docs.map((d) => [d.id, d.data()]))
  const [users, events, medaglie, ...rami] = await Promise.all([raccolta('users'), raccolta('events'), raccolta('registro'), ...['bar/stato', 'bar/testi', 'bar/invitati', 'bar/bloccati', 'bar/imposti', 'nomi', 'nick', 'capi', 'conti', 'banco'].map((x) => leggi(x))])
  const [stato, testi, invitati, bloccati, imposti, nomi, nick, capi, conti, banco] = rami
  return { fatta: new Date().toISOString(), firestore: { users, events, registro: medaglie }, database: { bar: { stato, testi, invitati, bloccati, imposti }, nomi, nick, capi, conti, banco } }
}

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
  await update(r('/'), Object.fromEntries([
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
export const giocatori = () => tuttiProfili()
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
