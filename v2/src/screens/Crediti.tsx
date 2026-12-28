import { useState } from 'react'
import { AUTORE, BRAND, CONTATTO, GRAZIE } from '../tema'
import { Button } from '../ui/Button'
import { Panel, Screen } from '../ui/Screen'
import { Manca } from './Privacy'

const FONT = [['Lilita One', 'Juan Montoreano'], ['Russo One', 'Jovanny Lemonad'], ['Rubik', 'Hubert & Fischer e altri'], ['Gochi Hand', 'Huerta Tipográfica']]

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
  return (
    <Screen title="Crediti" back="/impostazioni">
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
        <Panel className="text-center md:col-span-2">
          <img src={`${import.meta.env.BASE_URL}${BRAND.logo}`} alt="" className="mx-auto h-24 w-24 rounded-2xl" />
          <h2 className="mt-3 font-display text-2xl insegna">{BRAND.siteName}</h2>
          <p className="mt-2 text-sm text-muted">Un gioco di</p>
          <p className="font-display text-xl">{AUTORE || <Manca cosa="nome e cognome" />}</p>
          {CONTATTO && <a href={`mailto:${CONTATTO}`} className="mt-1 inline-block break-all text-sm text-mio underline">{CONTATTO}</a>}
        </Panel>

        <Panel className="text-center md:col-span-2">
          <h2 className="mb-2 font-display text-xl">Grazie a</h2>
          {GRAZIE.length > 0 && (
            <ul className="mb-3 flex flex-wrap justify-center gap-x-8 gap-y-3">
              {GRAZIE.map((g) => (
                <li key={g.nome} className="min-w-0 break-words">
                  <p className="font-display text-lg text-oro">{g.nome}</p>
                  {g.per && <p className="text-sm text-muted">{g.per}</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm">{GRAZIE.length ? 'E a tutti i' : 'Tutti i'} {BRAND.gruppo}, che lo provano, lo rompono e tornano al tavolo.</p>
        </Panel>

        <Panel>
          <h2 className="mb-2 font-display text-xl">Disegni e codice</h2>
          <p className="text-sm">Personaggi, carte e copertine sono immagini generate con l’IA (Gemini di Google) e poi ritoccate. Il codice è scritto con Claude di Anthropic, e la sala è costruita con Blender.</p>
          <p className="mt-2 text-sm text-muted">I personaggi sono inventati: se somigliano a qualcuno, offre lui.</p>
        </Panel>

        <Panel>
          <h2 className="mb-2 font-display text-xl">Suoni e musica</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Carte, fiches e nocche sul tavolo: doc_dos, dal gioco PokerTH</li>
            <li>Strumenti musicali: FluidR3 GM, di Frank Wen e Toby Smithe</li>
            <li>Brusio del bar: Joseph Sardin, BigSoundBank (CC0)</li>
            <li>Alcuni effetti: SFX Kit di Wyzowl (CC0)</li>
          </ul>
          <Licenza file="crediti-audio.txt">Licenze dei suoni</Licenza>
        </Panel>

        <Panel>
          <h2 className="mb-2 font-display text-xl">Caratteri</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {FONT.map(([nome, chi]) => <li key={nome}>{nome}, di {chi}</li>)}
          </ul>
          <Licenza file="licenza-caratteri.txt">Licenza dei caratteri (OFL)</Licenza>
        </Panel>

        <Panel>
          <h2 className="mb-2 font-display text-xl">Programmi liberi</h2>
          <p className="text-sm">Il gioco sta in piedi grazie a React, Three.js, React Three Fiber, Motion, Zustand, Firebase, Lucide e altri progetti aperti.</p>
          <Licenza file="licenze.md">Tutte le licenze</Licenza>
        </Panel>
      </div>
    </Screen>
  )
}
