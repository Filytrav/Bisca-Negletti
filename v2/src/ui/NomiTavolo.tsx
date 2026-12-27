import { useState } from 'react'

/** Chi siede al tavolo quando ci si passa il telefono: i nomi restano per la prossima volta, uguali in tutti i giochi. */
const KEY = 'bisca-negletti:nomi-tavolo'
function leggi(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : '')) : []
  } catch {
    return []
  }
}
/** posto 0 = chi tiene il telefono, che ha già il suo nick */
export const nomeAlTavolo = (i: number) => leggi()[i - 1]?.trim() || `Giocatore ${i + 1}`

export function NomiTavolo({ n }: { /** quanti siete in tutto */ n: number }) {
  const [nomi, setNomi] = useState(leggi)
  const scrivi = (i: number, v: string) => {
    const x = Array.from({ length: Math.max(nomi.length, i + 1) }, (_, k) => (k === i ? v : (nomi[k] ?? '')))
    setNomi(x)
    try {
      localStorage.setItem(KEY, JSON.stringify(x))
    } catch {
      /* pazienza */
    }
  }
  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
      {Array.from({ length: n - 1 }, (_, i) => (
        <input
          key={i}
          value={nomi[i] ?? ''}
          onChange={(e) => scrivi(i, e.target.value)}
          maxLength={14}
          aria-label={`Nome del giocatore ${i + 2}`}
          placeholder={`Giocatore ${i + 2}`}
          className="h-11 w-full min-w-0 rounded-xl border border-filo/50 bg-fondo-950/70 px-3 text-base text-text placeholder:text-muted/60 focus:border-mio focus:outline-none"
        />
      ))}
    </div>
  )
}
