import clsx from 'clsx'
import { motion } from 'motion/react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

interface ScreenProps {
  title?: string
  back?: string
  children: React.ReactNode
  actions?: React.ReactNode
  wide?: boolean
}

/** Contenitore comune delle schermate: transizione d'ingresso + intestazione. */
export function Screen({ title, back, children, actions, wide }: ScreenProps) {
  return (
    <motion.main
      className={clsx(
        'relative z-10 mx-auto flex min-h-dvh w-full flex-col px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))]',
        wide ? 'max-w-6xl' : 'max-w-5xl',
      )}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      {(title || back) && (
        <header className="mb-6 flex items-center gap-3">
          {back && (
            <Link to={back} aria-label="Indietro" className="rounded-full border border-neon-blue/50 bg-night-900/60 p-2 text-neon-cyan hover:shadow-[var(--shadow-neon-blue)]">
              <ArrowLeft size={20} />
            </Link>
          )}
          {title && <h1 className="font-display text-2xl neon-text sm:text-3xl">{title}</h1>}
          <div className="ml-auto flex gap-2">{actions}</div>
        </header>
      )}
      {children}
    </motion.main>
  )
}

export function Panel({ children, className = '', pink }: { children: React.ReactNode; className?: string; pink?: boolean }) {
  return <div className={clsx('neon-panel rounded-3xl p-5', pink && 'neon-panel-pink', className)}>{children}</div>
}
