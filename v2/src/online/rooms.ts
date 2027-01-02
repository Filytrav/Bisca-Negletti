import { get, goOffline, goOnline, increment, limitToLast, onChildAdded, onDisconnect, onValue, push, query, ref, runTransaction, serverTimestamp, set, update, remove } from 'firebase/database'
import { APP_VERSION } from '../core/appVersion'
import { controllaAperto, controllaBlocco } from '../core/bar'
import { BRAND } from '../tema'
import { inDiscord } from '../discord/dove'
import type { Attimi } from './attimo'
import { avatarAlTavolo } from '../core/penitenza'
import { TEMPO_BASE } from './tempo'
import { inCalma } from './calma'
import { linkA } from '../core/link'
import type { Bet } from '../core/bets'
import { allMyPicks, botPicks, cleanPicks, picksCode } from '../core/picks'
import { RULES } from '../core/replays'
import { serverClock, serverNow } from './clock'
import type { BotLevel } from '../core/brand'
import { chiDa, compagnia, siedono, type MoodChoice } from '../core/moods'
import type { GameId } from '../core/engine'
import type { TourMatch, TourResult } from '../core/tournament'
import { lineupFor, type ListMatch, type ListResult, type RoomPlaylist } from '../core/playlist'
import { createRng, hashString, randomSeed, shuffle } from '../core/rng'
import { useSettings } from '../core/settings'
import { ensureUser, getRtdb } from './firebase'

export interface RoomSeat {
  kind: 'human' | 'bot'
  name: string
  uid?: string
  level?: BotLevel
  /** carattere del bot (facoltativo) */
  mood?: MoodChoice
  /** pescato a caso da `siedono`, mai scritto nel database */
  sorpresa?: boolean
  avatar?: string
  /** bot che tiene il posto di chi si è disconnesso: quando torna (uid e nome) l'host glielo ridà */
  was?: string
  wasName?: string
  /** era nella stanza ma non ha risposto alla rivincita: riprende il posto solo se lo chiede */
  idle?: boolean
  /** i 3 poteri scelti per ogni gioco della Sala dei poteri */
  picks?: Partial<Record<GameId, string[]>>
}

export interface Room {
  code: string
  game: GameId
  n: number
  opts?: Record<string, unknown>
  host: string
  status: 'lobby' | 'playing' | 'finished'
  seed: number
  seats: (RoomSeat | null)[]
  /** mosse serializzate in JSON, indicizzate in ordine */
  moves: { m: string; by: string; /** ora del server della mossa */ t?: number }[]
  /** ora del server di inizio partita (orologio della Dama) */
  startedAt?: number
  /** uid → versione del gioco di chi è collegato (true: pagina di prima della v70) */
  presence: Record<string, boolean | number>
  rematch?: number
  /** rivincita veloce: chi è pronto (uid → true) */
  rematchVotes?: Record<string, boolean>
  /** gioco proposto per la prossima partita (Cambia gioco): parte quando sono tutti pronti */
  next?: { game: GameId; opts: Record<string, unknown> } | null
  /** vittorie in questa stanza, per posto */
  tally?: Record<number, number>
  /** torneo uno contro uno: scaletta, partita corrente, risultati (scritti dall'host) */
  tour?: RoomTour
  /** serata: più giochi di fila nella stessa stanza, senza premi */
  playlist?: RoomPlaylist
  /** regole dei poteri della partita in corso (vedi RULES); assente = partita iniziata prima della v73 */
  rules?: number
  /** poteri di ogni posto nella partita in corso, fissati quando parte */
  picks?: string[][] | null
  /** chi ospita non vuole che la partita si guardi da fuori */
  noWatch?: boolean | null
  /** in due comincia chi vince la moneta, anche nella rivincita (stanze dalla v102): così chi entra dopo parte uguale */
  coin?: boolean
  /** stanza nell'elenco delle stanze aperte: la vedono gli amici di chi ospita, o tutti se c'è anche perTutti */
  public?: boolean
  perTutti?: boolean | null
  /** secondi per ogni mossa, scelti da chi ospita (0 = senza limite) */
  tempo?: number
  /** "Un attimo": chi ha fermato questa partita e quando (vedi attimo.ts) */
  pause?: Attimi | null
  /** stanza aperta prima di scegliere il gioco: `game` non vale ancora */
  daScegliere?: boolean | null
  /** si è tornati in stanza dopo una partita: il gioco di prima è già pronto, ma si può cambiare */
  ultimo?: { game: GameId; n: number; opts?: Record<string, unknown> } | null
  /** il posto di chi ospita si prende solo se non c'è, o a partita finita (vedi firebase/genera.mjs) */
  guardia?: boolean
  /** seme dell'ultima partita arrivata in fondo: da lì chiunque è seduto può far ripartire la stanza */
  finita?: number
  /** i risultati finiscono nel canale Discord della crew (lo decide chi ospita) */
  canale?: boolean | null
}

