import { AnimatePresence, motion } from 'motion/react'
import { CalendarDays, Eye, Headphones, ListMusic, Play, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { BRAND, GAME_NAMES } from '../core/brand'
import { sfx } from '../core/fx'
import { clearSaved, loadSaved } from '../core/savedGame'
import { useSettings } from '../core/settings'
import { useDiscord } from '../discord/accesso'
import { useChiamata } from '../discord/attivita'
import { firebaseEnabled } from '../online/config'
import { useCalme } from '../online/calma'
import { CalmeRow, useSegueCalme } from './Calme'
import { clearLastRoom, loadLastRoom } from '../online/lastRoom'
import { useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { GuidedCard, ReplayLastCard } from './Weekly'

/** Pezzi del menu principale: riprendi, entra col codice, stanze pubbliche, partite da guardare. */

/** Una riga sola per continuare: stanza online aperta, se no partita in sospeso, se no Rigioca (o la partita guidata per chi è nuovo) */
export function ContinueRow() {
  const [room, setRoom] = useState(false)
  const chiamata = useChiamata((c) => !!c.istanza) && firebaseEnabled
  const [saved, setSaved] = useState(() => !!loadSaved())
  useSegueCalme()
  const calme = useCalme((s) => !!s.lista?.some((c) => c.tocca))
  return (
    <>
      <RoomResumeBanner onAlive={setRoom} />
      {!room && chiamata && <TavoloChiamata />}
      {!room && !chiamata && calme && <CalmeRow />}
      {!room && !chiamata && !calme && (saved ? <ResumeBanner onDrop={() => setSaved(false)} /> : <><GuidedCard /><ReplayLastCard /></>)}
    </>
  )
}

/** Dentro Discord: chi è nella stessa chiamata si siede allo stesso tavolo con un tocco, senza codici. */
function TavoloChiamata() {
  const navigate = useNavigate()
  const { istanza, gente } = useChiamata()
  const nickname = useSettings((s) => s.nickname) || BRAND.uno
  const avatar = useMyAvatar()
  const io = useDiscord((s) => s.chi?.id)
  const [stato, setStato] = useState<'no' | 'vado' | 'errore'>('no')
  const altri = gente.filter((g) => g.id !== io).map((g) => g.nome)
  const vai = async () => {
    setStato('vado')
    try {
      const { siedi } = await import('../online/tavoloChiamata')
      navigate(`/stanza/${await siedi(istanza!, nickname, avatar)}`)
    } catch (e) {
      console.error(e)
      setStato('errore')
    }
  }
  return (
    <motion.div className="pannello pannello-acceso relative flex items-center gap-3 rounded-3xl p-3" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-black/30 text-mio"><Headphones size={24} aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <p className="font-display leading-tight">Il tavolo della chiamata</p>
        <p className="line-clamp-2 text-xs text-muted">{stato === 'errore' ? 'Non si è aperto: riprova' : !altri.length ? 'Chi apre il gioco in questa chiamata si siede con te' : altri.length > 3 ? `Con ${altri.slice(0, 2).join(', ')} e altri ${altri.length - 2}` : `Con ${altri.join(' e ')}`}</p>
      </div>
      <Button size="sm" disabled={stato === 'vado'} onClick={vai}>{stato === 'vado' ? 'Arrivo…' : 'Siediti'}</Button>
    </motion.div>
  )
}

export function JoinModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Entra in una stanza"
      footer={<Button disabled={clean.length !== 6} onClick={() => navigate(`/stanza/${clean}`)}>Entra</Button>}
    >
      <input
        autoFocus
        value={clean}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && clean.length === 6 && navigate(`/stanza/${clean}`)}
        placeholder="CODICE"
        className="h-14 w-full rounded-xl border border-suo/60 bg-fondo-950/70 text-center font-cifre text-2xl tracking-[0.5em] text-suo placeholder:text-muted/40 focus:outline-none"
      />
    </Modal>
  )
}

