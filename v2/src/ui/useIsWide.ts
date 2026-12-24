import { useSyncExternalStore } from 'react'

/** come il "lg" di Tailwind: da qui in su c'è posto per la colonna a destra */
const QUERY = '(min-width: 1024px)'
const media = () => (typeof window !== 'undefined' ? window.matchMedia?.(QUERY) : undefined)

/** true da PC, false da telefono e tablet; segue la finestra se cambia misura */
export const useIsWide = () =>
  useSyncExternalStore(
    (cb) => {
      const m = media()
      m?.addEventListener('change', cb)
      return () => m?.removeEventListener('change', cb)
    },
    () => media()?.matches ?? false,
    () => false,
  )