export interface RoomTour {
  name?: string
  prize?: { color: import('../core/stats').TrophyColor; emblem: string; emblemBg?: string }
  /** torneo nato da un evento: dove scrivere il risultato */
  event?: { id: string; match: string }
  /** partita della Coppa di Natale: ha la sua musica */
  natale?: boolean
  seq: TourMatch[]
  idx: number
  /** board = tabellone tra una partita e l'altra */
  phase: 'board' | 'match'
  results?: Record<number, TourResult>
}

export const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('')

const roomRef = (code: string, path = '') => ref(getRtdb(), `rooms/${code}${path}`)

export const LAST_ROOM = 'bisca-negletti:lastRoom'

export async function createRoom(game: GameId, n: number, name: string, opts?: Record<string, unknown>, avatar?: string, extra?: Record<string, unknown>, /** codice già deciso: se nel frattempo la stanza c'è, si torna quella */ codice?: string) {
  controllaAperto()
  avatar = avatarAlTavolo(avatar)
  const user = await ensureUser()
  // pulizia: la stanza creata l'ultima volta non serve più
  const prev = localStorage.getItem(LAST_ROOM)
  // (una partita con calma invece resta: gli altri la stanno ancora giocando)
  if (prev && !(prev in useSettings.getState().calme)) await deleteRoom(prev).catch(() => {})
  for (let attempt = 0; attempt < (codice ? 1 : 5); attempt++) {
    const code = codice ?? newCode()
    const res = await runTransaction(roomRef(code), (cur) => {
      if (cur) return // codice già usato
      const seats: Record<number, RoomSeat | null> = {}
      seats[0] = { kind: 'human', name, uid: user.uid, ...(avatar ? { avatar } : {}), picks: allMyPicks() }
      return { game, n, opts: opts ?? {}, host: user.uid, status: 'lobby', tempo: TEMPO_BASE, guardia: true, seed: randomSeed(), seats, createdAt: serverTimestamp(), ...(extra ?? {}) }
    })
    if (res.committed) {
      localStorage.setItem(LAST_ROOM, code)
      return code
    }
  }
  if (codice) return codice
  throw new Error('Impossibile creare la stanza, riprova')
}

export async function joinRoom(code: string, name: string, avatar?: string): Promise<number> {
  controllaBlocco()
  avatar = avatarAlTavolo(avatar)
  const user = await ensureUser()
  const snap = await get(roomRef(code))
  if (!snap.exists()) throw new Error('Stanza non trovata')
  const room = snap.val()
  const current: (RoomSeat | null)[] = Array.from({ length: room.n }, (_, i) => room.seats?.[i] ?? null)
  const already = current.findIndex((s) => s?.uid === user.uid)
  if (already >= 0) return already
  // ero stato sostituito da un bot: entro, e l'host mi ridà il posto appena mi vede presente
  const held = current.findIndex((s) => s?.kind === 'bot' && s.was === user.uid)
  if (held >= 0) return held
  if (room.status !== 'lobby') throw new Error('La partita è già iniziata')

  // transazione solo sui posti: le regole permettono a chiunque di sedersi finché si è in lobby
  let seat = -1
  await runTransaction(roomRef(code, '/seats'), (seatsRaw) => {
    const seats: (RoomSeat | null)[] = Array.from({ length: room.n }, (_, i) => seatsRaw?.[i] ?? null)
    const mine = seats.findIndex((s) => s?.uid === user.uid)
    if (mine >= 0) {
      seat = mine
      return seatsRaw
    }
    const free = seats.findIndex((s) => !s)
    if (free < 0) {
      seat = -1
      return // stanza piena
    }
    seat = free
    seats[free] = { kind: 'human', name, uid: user.uid, ...(avatar ? { avatar } : {}), picks: allMyPicks() }
    return Object.fromEntries(seats.map((s, i) => [i, s]).filter(([, s]) => s))
  })
  if (seat < 0) throw new Error('Stanza piena')
  return seat
}

