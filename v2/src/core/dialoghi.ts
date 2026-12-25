import { CONTO, DIALOGHI } from '../tema'
import type { Chi, Dialogo } from '../tema/tipi'
import { hashString } from './rng'

/**
 * I bot si parlano tra loro, come al bar. Mai consigli e mai indizi sulle carte che hanno in mano.
 * Tutto dipende da seme e numero della mossa: online le sentono uguali tutti.
 */


/** ogni quante mosse può partire una chiacchierata */
const OGNI = 18
/** la chiacchierata che comincia dopo questa mossa, o niente. `chi` ha un posto vuoto per le persone e per chi non si deve scoprire. */
export function dialogoAt(chi: (Chi | null)[], seed: number, at: number): { posti: [number, number]; d: Dialogo } | null {
  const giro = Math.floor(at / OGNI)
  if (giro > 3 || at % OGNI !== 5 + (hashString(`quando-${seed}-${giro}`) % 10) || hashString(`parlano-${seed}-${giro}`) % 10 > 6) return null
  const buoni: { posti: [number, number]; d: Dialogo }[] = []
  for (const d of DIALOGHI)
    chi.forEach((a, i) => chi.forEach((b, j) => i !== j && a === d.tra[0] && b === d.tra[1] && buoni.push({ posti: [i, j], d })))
  // si parte da un punto a caso e si va avanti: nella stessa partita non si ripetono
  return buoni.length > giro ? buoni[(hashString(`quale-${seed}`) + giro) % buoni.length] : null
}

/* ---------------- il conto in sospeso ---------------- */
/** [vinte da te, vinte da lui] */
export function fraseConto(chi: Chi, [tu, lui]: [number, number], seed: number): string {
  const l = CONTO[chi][lui > tu ? 'sopra' : lui < tu ? 'sotto' : 'pari']
  return l[hashString(`conto-${seed}`) % l.length].replace('{tu}', `${tu}`).replace('{io}', `${lui}`)
}

export { DIALOGHI }
export type { Chi, Dialogo }
