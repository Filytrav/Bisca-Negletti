import clsx from 'clsx'
import { staleOrMessage } from '../core/lazy'
import { Crown, LogOut, Plus, Swords, Trash2, Trophy as TrophyIcon, UserPlus, Users } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { BRAND, GAME_NAMES } from '../core/brand'
import { championOf, key as bKey, myMatch, placeOf, PENDING, roundName } from '../core/bracket'
import { describeOpts } from '../core/gameOptions'
import { useSettings } from '../core/settings'
import { useStats } from '../core/stats'
import { buildSequence, PRESETS, totalMatches, type TourCounts, type TourOpts } from '../core/tournament'
import { firebaseEnabled } from '../online/config'
import type { NegEvent } from '../online/events'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Cerimonia, conPremi } from '../play/Premiazione'
import { Button } from '../ui/Button'
import { Panel, Screen, StickyBar, StickySpacer } from '../ui/Screen'
import { eventCup, TrophyCup } from '../ui/TrophyCup'
import { PrizeBox } from '../ui/PrizeBox'
import { setMusicScene } from '../core/music'
import { isXmas } from '../core/natale'
import { Seg, Toggle } from '../ui/Controlli'
import { Modal } from '../ui/Modal'
import { ScalettaEditor } from './Tournament'
import { DEFAULT_PRIZE, PrizeEditor, type Prize } from './PrizeEditor'
import { PlayerProfileModal } from './ProfileStats'
import { Vuoto } from '../ui/Vuoto'

/* ——— utilità ——— */

const fmtDate = (t: number) => new Date(t).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** ora corrente che si aggiorna ogni secondo (per i countdown) */
function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

export function Countdown({ to, big }: { to: number; big?: boolean }) {
  const now = useNow()
  const left = Math.max(0, to - now)
  const d = Math.floor(left / 86400000)
  const h = Math.floor((left % 86400000) / 3600000)
  const m = Math.floor((left % 3600000) / 60000)
  const s = Math.floor((left % 60000) / 1000)
  const parts: [number, string][] = d ? [[d, 'g'], [h, 'h'], [m, 'm']] : [[h, 'h'], [m, 'm'], [s, 's']]
  if (!left) return <span className={clsx('font-display text-suo', big ? 'text-2xl' : 'text-sm')}>Si parte!</span>
  return (
    <span className={clsx('inline-flex items-baseline gap-1 font-display tabular', big ? 'text-3xl' : 'text-sm')}>
      {parts.map(([v, u]) => (
        <span key={u}>
          <span className="text-mio">{String(v).padStart(2, '0')}</span>
          <span className={clsx('text-muted', big ? 'text-sm' : 'text-[11px]')}>{u}</span>
        </span>
      ))}
    </span>
  )
}

const statusOf = (e: NegEvent, now: number) => (e.status === 'done' ? 'Concluso' : e.status === 'running' ? 'In corso' : now >= e.startAt ? 'Sta per iniziare' : 'Iscrizioni aperte')

function useEvents() {
  const [list, setList] = useState<NegEvent[] | null>(null)
  useEffect(() => {
    if (!firebaseEnabled) return setList([])
    let off: (() => void) | undefined
    let dead = false
    import('../online/events').then((m) => {
      if (!dead) off = m.subscribeEvents(setList)
    })
    return () => {
      dead = true
      off?.()
    }
  }, [])
  return list
}

function useUid() {
  const [uid, setUid] = useState<string | null>(null)
  useEffect(() => {
    if (!firebaseEnabled) return
    import('../online/firebase').then((m) => m.ensureUser().then((u) => setUid(u.uid))).catch(() => {})
  }, [])
  return uid
}

