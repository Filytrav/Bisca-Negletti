import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import type { GameId } from '../core/engine'
import { sfx } from '../core/fx'
import { firebaseEnabled } from '../online/config'
import type { Invite } from '../online/friends'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'

const friendsApi = () => import('../online/friends')

/** Sempre attivo: mi segna online e mostra gli inviti che arrivano */
export default function InviteToasts() {
  const [list, setList] = useState<Invite[]>([])
  /** partita lasciata e finita senza di me */
  const [persa, setPersa] = useState<GameId | null>(null)
  const navigate = useNavigate()
  useEffect(() => {
    if (!firebaseEnabled) return
    let off = () => {}
    let stop = false
    const t = setTimeout(async () => {
      try {
        const [api, fb] = await Promise.all([friendsApi(), import('../online/firebase')])
        await api.startOnline()
        const u = await fb.ensureUser()
        if (stop) return
        let first = true
        off = api.subscribeInvites(u.uid, (l) => {
          if (!first && l.length) sfx('chat')
          first = false
          setList(l)
        })
        const biglietti = (await import('../online/abbandoni')).ascoltaBiglietti(u.uid, (b) => setPersa(b.game))
        const inviti = off
        off = () => (inviti(), biglietti())
        if (stop) off()
      } catch {
        /* senza rete niente inviti */
      }
    }, 3000)
    return () => {
      stop = true
      clearTimeout(t)
      off()
    }
  }, [])
  const drop = (id: string) => friendsApi().then((a) => a.dropInvite(id)).catch(() => {})
  const here = useLocation().pathname
  // sono già in quella stanza: l'avviso non serve più
  const inv = list.find((x) => here !== `/stanza/${x.code}`)
  const stale = list.filter((x) => here === `/stanza/${x.code}`).map((x) => x.id).join()
  useEffect(() => {
    for (const id of stale ? stale.split(',') : []) drop(id)
  }, [stale])
  /** via tutti gli avvisi della stessa stanza (chi ha cambiato gioco ne ha mandato più di uno) */
  const dropRoom = (code: string) => list.filter((x) => x.code === code).forEach((x) => drop(x.id))
  useEffect(() => {
    if (!persa) return
    const t = setTimeout(() => setPersa(null), 9000)
    return () => clearTimeout(t)
  }, [persa])
  return (
    <AnimatePresence>
      {persa && !inv && (
        <motion.button key="persa" role="status" onClick={() => setPersa(null)} className="fixed inset-x-3 top-3 z-[80] mx-auto max-w-md rounded-3xl border border-suo/60 bg-fondo-900/95 px-4 py-3 text-left text-sm shadow-[var(--shadow-suo)]" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }}>
          <b className="block">{GAME_NAMES[persa].classic}: partita persa</b>
          <span className="text-muted">Eri uscito e non sei tornato prima della fine: per la classifica l’hai persa.</span>
        </motion.button>
      )}
      {inv && (
        <motion.div key={inv.id} className="fixed inset-x-3 top-3 z-[80] mx-auto flex max-w-md items-center gap-3 rounded-3xl border border-suo/60 bg-fondo-900/95 p-3 shadow-[var(--shadow-suo)]" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }}>
          <div className="relative">
            <Avatar name={inv.name} avatar={inv.avatar} size={44} />
            {inv.game && <img src={coverUrl(inv.game)} alt="" className="absolute -bottom-1 -right-2 h-5 w-7 rounded object-cover ring-1 ring-fondo-900" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{inv.rematch ? `${inv.name} vuole la rivincita` : `${inv.name} ti invita`}</p>
            <p className="truncate text-xs text-muted">{inv.label} · stanza {inv.code}</p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              dropRoom(inv.code)
              navigate(`/stanza/${inv.code}`, inv.rematch ? { state: { rivincita: inv.rematch } } : undefined)
            }}
          >
            {inv.rematch ? 'Torna' : 'Entra'}
          </Button>
          <button aria-label="Ignora" onClick={() => dropRoom(inv.code)} className="p-1 text-muted">
            <X size={18} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
