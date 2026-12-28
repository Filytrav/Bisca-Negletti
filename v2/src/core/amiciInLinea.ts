import { useEffect, useState } from 'react'
import { firebaseEnabled } from '../online/config'
import { useSettings } from './settings'

/** Quanti amici hanno l'app aperta, per il pallino nel menu. Si chiede con calma: il menu deve aprirsi subito. */
export function useAmiciInLinea() {
  const chiave = useSettings((s) => s.friends.map((f) => f.uid).join())
  const [quanti, setQuanti] = useState(0)
  useEffect(() => {
    setQuanti(0)
    if (!firebaseEnabled || !chiave) return
    let via = () => {}
    let finito = false
    const t = setTimeout(async () => {
      try {
        const [{ ensureUser }, { subscribeOnline }] = await Promise.all([import('../online/firebase'), import('../online/friends')])
        await ensureUser()
        if (!finito) via = subscribeOnline(chiave.split(','), (on) => setQuanti(Object.keys(on).length))
      } catch {
        /* senza rete il pallino non c'è */
      }
    }, 2500)
    return () => {
      finito = true
      clearTimeout(t)
      via()
    }
  }, [chiave])
  return quanti
}
