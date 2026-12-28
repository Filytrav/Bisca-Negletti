import { useState } from 'react'
import { benvenutoDi, useTesti } from '../core/testi'
import { Button } from '../ui/Button'
import { CodiceNuovo, FormAccount } from '../ui/FormAccount'
import { Modal } from '../ui/Modal'
import { Testo, usePrendiTesti } from '../ui/Testo'

/** Prima schermata: crea l'account (nick + password), entra, o gioca solo col nick, senza passare dal profilo. */
export function WelcomeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [codice, setCodice] = useState<string | null>(null)
  usePrendiTesti(...(open ? (['benvenuto'] as const) : []))
  const { titolo, testo } = benvenutoDi(useTesti((t) => t.benvenuto))
  return (
    <Modal open={open} onClose={onClose} title={codice ? 'Salva il codice' : titolo} footer={codice ? undefined : <Button variant="ghost" onClick={onClose}>Più tardi</Button>}>
      {codice ? <CodiceNuovo codice={codice} onSalvato={onClose} /> : <>{testo && <div className="mb-4"><Testo>{testo}</Testo></div>}<FormAccount ospite onFatto={(c) => (c ? setCodice(c) : onClose())} /></>}
    </Modal>
  )
}
