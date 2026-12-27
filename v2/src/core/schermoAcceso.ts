import { useEffect } from 'react'

/**
 * Lo schermo non si spegne finché si è al tavolo, anche mentre toccano gli altri.
 * Il permesso cade da solo quando si cambia pagina o app: tornando qui si richiede.
 */
export function useSchermoAcceso(si: boolean) {
  useEffect(() => {
    if (!si || !('wakeLock' in navigator)) return
    let via = false, chiedo = false
    let blocco: WakeLockSentinel | null = null
    const chiedi = async () => {
      if (via || chiedo || document.hidden || (blocco && !blocco.released)) return
      chiedo = true
      try {
        const b = await navigator.wakeLock.request('screen')
        if (via) void b.release().catch(() => {})
        else blocco = b
      } catch {
        /* batteria scarica o permesso negato: lo schermo fa come sempre */
      }
      chiedo = false
    }
    void chiedi()
    document.addEventListener('visibilitychange', chiedi)
    return () => {
      via = true
      document.removeEventListener('visibilitychange', chiedi)
      void blocco?.release().catch(() => {})
    }
  }, [si])
}