/** Tasto piccolo "Guarda": quante partite sono in corso, e l'elenco quando lo tocchi. */
export function LiveButton() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [rooms, setRooms] = useState<import('../online/rooms').LiveRoom[] | null>(null)
  const [now, setNow] = useState(() => Date.now())
  // l'online si carica poco dopo la Home, per non rallentarla; se tocchi il tasto, subito
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 3000)
    return () => clearTimeout(t)
  }, [])
  const on = ready || open
  useEffect(() => {
    if (!on) return
    let off: (() => void) | undefined
    let gone = false
    Promise.all([import('../online/firebase'), import('../online/rooms')])
      .then(async ([{ ensureUser }, { subscribeLive }]) => {
        const me = (await ensureUser()).uid
        if (gone) return
        off = subscribeLive((all) => {
          setNow(Date.now())
          setRooms(all.filter((r) => !r.uids.includes(me)))
        })
      })
      .catch(() => setRooms([]))
    return () => {
      gone = true
      off?.()
    }
  }, [on])
  const count = rooms?.length ?? 0
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={count ? `Guarda: ${count} ${count === 1 ? 'partita' : 'partite'} in corso` : 'Guarda le partite in corso'} className="flex min-h-9 items-center gap-1.5 rounded-full border border-filo/40 px-3 text-xs font-semibold text-mio">
        <Eye size={14} /> Guarda
        {count > 0 && <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-suo px-1 text-[11px] font-bold text-white">{count}</span>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Partite in corso">
        {!rooms ? (
          <p className="text-muted">Cerco le partite…</p>
        ) : !count ? (
          <p className="text-sm text-muted">Nessuno dei tuoi amici sta giocando online adesso.</p>
        ) : (
          <ul className="space-y-2">
            {rooms.map((r) => {
              const min = r.startedAt ? Math.max(0, Math.round((now - r.startedAt) / 60_000)) : null
              return (
                <li key={r.code} className="flex items-center gap-3 rounded-2xl border border-filo/30 bg-fondo-900/60 p-2">
                  <img src={coverUrl(r.game)} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.poteri && '⚡ '}{GAME_NAMES[r.game].classic}</p>
                    <p className="line-clamp-2 text-xs text-muted">{r.names.join(', ')}</p>
                    <p className="text-[11px] text-mio">{[r.step, min === null ? null : min < 1 ? 'appena iniziata' : `da ${min} min`].filter(Boolean).join(' · ')}</p>
                  </div>
                  <Button size="sm" onClick={() => navigate(`/stanza/${r.code}`)}>Guarda</Button>
                </li>
              )
            })}
          </ul>
        )}
      </Modal>
    </>
  )
}

const DA_ORGANIZZARE = [
  { a: '/serata', icona: ListMusic, titolo: 'Serata', testo: 'Più giochi di fila tra di voi, in una stanza. Si comincia adesso e vince chi ne porta a casa di più.' },
  { a: '/torneo', icona: Trophy, titolo: 'Torneo', testo: 'Uno contro uno su una scaletta di giochi, con tabellone, punti e coppa. Anche contro i bot.' },
  { a: '/eventi', icona: CalendarDays, titolo: 'Torneo in programma', testo: 'Fissi giorno e ora, gli altri si iscrivono e chi vince passa il turno.', online: true },
]