export const setSeat = (code: string, i: number, seat: RoomSeat | null) => set(roomRef(code, `/seats/${i}`), seat)
/** poteri di chi gioca, posto per posto (null se la partita non ha i poteri) */
export function matchPicks(game: GameId, opts: Record<string, unknown> | undefined, seats: (RoomSeat | null)[], lineup = seats.map((_, i) => i)): string[][] | null {
  if (!opts?.poteri) return null
  const seed = randomSeed()
  return lineup.map((ri, i) => {
    const mine = ri >= 0 ? seats[ri]?.picks?.[game] : undefined
    return mine || seats[ri]?.kind === 'human' ? cleanPicks(game, mine) : botPicks(game, seed, i)
  })
}
/** Cambio i miei poteri: in sala d'attesa li scrivo nel mio posto, dopo ci pensa chi ospita (vedi picksCode). */
export async function savePicks(room: Room, seat: number, game: GameId, picks: string[]) {
  const user = await ensureUser()
  if (room.status === 'lobby' || room.host === user.uid) await set(roomRef(room.code, `/seats/${seat}/picks/${game}`), picks)
  else await setReady(room.code, picksCode(game, picks))
}
export async function startRoom(room: Room) {
  controllaAperto()
  // con calma si può partire anche se chi ospita non c'è: il suo posto lo prende chi preme
  if (inCalma(room) && room.host !== (await ensureUser()).uid) await claimHost(room.code)
  await update(roomRef(room.code), { status: 'playing', moves: null, pause: null, rematchVotes: null, picks: matchPicks(room.game, room.opts, room.seats), startedAt: serverTimestamp(), rules: RULES, coin: true })
}
/** "Un attimo": ferma la partita per tutti (le regole ne danno una a testa per partita) */
export async function chiediAttimo(code: string) {
  const user = await ensureUser()
  await set(roomRef(code, `/pause/${user.uid}`), { da: serverTimestamp() })
}
export async function riprendiPartita(code: string) {
  const user = await ensureUser()
  await update(roomRef(code, `/pause/${user.uid}`), { a: serverTimestamp() })
}
export const setCanale = (code: string, on: boolean) => update(roomRef(code), { canale: on })
export const setTempo = (code: string, tempo: number) => update(roomRef(code), { tempo })

/** Stanza subito: si entra, e il gioco si sceglie lì. Finché non c'è un gioco c'è posto per sei. */
export const createStanza = (name: string, avatar?: string, codice?: string) => createRoom('briscola', 6, name, {}, avatar, { daScegliere: true }, codice)
/** chi resta seduto passando a un gioco da n: prima le persone, poi i bot che c'erano già. I bot perdono il carattere, che può non valere nel gioco nuovo */
export function postiPer(seats: (RoomSeat | null)[], n: number): (RoomSeat | null)[] {
  const gente = seats.filter((s): s is RoomSeat => s?.kind === 'human')
  const bot: RoomSeat[] = []
  for (const s of seats) {
    if (s?.kind !== 'bot') continue
    const level = s.level ?? 'medio'
    // la faccia resta la sua; chi teneva il posto di una persona ne prende una libera
    const faccia = chiDa(s.avatar) ? { name: s.name.replace(' (?)', ''), avatar: s.avatar! } : compagnia(level, undefined, 1, 0, [undefined, ...seats, ...bot].map((x) => x?.avatar))[0]
    bot.push({ kind: 'bot', ...faccia, level })
  }
  const tutti = [...gente, ...bot].slice(0, n)
  return Array.from({ length: n }, (_, i) => tutti[i] ?? null)
}
/** In sala d'attesa chi ospita sceglie (o cambia) gioco, regole e numero di posti. */
export async function scegliGioco(room: Room, game: GameId, n: number, opts: Record<string, unknown>) {
  // cambia solo una regola: posti e proposte non si toccano
  if (game === room.game && n === room.n) return void (await update(roomRef(room.code), { opts, daScegliere: null, ultimo: null }))
  // coi posti veri di adesso, non con quelli che vedevo io: qualcuno può essersi seduto in questo istante
  await runTransaction(roomRef(room.code), (cur) => cur && cambiaGioco(cur, game, n, opts))
}
/** la stanza col gioco nuovo, partendo da com'è scritta nel database */
export function cambiaGioco<R extends { game: GameId; n: number; seats?: Record<number, RoomSeat> | (RoomSeat | null)[] | null; tally?: Record<number, number> | null }>(cur: R, game: GameId, n: number, opts: Record<string, unknown>) {
  const sedute = Array.from({ length: cur.n }, (_, i) => (cur.seats as (RoomSeat | null)[] | undefined)?.[i] ?? null)
  // se nel frattempo siamo in troppi, resta tutto com'è
  if (sedute.filter((s) => s?.kind === 'human').length > n) return cur
  const nuove = postiPer(sedute, n)
  return { ...cur, game, n, opts, daScegliere: null, ultimo: null, ...(game === cur.game ? {} : { rematchVotes: null }), ...(cur.tally ? { tally: contoPer(sedute, nuove, cur.tally) } : {}), seats: perPosto(nuove) }
}
const perPosto = (seats: (RoomSeat | null)[]) => Object.fromEntries(seats.flatMap((s, i) => (s ? [[i, s]] : [])))
/** le vittorie nella stanza seguono le persone quando cambiano posto */
const contoPer = (prima: (RoomSeat | null)[], dopo: (RoomSeat | null)[], tally: Record<number, number>) =>
  Object.fromEntries(dopo.flatMap((s, i) => {
    const vinte = s?.uid ? tally[prima.findIndex((x) => x?.uid === s.uid)] : 0
    return vinte ? [[i, vinte]] : []
  }))

