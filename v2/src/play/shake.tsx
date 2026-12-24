import { motion, useAnimationControls } from 'motion/react'
import { useEffect } from 'react'
import { create } from 'zustand'
import { useSettings } from '../core/settings'

/**
 * Tavolo che trema (skill game-feel): un "trauma" da 0 a 1 che cala da solo.
 * Lo spostamento è trauma² (i colpi piccoli quasi non si sentono, quelli grandi sì),
 * fatto con onde morbide che si spengono e tornano sempre al centro. Niente con Effetti leggeri.
 * Livelli: medio 0.35 (timbri, prese buone), grande 0.8 (momenti clou).
 */
export const SHAKE = { medio: 0.35, grande: 0.8 } as const
export const useShakeStore = create<{ key: number; trauma: number }>(() => ({ key: 0, trauma: 0 }))

export function shake(trauma: number) {
  const prev = useShakeStore.getState()
  // due colpi vicini si sommano, senza superare 1
  const recent = Date.now() - prev.key < 400 ? prev.trauma : 0
  useShakeStore.setState({ key: Date.now(), trauma: Math.min(1, recent + trauma) })
}

const MAX_PX = 14
const MAX_DEG = 1.6
/** le posizioni del tremore: onde a frequenze diverse che si spengono (niente scatti a caso) */
export function shakeFrames(trauma: number, steps = 12) {
  const a = trauma * trauma
  const x: number[] = []
  const y: number[] = []
  const r: number[] = []
  for (let i = 0; i <= steps; i++) {
    const k = i / steps
    const decay = a * (1 - k) * (1 - k)
    x.push(Math.round(MAX_PX * decay * Math.sin(i * 2.1) * 10) / 10)
    y.push(Math.round(MAX_PX * 0.6 * decay * Math.sin(i * 2.9 + 1) * 10) / 10)
    r.push(Math.round(MAX_DEG * decay * Math.sin(i * 1.7 + 2) * 100) / 100)
  }
  x[steps] = 0
  y[steps] = 0
  r[steps] = 0
  return { x, y, rotate: r }
}

/** avvolge il tavolo della partita */
export function Shaker({ children }: { children: React.ReactNode }) {
  const { key, trauma } = useShakeStore()
  const lite = useSettings((s) => s.lite)
  const controls = useAnimationControls()
  useEffect(() => {
    if (!key || lite || trauma <= 0 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    controls.start({ ...shakeFrames(trauma), transition: { duration: 0.25 + trauma * 0.35, ease: 'linear' } })
  }, [key, trauma, lite, controls])
  return <motion.div animate={controls}>{children}</motion.div>
}
