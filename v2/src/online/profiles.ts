import { BRAND } from '../tema'
import { collection, doc, getDoc, getDocs, limit, orderBy, query, runTransaction, setDoc, where, increment, type DocumentData } from 'firebase/firestore'
import type { GameId } from '../core/engine'
import type { DailyTry } from '../core/daily'
import { mergeSnapshots, type StatsSnapshot } from '../core/stats'
import { titleOf } from '../core/titles'
import { STATS_EPOCH } from '../resetEpoch'
import { myAvatarId, useSettings } from '../core/settings'
import { ensureUser, getFs, nickKey } from './firebase'

/** Progressi completi di un giocatore (tutti i suoi dispositivi), letti dal suo profilo online. */
export function profileTotals(p: Profile): StatsSnapshot | null {
  const devs = Object.values(p.progress?.devices ?? {}).filter((d) => (d as { epoch?: string }).epoch === STATS_EPOCH)
  return devs.length ? mergeSnapshots(devs) : null
}

/** il titolo accanto al nome: quello scelto, se ce l'ha, o quello del gioco in cui vince di più */
export const titoloDi = (p: Profile) => titleOf(p.won, p.progress?.settings?.titolo)

export interface Profile {
  progress?: { devices?: Record<string, StatsSnapshot>; settings?: { titolo?: GameId | null } }
  uid: string
  name: string
  avatar?: string
  elo: Record<GameId, number>
  played: Record<GameId, number>
  won: Record<GameId, number>
  h2h?: Record<string, { name: string; w: number; l: number }>
  /** account che serve solo per il bancone: non sta in classifica e non si trova */
  nascosto?: boolean
  [weekKey: `w_${string}`]: number
  [monthKey: `m_${string}`]: number
}

export const START_ELO = 1000
const zero = () => ({ briscola: 0, scopa: 0, tressette: 0, settemezzo: 0, blackjack: 0, tombola: 0, dama: 0, forza4: 0, dadi: 0, bugie: 0, rubamazzo: 0, chiamata: 0, navale: 0, memory: 0, intesa: 0 })

/** Chiave della settimana (lunedì come inizio): es. 2026W51 */
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = t.getUTCFullYear()
  const week = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)
  return `${y}W${String(week).padStart(2, '0')}`
}

/** Chiave del mese: es. 2026M12 */
export const monthKey = (d = new Date()) => `${d.getFullYear()}M${String(d.getMonth() + 1).padStart(2, '0')}`
/** la settimana appena finita */
export const lastWeekKey = (d = new Date()) => weekKey(new Date(d.getTime() - 7 * 86400000))

export async function getProfile(uid: string): Promise<Profile | null> {
  const s = await getDoc(doc(getFs(), 'users', uid))
  return s.exists() ? normalize(uid, s.data()) : null
}

function normalize(uid: string, d: DocumentData): Profile {
  return { ...d, uid, name: d.name ?? BRAND.uno, elo: { briscola: START_ELO, scopa: START_ELO, tressette: START_ELO, settemezzo: START_ELO, dama: START_ELO, forza4: START_ELO, dadi: START_ELO, bugie: START_ELO, rubamazzo: START_ELO, chiamata: START_ELO, navale: START_ELO, memory: START_ELO, ...d.elo }, played: { ...zero(), ...d.played }, won: { ...zero(), ...d.won } } as Profile
}

export async function saveMyProfile(patch: { name?: string; avatar?: string }) {
  const u = await ensureUser()
  await setDoc(doc(getFs(), 'users', u.uid), { ...patch, updatedAt: Date.now() }, { merge: true })
}

/** ELO: K = 32 nelle prime 20 partite, poi 20. score 1 vittoria, 0.5 pari, 0 sconfitta. */
export function eloDelta(mine: number, opp: number, score: number, played: number) {
  const k = played < 20 ? 32 : 20
  const expected = 1 / (1 + 10 ** ((opp - mine) / 400))
  return Math.round(k * (score - expected))
}

/**
 * A fine partita online ogni client aggiorna solo il proprio profilo
 * (le regole Firestore permettono di scrivere solo il proprio documento).
 */
export async function recordOnlineResult(game: GameId, opponents: { uid: string; name: string }[], score: number) {
  const u = await ensureUser()
  const me = (await getProfile(u.uid)) ?? normalize(u.uid, {})
  const opps = await Promise.all(opponents.map((o) => getProfile(o.uid)))
  const oppElo = opps.length ? opps.reduce((t, p) => t + (p?.elo[game] ?? START_ELO), 0) / opps.length : START_ELO
  const delta = eloDelta(me.elo[game], oppElo, score, me.played[game])
  const h2h: Record<string, { name: string; w: number; l: number }> = { ...(me.h2h ?? {}) }
  for (const o of opponents) {
    const cur = h2h[o.uid] ?? { name: o.name, w: 0, l: 0 }
    h2h[o.uid] = { name: o.name, w: cur.w + (score === 1 ? 1 : 0), l: cur.l + (score === 0 ? 1 : 0) }
  }
  await setDoc(
    doc(getFs(), 'users', u.uid),
    {
      name: useSettings.getState().nickname || me.name,
      avatar: myAvatarId(),
      elo: { ...me.elo, [game]: me.elo[game] + delta },
      played: { ...me.played, [game]: me.played[game] + 1 },
      won: { ...me.won, [game]: me.won[game] + (score === 1 ? 1 : 0) },
      [`w_${weekKey()}`]: increment(score === 1 ? 1 : 0),
      [`m_${monthKey()}`]: increment(score === 1 ? 1 : 0),
      h2h,
      updatedAt: Date.now(),
    },
    { merge: true },
  )
  return { delta, elo: me.elo[game] + delta }
}

