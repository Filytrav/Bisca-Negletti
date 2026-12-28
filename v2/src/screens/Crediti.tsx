import { useMemo, useState } from 'react'
import { conMomenti } from '../play/pausa'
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

/** chi ha dato una mano: manifesti come quelli dei ricercati, ma per dire grazie */
function MuroGrazie({ grazie, ricompensa, nata, coda }: Pick<ReturnType<typeof creditiDi>, 'grazie' | 'ricompensa' | 'nata' | 'coda'>) {
  const viva = useMemo(conMomenti, [])
  return (
    <section className="muro mt-5 md:col-span-2" data-viva={viva || undefined} aria-labelledby="grazie">
      <h2 id="grazie" className="muro-targa">Grazie a</h2>
      {grazie.length > 0 && (
        <ul className="muro-ricercati">
          {grazie.map((g, i) => (
            <li key={g.nome} className="ricercato ringraziato" style={{ '--g': `${[-2, 1.6, -1.2][i % 3]}deg`, '--i': i } as React.CSSProperties}>
              <b aria-hidden>Ringraziato</b>
              <u>{g.ritratto
                ? <img src={`${import.meta.env.BASE_URL}v2/busti/${g.ritratto}.webp`} alt="" />
                : <img src={`${import.meta.env.BASE_URL}${BRAND.logo}`} alt="" className="ringraziato-logo" />}</u>
              <strong>{g.nome}</strong>
              {g.per && <i>{g.per}</i>}
              <em>Ricompensa: {ricompensa}</em>
            </li>
          ))}
        </ul>
      )}
      {coda && <p className="muro-presi muro-lettera">{coda}</p>}
      {nata && <p className="muro-presi muro-lettera mt-4">{nata}</p>}
    </section>
  )
}

export default function Crediti() {
  usePrendiTesti('crediti')
  const { autore, contatto, blocchi, ...muro } = creditiDi(useTesti((t) => t.crediti)), valori = valoriDi({ autore, contatto })
  return (
    <Screen title="Crediti" back="/impostazioni">
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
        <Panel className="text-center md:col-span-2">
          <img src={`${import.meta.env.BASE_URL}${BRAND.logo}`} alt="" className="mx-auto h-24 w-24 rounded-2xl" />
          <h2 className="mt-3 font-display text-2xl insegna">{BRAND.siteName}</h2>
          <p className="mt-2 text-sm text-muted">Un gioco di</p>
          <p className="font-display text-xl">{autore || <Manca cosa="nome e cognome" />}</p>
          {contatto && <a href={`mailto:${contatto}`} className="mt-1 inline-block break-all text-sm text-mio underline">{contatto}</a>}
        </Panel>

        <MuroGrazie {...muro} />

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
