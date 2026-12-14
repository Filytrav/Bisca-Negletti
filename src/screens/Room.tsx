import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Bot, Copy, Crown, Play as PlayIcon, Share2, SmilePlus, UserX, Globe } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { BOTS, GAME_NAMES, type BotLevel } from '../core/brand'
import { SOLO_GAMES, teamOf, teamOfIn, type GameResult } from '../core/engine'
import { sfx } from '../core/fx'
import { useSettings } from '../core/settings'
import { ensureUser, firebaseEnabled } from '../online/firebase'
import { recordOnlineResult } from '../online/profiles'
import { publishRoom, setRoomPublic, unpublishRoom, claimHost, deleteRoom, effectiveHost, joinRoom, leaveSeat, rematchRoom, saveTourResult, sendReaction, setSeat, shareLink, showTourBoard, startRoom, startTourMatch, subscribeReactions, subscribeRoom, trackPresence, type Reaction, type Room as RoomT } from '../online/rooms'
import { toResult, type TourResult } from '../core/tournament'
import { STICKERS, stickerUrl } from '../core/art'
import { GameView } from '../play/GameView'
import { CoinToss, codeSeed, tossFace } from '../play/CoinToss'
import { MatchSplash, TournamentBoard } from '../play/TournamentBoard'
import type { MatchConfig } from '../play/useMatch'
import { Avatar, avatarId } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Panel, Screen } from '../ui/Screen'

const REACTIONS = Object.keys(STICKERS).map((k) => `s:${k}`)

function ReactionIcon({ r, size }: { r: string; size: number }) {
  if (r.startsWith('s:')) return <img src={stickerUrl(r.slice(2))} alt={STICKERS[r.slice(2)] ?? ''} width={size} height={size} />
  return <span style={{ fontSize: size * 0.7 }}>{r}</span>
}
const BOT_REPLACE_MS = 60_000

export default function Room() {
  const { code = '' } = useParams()
  const nickname = useSettings((s) => s.nickname) || 'Negletto'
  const myAvatar = avatarId(useSettings((s) => s.avatar))
  const [room, setRoom] = useState<RoomT | null | undefined>(undefined)
  const [uid, setUid] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!firebaseEnabled) return
    let offRoom = () => {}
    let offPresence: (() => void) | undefined
    ensureUser()
      .then((u) => {
        setUid(u.uid)
        return joinRoom(code, nickname, myAvatar)
      })
      .then(async () => {
        offRoom = subscribeRoom(code, setRoom)
        offPresence = await trackPresence(code)
      })
      .catch((e) => {
        setError((e as Error).message)
        offRoom = subscribeRoom(code, setRoom)
      })
    return () => {
      offRoom()
      offPresence?.()
    }
  }, [code, nickname])

  // uscendo dalla lobby: l'host rimasto solo chiude la stanza, gli altri liberano il posto
  const latest = useRef<{ room: RoomT | null | undefined; uid: string | null }>({ room: undefined, uid: null })
  latest.current = { room, uid }
  useEffect(
    () => () => {
      const { room: r, uid: me } = latest.current
      if (!r || !me || r.status !== 'lobby') return
      const seat = r.seats.findIndex((s) => s?.uid === me)
      const others = r.seats.some((s) => s?.kind === 'human' && s.uid !== me)
      if (r.host === me && !others) deleteRoom(r.code).catch(() => {})
      else if (seat >= 0 && r.host !== me) leaveSeat(r.code, seat).catch(() => {})
    },
    [],
  )

  // se l'host sparisce per più di 8 secondi, il primo giocatore presente prende il suo posto
  const hostNow = room ? effectiveHost(room) : null
  useEffect(() => {
    if (!room || !uid || hostNow !== uid || room.host === uid) return
    const t = setTimeout(() => claimHost(room.code).catch(() => {}), 8000)
    return () => clearTimeout(t)
  }, [room, uid, hostNow])

  if (!firebaseEnabled) return <Message title="Online non attivo" text="Per giocare online va configurato Firebase: trovi i passaggi nel README del progetto." />
  if (room === null) return <Message title="Stanza non trovata" text={`Nessuna stanza con codice ${code}.`} />
  if (room === undefined || !uid) return <Message title="Mi collego…" text={error ?? 'Entro nella stanza.'} />

  const mySeat = room.seats.findIndex((s) => s?.uid === uid)
  if (mySeat < 0) return <Message title="Non puoi entrare" text={error ?? 'La stanza è piena o la partita è già iniziata.'} />

  if (room.status === 'lobby') return <Lobby room={room} uid={uid} />
  return <OnlineMatch room={room} uid={uid} mySeat={mySeat} />
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <Screen title={title} back="/">
      <Panel>
        <p className="text-muted">{text}</p>
      </Panel>
    </Screen>
  )
}

