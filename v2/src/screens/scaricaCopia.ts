import { todayKey } from '../core/daily'
import { copia } from '../online/bancone'

/** La copia dei dati in un file sul dispositivo. Torna la frase da mostrare. */
export async function scaricaCopia() {
  const dati = await copia()
  const url = URL.createObjectURL(new Blob([JSON.stringify(dati)], { type: 'application/json' }))
  const nome = `copia-gioco-${todayKey()}.json`
  Object.assign(document.createElement('a'), { href: url, download: nome }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return `Fatta: ${Object.keys(dati.firestore.users).length} giocatori, nel file ${nome}.`
}
