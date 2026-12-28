import clsx from 'clsx'
import { Check, Search, UserMinus, UserPlus, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BRAND, GAME_NAMES } from '../core/brand'
import { sfx } from '../core/fx'
import type { GameId } from '../core/engine'
import { myAvatarId, useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { recenti } from '../core/visti'
import { firebaseEnabled } from '../online/firebase'
import type { OnlineInfo } from '../online/friends'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { PlayerProfileModal, when } from './ProfileStats'
import { Vuoto } from '../ui/Vuoto'

const friendsApi = () => import('../online/friends')

/** chi dei miei amici è online adesso */
export function useFriendsOnline() {
  return useOnline(useSettings((s) => s.friends))
}
function useOnline(friends: { uid: string }[]) {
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
      <Recenti me={me} onPeek={setPeek} />
      <PlayerProfileModal uid={peek} me={me} onClose={() => setPeek(null)} />
    </section>
  )
}

/** quanti se ne vedono prima di "Vedi tutti" */
const RECENTI_SUBITO = 4

/** Le ultime persone con cui ho giocato online: chi non è tra gli amici si aggiunge, chi è in linea si invita */
function Recenti({ me, onPeek }: { me: string | null; onPeek: (uid: string) => void }) {
  const friends = useSettings((s) => s.friends)
  const lista = recenti(totalsOf(useStats()), me)
  const on = useOnline(lista)
  const [tutti, setTutti] = useState(false)
  const [invito, setInvito] = useState<{ uid: string; errore?: boolean } | null>(null)
  const navigate = useNavigate()
  if (!firebaseEnabled || !lista.length) return null
  // si apre una stanza col gioco da scegliere, si manda l'invito e si entra ad aspettare
  const invita = async (uid: string) => {
    if (invito && !invito.errore) return
    setInvito({ uid })
    try {
      const [{ createStanza }, { sendInvite }] = await Promise.all([import('../online/rooms'), friendsApi()])
      const s = useSettings.getState()
      const code = await createStanza(s.nickname || BRAND.uno, myAvatarId(s))
      await sendInvite(uid, { code, game: null, label: 'Gioco da scegliere' })
      navigate(`/stanza/${code}`)
    } catch (e) {
      console.error(e)
      setInvito({ uid, errore: true })
    }
  }
  return (
    <>
      <h3 className="mb-2 mt-6 font-display text-lg">Giocati di recente</h3>
      <div className="space-y-2">
        {(tutti ? lista : lista.slice(0, RECENTI_SUBITO)).map((v) => {
          const o = on[v.uid]
          const nome = o?.name ?? v.name
          const amico = friends.some((f) => f.uid === v.uid)
          const avatar = o?.avatar ?? v.avatar
          return (
            <div key={v.uid} className="pannello flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl px-3 py-2">
              <button className="flex min-w-[9rem] flex-1 items-center gap-3 text-left" onClick={() => onPeek(v.uid)} aria-label={`Profilo di ${nome}`}>
                <span className="relative shrink-0">
                  <Avatar name={nome} avatar={avatar} size={40} />
                  <span className={clsx('absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-fondo-900', o ? 'bg-emerald-400' : 'bg-white/25')} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{nome}</span>
                  <span className="block text-xs text-muted">{GAME_NAMES[v.g]?.classic ?? 'Online'}, {when(v.t)}</span>
                </span>
              </button>
              <span className="ml-auto flex gap-2">
                {!amico && (
                  <Button size="sm" variant="outline" icon={<UserPlus size={14} />} aria-label={`Aggiungi ${nome} agli amici`} onClick={() => friendsApi().then((f) => { f.addFriend({ uid: v.uid, name: nome, ...(avatar ? { avatar } : {}) }); sfx('unlock') })}>Aggiungi</Button>
                )}
                {o && <Button size="sm" disabled={invito?.uid === v.uid && !invito.errore} aria-label={`Invita ${nome} a giocare`} onClick={() => void invita(v.uid)}>{invito?.uid === v.uid && !invito.errore ? 'Invito…' : 'Invita'}</Button>}
              </span>
              {invito?.uid === v.uid && invito.errore && <p role="alert" className="w-full text-sm text-suo">Non riesco a invitare: controlla la rete e riprova.</p>}
            </div>
          )
        })}
      </div>
      {!tutti && lista.length > RECENTI_SUBITO && <button onClick={() => setTutti(true)} className="mt-1 min-h-11 text-sm text-mio underline">Vedi tutti ({lista.length})</button>}
    </>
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
