import { motion } from 'motion/react'
import { useSettings } from '../core/settings'

/**
 * Vetrina dei pop-up del profilo: l'oggetto (medaglia, coppa, cornice, retro, tavolo) entra girando,
 * grande, con raggi di luce che ruotano dietro. Spento = grigio e fermo.
 */
export function Showcase({ children, color = '#ffd166', locked, size = 170 }: { children: React.ReactNode; color?: string; locked?: boolean; size?: number }) {
  const lite = useSettings((s) => s.lite)
  return (
    <div className="relative mx-auto flex items-center justify-center" style={{ width: size + 60, height: size + 40 }}>
      {!locked && (
        <>
          {/* alone */}
          <div className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle, ${color}55 0%, ${color}18 40%, transparent 70%)` }} />
          {/* raggi */}
          {!lite && (
            <motion.div
              className="absolute rounded-full opacity-50"
              style={{ width: size * 1.5, height: size * 1.5, background: `repeating-conic-gradient(${color}33 0deg 8deg, transparent 8deg 24deg)`, maskImage: 'radial-gradient(circle, black 25%, transparent 70%)', WebkitMaskImage: 'radial-gradient(circle, black 25%, transparent 70%)' }}
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 24, ease: 'linear' }}
            />
          )}
        </>
      )}
      <motion.div
        className="relative"
        style={{ filter: locked ? 'none' : `drop-shadow(0 0 18px ${color}88)` }}
        initial={{ rotateY: 360, scale: 0.4, opacity: 0 }}
        animate={{ rotateY: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.2, 0.9, 0.3, 1.2] }}
      >
        {children}
      </motion.div>
    </div>
  )
}