/** Eventi finiti a cui ho partecipato: coppa (o targa) in bacheca, una volta sola. Vale anche solo aprendo la Home. */
function usePrizes(list: NegEvent[] | null, uid: string | null) {
  const addTrophy = useStats((s) => s.addTrophy)
  useEffect(() => {
    if (!uid) return
    for (const e of list ?? []) {
      if (e.status !== 'done' || !e.participants?.[uid] || !e.bracket || !e.size) continue
      const of = Object.keys(e.participants).length
      const place = placeOf(e.bracket, e.size, uid) ?? of
      addTrophy({
        id: `evento-${e.id}`,
        name: e.name,
        kind: 'evento',
        place,
        of,
        date: Date.now(),
        games: [...new Set(e.seq.map((m) => m.game))],
        color: place === 1 ? e.prize.color : place === 2 ? 'argento' : 'bronzo',
        emblem: e.prize.emblem,
        ...(e.prize.emblemBg ? { emblemBg: e.prize.emblemBg } : {}),
        ...(e.prize.natale ? { natale: true } : {}),
        ...(place === 1 && e.prize.natale ? { frame: 'natale-re' } : place === 1 && e.prize.frame ? { frame: `ev-${e.prize.color}` } : {}),
      })
    }
  }, [list, uid, addTrophy])
}

/** la Coppa di Natale in programma o in corso */
const xmasCup = (list: NegEvent[] | null) => list?.find((e) => e.prize.natale && e.status !== 'done')

/** Tasto del banner di Natale: porta alla Coppa se c'è, altrimenti alla pagina di Natale con i premi. */
export function XmasCupButton() {
  const navigate = useNavigate()
  const cup = xmasCup(useEvents())
  return (
    <Button size="sm" variant="ghost" onClick={() => navigate(cup ? `/evento/${cup.id}` : '/natale')}>
      Coppa
    </Button>
  )
}

/** Riga della Coppa nella pagina di Natale: data e iscrizione, oppure "data in arrivo". */
export function XmasCupLine() {
  const navigate = useNavigate()
  const list = useEvents()
  const cup = xmasCup(list)
  if (!list) return <p className="mt-1 text-sm text-muted">Cerco la data…</p>
  if (!cup) return <p className="mt-1 text-sm text-muted">Data in arrivo: quando è fissata la trovi qui e tra i Tornei in programma.</p>
  return (
    <button onClick={() => navigate(`/evento/${cup.id}`)} className="mt-2 flex w-full items-center gap-3 rounded-2xl border border-oro/50 bg-oro/10 px-3 py-2 text-left">
      <div className="min-w-0 flex-1">
        <p className="truncate font-display">{cup.name}</p>
        <p className="text-xs text-muted">
          {fmtDate(cup.startAt)} · {Object.keys(cup.participants ?? {}).length}/{cup.maxPlayers} iscritti
        </p>
        {cup.status === 'open' ? <Countdown to={cup.startAt} /> : <p className="text-xs text-suo">In corso</p>}
      </div>
      <span className="shrink-0 text-sm text-mio">Apri</span>
    </button>
  )
}

/* ——— elenco ——— */