export async function topByElo(game: GameId, n = 50) {
  const q = query(collection(getFs(), 'users'), orderBy(`elo.${game}`, 'desc'), limit(n))
  return (await getDocs(q)).docs.map((d) => normalize(d.id, d.data())).filter((p) => !p.nascosto)
}

export async function topThisWeek(n = 50, key = `w_${weekKey()}`) {
  const q = query(collection(getFs(), 'users'), orderBy(key, 'desc'), limit(n))
  return (await getDocs(q)).docs.map((d) => ({ ...normalize(d.id, d.data()), wins: (d.data()[key] as number) ?? 0 })).filter((p) => !p.nascosto)
}

/** i profili di chi si vuole, uno per uno: chi non c'è più si salta */
export async function profilesOf(uids: string[]) {
  return (await Promise.all([...new Set(uids)].map((u) => getProfile(u)))).filter((p) => p !== null)
}

/** Tutti i profili, anche quelli nascosti: per il bancone */
export async function tuttiProfili(n = 300) {
  const q = query(collection(getFs(), 'users'), limit(n))
  return (await getDocs(q)).docs.map((d) => normalize(d.id, d.data()))
}
/** I profili che si vedono (per la classifica generale, calcolata sul telefono: per un gruppo di amici bastano e avanzano) */
export const allProfiles = async (n = 300) => (await tuttiProfili(n)).filter((p) => !p.nascosto)

/** Chi ha questo nick, per aggiungerlo agli amici. Maiuscole e accenti non contano; prima chi ha giocato di più. */
export async function cercaNick(nick: string): Promise<Profile[]> {
  const n = nick.trim()
  const chiave = nickKey(n)
  if (!chiave) return []
  const me = (await ensureUser()).uid
  const forme = [...new Set([n, n.toLowerCase(), n.toUpperCase(), n[0].toUpperCase() + n.slice(1), n[0].toUpperCase() + n.slice(1).toLowerCase()])]
  let tutti = (await getDocs(query(collection(getFs(), 'users'), where('name', 'in', forme), limit(20)))).docs.map((d) => normalize(d.id, d.data()))
  // scritto in un altro modo: si guarda l'elenco della classifica
  if (!tutti.some((p) => p.uid !== me)) tutti = (await allProfiles()).filter((p) => nickKey(p.name) === chiave)
  return tutti.filter((p) => p.uid !== me && !p.nascosto).sort((a, b) => overall(b).played - overall(a).played).slice(0, 5)
}

/** Somme su tutti i giochi */
export function overall(p: Profile) {
  const ids = Object.keys(p.played) as GameId[]
  const played = ids.reduce((t, g) => t + (p.played[g] ?? 0), 0)
  const won = ids.reduce((t, g) => t + (p.won[g] ?? 0), 0)
  const rated = ids.filter((g) => (p.played[g] ?? 0) > 0)
  const elo = rated.length ? Math.round(rated.reduce((t, g) => t + p.elo[g], 0) / rated.length) : START_ELO
  return { played, won, elo, games: rated.length }
}

/* ---------- Sfida del giorno ---------- */
export interface DailyEntry {
  uid: string
  name: string
  avatar?: string
  score: number
  won: boolean
}

/**
 * Sfida del giorno sull'account: users/<uid>.dailyTry dice se il tentativo di oggi è già iniziato
 * (e su quale dispositivo) o finito, così da un secondo dispositivo non si rigioca con le stesse carte.
 * users/<uid>.daily è il risultato in classifica e si scrive una volta sola al giorno.
 */
export async function getDailyTry(date: string): Promise<DailyTry | null> {
  const u = await ensureUser()
  const snap = await getDoc(doc(getFs(), 'users', u.uid))
  if (!snap.exists()) return null
  const x = snap.data()
  const done = x.daily?.date === date ? { done: true, won: !!x.daily.won, score: Number(x.daily.score ?? 0) } : null
  if (done) return { date, device: x.dailyTry?.device, started: true, ...done }
  return x.dailyTry?.date === date ? { date, device: x.dailyTry.device, started: true, done: false } : null
}

/** prima mossa della sfida: il tentativo è iniziato su questo dispositivo */
export async function markDailyStarted(date: string, device: string) {
  const u = await ensureUser()
  const ref = doc(getFs(), 'users', u.uid)
  await runTransaction(getFs(), async (t) => {
    const x = (await t.get(ref)).data()
    if (x?.dailyTry?.date === date || x?.daily?.date === date) return // già iniziato (qui o altrove)
    t.set(ref, { dailyTry: { date, device, at: Date.now() } }, { merge: true })
  })
}

/** risultato della sfida di oggi: se l'account ne ha già uno per oggi non si sovrascrive (false) */
export async function saveDaily(date: string, game: GameId, score: number, won: boolean): Promise<boolean> {
  const u = await ensureUser()
  const se = useSettings.getState()
  const ref = doc(getFs(), 'users', u.uid)
  return runTransaction(getFs(), async (t) => {
    const x = (await t.get(ref)).data()
    if (x?.daily?.date === date) return false
    t.set(ref, { name: se.nickname || BRAND.uno, avatar: myAvatarId(), daily: { date, game, score, won, at: Date.now() } }, { merge: true })
    return true
  })
}

export async function dailyBoard(date: string): Promise<DailyEntry[]> {
  const q = query(collection(getFs(), 'users'), where('daily.date', '==', date), limit(200))
  return (await getDocs(q)).docs.map((d) => {
    const x = d.data()
    return { uid: d.id, name: x.name ?? BRAND.uno, avatar: x.avatar, score: Number(x.daily?.score ?? 0), won: !!x.daily?.won }
  })
}
