import { get, ref, remove } from 'firebase/database'
import { collection, deleteDoc, deleteField, doc, getDocs, query, updateDoc, where } from 'firebase/firestore'
import { SOLO } from './config'
import { authError, confermaIdentita, ensureUser, getFs, getRtdb } from './firebase'
import type { NegEvent } from './events'
import { togliNick } from './nick'
import { togliCodici } from './recupero'
import { buttaTutte } from './pulizia'
import { LAST_ROOM } from './rooms'
import { fermaSync } from './sync'

/** nome che resta nei tabelloni già giocati al posto di chi si è cancellato */
export const ANDATO = 'Uno di passaggio'

/** I tornei: dagli aperti si esce, in quelli già giocati resta il posto senza nome. Quelli organizzati da solo spariscono. */
async function lasciaTornei(uid: string) {
  const tornei = collection(getFs(), 'events')
  const [dentro, creati] = await Promise.all([getDocs(query(tornei, where(`participants.${uid}.at`, '>', 0))), getDocs(query(tornei, where('createdBy', '==', uid)))])
  for (const d of dentro.docs) {
    const e = d.data() as NegEvent
    const solo = e.createdBy === uid && Object.keys(e.participants).length === 1
    if (!solo) await updateDoc(d.ref, { [`participants.${uid}`]: e.status === 'open' ? deleteField() : { name: ANDATO, at: e.participants[uid].at } })
  }
  for (const d of creati.docs) {
    const altri = Object.keys((d.data() as NegEvent).participants ?? {}).some((x) => x !== uid)
    if (altri) await updateDoc(d.ref, { createdByName: ANDATO })
    else await deleteDoc(d.ref)
  }
}

/**
 * Cancella tutto: profilo, progressi, classifica, segnalazioni, codice di recupero, iscrizioni, inviti e l'account stesso,
 * poi quello che il gioco ha salvato su questo dispositivo. Non si torna indietro.
 */
export async function cancellaTutto(password: string) {
  if (SOLO) throw new Error('In questa prova l’account non si può cancellare')
  await confermaIdentita(password)
  fermaSync()
  try {
    const u = await ensureUser()
    await lasciaTornei(u.uid)
    await togliCodici(u.uid)
    for (const che of ['diario', 'cronologia']) await deleteDoc(doc(getFs(), 'users', u.uid, 'privato', che))
    await deleteDoc(doc(getFs(), 'users', u.uid))
    const db = getRtdb()
    const inviti = ((await get(ref(db, `invites/${u.uid}`))).val() ?? {}) as Record<string, unknown>
    const stanza = localStorage.getItem(LAST_ROOM)
    await Promise.all([
      remove(ref(db, `online/${u.uid}`)),
      ...Object.keys(inviti).map((id) => remove(ref(db, `invites/${u.uid}/${id}`))),
      // la mia ultima stanza: se nel frattempo la ospita un altro, resta a lui
      buttaTutte(),
      togliNick(u.uid),
      remove(ref(db, `bar/imposti/${u.uid}`)).catch(() => {}),
      ...(stanza ? [remove(ref(db, `rooms/${stanza}`)).catch(() => {})] : []),
    ])
    await u.delete()
  } catch (e) {
    // si è interrotto a metà: l'account c'è ancora, quindi i salvataggi ripartono e si può riprovare
    fermaSync(false)
    throw new Error(`${authError(e).message}. Non è finita: l’account c’è ancora, ma il codice di recupero può essere già sparito. Riprova, oppure fanne uno nuovo.`)
  }
  for (const k of Object.keys(localStorage)) if (k.startsWith('bisca-negletti:')) localStorage.removeItem(k)
}