export default function EventsScreen() {
  const list = useEvents()
  const uid = useUid()
  usePrizes(list, uid)
  const now = useNow(30000)
  return (
    <Screen title="Tornei in programma" back="/">
      <p className="-mt-4 mb-5 text-muted">Tornei fissati a un giorno e un’ora: ti iscrivi, parte il countdown e all’ora giusta si gioca a eliminazione diretta. In palio coppe e cornici.</p>
      <Link to="/evento/nuovo" className="mb-6 block">
        <Button className="w-full" icon={<Plus size={18} />}>
          Programma un torneo
        </Button>
      </Link>
      {list === null && <p className="text-muted">Carico i tornei…</p>}
      {list?.length === 0 && <Vuoto chi="don" tasto="Fai un torneo adesso" a="/torneo">{firebaseEnabled ? 'Nessun torneo in programma. Fissane uno e invita gli amici, che il mazzo lo porto io.' : 'I tornei in programma si giocano online, e in questa versione l’online è spento. Un torneo coi bot però si fa subito.'}</Vuoto>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {list?.map((e, i) => (
          <EventCard key={e.id} e={e} uid={uid} now={now} index={i} />
        ))}
      </div>
    </Screen>
  )
}

function EventCard({ e, uid, now, index }: { e: NegEvent; uid: string | null; now: number; index: number }) {
  const n = Object.keys(e.participants ?? {}).length
  const joined = !!uid && !!e.participants?.[uid]
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}>
      <Link to={`/evento/${e.id}`} className={clsx('pannello flex items-center gap-3 rounded-3xl p-4 transition hover:-translate-y-0.5', e.status === 'running' && 'pannello-acceso')}>
        <TrophyCup color={e.prize.color} emblem={e.prize.emblem} emblemBg={e.prize.emblemBg} size={56} kind={eventCup(e.prize)} />
        <div className="min-w-0 flex-1">
          <p className={clsx('font-cifre text-[11px] uppercase tracking-widest', e.status === 'running' ? 'text-suo' : e.status === 'done' ? 'text-muted' : 'text-oro')}>{statusOf(e, now)}</p>
          <h2 className="truncate font-display text-lg">{e.name}</h2>
          <p className="truncate text-xs text-muted">
            {fmtDate(e.startAt)} · {n}/{e.maxPlayers} iscritti{joined ? ' · ci sei' : ''}
          </p>
          {e.status === 'open' && <Countdown to={e.startAt} />}
        </div>
      </Link>
    </motion.div>
  )
}

/** Riga della fascia eventi in Home: un torneo a cui ti puoi iscrivere o a cui sei iscritto; se non c'è, niente. */
export function TourLine() {
  const list = useEvents()
  const uid = useUid()
  usePrizes(list, uid)
  const navigate = useNavigate()
  const joined = (e: NegEvent) => !!(uid && e.participants?.[uid])
  const count = (e: NegEvent) => Object.keys(e.participants ?? {}).length
  const open = (list ?? []).filter((e) => (e.status !== 'done' && joined(e)) || (e.status === 'open' && count(e) < e.maxPlayers))
  const next = open.find((e) => e.status === 'running') ?? open.find(joined) ?? open[0]
  if (!next) return null
  const live = next.status === 'running'
  return (
    <button data-tour-line onClick={() => navigate(`/evento/${next.id}`)} className="flex w-full items-center gap-3 px-3 py-2 text-left">
      <span className="flex w-9 shrink-0 justify-center">
        <TrophyCup color={next.prize.color} emblem={next.prize.emblem} emblemBg={next.prize.emblemBg} size={34} kind={eventCup(next.prize)} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-sm leading-tight">{next.name}</span>
        {live ? (
          <span className="block text-[11px] text-suo">Il torneo è iniziato</span>
        ) : (
          <span className="flex items-center gap-1.5 text-[11px] text-muted">
            <Countdown to={next.startAt} /> · {count(next)}/{next.maxPlayers}
            {open.length > 1 && (open.length === 2 ? ' · e un altro' : ` · altri ${open.length - 1}`)}
          </span>
        )}
      </span>
      <span className={clsx('shrink-0 rounded-full px-3 py-1 text-xs font-semibold', live ? 'bg-suo text-fondo-950' : joined(next) ? 'bg-mio/15 text-mio' : 'bg-oro text-fondo-950')}>{live ? 'Entra' : joined(next) ? '✓ Iscritto' : 'Iscriviti'}</span>
    </button>
  )
}

/* ——— crea ——— */

