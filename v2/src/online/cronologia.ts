import { doc, getDoc, setDoc } from 'firebase/firestore'
import { type HistoryEntry, useStats } from '../core/stats'
import { STATS_EPOCH } from '../resetEpoch'
import { getFs } from './firebase'

/** quante partite si tengono, come sul dispositivo */
const QUANTE = 60

/** le partite di due elenchi, dalla più nuova, senza doppioni */
export function unisci(a: HistoryEntry[], b: HistoryEntry[]) {
  const viste = new Map([...a, ...b].map((h) => [`${h.t}:${h.g}`, h]))
  return [...viste.values()].sort((x, y) => y.t - x.t).slice(0, QUANTE)
}

const uguali = (a: HistoryEntry[], b: HistoryEntry[]) => a.length === b.length && a.every((h, i) => h.t === b[i].t && h.g === b[i].g)

/**
 * Le ultime partite seguono l'account: stanno in users/<uid>/privato/cronologia, che legge solo il proprietario.
 * Così restano anche dopo "Esci" e si ritrovano sugli altri dispositivi.
 */
export async function salvaCronologia(uid: string) {
  const posto = doc(getFs(), 'users', uid, 'privato', 'cronologia')
  const d = (await getDoc(posto)).data()
  let online: HistoryEntry[] = []
  try {
    if (d?.epoch === STATS_EPOCH) online = JSON.parse(d.v)
  } catch {
    /* rovinata: si riscrive con quella del dispositivo */
  }
  const qui = useStats.getState().history ?? []
  const tutte = unisci(qui, online)
  if (!uguali(tutte, qui)) useStats.setState((s) => ({ history: unisci(s.history ?? [], tutte) }))
  if (!uguali(tutte, online)) await setDoc(posto, { epoch: STATS_EPOCH, v: JSON.stringify(tutte) })
}
