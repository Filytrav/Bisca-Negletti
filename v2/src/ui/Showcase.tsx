import { ORO } from '../core/tinta'
import { motion } from 'motion/react'
import { useSettings } from '../core/settings'

/**
 * Vetrina dei pop-up del profilo: l'oggetto (medaglia, coppa, cornice, retro, tavolo) entra girando,
 * grande, con raggi di luce che ruotano dietro. Spento = grigio e fermo.
 */
export function Showcase({ children, color = ORO, locked, size = 170 }: { children: React.ReactNode; color?: string; locked?: boolean; size?: number }) {
  const lite = useSettings((s) => s.lite)
  return (
    <div className="relative mx-auto flex items-center justify-center" style={{ width: size + 60, height: size + 40 }}>
      {!locked && (
        <>
          {/* alone */}
          <div className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle, color-mix(in srgb, ${color} 33%, transparent) 0%, color-mix(in srgb, ${color} 9%, transparent) 40%, transparent 70%)` }} />
          {/* raggi */}
          {!lite && (
            <motion.div
              className="absolute rounded-full opacity-50"
              style={{ width: size * 1.5, height: size * 1.5, background: `repeating-conic-gradient(color-mix(in srgb, ${color} 20%, transparent) 0deg 8deg, transparent 8deg 24deg)`, maskImage: 'radial-gradient(circle, black 25%, transparent 70%)', WebkitMaskImage: 'radial-gradient(circle, black 25%, transparent 70%)' }}
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 24, ease: 'linear' }}
            />
          )}
        </>
      )}
      <motion.div
        className="relative"
        style={{ filter: locked ? 'none' : `drop-shadow(0 0 18px color-mix(in srgb, ${color} 53%, transparent))` }}
        initial={{ rotateY: 360, scale: 0.4, opacity: 0 }}
        animate={{ rotateY: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.2, 0.9, 0.3, 1.2] }}
      >
        {children}
      </motion.div>
    </div>
  )
}
