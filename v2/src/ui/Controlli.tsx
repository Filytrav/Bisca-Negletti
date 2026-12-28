import clsx from 'clsx'

/** Comandi delle impostazioni: scelta fra pochi valori, interruttore, volume. Usati anche nel menu di pausa. */
export function Seg<T extends string | number>({ options, value, onChange, pieno }: { options: [T, string][]; value: T; onChange: (v: T) => void; /** largo quanto il riquadro, coi valori tutti uguali */ pieno?: boolean }) {
  return (
    <div className={clsx('max-w-full rounded-xl border border-filo/40 bg-fondo-950/60 p-1', pieno ? 'flex' : 'inline-flex flex-wrap')}>
      {options.map(([v, label]) => (
        <button key={String(v)} onClick={() => onChange(v)} aria-pressed={value === v} className={clsx('rounded-lg text-sm font-semibold transition max-[359px]:px-2', pieno ? 'min-h-10 flex-1 px-2' : 'px-4 py-1.5', value === v ? 'tasto' : 'text-muted hover:text-text')}>
          {label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ label, nome, checked, onChange }: { label: React.ReactNode; /** come si legge ad alta voce, se l'etichetta non è solo testo */ nome?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span>{label}</span>
      <button type="button" role="switch" aria-checked={checked} aria-label={nome ?? String(label)} onClick={() => onChange(!checked)} className={clsx('presa relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-mio shadow-[inset_0_1px_3px_rgb(0_0_0/0.35)]' : 'bg-fondo-700 ring-1 ring-muted/40')}>
        <span className={clsx('absolute top-1 h-5 w-5 rounded-full bg-white transition-all', checked ? 'left-6' : 'left-1')} />
      </button>
    </div>
  )
}

export function Volume({ label, value, onChange, onEnd }: { label: string; value: number; onChange: (v: number) => void; /** cursore lasciato: es. un suono di prova */ onEnd?: () => void }) {
  return (
    <label className="flex min-h-8 items-center gap-3">
      <span className="w-28 shrink-0">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerUp={onEnd}
        onKeyUp={onEnd}
        className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-fondo-700 accent-[var(--color-filo)]"
        aria-label={label}
      />
      <span className="tabular w-9 text-right">{Math.round(value * 100)}</span>
    </label>
  )
}
