import { create } from 'zustand'

/** App per Windows: la versione nuova già scaricata, che aspetta il riavvio (desktop/aggiorna.cjs). null = niente di nuovo, o siamo sul sito. */
export const useVersioneApp = create<{ pronta: string | null }>(() => ({ pronta: null }))

const app = typeof window === 'undefined' ? undefined : window.bisca
export const nellApp = !!app
app?.aggiornamento?.((pronta) => useVersioneApp.setState({ pronta }))
export const riavviaApp = () => app?.riavvia?.()