const POSTI_STANZA = 6
/**
 * A partita finita si torna tutti nella stanza: resta seduto chi è qui, i bot si alzano e gli altri posti sono liberi, così può entrare qualcun altro.
 * Il gioco di prima resta pronto, da rifare o da cambiare.
 */
export function inStanza(cur: Room, qui: Record<string, unknown>, seed: number) {
  const sedute = Array.from({ length: cur.n }, (_, i) => (cur.seats as (RoomSeat | null)[] | undefined)?.[i] ?? null)
  const nuove = sedute.filter((s): s is RoomSeat => s?.kind === 'human' && !!s.uid && !!qui[s.uid])
  return { ...cur, status: 'lobby' as const, n: POSTI_STANZA, seed, daScegliere: true, ultimo: { game: cur.game, n: cur.n, opts: cur.opts ?? {} }, seats: perPosto(nuove), tally: contoPer(sedute, nuove, cur.tally ?? {}), moves: null, pause: null, picks: null, next: null, rematchVotes: null, startedAt: null }
}
export async function tornaInStanza(room: Room) {
  const user = await ensureUser()
  if (room.host !== user.uid) await claimHost(room.code)
  const seed = randomSeed()
  await runTransaction(roomRef(room.code), (cur) => (!cur || cur.status === 'lobby' ? cur : inStanza(cur, { ...cur.presence, [user.uid]: true }, seed)))
}
/** Si rifà il gioco di prima: se i posti sono tutti presi si parte subito, se no si aspetta chi manca (o si mettono i bot). */
export async function rifaiUltimo(room: Room, n: number) {
  const u = room.ultimo
  if (!u) return
  controllaAperto()
  const { snapshot } = await runTransaction(roomRef(room.code), (cur) => cur && cambiaGioco(cur, u.game, n, u.opts ?? {}))
  const v = snapshot.val()
  if (!v || v.daScegliere) return
  const seats = Array.from({ length: v.n }, (_, i): RoomSeat | null => v.seats?.[i] ?? null)
  if (seats.every(Boolean)) await startRoom({ ...v, code: room.code, seats, moves: [], presence: v.presence ?? {} })
}
/** Le squadre sono posti pari contro posti dispari: girando tutti tranne il primo, in quattro escono le tre coppie possibili */
export const giraPosti = <T,>([primo, ...altri]: T[]): T[] => (altri.length ? [primo, altri[altri.length - 1], ...altri.slice(0, -1)] : [primo])
/** In sala d'attesa chi ospita cambia le squadre. Coi posti veri di adesso: qualcuno può essersi seduto in questo istante. */
export async function cambiaSquadre(room: Room) {
  await runTransaction(roomRef(room.code), (cur) => {
    if (!cur || cur.status !== 'lobby') return cur
    const posti = giraPosti(Array.from({ length: cur.n }, (_, i): RoomSeat | null => cur.seats?.[i] ?? null))
    return { ...cur, seats: Object.fromEntries(posti.flatMap((s, i) => (s ? [[i, s]] : []))) }
  })
}
/** chi ospita segna che la partita è arrivata in fondo: se poi non risponde, la rivincita la può far partire un altro */
export const segnaFinita = (room: Room) => update(roomRef(room.code), { finita: room.seed })
export const finishRoom = (code: string) => update(roomRef(code), { status: 'finished' })
/** Rivincita (o il gioco nuovo, se ne è stato proposto uno). out: posti di chi non ha risposto, li tiene un bot. */
export async function rematchRoom(room: Room, out: number[] = []) {
  controllaAperto()
  const user = await ensureUser()
  // l'host non ha risposto: chi parte prende il suo posto (le regole lo permettono a chi è nella stanza)
  if (room.host !== user.uid) await claimHost(room.code)
  const seats = room.seats.map((s, i) => (out.includes(i) && s?.kind === 'human' ? benched(s, !!room.presence[s.uid ?? '']) : s))
  const game = room.next?.game ?? room.game
  const opts = room.next ? room.next.opts : room.opts
  await update(roomRef(room.code), {
    status: 'playing',
    moves: null,
    pause: null,
    game,
    opts: opts ?? null,
    next: null,
    ...Object.fromEntries(out.map((i) => [`seats/${i}`, seats[i]])),
    picks: matchPicks(game, opts, seats),
    seed: randomSeed(),
    rematchVotes: null,
    startedAt: serverTimestamp(),
    rules: RULES,
    coin: true,
  })
}
/** Il bot che tiene il posto di qualcuno. idle: la persona è qui ma non risponde. */
export const benched = (s: RoomSeat, idle = false): RoomSeat => ({
  kind: 'bot',
  name: `${s.name} (bot)`,
  level: 'medio',
  ...(s.avatar ? { avatar: s.avatar } : {}),
  ...(s.uid ? { was: s.uid, wasName: s.name } : {}),
  ...(s.picks ? { picks: s.picks } : {}),
  ...(idle ? { idle: true } : {}),
})
/** Cambia gioco: l'host lo propone, e per lui è già un sì. null = si rifà lo stesso gioco. */
export async function proposeGame(room: Room, next: { game: GameId; opts: Record<string, unknown> } | null) {
  const user = await ensureUser()
  await update(roomRef(room.code), { next, rematchVotes: { [user.uid]: true } })
}
/** in panchina: chiedo all'host di ridarmi il posto */
export const askSeatBack = (code: string) => setReady(code, 'torno')
/** rivincita veloce: dico che sono pronto (o ci ripenso) */
export async function voteRematch(code: string, on: boolean) {
  const user = await ensureUser()
  await set(roomRef(code, `/rematchVotes/${user.uid}`), on ? true : null)
}
/** l'host conta le vittorie della stanza (posti dei vincitori) */
/** "Avanti" tra una smazzata e l'altra: si usa lo stesso posto della rivincita (ognuno scrive solo il suo) */
export async function setReady(code: string, key: string) {
  const user = await ensureUser()
  await set(roomRef(code, `/rematchVotes/${user.uid}`), key)
}

