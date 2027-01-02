import { Share2 } from 'lucide-react'
import { useState } from 'react'
import { BRAND, GAME_NAMES } from '../core/brand'
import { confronta, daCodice, inCodice, preparaSfida, punti, type Esito, type Sfida } from '../core/batti'
import { linkA, mandaLink } from '../core/link'
import type { Replay } from '../core/replays'
import { useSettings } from '../core/settings'
import { Button } from '../ui/Button'
import type { Seat } from './useMatch'

/** il link della mano appena giocata, pronto da mandare */
export function sfidaAmico(r: Replay, seats: Seat[], esito: Esito) {
  const s = preparaSfida(useSettings.getState().nickname || 'Un amico', r.game, r.seed, r.opts, seats, esito)
  return mandaLink(`Batti la mia mano a ${GAME_NAMES[s.game].classic}: ho fatto ${punti(esito)}. Stesse carte, una prova sola.`, linkA(`batti/${inCodice(s)}`))
}

/** la sfida che si sta giocando: il link la porta qui, e a fine partita serve per il confronto */
const APERTA = 'bisca-negletti:batti-aperta'
export const segnaAperta = (k: string, codice: string) => {
  try {
    localStorage.setItem(APERTA, JSON.stringify([k, codice]))
  } catch { /* spazio pieno: a fine partita manca solo il confronto */ }
}
function aperta(k: string): { codice: string; s: Sfida } | null {
  try {
    const [di, codice] = JSON.parse(localStorage.getItem(APERTA) ?? '[]') as string[]
    const s = di === k ? daCodice(codice) : null
    return s && { codice, s }
  } catch {
    return null
  }
}

export const verdetto = (c: number, nome: string) => (c > 0 ? `Hai fatto meglio di ${nome}!` : c < 0 ? `${nome} ha fatto meglio` : `Pari con ${nome}`)

/** le due prove una accanto all'altra, e il tasto per dirglielo */
export function Confronto({ s, codice, mio }: { s: Sfida; codice: string; mio: Esito }) {
  const [esito, setEsito] = useState<string | null>(null)
  const c = confronta(mio, s.esito)
  const manda = async () => {
    const t = `${c > 0 ? 'Ho battuto la tua mano' : c < 0 ? 'La tua mano non l’ho battuta' : 'Pari sulla tua mano'} a ${GAME_NAMES[s.game].classic}: io ${punti(mio)}, tu ${punti(s.esito)}.`
    setEsito((await mandaLink(t, linkA(`batti/${codice}`)).catch(() => null)) === 'copiato' ? 'Messaggio copiato' : null)
  }
  return (
    <div className="mt-4 rounded-2xl border border-oro/50 bg-oro/5 px-4 py-3 text-center" aria-label={`La mano di ${s.nome} ${BRAND.nelLocale}`}>
      <p className="font-display text-lg leading-tight text-oro">{verdetto(c, s.nome)}</p>
      <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <p>Tu<b className="block font-display text-2xl text-mio">{punti(mio)}</b></p>
        <p className="min-w-0 truncate">{s.nome}<b className="block font-display text-2xl text-suo">{punti(s.esito)}</b></p>
      </div>
      <Button size="sm" variant="ghost" className="mt-2" icon={<Share2 size={14} />} onClick={() => void manda()}>{esito ?? `Scrivilo a ${s.nome}`}</Button>
    </div>
  )
}
export function ConfrontoAmico({ k, mio }: { k: string; mio: Esito }) {
  const [a] = useState(() => aperta(k))
  return a && <Confronto {...a} mio={mio} />
}
