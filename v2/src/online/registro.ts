import { endAt, get, limitToLast, orderByChild, push, query, ref, serverTimestamp, update } from 'firebase/database'
import { getFbAuth, getRtdb } from './firebase'

/**
 * Il registro delle modifiche fatte dal bancone (`banco/modifiche`): chi, quando, cosa, com'era e com'è.
 * Le regole lasciano solo aggiungere righe, a nome proprio. Da qui passa ogni cambio di `bar/` (online/bancone.ts).
 */
export const r = (dove: string) => ref(getRtdb(), dove)
export const leggi = async <T,>(dove: string) => (await get(r(dove))).val() as T | null

const MODIFICHE = 'banco/modifiche'
/** dopo tre mesi una riga si può buttare (lo permettono le regole, non prima) */
const VECCHIA = 90 * 86_400_000
export interface Modifica {
  id: string
  chi: string
  nome: string
  at: number
  /** cosa è cambiato, da leggere */
  cosa: string
  /** dove nel database; manca per le cose che non si annullano */
  dove?: string
  /** com'era e com'è, scritti in JSON */
  prima?: string
  dopo?: string
}
/** lo stesso valore scritto sempre uguale, come torna dal database: chiavi in ordine, niente vuoti */
export function stabile(v: unknown): string {
  const pulito = (x: unknown): unknown => {
    if (!x || typeof x !== 'object') return x ?? null
    const l = Object.entries(x).map(([k, y]) => [k, pulito(y)] as const).filter(([, y]) => y !== null).sort(([a], [b]) => (a < b ? -1 : 1))
    return l.length ? Object.fromEntries(l) : null
  }
  return JSON.stringify(pulito(v))
}
export const riga = (cosa: string, altro: Partial<Modifica> = {}) => {
  const u = getFbAuth().currentUser
  return { [`${MODIFICHE}/${push(r(MODIFICHE)).key}`]: { chi: u?.uid ?? '', nome: (u?.displayName || 'Bancone').slice(0, 40), at: serverTimestamp(), cosa: cosa.slice(0, 200), ...altro } }
}
/** Cambia un pezzo del database e lo scrive nel registro, insieme: o tutte e due le cose o nessuna. `valore` null = si toglie. */
export async function scrivi(dove: string, valore: unknown, cosa: string) {
  const prima = stabile(await leggi(dove)), dopo = stabile(valore)
  if (prima !== dopo) await update(r('/'), { [dove]: valore, ...riga(cosa, { dove, prima, dopo }) })
}
/** Solo la riga, per quello che non si può annullare da qui (chiavi, blocchi…). Se non passa pazienza: la cosa è già fatta. */
export const segna = (cosa: string) => update(r('/'), riga(cosa)).catch(console.error)
export async function modifiche(quante = 50): Promise<Modifica[]> {
  const v = (await get(query(r(MODIFICHE), limitToLast(quante)))).val() as Record<string, Omit<Modifica, 'id'>> | null
  return Object.entries(v ?? {}).map(([id, x]) => ({ ...x, id })).sort((a, b) => b.at - a.at)
}
/** butta le righe più vecchie di tre mesi */
export async function pulisciModifiche(ora = Date.now()) {
  const v = (await get(query(r(MODIFICHE), orderByChild('at'), endAt(ora - VECCHIA)))).val() as Record<string, unknown> | null
  if (v) await update(r(MODIFICHE), Object.fromEntries(Object.keys(v).map((id) => [id, null])))
}
/** Rimette com'era prima, se nel frattempo non è cambiato ancora. */
export async function annulla(m: Modifica) {
  if (!m.dove || m.prima === undefined) return
  if (stabile(await leggi(m.dove)) !== m.dopo) throw new Error('CAMBIATA')
  await scrivi(m.dove, JSON.parse(m.prima), `Annullato: ${m.cosa}`)
}