export const addTally = (code: string, seats: number[]) => update(roomRef(code), Object.fromEntries(seats.map((i) => [`tally/${i}`, increment(1)])))
/** Il cappello di chi ha perso (core/penitenza.ts): lo scrive chi ospita, così lo vedono tutti */
export const saveAvatars = (code: string, avatar: Record<number, string>) => update(roomRef(code), Object.fromEntries(Object.entries(avatar).map(([i, a]) => [`seats/${i}/avatar`, a])))
/** Torneo: l'host salva il risultato della partita appena finita. */
export const saveTourResult = (code: string, idx: number, r: TourResult) => set(roomRef(code, `/tour/results/${idx}`), r)
/** Torneo: torna al tabellone (tutti lo vedono). */
export const showTourBoard = (code: string) => set(roomRef(code, '/tour/phase'), 'board')
/** Torneo: fa partire la partita numero idx della scaletta. */
export const startTourMatch = (room: Room, idx: number, m: TourMatch) =>
  update(roomRef(room.code), { game: m.game, opts: m.opts, picks: matchPicks(m.game, m.opts, room.seats), seed: randomSeed(), moves: null, pause: null, startedAt: serverTimestamp(), rules: RULES, status: 'playing', 'tour/idx': idx, 'tour/phase': 'match' })
export const leaveSeat = async (code: string, i: number) => remove(roomRef(code, `/seats/${i}`))

/** Scrive la mossa numero `index` solo se nessuno l'ha già scritta (le regole lo impongono). */
export async function pushMove(code: string, index: number, move: unknown) {
  const user = await ensureUser()
  await runTransaction(roomRef(code, `/moves/${index}`), (cur) => (cur ? undefined : { m: JSON.stringify(move), by: user.uid, t: serverTimestamp() }))
}

