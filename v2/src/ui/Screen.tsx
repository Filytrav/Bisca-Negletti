import clsx from 'clsx'
import { motion } from 'motion/react'
import { ArrowLeft } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { sfx } from '../core/fx'
import { useIndietro } from '../core/indietro'
import { useSala } from '../tre/bisca'
import { Inquadra } from '../tre/scena'

interface ScreenProps {
  title?: string
  /** dove va la freccia se non c'è una pagina da cui si è arrivati */
  back?: string
  children: React.ReactNode
  actions?: React.ReactNode
  wide?: boolean
  /** larghezza massima su misura (la Home da PC) */
  maxWidth?: string
}

const PAGINA = { pos: [-3, 5, 8] as [number, number, number], look: [2.5, 4.6, -16] as [number, number, number], fov: 38 }

/** Dietro ai tabelloni (serata, torneo) la bisca si scurisce e la lampada si tira su, come dietro alle altre pagine: se no le scritte si perdono */
export function SfondoPagina() {
  useEffect(() => {
    useSala.setState({ modo: 'pagina' })
    return () => useSala.setState({ modo: 'menu' })
  }, [])
  return <Inquadra vista={PAGINA} />
}

/** Contenitore comune delle schermate: transizione d'ingresso + intestazione. */
export function Screen({ title, back, children, actions, wide, maxWidth }: ScreenProps) {
  const indietro = useIndietro()
  useEffect(() => {
    useSala.setState({ modo: 'pagina' })
    return () => useSala.setState({ modo: 'menu' })
  }, [])
  return (
    <motion.main
      className={clsx(
        'relative z-10 mx-auto flex w-full flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))]',
        maxWidth ? 'min-h-dvh pb-4' : 'pagina', !maxWidth && (wide ? 'max-w-6xl pb-10' : 'max-w-5xl pb-10'),
      )}
      style={maxWidth ? { maxWidth } : undefined}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <Inquadra vista={PAGINA} />
      {(title || back) && (
        <header className="mb-3 flex items-center gap-3">
          {back && (
            <Link to={back} data-indietro aria-label="Indietro" className="tondo" onClick={(e) => { sfx('tap'); if (indietro()) e.preventDefault() }}>
              <ArrowLeft size={20} />
            </Link>
          )}
          {title && <h1 className="font-display text-2xl insegna sm:text-3xl">{title}</h1>}
          <div className="ml-auto flex gap-2">{actions}</div>
        </header>
      )}
      {title ? <div className="foglio flex flex-col">{children}</div> : children}
    </motion.main>
  )
}

export function Panel({ children, className = '', pink, id }: { children: React.ReactNode; className?: string; pink?: boolean; id?: string }) {
  return <div id={id} className={clsx('pannello rounded-3xl p-5', pink && 'pannello-acceso', className)}>{children}</div>
}

/**
 * Barra fissa in basso con un riepilogo e il tasto per partire: così il tasto è sempre a portata di dito,
 * anche nelle pagine lunghe (torneo, evento, serata). La pagina sotto lascia lo spazio con StickySpacer.
 */
export function StickyBar({ summary, children }: { summary?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="barra-sotto fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      <div className="mx-auto flex max-w-5xl items-center gap-3">
        <div className="min-w-0 flex-1 text-xs leading-snug text-muted">{summary}</div>
        <div className="shrink-0">{children}</div>
      </div>
    </div>
  )
}
export const StickySpacer = () => <div aria-hidden className="h-24 shrink-0" />
