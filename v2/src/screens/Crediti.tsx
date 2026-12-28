import { useState } from 'react'
import { creditiDi, useTesti, valoriDi } from '../core/testi'
import { BRAND } from '../tema'
import { Button } from '../ui/Button'
import { Panel, Screen } from '../ui/Screen'
import { Manca, Testo, usePrendiTesti } from '../ui/Testo'

/** testo di una licenza, scaricato solo se lo si apre: si legge qui, perché nell'app per Windows un file non si apre fuori */
function Licenza({ file, children }: { file: string; children: React.ReactNode }) {
  const [testo, setTesto] = useState<string | null>(null)
  const [aperta, setAperta] = useState(false)
  const apri = async () => {
    setAperta(!aperta)
    if (testo || aperta) return
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}${file}`)
      if (!r.ok) throw new Error()
      setTesto(await r.text())
    } catch {
      setAperta(false)
    }
  }
  return (
    <div className="mt-3">
      <Button size="sm" variant="ghost" aria-expanded={aperta} onClick={apri}>{aperta ? 'Chiudi' : children}</Button>
      {aperta && <pre tabIndex={0} className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-fondo-950/70 p-3 text-xs leading-relaxed text-muted">{testo ?? 'Un attimo…'}</pre>}
    </div>
  )
}

export default function Crediti() {
  usePrendiTesti('crediti')
  const { autore, contatto, blocchi, grazie, coda } = creditiDi(useTesti((t) => t.crediti)), valori = valoriDi({ autore, contatto })
  return (
    <Screen title="Crediti" back="/impostazioni">
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
        <Panel className="text-center md:col-span-2">
          <img src={`${import.meta.env.BASE_URL}${BRAND.logo}`} alt="" className="mx-auto h-24 w-24 rounded-2xl" />
          <h2 className="mt-3 font-display text-2xl insegna">{BRAND.siteName}</h2>
          <p className="mt-2 text-sm text-muted">Un gioco di</p>
          <p className="font-display text-xl">{autore || <Manca cosa="nome e cognome" />}</p>
          {contatto && <a href={`mailto:${contatto}`} className="mt-1 inline-block whitespace-nowrap text-[clamp(0.6rem,3.3vw,0.875rem)] text-mio underline">{contatto}</a>}
        </Panel>

        {(grazie.length > 0 || coda) && (
          <Panel className="text-center md:col-span-2">
            <h2 className="mb-2 font-display text-xl">Grazie a</h2>
            {grazie.length > 0 && (
              <ul className="mb-3 flex flex-wrap justify-center gap-x-8 gap-y-3">
                {grazie.map((g) => (
                  <li key={g.nome} className="min-w-0 break-words">
                    <p className="font-display text-lg text-oro">{g.nome}</p>
                    {g.per && <p className="text-sm text-muted">{g.per}</p>}
                  </li>
                ))}
              </ul>
            )}
            {coda && <p className="text-sm">{coda}</p>}
          </Panel>
        )}

        {blocchi.map((b) => (
          <Panel key={b.id}>
            {b.titolo && <h2 className="mb-2 font-display text-xl">{b.titolo}</h2>}
            <Testo valori={valori}>{b.testo}</Testo>
            {b.licenza && <Licenza file={b.licenza[0]}>{b.licenza[1]}</Licenza>}
          </Panel>
        ))}
      </div>
    </Screen>
  )
}
