import { BRAND } from '../tema'
import { useVetrina } from '../core/vetrina'
import { PHRASES, REACTIONS, REAZIONI_NATALE, useMieReazioni } from '../core/reazioni'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Eye, EyeOff, MessageCircle, Send, SmilePlus, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FlyingThrow, parseThrow, ThrowPicker, type Throw } from './Throws'
import { STICKERS, stickerUrl } from '../core/art'
import { useSettings } from '../core/settings'
import { giftOpened, XMAS_STICKERS } from '../core/natale'
import { totalsOf, useStats } from '../core/stats'
import { sfx } from '../core/fx'
import { parla } from './common'
import { sendReaction, subscribeReactions, watchersOf, type Reaction, type Room } from '../online/rooms'

const MAX_TEXT = 80
const isText = (e: string) => e.startsWith('t:')

const PRONTE = new Set(PHRASES.map((f) => `t:${f}`))
/** scritto a mano da chi non è tra i miei amici: non si legge. Le frasi pronte e gli sticker passano sempre */
export const daNascondere = (emoji: string, uid: string, io: string | null | undefined, amici: string[]) => isText(emoji) && !PRONTE.has(emoji) && uid !== io && !amici.includes(uid)

export function ReactionIcon({ r, size }: { r: string; size: number }) {
  if (r.startsWith('s:')) return <img src={stickerUrl(r.slice(2))} alt={STICKERS[r.slice(2)] ?? XMAS_STICKERS[r.slice(2)] ?? ''} width={size} height={size} />
  return <span style={{ fontSize: size * 0.7 }}>{r}</span>
}
/** chi guarda e chi gioca: un messaggio è "da fuori" se chi scrive non ha un posto (nemmeno tenuto da un bot) */
export const isGuestMsg = (uid: string, seats: Room['seats']) => !seats.some((s) => s?.uid === uid || s?.was === uid)

/** "Silenzia chi guarda": vale per questa stanza e solo sul mio telefono */
const muteKey = (code: string) => `bisca-negletti:silenzia:${code}`
const loadMute = (code: string) => {
  try {
    return sessionStorage.getItem(muteKey(code)) === '1'
  } catch {
    return false
  }
}

interface Msg extends Reaction {
  key: number
  name: string
  /** scritto da chi guarda, senza un posto al tavolo */
  guest: boolean
  at: Uscita | null
}
/** da dove esce una reazione: la bocca di chi la manda, e da che parte cresce */
interface Uscita { x: number; y: number; versoSinistra: boolean }

/**
 * Accanto alla testa, in alto a destra, come se uscisse dalla bocca: mai sulla faccia, sulle mani o sul nome.
 * A sinistra solo se a destra lo schermo finisce.
 */
export function uscita(uid: string): Uscita | null {
  const el = document.querySelector(`[data-player-tag][data-uid="${uid}"]`) as HTMLElement | null
  const targa = el?.getBoundingClientRect()
  if (!el || !targa) return null
  const testa = document.querySelector(`[data-testa="${el.dataset.seat}"]`)?.getBoundingClientRect()
  if (testa) {
    const alta = Math.max(40, targa.top - testa.top), cx = testa.left + testa.width / 2
    const versoSinistra = cx > window.innerWidth * 0.66
    return { x: cx + alta * 0.4 * (versoSinistra ? -1 : 1), y: testa.top + alta * 0.46, versoSinistra }
  }
  // la mia targhetta: l'avatar tondo, col nome accanto
  const av = el.firstElementChild?.getBoundingClientRect()
  return av && targa.width > 0 ? { x: av.right + 6, y: av.top + 4, versoSinistra: false } : null
}