function Lobby({ room, uid }: { room: RoomT; uid: string }) {
  const isHost = effectiveHost(room) === uid
  const [copied, setCopied] = useState(false)
  const [botLevel, setBotLevel] = useState<BotLevel>('medio')
  const full = room.seats.every(Boolean)
  const link = shareLink(room.code)
  // stanza pubblica: l'host tiene aggiornata la voce nell'elenco finché si è in attesa
  const seatsKey = room.seats.map((s) => s?.uid ?? s?.name ?? '-').join('|')
  useEffect(() => {
    if (!isHost || !room.public) return
    publishRoom(room).catch(console.error)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, room.public, seatsKey])
  useEffect(() => {
    if (!isHost || !room.public) return
    return () => {
      unpublishRoom(room.code).catch(() => {})
    }
  }, [isHost, room.public, room.code])
  const prevCount = useRef(room.seats.filter(Boolean).length)
  useEffect(() => {
    const c = room.seats.filter(Boolean).length
    if (c > prevCount.current) sfx('deal')
    prevCount.current = c
  }, [room.seats])

  const share = async () => {
    const text = `Vieni a giocare ${room.tour ? 'un torneo' : `a ${GAME_NAMES[room.game].name}`} nella Bisca dei Negletti! Codice ${room.code}`
    if (navigator.share) await navigator.share({ title: 'Bisca dei Negletti', text, url: link }).catch(() => {})
    else {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }

  return (
    <Screen title={room.tour ? 'Torneo dei Negletti' : GAME_NAMES[room.game].name} back="/">
      {room.tour && (
        <p className="-mt-4 mb-4 text-sm text-muted">
          Scaletta: {room.tour.seq.map((m) => GAME_NAMES[m.game].classic).join(' · ')}
        </p>
      )}
      <Panel pink className="text-center">
        <p className="font-tech text-[11px] uppercase tracking-widest text-muted">Codice stanza</p>
        <motion.p className="my-2 font-tech text-5xl tracking-[0.3em] text-neon-pink glow-pink sm:text-6xl" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          {room.code}
        </motion.p>
        <div className="mt-3 flex justify-center gap-2">
          <Button variant="outline" size="sm" icon={<Share2 size={16} />} onClick={share}>Invita</Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Copy size={16} />}
            onClick={async () => {
              await navigator.clipboard.writeText(link)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? 'Copiato!' : 'Copia link'}
          </Button>
        </div>
      </Panel>

      {isHost ? (
        <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-neon-blue/40 bg-night-900/60 px-4 py-3">
          <span className="flex items-center gap-2 text-sm">
            <Globe size={16} className="text-neon-cyan" />
            <span>
              <b>Stanza pubblica</b>
              <span className="block text-xs text-muted">Chiunque la vede nell’elenco in Home e può entrare</span>
            </span>
          </span>
          <input type="checkbox" className="h-5 w-5 accent-[#ff2bd6]" checked={!!room.public} onChange={(e) => setRoomPublic(room, e.target.checked).catch(console.error)} />
        </label>
      ) : (
        room.public && <p className="mt-3 flex items-center justify-center gap-1 text-xs text-muted"><Globe size={12} /> Stanza pubblica</p>
      )}

      <div className={clsx('mt-6 grid gap-4', room.n === 4 ? 'grid-cols-2' : 'grid-cols-2')}>
        {room.seats.map((s, i) => (
          <motion.div key={i} layout className="neon-panel flex flex-col items-center gap-3 rounded-3xl p-5">
            <AnimatePresence mode="wait">
              {s ? (
                <motion.div key={s.uid ?? s.name} className="flex flex-col items-center gap-2" initial={{ y: -30, opacity: 0, scale: 0.7 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
                  <Avatar name={s.name} avatar={s.avatar ?? (s.kind === 'bot' ? `bot-${s.level ?? 'medio'}` : undefined)} size={64} bot={s.kind === 'bot'} offline={s.kind === 'human' && !!s.uid && !room.presence[s.uid]} />
                  <p className="flex items-center gap-1 font-semibold">
                    {s.uid === room.host && <Crown size={14} className="text-neon-gold" />}
                    {s.name}
                    {s.uid === uid && <span className="text-xs text-muted">(tu)</span>}
                  </p>
                  {room.n === 4 && !SOLO_GAMES.includes(room.game) && <p className="font-tech text-[10px] text-muted">SQUADRA {teamOf(i, 4) + 1}</p>}
                  {isHost && s.uid !== uid && (
                    <button onClick={() => setSeat(room.code, i, null)} className="flex items-center gap-1 text-xs text-neon-pink hover:underline">
                      <UserX size={12} /> Libera posto
                    </button>
                  )}
                </motion.div>
              ) : (
                <motion.div key="empty" className="flex flex-col items-center gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-neon-blue/50">
                    <motion.span className="h-2 w-2 rounded-full bg-neon-cyan" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1.4 }} />
                  </div>
                  <p className="text-sm text-muted">In attesa…</p>
                  {isHost && (
                    <Button size="sm" variant="outline" icon={<Bot size={14} />} onClick={() => setSeat(room.code, i, { kind: 'bot', name: BOTS[botLevel].name, level: botLevel, avatar: `bot-${botLevel}` })}>
                      Metti un bot
                    </Button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ))}
      </div>

      {isHost ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-sm text-muted">
            Livello bot
            <select value={botLevel} onChange={(e) => setBotLevel(e.target.value as BotLevel)} className="rounded-lg border border-neon-blue/50 bg-night-900 px-2 py-1 text-text">
              {(Object.keys(BOTS) as BotLevel[]).map((l) => (
                <option key={l} value={l}>{BOTS[l].name} ({l})</option>
              ))}
            </select>
          </label>
          <Button size="lg" icon={<PlayIcon size={18} />} disabled={!full} onClick={() => startRoom(room.code)}>
            {full ? 'Si gioca!' : 'Aspetto la crew'}
          </Button>
        </div>
      ) : (
        <p className="mt-6 text-center text-muted">Aspetta che l’host avvii la partita.</p>
      )}
    </Screen>
  )
}

function OnlineMatch({ room, uid, mySeat }: { room: RoomT; uid: string; mySeat: number }) {
  // chi muove i bot: l'host se c'è, altrimenti il primo giocatore collegato
  const isHost = effectiveHost(room) === uid
  const [elo, setElo] = useState<{ delta: number; elo: number } | null>(null)
  const recordedSeed = useRef<number | null>(null)

  const cfg: MatchConfig = useMemo(
    () => ({
      game: room.game,
      seats: room.seats.map((s, i) =>
        s?.kind === 'bot' ? { name: s.name, kind: 'bot', level: s.level, avatar: s.avatar } : { name: s?.name ?? `Giocatore ${i + 1}`, kind: s?.uid === uid ? 'human' : 'remote', uid: s?.uid, avatar: s?.avatar },
      ),
      seed: room.seed,
      // torneo: la moneta (uguale per tutti) decide chi inizia la prima partita, poi si alterna
      opts: room.tour && room.n === 2 ? { ...room.opts, first: ((tossFace(codeSeed(room.code)) === 'testa' ? 0 : 1) + room.tour.idx) % 2 } : room.opts,
      mode: 'online',
      roomCode: room.code,
      isHost,
      mySeat,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [room.seed, JSON.stringify(room.seats), isHost, uid, room.tour?.idx],
  )
  const remoteMoves = useMemo(() => room.moves.map((m) => m.m), [room.moves])
  const tour = room.tour
  const tourResults: (TourResult | null)[] = tour
    ? tour.seq.map((_, i) => {
        const r = tour.results?.[i]
        return r ? { winner: r.winner ?? null, scores: r.scores ?? [0, 0], bonus: !!r.bonus } : null
      })
    : []

  useEffect(() => setElo(null), [room.seed])
  // torneo online a due: il lancio della moneta si vede prima della prima partita
  const [tossSeen, setTossSeen] = useState(false)

  const onOver = (result: GameResult, viewerTeam: number) => {
    if (recordedSeed.current === room.seed) return
    recordedSeed.current = room.seed
    // torneo: il risultato lo salva l'host, uguale per tutti
    if (tour && isHost && !tour.results?.[tour.idx]) saveTourResult(room.code, tour.idx, toResult(room.game, result)).catch(console.error)
    const n = room.n
    const opponents = room.seats
      .map((s, i) => ({ s, i }))
      .filter(({ s, i }) => s?.kind === 'human' && s.uid && s.uid !== uid && teamOfIn(room.game, i, n) !== viewerTeam)
      .map(({ s }) => ({ uid: s!.uid!, name: s!.name }))
    if (!opponents.length) return // contro soli bot non si muove l'ELO
    const score = result.winners.length === 0 ? 0.5 : result.winners.includes(viewerTeam) ? 1 : 0
    recordOnlineResult(room.game, opponents, score).then(setElo).catch(console.error)
  }

  // giocatori disconnessi: dopo 60 secondi l'host li sostituisce con un bot
  const offline = room.seats.flatMap((s, i) => (s?.kind === 'human' && s.uid && !room.presence[s.uid] ? [i] : []))
  const since = useRef<Record<number, number>>({})
  useEffect(() => {
    if (!isHost) return
    const t = setInterval(() => {
      const now = Date.now()
      for (const i of offline) {
        since.current[i] ??= now
        if (now - since.current[i] > BOT_REPLACE_MS) {
          const s = room.seats[i]!
          setSeat(room.code, i, { kind: 'bot', name: `${s.name} (bot)`, level: 'medio', avatar: s.avatar })
          delete since.current[i]
        }
      }
      for (const k of Object.keys(since.current)) if (!offline.includes(Number(k))) delete since.current[Number(k)]
    }, 5000)
    return () => clearInterval(t)
  }, [isHost, offline, room.code, room.seats])

  if (tour && tour.phase === 'match' && tour.idx === 0 && room.n === 2 && !tossSeen && !tour.results?.[0]) {
    return <CoinToss cfg={{ ...cfg, seed: codeSeed(room.code) }} subtitle="Chi vince inizia la prima partita, poi si alterna" onDone={() => setTossSeen(true)} />
  }

  if (tour && tour.phase === 'board') {
    const next = tourResults.filter(Boolean).length
    return (
      <>
        <TournamentBoard
          seq={tour.seq.map((m) => ({ ...m, opts: m.opts ?? {} }))}
          results={tourResults}
          players={room.seats.map((s, i) => ({ name: s?.name ?? `Giocatore ${i + 1}`, avatar: s?.avatar ?? (s?.kind === 'bot' ? `bot-${s.level ?? 'medio'}` : undefined), bot: s?.kind === 'bot' }))}
          viewer={mySeat}
          onNext={isHost && next < tour.seq.length ? () => startTourMatch(room.code, next, { ...tour.seq[next], opts: tour.seq[next].opts ?? {} }) : undefined}
        />
        <Reactions code={room.code} room={room} />
      </>
    )
  }

  return (
    <>
      <GameView
        cfg={cfg}
        nextLabel={tour ? 'Tabellone' : undefined}
        key={tour ? `t-${tour.idx}-${room.seed}` : undefined}
        remoteMoves={remoteMoves}
        elo={elo}
        onOver={onOver}
        offline={offline}
        onRematch={isHost ? () => (tour ? showTourBoard(room.code) : rematchRoom(room.code)) : undefined}
      />
      {tour && <MatchSplash key={`s-${tour.idx}-${room.seed}`} index={tour.idx} total={tour.seq.length} game={tour.seq[tour.idx].game} />}
      <Reactions code={room.code} room={room} />
    </>
  )
}

function Reactions({ code, room }: { code: string; room: RoomT }) {
  const [open, setOpen] = useState(false)
  const [bubbles, setBubbles] = useState<(Reaction & { key: number; name: string; at: { x: number; y: number } | null })[]>([])
  useEffect(
    () =>
      subscribeReactions(code, (r) => {
        const name = room.seats.find((s) => s?.uid === r.uid)?.name ?? ''
        const key = Math.random()
        // la reazione esce dall'avatar di chi l'ha mandata, se è sul tavolo
        const el = document.querySelector(`[data-player-tag][data-uid="${r.uid}"]`) as HTMLElement | null
        const rect = el?.getBoundingClientRect()
        const at = rect ? { x: rect.left + Math.min(rect.width, 48) / 2, y: rect.top } : null
        setBubbles((b) => [...b, { ...r, key, name, at }])
        setTimeout(() => setBubbles((b) => b.filter((x) => x.key !== key)), 2200)
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [code],
  )
  return (
    <>
      <AnimatePresence>
        {bubbles
          .filter((b) => b.at)
          .map((b) => (
            <motion.div
              key={b.key}
              className="pointer-events-none fixed z-40"
              style={{ left: b.at!.x, top: b.at!.y, marginLeft: -36, marginTop: -60 }}
              initial={{ y: 30, opacity: 0, scale: 0.3, rotate: -15 }}
              animate={{ y: [30, -10, -20], opacity: [0, 1, 1], scale: [0.3, 1.25, 1], rotate: [-15, 8, 0] }}
              exit={{ y: -70, opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.6 }}
            >
              <ReactionIcon r={b.emoji} size={72} />
            </motion.div>
          ))}
      </AnimatePresence>
      <div className="pointer-events-none fixed bottom-24 right-4 z-40 flex flex-col items-end gap-1">
        <AnimatePresence>
          {bubbles.filter((b) => !b.at).map((b) => (
            <motion.div key={b.key} className="flex items-center gap-1 rounded-full bg-night-900/80 px-2 py-1 text-sm" initial={{ y: 30, opacity: 0, scale: 0.5 }} animate={{ y: -40, opacity: 1, scale: 1.2 }} exit={{ y: -90, opacity: 0 }} transition={{ duration: 1.1 }}>
              <ReactionIcon r={b.emoji} size={64} />
              <span className="text-xs text-muted">{b.name}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
        <div className="grid grid-cols-4 gap-1">
        <AnimatePresence>
          {open &&
            REACTIONS.map((e, i) => (
              <motion.button
                key={e}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0, transition: { delay: i * 0.03 } }}
                exit={{ opacity: 0, x: 20 }}
                onClick={() => {
                  sendReaction(code, e)
                  setOpen(false)
                }}
                className="rounded-2xl bg-night-900/90 p-1 hover:scale-110"
              >
                <ReactionIcon r={e} size={44} />
              </motion.button>
            ))}
        </AnimatePresence>
        </div>
        <button onClick={() => setOpen(!open)} aria-label="Reazioni" className="rounded-full border border-neon-pink/60 bg-night-900/90 p-2.5 text-neon-pink shadow-[var(--shadow-neon-pink)]">
          <SmilePlus size={20} />
        </button>
      </div>
    </>
  )
}
