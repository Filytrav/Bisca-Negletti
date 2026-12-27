import { increment, onValue, ref, update } from 'firebase/database'
import { leggiStato, useBar } from '../core/bar'
import { todayKey } from '../core/daily'
import type { GameId } from '../core/engine'
import { ensureUser, getRtdb } from './firebase'

/** Ascolta avviso, chiusura e date degli eventi. Con le regole vecchie la lettura è rifiutata: resta tutto come sempre. */
export const ascoltaBar = () => onValue(ref(getRtdb(), 'bar/stato'), (s) => useBar.setState(leggiStato(s.val())), () => {})

/**
 * Conta una partita finita per i numeri del bancone: solo giorno, gioco e se era online. Non dice chi ha giocato.
 * Senza rete, o con le regole vecchie, non si conta e basta.
 */
export async function contaPartita(game: GameId, come: 'online' | 'qui') {
  await ensureUser()
  await update(ref(getRtdb(), `conti/${todayKey()}/${game}`), { [come]: increment(1) })
}
