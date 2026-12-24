import { Component, type ReactNode } from 'react'

/** Invece dello schermo nero: messaggio con l'errore e tasto per ricaricare. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error(error)
    ;(window as unknown as { __biscaReport?: (e: unknown) => void }).__biscaReport?.(error)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="relative z-10 flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="foglio flex max-w-lg flex-col items-center gap-4">
        <p className="font-display text-3xl neon-text">Ops, qualcosa si è rotto</p>
        <p className="max-w-sm text-sm text-muted">Ricarica la pagina. Se succede ancora, fai uno screenshot di questo messaggio e mandalo a Filippo.</p>
        <pre className="max-w-full overflow-x-auto whitespace-pre-wrap rounded-xl bg-night-900/80 p-3 text-left text-xs text-neon-pink">{String(this.state.error?.message ?? this.state.error)}</pre>
        <div className="flex gap-3">
          <button className="neon-btn rounded-xl px-5 py-2.5 font-display" onClick={() => location.reload()}>Ricarica</button>
          <button className="rounded-xl border border-white/20 px-5 py-2.5" onClick={() => (location.hash = '#/', location.reload())}>Home</button>
        </div>
        </div>
      </div>
    )
  }
}
