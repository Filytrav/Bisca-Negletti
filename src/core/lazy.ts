import { lazy, type ComponentType } from 'react'

/**
 * Come React.lazy, ma se il pezzo di codice non si trova più (succede dopo un aggiornamento del sito,
 * quando il telefono ha ancora in memoria la versione vecchia) ricarica la pagina una volta sola.
 */
export function lazyWithReload<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const mod = await load()
      sessionStorage.removeItem('bisca:reloaded')
      return mod
    } catch (e) {
      if (!sessionStorage.getItem('bisca:reloaded')) {
        sessionStorage.setItem('bisca:reloaded', '1')
        location.reload()
        return new Promise<never>(() => {})
      }
      throw e
    }
  })
}