const pad = (n: number) => String(n).padStart(2, '0')
const localInput = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function EventCreate() {
  const navigate = useNavigate()
  const nickname = useSettings((s) => s.nickname) || BRAND.uno
  const avatar = useMyAvatar()
  /** Coppa di Natale: premi fissi. Si può scegliere solo durante l'evento */
  const [natale, setNatale] = useState(false)
  const [name, setName] = useState('')
  const [when, setWhen] = useState(() => localInput(Math.ceil((Date.now() + 86400000) / 1800000) * 1800000))
  const [maxPlayers, setMax] = useState(4)
  const [counts, setCounts] = useState<TourCounts>(PRESETS[0].counts)
  const [gameOpts, setGameOpts] = useState<TourOpts>({})
  const [shuffled, setShuffled] = useState(false)
  const [prize, setPrize] = useState<Prize>(DEFAULT_PRIZE)
  const [frame, setFrame] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const total = totalMatches(counts)
  const startAt = new Date(when).getTime()

  const create = async () => {
    setError(null)
    if (!name.trim()) return setError('Dai un nome al torneo')
    if (!(startAt > Date.now() + 60000)) return setError('Scegli un orario nel futuro')
    if (total < 1) return setError('Metti almeno una partita in scaletta')
    setBusy(true)
    try {
      const m = await import('../online/events')
      const seq = buildSequence(counts, shuffled, startAt, gameOpts)
      const id = await m.createEvent(
        { name: name.trim().slice(0, 40), createdByName: nickname, startAt, maxPlayers, seq, prize: natale ? { color: 'oro', emblem: 'logo', frame: true, natale: true } : { ...prize, frame } },
        { name: nickname, avatar, at: Date.now() },
      )
      navigate(`/evento/${id}`, { replace: true })
    } catch (e) {
      setError(staleOrMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen title="Nuovo torneo" back="/eventi">
      <Panel>
        <label className="block">
          <span className="mb-2 block font-cifre text-[11px] uppercase tracking-widest text-muted">Nome</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Coppa del Venerdì" className="h-12 w-full rounded-xl border border-filo/50 bg-fondo-950/70 px-4 text-base text-text placeholder:text-muted/50 focus:border-mio focus:outline-none" />
        </label>
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
          <label className="block">
            <span className="mb-2 block font-cifre text-[11px] uppercase tracking-widest text-muted">Quando</span>
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="h-12 rounded-xl border border-filo/50 bg-fondo-950/70 px-3 text-base text-text [color-scheme:dark] focus:border-mio focus:outline-none" />
          </label>
          <div>
            <span className="mb-2 block font-cifre text-[11px] uppercase tracking-widest text-muted">Posti</span>
            <Seg options={[[2, '2'], [4, '4'], [8, '8'], [16, '16']]} value={maxPlayers} onChange={(v) => setMax(v as number)} />
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">Eliminazione diretta: ogni sfida è un torneo uno contro uno con la scaletta qui sotto. Se gli iscritti sono dispari, qualcuno passa il primo turno.</p>
      </Panel>

      <div className="mt-6">
        <ScalettaEditor counts={counts} setCounts={setCounts} gameOpts={gameOpts} setGameOpts={setGameOpts} shuffled={shuffled} setShuffled={setShuffled} />
      </div>

      <Panel className="mt-6">
        <h2 className="mb-3 font-cifre text-[11px] uppercase tracking-widest text-muted">Premio</h2>
        {isXmas() && (
          <div className="mb-4">
            <Seg
              options={[['natale', 'Coppa di Natale'], ['mia', 'Coppa personalizzata']]}
              value={natale ? 'natale' : 'mia'}
              onChange={(v) => {
                setNatale(v === 'natale')
                if (v === 'natale' && !name.trim()) setName('Coppa di Natale')
              }}
            />
          </div>
        )}
        {!natale && (
          <PrizeEditor value={prize} onChange={setPrize} kind="evento">
            <Toggle
              nome="Il vincitore riceve anche la cornice del torneo"
              label={<span className="flex items-center gap-3 text-sm"><Avatar name={nickname} avatar={`${avatar.split('~')[0]}~ev-${prize.color}`} size={28} /> Il vincitore riceve anche la cornice del torneo</span>}
              checked={frame}
              onChange={setFrame}
            />
          </PrizeEditor>
        )}
        <PrizeBox className={natale ? '' : 'mt-5'} prize={natale ? { color: 'oro', emblem: 'logo', natale: true } : { ...prize, frame }} avatar={avatar} />
        {error && <p className="mt-4 text-sm text-suo">{error}</p>}
      </Panel>
      <StickySpacer />
      <StickyBar
        summary={
          <>
            <span className="font-semibold text-text">{maxPlayers} posti</span> · {Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)} partite a sfida
            {error && <span className="block text-suo">{error}</span>}
          </>
        }
      >
        <Button size="lg" onClick={create} disabled={busy}>
          {busy ? 'Creo…' : 'Programma il torneo'}
        </Button>
      </StickyBar>
    </Screen>
  )
}

/* ——— pagina dell'evento ——— */

export function EventPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const uid = useUid()
  const now = useNow()
  const nickname = useSettings((s) => s.nickname) || BRAND.uno
  const avatar = useMyAvatar()
  const [e, setE] = useState<NegEvent | null | undefined>(undefined)
  const [elimino, setElimino] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [profile, setProfile] = useState<string | null>(null)

  useEffect(() => {
    if (!firebaseEnabled || !id) return setE(null)
    let off: (() => void) | undefined
    let dead = false
    import('../online/events').then((m) => {
      if (!dead) off = m.subscribeEvent(id, setE)
    })
    return () => {
      dead = true
      off?.()
    }
  }, [id])

  // la Coppa di Natale ha la musica di Natale
  const xmas = !!e?.prize.natale
  useEffect(() => {
    if (!xmas) return
    setMusicScene('natale')
    return () => setMusicScene('menu')
  }, [xmas])

  // all'ora di inizio il primo che guarda chiude le iscrizioni e crea il tabellone
  const due = !!e && e.status === 'open' && now >= e.startAt
  useEffect(() => {
    if (due && e) import('../online/events').then((m) => m.startEvent(e.id)).catch(() => {})
  }, [due, e])

  usePrizes(e ? [e] : null, uid)

  const [premi, setPremi] = useState(false)
  const mine = useMemo(() => (e?.bracket && e.size && uid ? myMatch(e.bracket, e.size, uid) : null), [e, uid])

  if (e === undefined) return <Screen title="Torneo in programma" back="/eventi"><p className="text-muted">Carico…</p></Screen>
  if (e === null) return <Screen title="Torneo in programma" back="/eventi"><p className="text-muted">Torneo non trovato.</p></Screen>

  const players = Object.entries(e.participants ?? {}).sort((a, b) => a[1].at - b[1].at)
  const joined = !!uid && !!e.participants?.[uid]
  const full = players.length >= e.maxPlayers
  const isOwner = uid === e.createdBy
  const nameOf = (u: string | null) => (u === null ? 'Turno libero' : u === PENDING ? '…' : u.startsWith('bot:') ? u.slice(4) : e.participants?.[u]?.name ?? BRAND.uno)
  const champ = e.bracket && e.size ? championOf(e.bracket, e.size) : null
  /** i primi quattro: chi perde in semifinale è terzo a pari merito */
  const podio = e.status === 'done' && champ ? Object.keys(e.participants ?? {}).map((u) => ({ u, posto: placeOf(e.bracket!, e.size!, u) ?? 99 })).filter((x) => x.posto <= 4).sort((a, b) => a.posto - b.posto) : []

  const act = async (fn: () => Promise<unknown>) => {
    setError(null)
    setBusy(true)
    try {
      await fn()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const play = () =>
    act(async () => {
      if (!mine || !e.bracket) return
      const existing = e.bracket[mine.key]?.room
      if (existing) return navigate(`/stanza/${existing}`)
      const { createRoom } = await import('../online/rooms')
      const R = Math.log2(e.size!)
      const tourName = `${e.name} · ${roundName(mine.round, R)}`
      const code = await createRoom(e.seq[0].game, 2, nickname, e.seq[0].opts, avatar, { tour: { name: tourName, event: { id: e.id, match: mine.key }, ...(e.prize.natale ? { natale: true } : {}), seq: e.seq, idx: 0, phase: 'board', results: {} } })
      const m = await import('../online/events')
      const used = await m.claimMatchRoom(e.id, mine.key, code)
      navigate(`/stanza/${used}`)
    })

  return (
    <>
    {premi && (
      <Cerimonia
        nome={e.name}
        gara={podio.map(({ u, posto }) => ({ seat: { name: nameOf(u), avatar: e.participants?.[u]?.avatar, kind: 'human' }, posto, io: u === uid }))}
        coppa={{ color: e.prize.color, emblem: e.prize.emblem, emblemBg: e.prize.emblemBg, kind: eventCup(e.prize) }}
        titolo={champ === uid ? 'Hai vinto il torneo!' : `Vince ${nameOf(champ ?? '')}`}
        chiudi="Tabellone"
        onChiudi={() => setPremi(false)}
      />
    )}
    <Screen title="Torneo in programma" back="/eventi">
      <div className="mb-6 flex flex-col items-center text-center">
        <motion.div initial={{ scale: 0.6, rotate: -10, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 13 }}>
          <TrophyCup color={e.prize.color} emblem={e.prize.emblem} emblemBg={e.prize.emblemBg} size={130} kind={eventCup(e.prize)} />
        </motion.div>
        <p className="mt-2 font-cifre text-[11px] uppercase tracking-widest text-oro">{statusOf(e, now)}</p>
        <h1 className="font-display text-3xl insegna">{e.name}</h1>
        <p className="text-sm text-muted">
          {fmtDate(e.startAt)} · organizza {e.createdByName}
        </p>
        {e.status === 'open' && (
          <div className="mt-3">
            <Countdown to={e.startAt} big />
          </div>
        )}
      </div>

      {e.status === 'done' && champ && (
        <Panel className="mb-6 text-center">
          <Crown size={28} className="mx-auto text-oro" />
          <p className="font-display text-2xl">{champ === uid ? 'Hai vinto il torneo!' : `Vince ${nameOf(champ)}`}</p>
          {joined && <p className="mt-1 text-sm text-muted">{e.prize.natale ? (champ === uid ? 'Sei il Re del Natale: la coppa è nel Profilo, cornice e dorso nell’Armadio.' : 'La targa di Natale è nella tua bacheca trofei (Profilo).') : 'Il premio è nella tua bacheca trofei (Profilo).'}</p>}
          {podio.length > 1 && conPremi() && <Button className="mx-auto mt-3" icon={<TrophyIcon size={18} />} onClick={() => setPremi(true)}>Guarda la premiazione</Button>}
        </Panel>
      )}

      {mine && (
        <motion.div className="pannello pannello-acceso mb-6 flex items-center gap-3 rounded-3xl p-4" initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          <Swords size={28} className="shrink-0 text-suo" />
          <div className="min-w-0 flex-1">
            <p className="font-cifre text-[11px] uppercase tracking-widest text-suo">La tua sfida · {roundName(mine.round, Math.log2(e.size!))}</p>
            <p className="truncate font-display text-lg">Tu contro {nameOf(mine.opp)}</p>
          </div>
          <Button onClick={play} disabled={busy}>
            {e.bracket?.[mine.key]?.room ? 'Entra' : 'Gioca'}
          </Button>
        </motion.div>
      )}

      <Panel className="mb-6">
        <PrizeBox prize={e.prize} avatar={avatar} />
      </Panel>

      {e.bracket && e.size && <BracketView e={e} uid={uid} nameOf={nameOf} />}

      <Panel className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-cifre text-[11px] uppercase tracking-widest text-muted">
            <Users size={14} /> Iscritti
          </h2>
          <span className="font-cifre text-xs text-mio">
            {players.length}/{e.maxPlayers}
          </span>
        </div>
        <div className="flex flex-wrap gap-3">
          {players.map(([u, p]) => (
            <button key={u} onClick={() => setProfile(u)} className="flex w-16 flex-col items-center gap-1" aria-label={`Profilo di ${p.name}`}>
              <Avatar name={p.name} avatar={p.avatar} size={40} />
              <span className="w-full truncate text-center text-[11px]">{u === uid ? 'Tu' : p.name}</span>
            </button>
          ))}
        </div>
        {e.status === 'open' && (
          <div className="mt-4 flex flex-wrap gap-2">
            {joined ? (
              <Button variant="ghost" icon={<LogOut size={16} />} disabled={busy} onClick={() => act(() => import('../online/events').then((m) => m.leaveEvent(e.id)))}>
                Annulla iscrizione
              </Button>
            ) : (
              <Button icon={<UserPlus size={16} />} disabled={busy || full} onClick={() => act(() => import('../online/events').then((m) => m.joinEvent(e.id, { name: nickname, avatar, at: Date.now() })))}>
                {full ? 'Posti esauriti' : 'Iscriviti'}
              </Button>
            )}
            {isOwner && (
              <Button variant="danger" icon={<Trash2 size={16} />} disabled={busy} onClick={() => setElimino(true)}>
                Elimina
              </Button>
            )}
          </div>
        )}
        <Modal
          open={elimino}
          onClose={() => setElimino(false)}
          title="Elimini il torneo?"
          footer={<><Button variant="danger" disabled={busy} onClick={() => { setElimino(false); act(() => import('../online/events').then((m) => m.deleteEvent(e.id)).then(() => navigate('/eventi', { replace: true }))) }}>Elimina</Button><Button onClick={() => setElimino(false)}>Tienilo</Button></>}
        >
          <p>{players.length > 1 ? 'Sparisce anche per chi si è iscritto.' : 'Sparisce dall’elenco.'} Non si può tornare indietro.</p>
        </Modal>
        {due && players.length < 2 && <p className="mt-3 text-sm text-muted">Serve almeno un altro iscritto per partire.</p>}
        {error && <p className="mt-3 text-sm text-suo">{error}</p>}
      </Panel>

      <Panel className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 font-cifre text-[11px] uppercase tracking-widest text-muted">
          <TrophyIcon size={14} /> Scaletta di ogni sfida
        </h2>
        <ul className="space-y-2">
          {e.seq.map((m, i) => (
            <li key={i} className="flex items-center gap-3">
              <img src={coverUrl(m.game)} alt="" className="h-7 w-9 rounded-md object-cover" />
              <span className="text-sm">
                {i + 1}. {GAME_NAMES[m.game].classic}
                {describeOpts(m.game, m.opts) && <span className="ml-1.5 text-xs text-mio">{describeOpts(m.game, m.opts)}</span>}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
      <PlayerProfileModal uid={profile} me={uid} onClose={() => setProfile(null)} />
    </Screen>
    </>
  )
}

/** tabellone a eliminazione: una colonna per turno */
function BracketView({ e, uid, nameOf }: { e: NegEvent; uid: string | null; nameOf: (u: string | null) => string }) {
  const R = Math.log2(e.size!)
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <div className="flex min-w-max gap-4">
        {Array.from({ length: R }, (_, r) => (
          <div key={r} className="flex w-44 flex-col justify-around gap-3">
            <p className="text-center font-cifre text-[11px] uppercase tracking-widest text-muted">{roundName(r, R)}</p>
            {Array.from({ length: e.size! / 2 ** (r + 1) }, (_, i) => {
              const m = e.bracket![bKey(r, i)]
              return (
                <div key={i} className={clsx('rounded-2xl border bg-fondo-900/60 p-2 text-sm', (m.a === uid || m.b === uid) && m.winner === undefined ? 'border-suo/70' : 'border-white/10')}>
                  {[m.a, m.b].map((p, k) => (
                    <p key={k} className={clsx('flex items-center justify-between gap-2 truncate px-1', m.winner !== undefined && m.winner === p ? 'font-semibold text-oro' : m.winner !== undefined ? 'text-muted line-through' : '', p === uid && 'text-mio')}>
                      <span className="truncate">{p === uid ? 'Tu' : nameOf(p)}</span>
                      {m.scores && m.winner !== undefined && p !== null && <span className="tabular text-xs">{m.scores[k]}</span>}
                    </p>
                  ))}
                  {m.room && m.winner === undefined && <p className="mt-1 text-center text-[11px] text-suo">in gioco · {m.room}</p>}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