let oraSeguita = false
/** Tiene aggiornata la differenza tra il nostro orologio e quello del server. Un ascolto solo per tutto il gioco. */
function segueOra() {
  if (oraSeguita) return
  oraSeguita = true
  onValue(ref(getRtdb(), '.info/serverTimeOffset'), (s) => (serverClock.offset = Number(s.val()) || 0))
}

export function subscribeRoom(code: string, cb: (room: Room | null) => void) {
  segueOra()
  return onValue(roomRef(code), (snap) => {
    const v = snap.val()
    if (!v) return cb(null)
    const posti: (RoomSeat | null)[] = Array.from({ length: v.n }, (_, i) => v.seats?.[i] ?? null)
    // chi è "A sorpresa" cambia a ogni partita; in tornei e serate resta lui, se no il tabellone non si capisce
    const seats = v.tour || v.playlist ? siedono(posti, hashString(code)) : siedono(posti, v.seed, v.game)
    const movesObj = v.moves ?? {}
    const moves: Room['moves'] = []
    for (let i = 0; movesObj[i]; i++) moves.push(movesObj[i])
    cb({ ...v, code, seats, moves, presence: v.presence ?? {} })
  })
}

export async function trackPresence(code: string) {
  const user = await ensureUser()
  const r = roomRef(code, `/presence/${user.uid}`)
  // la presenza vale la versione del gioco: online due versioni diverse non giocano insieme.
  // Si rimette a ogni riconnessione: se cade la rete il server la toglie, e al rientro torna da sola
  const db = getRtdb()
  const off = onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() !== true) return
    onDisconnect(r)
      .remove()
      .then(() => set(r, APP_VERSION))
      .catch(() => {})
  })
  await set(r, APP_VERSION)
  return () => {
    off()
    remove(r).catch(() => {})
  }
}

/** collegato o no al database (cade la rete → false, torna → true) */
export function watchConnection(cb: (online: boolean) => void) {
  return onValue(ref(getRtdb(), '.info/connected'), (snap) => cb(snap.val() === true))
}

/** scollegati: si riprova subito, senza aspettare il prossimo giro di Firebase. Le mosse in attesa restano in coda. */
export function riprovaRete() {
  goOffline(getRtdb())
  goOnline(getRtdb())
}

export interface Reaction {
  uid: string
  /** nome di chi scrive senza avere un posto (sta guardando) */
  name?: string
  emoji: string
  t: number
}

export async function sendReaction(code: string, emoji: string, name?: string) {
  const user = await ensureUser()
  await push(roomRef(code, '/reactions'), { uid: user.uid, emoji, t: serverNow(), ...(name ? { name: name.slice(0, 20) } : {}) })
}

/** reazioni e messaggi: gli ultimi 30 (old = arrivati prima di entrare) e poi quelli nuovi */
export function subscribeReactions(code: string, cb: (r: Reaction, old: boolean) => void) {
  const since = serverNow() - 1000
  return onChildAdded(query(roomRef(code, '/reactions'), limitToLast(30)), (snap) => {
    const r = snap.val() as Reaction
    if (r?.emoji) cb(r, r.t < since)
  })
}

/** Cancella la stanza (le regole lo permettono solo all'host). */
export const deleteRoom = (code: string) => remove(roomRef(code))

/** Diventa host: le regole lo permettono a chi è presente nella stanza. */
export async function claimHost(code: string) {
  const user = await ensureUser()
  await set(roomRef(code, '/host'), user.uid)
}

/**
 * Host "effettivo": l'host se è collegato, altrimenti il primo giocatore umano presente.
 * È lui a muovere i bot e a sostituire chi si disconnette.
 */
/** posti tenuti da un bot per chi ora è di nuovo presente: l'host li restituisce */
export const seatsToGiveBack = (room: Pick<Room, 'seats' | 'presence'> & { rematchVotes?: Record<string, unknown> }) =>
  room.seats.flatMap((s, i) => (s?.kind === 'bot' && s.was && room.presence[s.was] && (!s.idle || room.rematchVotes?.[s.was] === 'torno') ? [i] : []))

export function effectiveHost(room: Room): string | null {
  if (room.presence[room.host]) return room.host
  const next = room.seats.find((s) => s?.kind === 'human' && s.uid && room.presence[s.uid])
  return next?.uid ?? null
}

export const linkStanza = (code: string, dove: Pick<Location, 'protocol' | 'origin' | 'pathname'>, esterno: boolean) => linkA(`stanza/${code}`, dove, esterno)
export const shareLink = (code: string) => linkStanza(code, location, inDiscord)

