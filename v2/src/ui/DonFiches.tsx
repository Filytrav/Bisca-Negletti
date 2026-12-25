import { BANCO } from '../tema'
import clsx from 'clsx'
import { motion } from 'motion/react'
import { useState } from 'react'

/** Don Fiches: il personaggio che conduce gli eventi (estrae i numeri della Tombola, fa il banco nel Blackjack). */
export { BANCO as DON_FICHES }
const url = `${import.meta.env.BASE_URL}art/don-fiches.webp`

export function DonFichesFace({ size = 48, talking, className }: { size?: number; talking?: boolean; className?: string }) {
  const [art, setArt] = useState(true)
  return (
    <motion.span
      className={clsx('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-oro bg-gradient-to-b from-[#7a4a28] to-fondo-950', className)}
      style={{ width: size, height: size, boxShadow: '0 0 14px rgb(255 209 102 / 0.45)' }}
      animate={talking ? { rotate: [0, -6, 5, 0], scale: [1, 1.08, 1] } : undefined}
      transition={{ duration: 0.5 }}
      aria-label={BANCO}
      role="img"
    >
      {art ? <img src={url} alt="" className="h-full w-full object-cover" onError={() => setArt(false)} /> : <span style={{ fontSize: size * 0.55 }}>🎩</span>}
    </motion.span>
  )
}