/** Chat della stanza: sticker, frasi pronte e messaggi scritti. Escono dall'avatar di chi li manda. */
export function RoomChat({ code, room, uid, guestName }: { code: string; room: Room; uid: string | null; /** sto guardando: i miei messaggi escono con questo nome */ guestName?: string }) {
  const [open, setOpen] = useState(false)
  const [bubbles, setBubbles] = useState<Msg[]>([])
  const [throws, setThrows] = useState<Throw[]>([])
  const [log, setLog] = useState<Msg[]>([])
  const [unread, setUnread] = useState(0)
  const openRef = useRef(open)
  openRef.current = open
  const [muted, setMuted] = useState(() => loadMute(code))
  const mutedRef = useRef(muted)
  mutedRef.current = muted
  const mute = (on: boolean) => {
    setMuted(on)
    // quello che è già sullo schermo sparisce subito
    if (on) setBubbles((b) => b.filter((x) => !x.guest))
    try {
      sessionStorage.setItem(muteKey(code), on ? '1' : '0')
    } catch {
      /* resta valido finché la pagina è aperta */
    }
  }
  const seatsRef = useRef(room.seats)
  seatsRef.current = room.seats
  const friends = useSettings((s) => s.friends)
  const amici = friends.map((f) => f.uid)
  const amiciRef = useRef(amici)
  amiciRef.current = amici
  /** le altre persone al tavolo che non sono tra i miei amici */
  const altri = room.seats.flatMap((s) => (s?.kind === 'human' && s.uid && s.uid !== uid ? [{ uid: s.uid, name: s.name, avatar: s.avatar }] : []))
  const estranei = altri.filter((s) => !amici.includes(s.uid))

  useEffect(
    () =>
      subscribeReactions(code, (r, old) => {
        const seat = seatsRef.current.find((s) => s?.uid === r.uid || s?.was === r.uid)
        const guest = !seat
        const name = seat ? (seat.wasName ?? seat.name) : (r.name ?? BRAND.uno)
        const key = Math.random()
        // un messaggio che non posso leggere resta nel registro: se poi diventiamo amici, compare
        const msg: Msg = { ...r, key, name, guest, at: null }
        const silent = (guest && r.uid !== uid && mutedRef.current) || daNascondere(r.emoji, r.uid, uid, amiciRef.current)
        const thrown = parseThrow(r.emoji)
        if (thrown) {
          if (old || silent) return
          setThrows((l) => [...l.slice(-3), { key, ...thrown, from: r.uid }])
          setTimeout(() => setThrows((l) => l.filter((x) => x.key !== key)), 3200)
          return
        }
        if (isText(r.emoji)) {
          setLog((l) => [...l.slice(-49), msg])
          if (!old && !silent && r.uid !== uid && !openRef.current) setUnread((u) => u + 1)
        }
        if (old || silent) return
        parla(r.uid)
        // esce dall'avatar di chi l'ha mandata, se è sul tavolo
        msg.at = uscita(r.uid)
        if (r.uid !== uid) sfx('chat')
        setBubbles((b) => [...b, msg])
        setTimeout(() => setBubbles((b) => b.filter((x) => x.key !== key)), isText(r.emoji) ? 3600 : 2200)
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [code, uid],
  )
  useEffect(() => {
    if (open) setUnread(0)
  }, [open])

  const watchers = watchersOf(room)
  const placed = bubbles.filter((b) => b.at)
  const loose = bubbles.filter((b) => !b.at)
  return (
    <>
      {throws.map((t) => <FlyingThrow key={t.key} t={t} />)}
      <ThrowPicker uid={uid} onThrow={(e) => sendReaction(code, e, guestName)} />
      <AnimatePresence>
        {placed.map((b) => {
          const { x, y, versoSinistra: right } = b.at!
          const W = window.innerWidth
          /** il fondo della scritta sta all'altezza della bocca, ma in cima allo schermo ci deve stare tutta, e sul telefono sotto ai punteggi */
          const fondo = window.innerHeight - Math.max(y, (isText(b.emoji) ? 36 : 74) + (W < 700 ? 56 : 12))
          return isText(b.emoji) ? (
            <motion.div
              key={b.key}
              className="pointer-events-none fixed z-40"
              style={{ bottom: fondo, maxWidth: `min(${(right ? x : W - x) - 8}px, calc(16rem * var(--hud, 1)))`, fontSize: 'calc(.875rem * var(--hud, 1))', transformOrigin: right ? '100% 100%' : '0% 100%', ...(right ? { right: W - x } : { left: x }) }}
              initial={{ y: 10, opacity: 0, scale: 0.6 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -26, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            >
              <div className={clsx('relative rounded-2xl border border-mio/70 bg-fondo-950/95 px-3 py-1.5 font-semibold leading-snug text-text shadow-[var(--shadow-filo)]', right ? 'rounded-br-sm' : 'rounded-bl-sm')}>{b.emoji.slice(2)}</div>
            </motion.div>
          ) : (
            <motion.div
              key={b.key}
              className="pointer-events-none fixed z-40"
              style={{ bottom: fondo, transformOrigin: right ? '100% 100%' : '0% 100%', ...(right ? { right: W - x } : { left: Math.min(x, W - 80) }) }}
              initial={{ y: 16, opacity: 0, scale: 0.3, rotate: -15 }}
              animate={{ y: [16, -6, 0], opacity: [0, 1, 1], scale: [0.3, 1.25, 1], rotate: [-15, 8, 0] }}
              exit={{ y: -40, opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.6 }}
            >
              <ReactionIcon r={b.emoji} size={72} />
            </motion.div>
          )
        })}
      </AnimatePresence>
      <div className="pointer-events-none fixed right-3 top-20 z-40 flex max-w-[75vw] flex-col items-end gap-1.5">
        <AnimatePresence>
          {loose.map((b) => (
            <motion.div key={b.key} className="flex items-center gap-2 rounded-2xl border border-filo/40 bg-fondo-900/90 px-3 py-1.5 text-sm" initial={{ x: 40, opacity: 0, scale: 0.7 }} animate={{ x: 0, opacity: 1, scale: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 24 }}>
              <span className="flex items-center gap-1 text-xs font-semibold text-mio">{b.guest && <Eye size={12} aria-label="guarda" />}{b.name}</span>
              {isText(b.emoji) ? <span>{b.emoji.slice(2)}</span> : <ReactionIcon r={b.emoji} size={44} />}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <ReactionDock uid={uid} open={open} setOpen={setOpen} onSend={(e) => sendReaction(code, e, guestName)} amici={amici} estranei={estranei} libera={estranei.length < altri.length || !altri.length} log={muted ? log.filter((x) => !x.guest || x.uid === uid) : log} unread={unread} myUid={uid} muted={muted} onMute={!guestName && (watchers > 0 || muted || log.some((x) => x.guest)) ? mute : undefined} />
    </>
  )
}

/** pulsante della chat attaccato al tuo avatar sul tavolo (se non c'è, nell'angolo del tavolo o in basso) */
export function ReactionDock({ uid, open, setOpen, onSend, log = [], unread = 0, myUid, muted = false, onMute, amici = [], estranei = [], libera = true }: { uid: string | null; /** i miei amici: solo di loro si leggono i messaggi scritti a mano */ amici?: string[]; /** chi è al tavolo e non è tra gli amici */ estranei?: { uid: string; name: string; avatar?: string }[]; /** si può scrivere: c'è almeno un amico che legge */ libera?: boolean; open: boolean; setOpen: (v: boolean) => void; onSend: (e: string) => void; log?: Msg[]; unread?: number; myUid?: string | null; /** chi guarda è silenziato */ muted?: boolean; onMute?: (on: boolean) => void }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  /** posto riservato nella barra in alto della partita: lì il pulsante non copre mai niente */
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [tab, setTab] = useState<'mie' | 'sticker' | 'frasi' | 'chat'>('mie')
  const [text, setText] = useState('')
  // gli sticker di Natale li ha chi ha aperto il regalo del 25 dicembre
  const xmas = giftOpened(totalsOf(useStats()))
  // senza quelle tolte dal bancone
  const vetrina = useVetrina()
  const sta = (r: string) => !vetrina.tolto('reazioni', r)
  const aMano = vetrina.acceso('chat')
  const stickers = (xmas ? [...REACTIONS, ...REAZIONI_NATALE] : REACTIONS).filter(sta)
  const mie = useMieReazioni(xmas)
  const logRef = useRef<HTMLDivElement>(null)
  /** al tavolo ci sono avatar da colpire */
  const canThrow = open && !!document.querySelector('[data-player-tag]')
  useEffect(() => {
    let t = 0
    let last = ''
    const tick = () => {
      const sl = document.querySelector('[data-chat-slot]') as HTMLElement | null
      setSlot((old) => (old === sl ? old : sl))
      if (sl) {
        const r = sl.getBoundingClientRect()
        const k = `${Math.round(r.left)},${Math.round(r.bottom)}`
        if (k !== last) {
          last = k
          setPos({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
        }
        t = window.setTimeout(tick, 400)
        return
      }
      const tag = (uid && document.querySelector(`[data-player-tag][data-uid="${uid}"]`)) as HTMLElement | null
      const av = tag?.firstElementChild as HTMLElement | null
      let p: { x: number; y: number } | null = null
      if (tag && av) {
        const r = av.getBoundingClientRect()
        const tr = tag.getBoundingClientRect()
        if (r.width > 0) {
          // accanto al tuo avatar: a destra del nome, se non c'è spazio a sinistra
          p = tr.right + 64 < window.innerWidth ? { x: tr.right + 30, y: r.top + r.height / 2 } : { x: Math.max(30, r.left - 30), y: r.top + r.height / 2 }
        }
      }
      if (!p) {
        // il tuo avatar non è sul tavolo (telefono, giochi di carte): angolo del tavolo appena sopra la tua mano
        const table = document.querySelector('.panno') as HTMLElement | null
        const r = table?.getBoundingClientRect()
        if (r && r.width > 0) p = { x: r.left + 34, y: r.bottom - 34 }
      }
      if (!p) {
        // in stanza c'è la barra col tasto per partire: la chat le sta sopra
        const barra = document.querySelector('.barra-sotto')?.getBoundingClientRect()
        if (barra) p = { x: window.innerWidth - 34, y: barra.top - 34 }
      }
      const k = p ? `${Math.round(p.x)},${Math.round(p.y)}` : ''
      if (k !== last) {
        last = k
        setPos(p)
      }
      t = window.setTimeout(tick, 300)
    }
    tick()
    return () => clearTimeout(t)
  }, [uid])
  useEffect(() => {
    if (open && tab === 'chat') logRef.current?.scrollTo({ top: 1e6 })
  }, [open, tab, log.length])
  // nella stanza il tasto sta nell'angolo: girando il telefono finiva fuori dallo schermo
  const [, gira] = useState(0)
  useEffect(() => {
    const su = () => gira((n) => n + 1)
    window.addEventListener('resize', su)
    return () => window.removeEventListener('resize', su)
  }, [])
  const send = (e: string) => {
    onSend(e)
    setOpen(false)
  }
  const submitText = () => {
    const v = text.trim().slice(0, MAX_TEXT)
    if (!v) return
    onSend(`t:${v}`)
    setText('')
  }
  const W = Math.min(300, window.innerWidth - 16)
  const x = pos ? pos.x : window.innerWidth - 40
  const y = pos ? pos.y : window.innerHeight - 40
  const left = Math.max(8, Math.min(window.innerWidth - W - 8, x - W / 2))
  const above = y > window.innerHeight / 2
  const tabs = [
    ['mie', 'Le tue'],
    ['sticker', 'Sticker'],
    ['frasi', 'Frasi'],
    ['chat', 'Chat'],
  ] as const
  return (
    <>
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              className="fixed z-50 rounded-3xl border border-suo/50 bg-fondo-900/95 p-2 shadow-[var(--shadow-suo)] backdrop-blur"
              style={{ left, width: W, ...(above ? { bottom: Math.max(8, window.innerHeight - y + 30) } : { top: y + (slot ? 24 : 30) }) }}
              initial={{ opacity: 0, scale: 0.6, y: above ? 20 : -20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.6, y: above ? 20 : -20 }}
              transition={{ type: 'spring', stiffness: 400, damping: 26 }}
            >
              <div className="mb-2 flex gap-1 rounded-2xl bg-fondo-950/70 p-1">
                {tabs.map(([k, l]) => (
                  <button key={k} onClick={() => setTab(k)} className={clsx('relative flex-1 rounded-xl py-1.5 text-xs font-semibold transition', tab === k ? 'tasto' : 'text-muted')}>
                    {l}
                    {k === 'chat' && unread > 0 && tab !== 'chat' && <span className="absolute right-1 top-0.5 h-2 w-2 rounded-full bg-suo" />}
                  </button>
                ))}
              </div>
              {tab === 'mie' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {mie.map((e, i) => (
                    <motion.button key={e} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1, transition: { delay: i * 0.025 } }} whileTap={{ scale: 0.85 }} onClick={() => send(e)} className="flex min-h-16 items-center justify-center rounded-2xl bg-fondo-950/60 p-1 hover:bg-white/10">
                      {isText(e) ? <span className="text-balance text-center text-xs font-semibold leading-tight">{e.slice(2)}</span> : <ReactionIcon r={e} size={54} />}
                    </motion.button>
                  ))}
                  <p className="col-span-3 px-1 text-center text-[11px] text-muted">Si scelgono nell’Armadio, scheda Reazioni</p>
                </div>
              )}
              {tab === 'sticker' && (
                <div className="grid grid-cols-4 gap-1">
                  {stickers.map((e, i) => (
                    <motion.button key={e} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1, transition: { delay: i * 0.025 } }} whileTap={{ scale: 0.85 }} onClick={() => send(e)} className="flex items-center justify-center rounded-2xl p-1 hover:bg-white/10">
                      <ReactionIcon r={e} size={48} />
                    </motion.button>
                  ))}
                  {canThrow && <p className="col-span-4 px-1 pt-1 text-center text-xs text-muted">Tocca l’avatar di un altro per lanciargli qualcosa</p>}
                </div>
              )}
              {tab === 'frasi' && (
                <div className="grid max-h-[46vh] grid-cols-2 gap-1.5 overflow-y-auto">
                  {PHRASES.filter((ph) => sta(`t:${ph}`)).map((ph, i) => (
                    <motion.button key={ph} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.02 } }} whileTap={{ scale: 0.92 }} onClick={() => send(`t:${ph}`)} className="rounded-xl border border-filo/40 bg-fondo-950/60 px-2 py-2 text-left text-xs font-semibold leading-tight hover:border-mio">
                      {ph}
                    </motion.button>
                  ))}
                </div>
              )}
              {tab === 'chat' && (
                <div>
                  <div ref={logRef} className="mb-2 flex max-h-[38vh] min-h-24 flex-col gap-1.5 overflow-y-auto px-1">
                    {log.length === 0 && <p className="py-6 text-center text-xs text-muted">Ancora nessun messaggio</p>}
                    {log.map((m) => {
                      const mine = m.uid === myUid
                      const nascosto = daNascondere(m.emoji, m.uid, myUid, amici)
                      return (
                        <div key={m.key} className={clsx('max-w-[85%] rounded-2xl px-3 py-1.5 text-sm', mine ? 'self-end rounded-br-sm bg-suo/25' : 'self-start rounded-bl-sm bg-filo/20')}>
                          {!mine && <p className="flex items-center gap-1 text-[11px] font-semibold text-mio">{m.guest && <Eye size={11} aria-label="guarda" />}{m.name}</p>}
                          {nascosto ? <p className="italic text-muted">Messaggio scritto a mano: lo leggi se siete amici</p> : <p className="break-words">{m.emoji.slice(2)}</p>}
                        </div>
                      )
                    })}
                  </div>
                  {!aMano && <p className="mb-1 rounded-xl bg-fondo-950/60 p-2 text-xs leading-snug text-muted">Per ora si parla con frasi pronte e reazioni.</p>}
                  {aMano && estranei.length > 0 && (
                    <div className="mb-2 rounded-xl bg-fondo-950/60 p-2">
                      <p className="mb-1.5 text-xs leading-snug text-muted">{libera ? 'Quello che scrivi lo leggono solo gli amici. Con gli altri usa le frasi pronte.' : 'A mano si scrive solo tra amici. Con gli altri usa le frasi pronte, o aggiungili:'}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {estranei.map((x) => (
                          <button key={x.uid} onClick={() => import('../online/friends').then((f) => { f.addFriend(x); sfx('unlock') })} className="flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-mio/60 px-3 text-xs font-semibold text-mio">
                            <UserPlus size={13} className="shrink-0" /> <span className="truncate">{x.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {aMano && libera && <form
                    className="flex gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault()
                      submitText()
                    }}
                  >
                    <input value={text} maxLength={MAX_TEXT} onChange={(e) => setText(e.target.value)} placeholder={`Scrivi ai ${BRAND.gruppo}…`} className="h-10 min-w-0 flex-1 rounded-xl border border-filo/50 bg-fondo-950/70 px-3 text-sm text-text focus:border-mio focus:outline-none" />
                    <button type="submit" aria-label="Invia" className="flex h-10 w-10 items-center justify-center rounded-xl bg-suo/80 text-white disabled:opacity-40" disabled={!text.trim()}>
                      <Send size={16} />
                    </button>
                  </form>}
                </div>
              )}
              {onMute && (
                <button onClick={() => onMute(!muted)} aria-pressed={muted} className={clsx('mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold', muted ? 'border-suo/60 text-suo' : 'border-white/15 text-muted')}>
                  {muted ? <Eye size={14} /> : <EyeOff size={14} />} {muted ? 'Fai parlare chi guarda' : 'Silenzia chi guarda'}
                </button>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {slot ? (
        createPortal(
          <motion.button
            onClick={() => setOpen(!open)}
            aria-label="Chat e reazioni"
            className="relative z-50 flex h-9 w-9 items-center justify-center rounded-full border border-suo bg-fondo-900/90 text-suo shadow-[var(--shadow-suo)]"
            animate={open ? { rotate: 15, scale: 1.1 } : { rotate: 0, scale: unread > 0 ? [1, 1.12, 1] : 1 }}
            transition={open ? { duration: 0.2 } : { scale: { repeat: Infinity, duration: 1.6 } }}
          >
            {unread > 0 ? <MessageCircle size={18} /> : <SmilePlus size={19} />}
            {unread > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-suo px-1 text-[11px] font-bold text-white">{unread}</span>}
          </motion.button>,
          slot,
        )
      ) : (
        <motion.button
          onClick={() => setOpen(!open)}
          aria-label="Chat e reazioni"
          className="fixed z-50 flex h-12 w-12 items-center justify-center rounded-full border-2 border-suo bg-fondo-900/95 text-suo shadow-[var(--shadow-suo)]"
          style={{ left: x - 24, top: y - 24 }}
          animate={open ? { rotate: 15, scale: 1.1 } : { rotate: 0, scale: [1, 1.08, 1] }}
          transition={open ? { duration: 0.2 } : { scale: { repeat: Infinity, duration: 2.4 } }}
        >
          {unread > 0 ? <MessageCircle size={22} /> : <SmilePlus size={24} />}
          {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-suo px-1 text-[11px] font-bold text-white">{unread}</span>}
        </motion.button>
      )}
    </>
  )
}
