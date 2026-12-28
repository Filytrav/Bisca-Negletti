import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { sfx } from '../core/fx'
import { novitaDi, useTesti } from '../core/testi'
import { Panel, Screen } from '../ui/Screen'
import { usePrendiTesti } from '../ui/Testo'

/** quante se ne vedono subito, prima di "Mostra le più vecchie" */
const RECENTI = 12

/** Cosa è cambiato, versione per versione: l'ultima è aperta, le altre si aprono toccandole. */
export default function Novita() {
  usePrendiTesti('novita')
  const mie = useTesti((t) => t.novita)
  const voci = useMemo(() => novitaDi(mie), [mie])
  const [aperte, setAperte] = useState<ReadonlySet<string>>(() => new Set([voci[0].v]))
  const [tutte, setTutte] = useState(false)
  const tocca = (v: string) => {
    sfx('tap')
    setAperte((s) => {
      const n = new Set(s)
      if (!n.delete(v)) n.add(v)
      return n
    })
  }
  return (
    <Screen title="Novità" back="/impostazioni">
      <div className="mx-auto w-full max-w-2xl space-y-2.5">
        {voci.slice(0, tutte ? undefined : RECENTI).map((c, i) => {
          const { v } = c, si = aperte.has(v)
          return (
            <Panel key={v} pink={i === 0} className="!p-0">
              <h2>
                <button onClick={() => tocca(v)} aria-expanded={si} aria-controls={`novita-${v}`} className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left">
                  <span className={clsx('font-display', i ? 'text-base' : 'text-xl')}>Versione {v}</span>
                  <span className="text-xs text-muted">{c.date}</span>
                  {i === 0 && <span className="tasto rounded-full px-2 py-0.5 text-[11px] font-semibold">Questa</span>}
                  <ChevronDown size={20} className={clsx('ml-auto shrink-0 text-muted transition-transform', si && 'rotate-180')} aria-hidden />
                </button>
              </h2>
              {si && (
                <ul id={`novita-${v}`} className={clsx('list-disc space-y-1.5 pb-4 pl-9 pr-4 leading-snug', i ? 'text-sm' : 'text-[15px]')}>
                  {c.items.map((x) => <li key={x}>{x}</li>)}
                </ul>
              )}
            </Panel>
          )
        })}
        {!tutte && voci.length > RECENTI && <button onClick={() => setTutte(true)} className="min-h-11 w-full text-sm text-mio underline">Mostra le più vecchie</button>}
      </div>
    </Screen>
  )
}
