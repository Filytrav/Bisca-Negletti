import { tinta } from '../core/tinta'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { countNote } from '../core/fx'
import { speedFactor } from '../core/settings'
import { Ancora } from './ancore'
import { scintille } from './effetti'
import type { V3 } from './scena'

/** Punti che si contano uno alla volta sopra il tavolo, con le scintille. */
interface Volo {
  id: number
  at: V3
  n: number
  tono: 'blu' | 'rosa' | 'oro'
  prima: string
  dopo: string
}
const useVoli = create<{ l: Volo[] }>(() => ({ l: [] }))
let id = 0
const VOCE = { blu: 'mio', rosa: 'suo', oro: 'oro' } as const
export function contaPunti(at: V3, n: number, tono: Volo['tono'], prima = '+', dopo = '') {
  if (n <= 0) return
  const v = { id: ++id, at, n, tono, prima, dopo }
  useVoli.setState((s) => ({ l: [...s.l.slice(-3), v] }))
  setTimeout(() => useVoli.setState((s) => ({ l: s.l.filter((x) => x.id !== v.id) })), 2100 * speedFactor())
}
function Uno({ v }: { v: Volo }) {
  const [k, setK] = useState(0)
  useEffect(() => {
    const passi = Math.min(v.n, 9)
    const f = speedFactor()
    const ts = Array.from({ length: passi }, (_, i) =>
      setTimeout(() => {
        setK(Math.round(((i + 1) / passi) * v.n))
        countNote((i + 1) / 9)
        scintille([v.at[0], v.at[1] + 0.4, v.at[2]], tinta(VOCE[v.tono]), 5, 0.6)
      }, i * 75 * f),
    )
    return () => ts.forEach(clearTimeout)
  }, [v])
  return (
    <Ancora at={[v.at[0], v.at[1] + 1.1, v.at[2]]} className="pointer-events-none z-40">
      <motion.span className={clsx('conta block font-display')} style={{ color: `var(--${VOCE[v.tono]})`, fontSize: `min(${Math.min(3.4, 1.7 + v.n / 14)}rem, 11vw)` }} initial={{ scale: 0, y: 20 }} animate={{ scale: [0, 1.35, 1], y: 0 }} exit={{ opacity: 0, y: -40, scale: 0.7 }} transition={{ duration: 0.35 }}>
        <motion.span key={k} className="inline-block" initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={{ duration: 0.12 }}>
          {v.prima}{k}{v.dopo}
        </motion.span>
      </motion.span>
    </Ancora>
  )
}
export function VoliDiPunti() {
  const l = useVoli((s) => s.l)
  return <AnimatePresence>{l.map((v) => <Uno key={v.id} v={v} />)}</AnimatePresence>
}
