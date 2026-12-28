import { get, ref } from 'firebase/database'
import { leggiTesto, useTesti, type Quale } from '../core/testi'
import { getRtdb } from './firebase'

/** Prende dal database i testi cambiati dal bancone. Senza rete, o con le regole vecchie, restano quelli di prima. */
export async function prendiTesti(quali: Quale[]) {
  await Promise.all(quali.map(async (q) => useTesti.setState({ [q]: leggiTesto(q, (await get(ref(getRtdb(), `bar/testi/${q}`))).val()) }))).catch(() => {})
}
