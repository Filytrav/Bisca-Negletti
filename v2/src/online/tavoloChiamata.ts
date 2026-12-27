import { get, ref } from 'firebase/database'
import { ensureUser, getRtdb } from './firebase'
import { ALPHABET, createStanza, type Room } from './rooms'

/**
 * Il tavolo della chiamata: chi apre la Bisca nello stesso canale vocale di Discord finisce nella stessa stanza,
 * senza codici. Il codice esce dall'identità della chiamata, quindi tutti lo calcolano uguale.
 */
export async function codiceDi(istanza: string, giro: number) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`bisca:${istanza}:${giro}`)))
  return Array.from(b.slice(0, 6), (x) => ALPHABET[x % ALPHABET.length]).join('')
}

/** cosa farne: sedersi (o guardare), aprirla perché non c'è, o passare al codice dopo perché lì non c'è più nessuno */
export function cheFare(r: Pick<Room, 'status' | 'presence'> | null): 'entra' | 'apri' | 'avanti' {
  if (!r) return 'apri'
  return Object.keys(r.presence ?? {}).length ? 'entra' : 'avanti'
}

const GIRI = 8
/** Il codice della stanza di questa chiamata, aperta adesso se non c'era. */
export async function siedi(istanza: string, nome: string, avatar?: string) {
  await ensureUser()
  for (let g = 0; g < GIRI; g++) {
    const code = await codiceDi(istanza, g)
    const r = (await get(ref(getRtdb(), `rooms/${code}`))).val() as Room | null
    const f = cheFare(r)
    if (f === 'entra') return code
    // un altro la può aprire nello stesso istante: allora si entra nella sua
    if (f === 'apri') return createStanza(nome, avatar, code)
  }
  return createStanza(nome, avatar)
}