/* ---------------- stanze aperte ---------------- */

export interface PublicRoom {
  code: string
  game: GameId
  n: number
  players: number
  host: string
  hostName: string
  tour: boolean
  /** Sala dei poteri */
  poteri?: boolean
  /** il gioco si sceglie dentro */
  daScegliere?: boolean
  t: number
  /** partita già iniziata, da guardare (vedi publishLive) */
  live?: boolean
}

/** chi vede la stanza nell'elenco senza avere il codice */
export type ChiVede = 'nessuno' | 'amici' | 'tutti'
export const chiVede = (r: Pick<Room, 'public' | 'perTutti'>): ChiVede => (!r.public ? 'nessuno' : r.perTutti ? 'tutti' : 'amici')

/** oltre non serve: la crew è di una ventina di persone */
const MAX_AMICI = 50
/** dove scrivere la voce della stanza: nell'elenco di tutti, o nella casella di ogni amico di chi ospita (la legge solo lui) */
const posti = (code: string, vede: ChiVede) =>
  vede === 'nessuno' ? [] : vede === 'tutti' ? [`publicRooms/${code}`] : useSettings.getState().friends.slice(0, MAX_AMICI).map((f) => `stanzeAmici/${f.uid}/${code}`)

/** Mette la voce dove va e la toglie da dove non va più; sparisce da sola se chi ospita si disconnette. */
async function esponi(code: string, vede: ChiVede, voce: Record<string, unknown>) {
  const su = posti(code, vede)
  const via = [...posti(code, 'tutti'), ...posti(code, 'amici')].filter((p) => !su.includes(p))
  await Promise.all([
    ...su.map(async (p) => {
      const r = ref(getRtdb(), p)
      await set(r, voce)
      await onDisconnect(r).remove()
    }),
    ...via.map((p) => remove(ref(getRtdb(), p)).catch(() => {})),
  ])
}

export async function setChiVede(room: Room, vede: ChiVede) {
  await update(roomRef(room.code), { public: vede !== 'nessuno', perTutti: vede === 'tutti' || null })
  if (vede === 'nessuno') return unpublishRoom(room.code)
  await publishRoom({ ...room, public: true, perTutti: vede === 'tutti' })
}

/** Aggiorna la voce nell'elenco (posti occupati). */
export async function publishRoom(room: Room) {
  const user = await ensureUser()
  const hostName = room.seats.find((s) => s?.uid === user.uid)?.name ?? BRAND.uno
  const entry: Omit<PublicRoom, 'code'> = { game: room.game, n: room.n, players: room.seats.filter(Boolean).length, host: user.uid, hostName, tour: !!room.tour || !!room.playlist, poteri: !!room.opts?.poteri, ...(room.daScegliere ? { daScegliere: true } : {}), t: Date.now() }
  await esponi(room.code, chiVede(room), entry)
}

export const unpublishRoom = (code: string) => Promise.all([...posti(code, 'tutti'), ...posti(code, 'amici')].map((p) => remove(ref(getRtdb(), p)).catch(() => {})))

type Voci = Record<string, Record<string, unknown>>
/** le voci che posso vedere: quelle per tutti e quelle nella mia casella */
function ascoltaElenco(cb: (voci: Voci) => void) {
  const parti: { tutti?: Voci; amici?: Voci } = {}
  const dai = (chi: keyof typeof parti) => (v: Voci) => {
    parti[chi] = v
    if (parti.tutti && parti.amici) cb({ ...parti.amici, ...parti.tutti })
  }
  const senti = (dove: string, chi: keyof typeof parti) => onValue(ref(getRtdb(), dove), (s) => dai(chi)((s.val() ?? {}) as Voci), () => dai(chi)({}))
  let via = false
  const offs = [senti('publicRooms', 'tutti')]
  ensureUser().then((u) => via || offs.push(senti(`stanzeAmici/${u.uid}`, 'amici')), () => dai('amici')({}))
  return () => {
    via = true
    offs.forEach((o) => o())
  }
}

/** Elenco live delle stanze aperte che posso vedere (ultime 3 ore, con posti liberi). */
export function subscribePublicRooms(cb: (rooms: PublicRoom[]) => void) {
  return ascoltaElenco((voci) => {
    const now = Date.now()
    cb(
      Object.entries(voci as unknown as Record<string, Omit<PublicRoom, 'code'>>)
        .map(([code, r]) => ({ ...r, code }))
        .filter((r) => !r.live && r.players < r.n && now - r.t < 3 * 3600_000)
        .sort((a, b) => b.t - a.t),
    )
  })
}

