import { Check } from 'lucide-react'
import type { Cosmetic } from '../core/cosmetics'
import { useSettings, type CardBack } from '../core/settings'
import { Button } from './Button'

/** "Usa": mette subito il retro o il tavolo sbloccato, senza passare dalle Impostazioni */
export function UseCosmetic({ c, className }: { c: Cosmetic; className?: string }) {
  const on = useSettings((s) => (c.kind === 'back' ? s.cardBack : s.table) === c.id)
  const set = useSettings((s) => s.set)
  return (
    <Button size="sm" variant={on ? 'ghost' : 'pieno'} className={className} disabled={on} icon={on ? <Check size={14} /> : undefined} onClick={() => set(c.kind === 'back' ? { cardBack: c.id as CardBack } : { table: c.id })}>
      {on ? 'In uso' : 'Usa'}
    </Button>
  )
}
