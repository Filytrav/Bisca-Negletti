import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { sfx, vibrate } from '../core/fx'
import { speedFactor, useSettings } from '../core/settings'
import { useEndOpen } from './common'
import { avvicina, type V3 } from '../tre/scena'
import { shake, SHAKE } from './shake'

/**
 * Momenti clou: per un attimo lo schermo diventa "da film": bande nere, vignetta, primo piano su quello che è successo,
 * battito basso e una scritta, sotto alle carte e mai sopra alle facce. Si chiama con clutch('SETTEBELLO!', 'gold', punti):
 * i punti sono quello che si deve vedere da vicino; senza, la camera resta dov'è.
 */
type Color = 'gold' | 'pink' | 'cyan'
const useClutch = create<{ key: number; text: string; color: Color } | { key: number; text: null; color: Color }>(() => ({ key: 0, text: null, color: 'gold' }))

export function clutch(text: string, color: Color = 'gold', punti: V3[] = []) {
  useClutch.setState({ key: Date.now(), text, color })
  sfx('clutch')
  vibrate([20, 60, 20])
  shake(SHAKE.grande)
  avvicina(punti, 1500 * speedFactor())
}

const COLORS: Record<Color, string> = { gold: 'var(--oro)', pink: 'var(--suo)', cyan: 'var(--mio)' }

export function ClutchLayer() {
  const { key, text, color } = useClutch()
  const lite = useSettings((s) => s.lite)
  const endOpen = useEndOpen((x) => x.open)
  useEffect(() => {
    if (!text) return
    const f = speedFactor()
    const t = setTimeout(() => useClutch.setState({ text: null }), 1900 * f)
    return () => clearTimeout(t)
  }, [key, text])
  const c = COLORS[color]
  return createPortal(
    <AnimatePresence>
      {text && !endOpen && (
        <motion.div key={key} className="pointer-events-none fixed inset-0 z-[44]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          {/* vignetta */}
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 35%, rgb(0 0 0 / 0.72) 100%)' }} />
          {/* bande da cinema */}
          <motion.div className="absolute inset-x-0 top-0 h-[9vh] bg-black" initial={{ y: '-100%' }} animate={{ y: 0 }} exit={{ y: '-100%' }} transition={{ duration: 0.25 }} />
          <motion.div className="absolute inset-x-0 bottom-0 h-[9vh] bg-black" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.25 }} />
          {/* lampo di luce */}
          {!lite && <motion.div className="absolute inset-0" style={{ background: c }} initial={{ opacity: 0.35 }} animate={{ opacity: 0 }} transition={{ duration: 0.5 }} />}
          {/* scritta */}
          <div className="absolute inset-x-0 bottom-[14%] flex justify-center px-3">
            <motion.span
              className={clsx('lampo-scritta px-4 text-center font-display leading-tight tracking-wide', text.length > 16 ? 'text-[clamp(1.2rem,min(5.4vw,6.5vh),2.5rem)]' : 'text-[clamp(1.5rem,min(9vw,8.5vh),3.75rem)]')}
              style={{ ['--sc' as string]: c }}
              initial={{ scale: 2.2, opacity: 0, rotate: -9, y: 30 }}
              animate={{ scale: 1, opacity: 1, rotate: -2, y: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 19 }}
            >
              {text}
            </motion.span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
