import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Search, UserMinus, UserPlus, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { sfx } from '../core/fx'
import type { GameId } from '../core/engine'
import { useSettings } from '../core/settings'
import { firebaseEnabled } from '../online/firebase'
import type { Invite, OnlineInfo } from '../online/friends'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { PlayerProfileModal } from './ProfileStats'
import { Vuoto } from '../ui/Vuoto'

const friendsApi = () => import('../online/friends')

/** chi dei miei amici è online adesso */
export function useFriendsOnline() {
  const friends = useSettings((s) => s.friends)
  const [on, setOn] = useState<Record<string, OnlineInfo>>({})
  const key = friends.map((f) => f.uid).join()
  useEffect(() => {
    if (!firebaseEnabled || !friends.length) return setOn({})
    let off = () => {}
    let stop = false
    friendsApi().then((f) => {
      if (!stop) off = f.subscribeOnline(friends.map((x) => x.uid), setOn)
    })
    return () => {
      stop = true
      off()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return on
}

/** Nel profilo di un altro giocatore: aggiungi o togli dagli amici */
export function FriendButton({ uid, name, avatar }: { uid: string; name: string; avatar?: string }) {
  const isFriend = useSettings((s) => s.friends.some((f) => f.uid === uid))
  return (
    <div className="mt-3 flex justify-center">
      {isFriend ? (
        <Button variant="ghost" size="sm" icon={<UserMinus size={14} />} onClick={() => friendsApi().then((f) => f.removeFriend(uid))}>
          Togli dagli amici
        </Button>
      ) : (
        <Button size="sm" icon={<UserPlus size={14} />} onClick={() => friendsApi().then((f) => { f.addFriend({ uid, name, avatar }); sfx('unlock') })}>
          Aggiungi agli amici
        </Button>
      )}
    </div>
  )
}

const status = (o?: OnlineInfo) => (!o ? 'offline' : o.room && o.game ? `gioca a ${GAME_NAMES[o.game as GameId]?.classic ?? '…'}` : 'online')

/** Aggiungi un amico scrivendo il suo nick */
function CercaNick({ onPeek }: { onPeek: (uid: string) => void }) {
  const [nick, setNick] = useState('')
  const [esito, setEsito] = useState<{ stato: 'fermo' | 'cerco' | 'errore' | 'fatto'; trovati: { uid: string; name: string; avatar?: string; partite: number }[] }>({ stato: 'fermo', trovati: [] })
  const friends = useSettings((s) => s.friends)
  const cerca = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nick.trim() || esito.stato === 'cerco') return
    setEsito({ stato: 'cerco', trovati: [] })
    try {
      const { cercaNick, overall } = await import('../online/profiles')
      setEsito({ stato: 'fatto', trovati: (await cercaNick(nick)).map((p) => ({ uid: p.uid, name: p.name, avatar: p.avatar, partite: overall(p).played })) })
    } catch {
      setEsito({ stato: 'errore', trovati: [] })
    }
  }
  return (
    <div className="mb-3">
      <form onSubmit={cerca} className="flex gap-2">
        <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} placeholder="Nick dell’amico" aria-label="Nick dell’amico" autoComplete="off" autoCapitalize="off" spellCheck={false} className="min-w-0 flex-1 rounded-xl border border-filo/50 bg-fondo-950/60 px-3 py-2 text-base text-text placeholder:text-muted" />
        <Button size="sm" type="submit" disabled={!nick.trim() || esito.stato === 'cerco'} icon={<Search size={14} />}>{esito.stato === 'cerco' ? 'Cerco…' : 'Cerca'}</Button>
      </form>
      <div aria-live="polite">
        {esito.stato === 'errore' && <p className="mt-2 text-sm text-suo">Non riesco a cercare: controlla la rete e riprova.</p>}
        {esito.stato === 'fatto' && !esito.trovati.length && <p className="mt-2 text-sm text-muted">Nessuno con questo nick. Controlla come è scritto: compare dopo il primo accesso online.</p>}
        {esito.trovati.map((p) => {
          const gia = friends.some((f) => f.uid === p.uid)
          return (
            <div key={p.uid} className="mt-2 flex items-center gap-3 rounded-2xl bg-fondo-950/50 px-3 py-2">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => onPeek(p.uid)} aria-label={`Profilo di ${p.name}`}>
                <Avatar name={p.name} avatar={p.avatar} size={36} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block text-xs text-muted">{p.partite === 1 ? '1 partita online' : `${p.partite} partite online`}</span>
                </span>
              </button>
              <Button size="sm" variant={gia ? 'ghost' : undefined} disabled={gia} icon={gia ? <Check size={14} /> : <UserPlus size={14} />} onClick={() => friendsApi().then((f) => { f.addFriend({ uid: p.uid, name: p.name, ...(p.avatar ? { avatar: p.avatar } : {}) }); sfx('unlock') })}>
                {gia ? 'Tra gli amici' : 'Aggiungi'}
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Profilo: la lista degli amici, chi è online e dove gioca */
export function FriendsSection({ me }: { me: string | null }) {
  const friends = useSettings((s) => s.friends)
  const on = useFriendsOnline()
  const [peek, setPeek] = useState<string | null>(null)
  const navigate = useNavigate()
  const sorted = [...friends].sort((a, b) => Number(!!on[b.uid]) - Number(!!on[a.uid]) || a.name.localeCompare(b.name))
  return (
    <section id="amici" className="mt-8 scroll-mt-20">
      <h2 className="mb-3 flex items-center gap-2 font-display text-xl insegna">
        <Users size={20} /> Amici
        {friends.length > 0 && <span className="font-cifre text-xs text-muted">{Object.keys(on).length} online</span>}
      </h2>
      {firebaseEnabled && <CercaNick onPeek={setPeek} />}
      {!friends.length ? (
        <p className="text-sm text-muted">Scrivi il nick di un amico qui sopra. Oppure apri il profilo di qualcuno (classifica, tornei o nella stanza) e tocca «Aggiungi agli amici».</p>
      ) : (
        <div className="space-y-2">
          {sorted.map((f) => {
            const o = on[f.uid]
            return (
              <div key={f.uid} className="pannello flex items-center gap-3 rounded-2xl px-3 py-2">
                <button className="relative" onClick={() => setPeek(f.uid)} aria-label={`Profilo di ${f.name}`}>
                  <Avatar name={o?.name ?? f.name} avatar={o?.avatar ?? f.avatar} size={40} />
                  <span className={clsx('absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-fondo-900', o ? 'bg-emerald-400 shadow-[0_6px_16px_rgb(0_0_0/0.45)]' : 'bg-white/25')} />
                </button>
                <button className="min-w-0 flex-1 text-left" onClick={() => setPeek(f.uid)}>
                  <p className="truncate font-semibold">{o?.name ?? f.name}</p>
                  <p className={clsx('text-xs', o ? 'text-emerald-300' : 'text-muted')}>{status(o)}</p>
                </button>
                {o?.room && (
                  <Button size="sm" variant="ghost" onClick={() => navigate(`/stanza/${o.room}`)}>
                    Raggiungi
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}
      <PlayerProfileModal uid={peek} me={me} onClose={() => setPeek(null)} />
    </section>
  )
}

/** Nella sala d'attesa: invita gli amici nella stanza */
export function InviteFriends({ code, game, label }: { code: string; /** null: il gioco si sceglie dentro */ game: GameId | null; label: string }) {
  const friends = useSettings((s) => s.friends)
  const on = useFriendsOnline()
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState<Record<string, boolean>>({})
  if (!firebaseEnabled) return null
  const sorted = [...friends].sort((a, b) => Number(!!on[b.uid]) - Number(!!on[a.uid]))
  return (
    <>
      <Button variant="outline" size="sm" icon={<UserPlus size={16} />} onClick={() => setOpen(true)}>
        Invita amici{Object.keys(on).length ? ` (${Object.keys(on).length} online)` : ''}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Invita amici">
        {!friends.length && <Vuoto chi="nonna">Non hai ancora amici salvati. Aggiungili dal Profilo scrivendo il loro nick.</Vuoto>}
        <div className="space-y-2">
          {sorted.map((f) => {
            const o = on[f.uid]
            return (
              <div key={f.uid} className="flex items-center gap-3 rounded-2xl bg-fondo-950/50 px-3 py-2">
                <div className="relative">
                  <Avatar name={f.name} avatar={o?.avatar ?? f.avatar} size={36} />
                  <span className={clsx('absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-fondo-900', o ? 'bg-emerald-400' : 'bg-white/25')} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{o?.name ?? f.name}</p>
                  <p className="text-[11px] text-muted">{status(o)}</p>
                </div>
                <Button
                  size="sm"
                  variant={sent[f.uid] ? 'ghost' : undefined}
                  icon={sent[f.uid] ? <Check size={14} /> : undefined}
                  disabled={sent[f.uid]}
                  onClick={() =>
                    friendsApi()
                      .then((api) => api.sendInvite(f.uid, { code, game, label }))
                      .then(() => setSent((x) => ({ ...x, [f.uid]: true })))
                      .catch(console.error)
                  }
                >
                  {sent[f.uid] ? 'Inviato' : 'Invita'}
                </Button>
              </div>
            )
          })}
        </div>
      </Modal>
    </>
  )
}

/** Sempre attivo: mi segna online e mostra gli inviti che arrivano */
export function InviteToasts() {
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
