import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { BOTS } from '../core/brand'
import { cardName, SUIT_NAMES, type CardId, type Suit } from '../core/cards'
import type { MatchConfig } from './useMatch'
import { randomSeed } from '../core/rng'
import { myAvatarId, useSettings } from '../core/settings'

/**
 * Prima partita guidata: una Briscola contro il bot facile (opts.guida) in cui un fumetto sopra la mano
 * dice cosa toccare e perché. Si offre in Home a chi non ha ancora giocato.
 */
export function guidedMatch(): MatchConfig {
  const s = useSettings.getState()
  return {
    game: 'briscola',
    mode: 'bot',
    mySeat: 0,
    seed: randomSeed(),
    opts: { guida: true },
    seats: [
      { name: s.nickname || 'Tu', kind: 'human', avatar: myAvatarId(s) },
      { name: BOTS.facile.name, kind: 'bot', level: 'facile', avatar: 'bot-facile' },
    ],
  }
}

interface BriscolaLike {
  trump: Suit
  table: { player: number; card: CardId }[]
  tricksPlayed: number
  deck: CardId[]
  lastTrick: { winner: number; points: number } | null
}

/** il consiglio del momento nella Briscola guidata (null = niente fumetto) */
export function briscolaTip(s: BriscolaLike, viewer: number, canPlay: boolean, opp: string): string | null {
  const trump = SUIT_NAMES[s.trump]
  if (!canPlay) {
    if (s.lastTrick && s.tricksPlayed <= 2) return s.lastTrick.winner === viewer ? `Presa tua: +${s.lastTrick.points} punti. Chi prende pesca per primo e apre la mano dopo.` : `Ha preso ${opp}. Chi prende pesca per primo e apre la mano dopo.`
    return null
  }
  if (s.tricksPlayed === 0 && s.table.length === 0)
    return `Tocca una carta per giocarla. La carta girata sotto il mazzo dice la briscola: ${trump}. Le briscole battono tutti gli altri semi.`
  if (s.table.length > 0) {
    const led = cardName(s.table[0].card)
    return `${opp} ha giocato ${led}. Prendi con una carta più alta dello stesso seme o con una briscola (${trump}). Se non conviene, butta una carta che vale poco.`
  }
  if (s.deck.length === 0) return 'Il mazzo è finito: si giocano le ultime carte. Ricorda quali briscole sono già uscite.'
  if (s.tricksPlayed <= 3) return 'Tocca a te aprire. Meglio una carta che vale poco (2, 4, 5, 6, 7) e tenere Assi e Tre. Valgono: Asso 11, Tre 10, Re 4, Cavallo 3, Fante 2.'
  return 'Servono più di 60 punti su 120. Tocca una carta.'
}

/** il fumetto sopra la mano, con il tasto per toglierlo */
export function GuideTip({ text }: { text: string | null }) {
  const [off, setOff] = useState(false)
  return (
    <AnimatePresence mode="wait">
      {text && !off && (
        <motion.div
          key={text}
          role="status"
          className="pointer-events-auto absolute bottom-full right-3 z-30 mb-2 w-[min(72%,22rem)] rounded-2xl border border-neon-cyan/70 bg-night-900/95 px-3 py-2 text-[13px] leading-snug shadow-[0_0_18px_color-mix(in_srgb,var(--mio)_35%,transparent)]"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
        >
          <span className="mb-0.5 block font-tech text-[10px] uppercase tracking-widest text-neon-cyan">Partita guidata</span>
          {text}
          <button onClick={() => setOff(true)} className="mt-1 block text-xs text-muted underline">Ho capito, niente aiuti</button>
          <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-neon-cyan/70 bg-night-900" aria-hidden />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
