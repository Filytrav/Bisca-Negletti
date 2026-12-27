/** Il canale della crew su Discord: risultati e foto. Ci scrive il server (functions/api), e solo per chi ha la tessera. */
import { chiama, dimenticaDiscord, useDiscord } from './accesso'

export interface Risultato {
  tipo: 'partita' | 'serata' | 'torneo'
  titolo: string
  giocatori: { nome: string; punti?: number; vince?: boolean }[]
  /** uguale per la stessa partita: così non si scrive due volte */
  chiave: string
}

const tessera = () => useDiscord.getState().chi?.tessera
/** la tessera è scaduta: si toglie, e il gioco richiede l'accesso */
const controlla = (r: Response) => {
  if (r.status === 401) dimenticaDiscord()
  return r.ok
}

export async function scriviRisultato(r: Risultato) {
  const t = tessera()
  if (!t) return false
  return controlla(await chiama('risultato', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...r, tessera: t }) }))
}

export async function mandaFoto(foto: Blob, frase: string) {
  const t = tessera()
  if (!t) throw new Error('Prima entra con Discord dal Profilo')
  const r = await chiama(`momento?${new URLSearchParams({ frase })}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', Authorization: `Bearer ${t}` }, body: foto })
  if (controlla(r)) return
  throw new Error(r.status === 429 ? 'Piano: aspetta qualche secondo prima della prossima foto' : r.status === 401 ? 'L’accesso con Discord è scaduto: rifallo dal Profilo' : 'Discord non ha preso la foto, riprova')
}
