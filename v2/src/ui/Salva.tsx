import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { sfx } from '../core/fx'
import { useSettings } from '../core/settings'
import { Button } from './Button'
import { StickyBar, StickySpacer } from './Screen'

type Chiave = Exclude<keyof ReturnType<typeof useSettings.getState>, 'set' | 'at' | 'updatedAt'>

/**
 * Il tasto Salva di Armadio e Impostazioni. Le scelte si vedono subito e non si perdono nemmeno uscendo senza toccarlo:
 * il tasto dà la conferma, e Annulla rimette tutto com'era.
 */
export function useSalva(chiavi: readonly Chiave[]) {
  const s = useSettings()
  const foto = () => Object.fromEntries(chiavi.map((k) => [k, useSettings.getState()[k]]))
  const [prima, setPrima] = useState(foto)
  const [fatto, setFatto] = useState(false)
  const cambiato = chiavi.some((k) => s[k] !== prima[k])
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  return {
    cambiato,
    fatto,
    salva: () => {
      sfx('chips')
      setPrima(foto())
      setFatto(true)
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setFatto(false), 1800)
    },
    annulla: () => {
      sfx('tap')
      s.set(prima)
    },
  }
}

export function BarraSalva({ cambiato, fatto, salva, annulla }: ReturnType<typeof useSalva>) {
  if (!cambiato && !fatto) return null
  return (
    <>
      <StickySpacer />
      <StickyBar summary={<p role="status" className="flex items-center gap-2 text-sm font-semibold text-text">{cambiato ? 'Hai cambiato qualcosa' : <><Check size={18} className="text-mio" /> Salvato</>}</p>}>
        {cambiato && <div className="flex gap-2"><Button variant="outline" onClick={annulla}>Annulla</Button><Button onClick={salva}>Salva</Button></div>}
      </StickyBar>
    </>
  )
}
