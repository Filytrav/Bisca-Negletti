import { useState } from 'react'
import { BRAND } from '../tema'
import { Button } from '../ui/Button'
import { CodiceNuovo, FormAccount } from '../ui/FormAccount'
import { Modal } from '../ui/Modal'

/** Prima schermata: crea l'account (nick + password), entra, o gioca solo col nick, senza passare dal profilo. */
export function WelcomeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [codice, setCodice] = useState<string | null>(null)
  return (
    <Modal open={open} onClose={onClose} title={codice ? 'Salva il codice' : `Benvenuto, ${BRAND.uno}`} footer={codice ? undefined : <Button variant="ghost" onClick={onClose}>Più tardi</Button>}>
      {codice ? <CodiceNuovo codice={codice} onSalvato={onClose} /> : <FormAccount ospite onFatto={(c) => (c ? setCodice(c) : onClose())} />}
    </Modal>
  )
}