/** "Organizza": serata, torneo e tornei in programma in un posto solo, con la differenza spiegata. */
export function OrganizzaModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <Modal open={open} onClose={onClose} title="Organizza">
      <div className="space-y-2.5">
        {DA_ORGANIZZARE.filter((x) => !x.online || firebaseEnabled).map(({ a, icona: Icona, titolo, testo }) => (
          <button key={a} onClick={() => { sfx('tap'); navigate(a) }} className="voce-pausa flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left">
            <Icona size={24} className="shrink-0 text-oro" aria-hidden />
            <span className="min-w-0">
              <span className="block font-display text-lg leading-tight">{titolo}</span>
              <span className="mt-0.5 block text-sm leading-snug text-muted">{testo}</span>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  )
}

type PublicRoomT = import('../online/rooms').PublicRoom

export function PublicRoomsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [rooms, setRooms] = useState<PublicRoomT[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    let unsub: (() => void) | undefined
    let alive = true
    setError(null)
    ;(async () => {
      const [{ ensureUser, firebaseEnabled }, { subscribePublicRooms }] = await Promise.all([import('../online/firebase'), import('../online/rooms')])
      if (!firebaseEnabled) throw new Error('Online non configurato')
      await ensureUser()
      if (!alive) return
      unsub = subscribePublicRooms(setRooms)
    })().catch((e) => setError(String((e as Error).message).includes('ermission') ? 'Le stanze aperte per ora non rispondono. Riprova più tardi o entra con un codice.' : (e as Error).message))
    return () => {
      alive = false
      unsub?.()
    }
  }, [open])

  return (
    <Modal open={open} onClose={onClose} title="Stanze aperte">
      {error ? (
        <p className="text-sm text-suo">{error}</p>
      ) : !rooms ? (
        <p className="text-muted">Cerco stanze aperte…</p>
      ) : rooms.length === 0 ? (
        <p className="text-sm text-muted">Nessuna stanza aperta adesso. Qui trovi quelle dei tuoi amici e quelle aperte a tutti. Creane una tu, e in “Chi la vede” scegli Amici.</p>
      ) : (
        <ul className="space-y-2">
          {rooms.map((r, i) => (
            <motion.li key={r.code} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex items-center gap-3 rounded-2xl border border-filo/30 bg-fondo-900/60 p-2">
              <img src={coverUrl(r.game)} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate font-semibold">
                  {r.tour ? `Torneo ${BRAND.dei}` : r.daScegliere ? 'Gioco da scegliere' : GAME_NAMES[r.game].classic}
                  {r.poteri && <span className="shrink-0 rounded-full bg-oro px-1.5 py-0.5 font-cifre text-[11px] font-bold text-fondo-950">⚡ POTERI</span>}
                </p>
                <p className="truncate text-xs text-muted">di {r.hostName} · {r.players}/{r.n} giocatori</p>
              </div>
              <Button size="sm" onClick={() => navigate(`/stanza/${r.code}`)}>Entra</Button>
            </motion.li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

/** Torna al tavolo: l'ultima partita online ancora aperta (app chiusa, telefono bloccato, pagina ricaricata) */
function RoomResumeBanner({ onAlive }: { onAlive?: (on: boolean) => void }) {
  const navigate = useNavigate()
  const [last, setLast] = useState(() => loadLastRoom())
  const [alive, setAlive] = useState(false)
  useEffect(() => {
    if (!last) return
    let off = () => {}
    let stop = false
    Promise.all([import('../online/firebase'), import('../online/rooms')])
      .then(async ([fb, rooms]) => {
        const u = await fb.ensureUser()
        if (stop) return
        off = rooms.subscribeRoom(last.code, (r) => {
          const ok = !!r && r.status !== 'finished' && r.seats.some((x) => x?.uid === u.uid)
          setAlive(ok)
          if (!ok && r !== undefined) clearLastRoom(last.code)
        })
      })
      .catch(() => {})
    return () => {
      stop = true
      off()
    }
  }, [last])
  const shown = !!last && alive
  useEffect(() => onAlive?.(shown), [shown, onAlive])
  if (!last || !alive) return null
  return (
    <motion.div className="pannello pannello-acceso relative flex items-center gap-3 overflow-hidden rounded-3xl p-3" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
      <img src={coverUrl(last.game)} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover max-[359px]:hidden" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-cifre text-[11px] uppercase tracking-widest text-suo">
          <span className="h-2 w-2 animate-pulse rounded-full bg-suo" /> Stanza aperta
        </p>
        <p className="line-clamp-2 font-display leading-tight">{last.label}</p>
        <p className="line-clamp-2 text-xs text-muted">Stanza {last.code} · ti stanno aspettando</p>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        <Button size="sm" icon={<Play size={14} />} onClick={() => navigate(`/stanza/${last.code}`)}>
          <span>Torna<span className="max-sm:hidden"> al tavolo</span></span>
        </Button>
        <button
          className="text-xs text-muted underline-offset-2 hover:underline"
          onClick={() => {
            clearLastRoom()
            setLast(null)
          }}
        >
          Lascia perdere
        </button>
      </div>
    </motion.div>
  )
}

function ResumeBanner({ onDrop }: { onDrop?: () => void }) {
  const navigate = useNavigate()
  const [saved, setSaved] = useState(() => loadSaved())
  if (!saved) return null
  const g = saved.cfg.game
  const others = saved.cfg.seats.filter((_, i) => i !== (saved.cfg.mySeat ?? 0)).map((x) => x.name)
  const who = saved.cfg.mode === 'local' ? 'passa il telefono' : `contro ${others.join(', ')}`
  const ago = Math.max(1, Math.round((Date.now() - saved.t) / 60_000))
  return (
    <AnimatePresence>
      <motion.div className="pannello relative flex items-center gap-3 overflow-hidden rounded-3xl p-3" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, height: 0 }}>
        <img src={coverUrl(g)} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover max-[359px]:hidden" />
        <div className="min-w-0 flex-1">
          <p className="font-cifre text-[11px] uppercase tracking-widest text-mio">Partita in sospeso</p>
          <p className="line-clamp-2 font-display leading-tight">{GAME_NAMES[g].classic}</p>
          <p className="line-clamp-2 text-xs text-muted">
            {who} · {ago < 60 ? `${ago} min fa` : ago < 1440 ? `${Math.round(ago / 60)} h fa` : `${Math.round(ago / 1440)} g fa`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <Button size="sm" icon={<Play size={14} />} onClick={() => navigate('/partita', { state: { ...saved.cfg, resume: saved.moves } })}>
            Riprendi
          </Button>
          <button
            className="text-xs text-muted underline-offset-2 hover:underline"
            onClick={() => {
              clearSaved()
              setSaved(null)
              onDrop?.()
            }}
          >
            Lascia perdere
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
