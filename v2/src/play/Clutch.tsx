import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { sfx, vibrate } from '../core/fx'
import { speedFactor, useSettings } from '../core/settings'
import { useEndOpen } from './common'
import { avvicina } from '../tre/scena'
import { shake, SHAKE } from './shake'

/**
 * Momenti clou: per un attimo lo schermo diventa "da film" — bande nere, vignetta, tavolo che zooma,
 * battito basso e una scritta. Si chiama con clutch('SETTEBELLO!') da qualunque gioco.
 */
type Color = 'gold' | 'pink' | 'cyan'
const useClutch = create<{ key: number; text: string; color: Color } | { key: number; text: null; color: Color }>(() => ({ key: 0, text: null, color: 'gold' }))

export function clutch(text: string, color: Color = 'gold') {
  useClutch.setState({ key: Date.now(), text, color })
  sfx('clutch')
  vibrate([20, 60, 20])
  shake(SHAKE.grande)
  avvicina(0.16, 1500)
}

const COLORS: Record<Color, string> = { gold: '#ffd166', pink: '#ff2bd6', cyan: '#3ff0ff' }

export function ClutchLayer() {
  const { key, text, color } = useClutch()
  const lite = useSettings((s) => s.lite)
  const endOpen = useEndOpen((x) => x.open)
  useEffect(() => {
    if (!text) return
    document.documentElement.classList.add('clutch-zoom')
    const f = speedFactor()
    const t1 = setTimeout(() => document.documentElement.classList.remove('clutch-zoom'), 1500 * f)
    const t2 = setTimeout(() => useClutch.setState({ text: null }), 1900 * f)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      document.documentElement.classList.remove('clutch-zoom')
    }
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
          <div className="absolute inset-x-0 top-[24%] flex justify-center">
            <motion.span
              className={clsx('px-4 text-center font-display leading-tight tracking-wide', text.length > 16 ? 'text-2xl sm:text-4xl' : 'text-4xl sm:text-6xl')}
              style={{ color: c, textShadow: `0 0 24px ${c}, 0 0 4px #fff` }}
              initial={{ scale: 0.4, opacity: 0, letterSpacing: '0.6em' }}
              animate={{ scale: 1, opacity: 1, letterSpacing: '0.05em' }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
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