/* ---------------- partite in corso da guardare ---------------- */

export interface LiveRoom {
  code: string
  game: GameId
  /** nomi dei giocatori */
  names: string[]
  uids: string[]
  poteri?: boolean
  /** torneo o serata: "gioco 2 di 5" */
  step?: string
  startedAt?: number
  t: number
}

/** ogni quanto chi ospita rinnova la voce, e dopo quanto una voce ferma non conta più */
export const LIVE_EVERY_MS = 60_000
const LIVE_STALE_MS = 6 * 60_000

/** L'host segna la partita tra quelle da guardare. Sta tra le stanze aperte, ma senza posti liberi: chi cerca un posto non la vede. */
export async function publishLive(room: Room) {
  const user = await ensureUser()
  const list = room.tour ?? room.playlist
  const seats = room.seats.filter((s): s is RoomSeat => !!s)
  // chi ospita non l'ha aperta a tutti: la guardano solo i suoi amici
  await esponi(room.code, room.perTutti && room.public ? 'tutti' : 'amici', {
    live: true,
    game: room.game,
    n: room.n,
    players: room.n,
    host: user.uid,
    hostName: seats.find((s) => s.uid === user.uid)?.name ?? BRAND.uno,
    tour: !!list,
    poteri: !!room.opts?.poteri,
    names: seats.map((s) => s.name),
    uids: seats.flatMap((s) => (s.uid ? [s.uid] : [])),
    ...(list ? { step: `gioco ${list.idx + 1} di ${list.seq.length}` } : {}),
    ...(room.startedAt ? { startedAt: room.startedAt } : {}),
    t: serverTimestamp(),
  })
}

/** Partite in corso, dalla più recente. */
export function subscribeLive(cb: (rooms: LiveRoom[]) => void) {
  segueOra()
  return ascoltaElenco((voci) => {
    const now = serverNow()
    cb(
      Object.entries(voci as unknown as Record<string, Omit<LiveRoom, 'code'> & { live?: boolean }>)
        .filter(([, r]) => r.live && now - r.t < LIVE_STALE_MS)
        .map(([code, r]) => ({ ...r, code, names: r.names ?? [], uids: r.uids ?? [] }))
        .sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0)),
    )
  })
}

/** Chi ospita decide se la partita si può guardare da fuori. */
export const setNoWatch = (code: string, on: boolean) => update(roomRef(code), { noWatch: on || null })

/** quante persone guardano: collegate ma senza un posto (né uno tenuto da un bot) */
export const watchersOf = (room: Pick<Room, 'seats' | 'presence'>) => Object.keys(room.presence).filter((u) => !room.seats.some((s) => s?.uid === u || s?.was === u)).length

/** Serata: l'host salva chi ha vinto la partita appena finita. */
export const saveListResult = (code: string, idx: number, r: ListResult) => set(roomRef(code, `/playlist/results/${idx}`), r)
/** Serata: l'host registra la scommessa di chi guarda. */
export const saveListBet = (code: string, idx: number, seat: number, b: Bet) => set(roomRef(code, `/playlist/bets/${idx}/${seat}`), b)
/** Serata: torna alla lista (tutti la vedono). */
export const showListBoard = (code: string) => set(roomRef(code, '/playlist/phase'), 'board')
/** Serata: fa partire il gioco numero idx. In due si alterna chi comincia. */
export function startListMatch(room: Room, idx: number, m: ListMatch) {
  const lineup = lineupFor(m.game, room.n, idx)
  return update(roomRef(room.code), { game: m.game, picks: matchPicks(m.game, m.opts, room.seats, lineup), opts: lineup.length === 2 ? { ...m.opts, first: idx % 2 } : m.opts, seed: randomSeed(), moves: null, pause: null, rematchVotes: null, startedAt: serverTimestamp(), rules: RULES, status: 'playing', 'playlist/idx': idx, 'playlist/phase': 'match', 'playlist/lineup': lineup })
}
/** Serata: si ricomincia la stessa lista da capo. */
export const restartList = (code: string, list?: RoomPlaylist) =>
  update(roomRef(code), { ...(list?.random ? { 'playlist/seq': shuffle(list.seq, createRng(randomSeed())) } : {}), 'playlist/results': null, 'playlist/bets': null, 'playlist/idx': 0, 'playlist/phase': 'board' })
