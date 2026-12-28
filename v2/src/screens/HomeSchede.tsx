import { Play, RotateCcw } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GAME_NAMES } from '../core/brand'
import { GAME_IDS } from '../core/engine'
import { loadLast } from '../core/lastMatch'
import { randomSeed } from '../core/rng'
import { myAvatarId, useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { acceso, siGioca } from '../core/vetrina'
import { guidedMatch } from '../play/guide'
import { Button } from '../ui/Button'

/** "Rigioca": riapre l'ultima partita con le stesse regole e gli stessi avversari (online: stanza nuova, stesso gioco). */
export function ReplayLastCard() {
  const navigate = useNavigate()
  const [last] = useState(loadLast)
  const [busy, setBusy] = useState(false)
  if (!last) return null
  if (!siGioca(last.online ? last.game : last.cfg.game) || (!acceso('poteri') && (last.online ? last.opts : last.cfg.opts)?.poteri)) return null
  const game = last.online ? last.game : last.cfg.game
  const powers = !!(last.online ? last.opts : last.cfg.opts)?.poteri
  const name = `${GAME_NAMES[game].classic}${powers ? ' coi poteri' : ''}`
  const who = last.online ? 'online con gli amici' : last.cfg.mode === 'bot' ? `contro ${[...new Set(last.cfg.seats.filter((x) => x.kind === 'bot').map((x) => (x.sorpresa ? 'chi capita' : x.name)))].join(', ') || 'il banco'}` : 'passa il telefono'
  const go = async () => {
    if (!last.online) return navigate('/partita', { state: { ...last.cfg, seed: randomSeed() } })
    setBusy(true)
    try {
      const { createRoom } = await import('../online/rooms')
      const st = useSettings.getState()
      navigate(`/stanza/${await createRoom(last.game, last.n, st.nickname, last.opts, myAvatarId(st))}`)
    } catch {
      setBusy(false)
      navigate(`/gioco/${last.game}`)
    }
  }
  return (
    <div className="pannello flex items-center gap-3 rounded-3xl p-3">
      <span className="text-2xl" aria-hidden>🔁</span>
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-display text-base leading-tight">{name}</h3>
        <p className="line-clamp-2 text-[11px] leading-tight text-muted lg:text-xs">Ultima partita, {who}</p>
      </div>
      <Button size="sm" icon={<RotateCcw size={12} />} disabled={busy} onClick={go}>
        Rigioca
      </Button>
    </div>
  )
}

/** Per chi non ha ancora giocato: una Briscola contro il bot facile con i consigli sopra la mano. */
export function GuidedCard() {
  const navigate = useNavigate()
  const stats = useStats(), t = totalsOf(stats)
  // la partita guidata non si conta tra le giocate, ma sta nelle ultime
  if (!siGioca('briscola') || loadLast() || stats.history?.length || GAME_IDS.some((g) => (t.games[g]?.played ?? 0) > 0)) return null
  return (
    <motion.div className="guidata pannello flex items-center gap-3 rounded-3xl p-3" style={{ borderColor: 'color-mix(in srgb,var(--mio) 60%,transparent)' }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
      <span className="text-3xl" aria-hidden>🎓</span>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-base leading-tight">Prima partita guidata</h3>
        <p className="text-[11px] leading-snug text-muted">Una Briscola facile: ti spieghiamo cosa fare mentre giochi.</p>
      </div>
      <Button size="sm" icon={<Play size={12} />} onClick={() => navigate('/partita', { state: guidedMatch() })}>
        Inizia
      </Button>
    </motion.div>
  )
}
