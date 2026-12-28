import { useRef, useState } from 'react'
import { sfx } from '../core/fx'
import { PRIMA_BISCA } from '../core/primaBisca'
import { useVetrina } from '../core/vetrina'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

const TOCCHI = 5

/** La scritta "v2" in fondo al menu. Toccata cinque volte di fila apre la porta sul retro: la versione 1, com'era. */
export function PrimaBisca() {
  const [aperta, setAperta] = useState(false)
  const tocchi = useRef({ n: 0, t: 0 })
  const { acceso } = useVetrina()
  if (!PRIMA_BISCA || !acceso('prima')) return <>v2</>
  const tocca = () => {
    const ora = Date.now(), x = tocchi.current
    x.n = ora - x.t < 1200 ? x.n + 1 : 1
    x.t = ora
    if (x.n < TOCCHI) return
    x.n = 0
    sfx('power')
    setAperta(true)
  }
  return (
    <>
      {/* niente aspetto da tasto: è un segreto */}
      <button tabIndex={-1} onClick={tocca} className="-m-2 cursor-default p-2">v2</button>
      <Modal open={aperta} onClose={() => setAperta(false)} title="La porta sul retro" footer={<Button onClick={() => location.assign(PRIMA_BISCA!)}>Entra</Button>}>
        <p>Qui dietro c’è ancora la prima Bisca, quella al neon, con le luci accese.</p>
        <p className="mt-2 text-sm text-muted">Si gioca coi bot o passandosi il telefono. Medaglie e statistiche di là restano di là.</p>
      </Modal>
    </>
  )
}
