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

/**
 * Per gli errori mostrati all'utente: se il codice da caricare non c'è più perché il sito è stato
 * aggiornato, ricarica la pagina (una volta) invece di mostrare l'errore tecnico.
 */
export function staleOrMessage(e: unknown): string {
  const msg = (e as Error)?.message ?? String(e)
  if (/dynamically imported module|Importing a module script failed|error loading dynamically/i.test(msg)) {
    if (!sessionStorage.getItem('bisca:reloaded')) {
      sessionStorage.setItem('bisca:reloaded', '1')
      location.reload()
    }
    return 'Il gioco è stato aggiornato: ricarico la pagina…'
  }
  return msg
}
