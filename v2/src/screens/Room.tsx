import { conPena, penitenze, PRONTI, qualePena, useMiaPena } from '../core/penitenza'
import { lasciaBiglietti, miSiedo } from '../online/abbandoni'
import { nellApp } from '../core/aggiornaApp'
import { detailOf } from '../core/faceoff'
import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Bot, Coffee, Crown, Eye, EyeOff, Megaphone, Play as PlayIcon, Share2, Shuffle, UserX, Globe, Users } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { BRAND, GAME_NAMES, type BotLevel } from '../core/brand'
import { siVede, SOLO_GAMES, teamOfIn, type GameId, type GameResult } from '../core/engine'
import { sfx } from '../core/fx'
import { roomScene, setMusicScene } from '../core/music'
import { useSettings } from '../core/settings'
import { ensureUser, firebaseEnabled } from '../online/firebase'
import { clearLastRoom, saveLastRoom } from '../online/lastRoom'
import { InviteFriends } from './Friends'
import { PlayerProfileModal } from './ProfileStats'
import { useStats } from '../core/stats'
import { recordOnlineResult } from '../online/profiles'
import { keepPowers, markCounted, rematchState, swapGames, wasCounted } from '../online/rematch'
import { invitaDiscord } from '../discord/attivita'
import { useDiscord } from '../discord/accesso'
import { scriviRisultato } from '../discord/canale'
import { inDiscord } from '../discord/dove'
import { useStatoDiscord } from '../discord/stato'
import { segnaStanza } from '../online/pulizia'
import { askSeatBack, benched, rifaiUltimo, segnaFinita, tornaInStanza, cambiaSquadre, proposeGame, LIVE_EVERY_MS, publishLive, publishRoom, setCanale, setNoWatch, setChiVede, chiVede, chiediAttimo, riprendiPartita, watchersOf, type ChiVede, unpublishRoom, claimHost, deleteRoom, effectiveHost, joinRoom, seatsToGiveBack, leaveSeat, rematchRoom, voteRematch, addTally, saveTourResult, saveAvatars, saveListBet, saveListResult, setReady, showListBoard, startListMatch, restartList, setSeat, shareLink, showTourBoard, startRoom, startTourMatch, savePicks, subscribeRoom, trackPresence, riprovaRete, watchConnection, type Room as RoomT } from '../online/rooms'
import { normalizeResult, toResult, type TourResult } from '../core/tournament'
import { useBar } from '../core/bar'
import { contaPartita } from '../online/bar'
import { GameView } from '../play/GameView'
import { CoinToss, codeSeed } from '../play/CoinToss'
import { MatchSplash, TournamentBoard } from '../play/TournamentBoard'
import { ENGINES, type MatchConfig } from '../play/useMatch'
import { PrizeBox } from '../ui/PrizeBox'
import { DEFAULT_PRIZE } from './PrizeEditor'
import { isXmas, SERATA_MIN } from '../core/natale'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { SceltaBot } from '../ui/SceltaBot'
import { MoodPicker } from '../play/MoodPicker'
import { ALL_MOODS, compagnia, GAME_MOODS, type MoodChoice } from '../core/moods'
import { RoomChat } from '../play/ReactionDock'
import { useOnlineEnd, useTourCtx } from '../play/common'
import { RematchWait } from '../play/Rematch'
import { AttimoSulTavolo } from '../play/Attimo'
import { regoleStanza, segnaRegole } from '../core/gameOptions'
import { tombolaOpen } from '../core/themed'
import { standings } from '../core/tournament'
import { lineupFor, listStandings, type ListResult } from '../core/playlist'
import { myPicks, readPicksCode } from '../core/picks'
import { PicksCard } from '../play/PowerPicker'
import { BET_MOVES, betCode, betTargets, chipsOf, readBet } from '../core/bets'
import { momentsOf, type Moment } from '../core/moments'
import { BetPanel } from './BetPanel'
import { PlaylistBoard } from './Playlist'
import { postiUltimo, StanzaGioco, TempoPerMossa } from './StanzaGioco'
import { giaViste, inCalma, scordaCalma, segnaCalma } from '../online/calma'
import { opzioniStanza } from '../play/opzioniStanza'
import { tempoVale, useOreServer, useTempo } from '../online/tempo'
import { attimoInCorso, trattiFermi, useAttimo } from '../online/attimo'
import { serverNow } from '../online/clock'
import { Seg, Toggle } from '../ui/Controlli'
import { Panel, Screen, StickyBar, StickySpacer } from '../ui/Screen'
import { Vuoto } from '../ui/Vuoto'
import { reloadFor, roomVersions, type RoomVersions } from '../core/appVersion'
import { useRoomReady } from '../play/roundGate'
import { cleanOpts, saveLast } from '../core/lastMatch'

const BOT_REPLACE_MS = 60_000

/** come si chiama la stanza negli inviti e in Home: il torneo, la serata o il gioco, se è già scelto */
const VOTO = 'colpo:'
const nomeStanza = (r: RoomT) => (r.tour ? `Torneo ${BRAND.dei}` : r.playlist ? r.playlist.name : r.daScegliere ? 'Gioco da scegliere' : `${GAME_NAMES[r.game].classic}${r.opts?.poteri ? ' coi poteri' : ''}`)

export default function Room() {
  const { code = '' } = useParams()
  /** arrivo dall'avviso di rivincita: seme della partita finita */
  const recall = (useLocation().state as { rivincita?: number } | null)?.rivincita
  const nickname = useSettings((s) => s.nickname) || BRAND.uno
  const myAvatar = useMyAvatar()
  const [room, setRoom] = useState<RoomT | null | undefined>(undefined)
  const [uid, setUid] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const scene = room ? (room.daScegliere ? 'menu' : roomScene(room)) : undefined
  useEffect(() => {
    if (!scene) return
    setMusicScene(scene)
    return () => setMusicScene('menu')
  }, [scene])

  useEffect(() => {
    if (!firebaseEnabled) return
    let gone = false
    let offRoom: (() => void) | undefined
    let offPresence: (() => void) | undefined
    const ascolta = () => {
      if (!gone) offRoom ??= subscribeRoom(code, setRoom)
    }
    ensureUser()
      .then((u) => {
        if (gone) return
        setUid(u.uid)
        return joinRoom(code, nickname, myAvatar)
      })
      .then(async () => {
        ascolta()
        if (gone) return
        const off = await trackPresence(code)
        // uscito mentre si collegava: se no resta "presente" nella stanza finché non chiude il gioco
        if (gone) off()
        else offPresence = off
      })
      .catch((e) => {
        if (!gone) setError((e as Error).message)
        ascolta()
      })
    return () => {
      gone = true
      offRoom?.()
      offPresence?.()
    }
  }, [code, nickname])

  // "Torna al tavolo" in Home: ricorda la stanza finché la partita è aperta e tu sei seduto
  const calma = !!room && inCalma(room)
  const seatedHere = !!room && !!uid && room.seats.some((x) => x?.uid === uid)
  // gli amici vedono in che stanza sono
  useEffect(() => {
    if (!seatedHere || !room) return
    import('../online/friends').then((f) => f.setOnlineRoom(code, room.daScegliere ? null : room.game)).catch(() => {})
    return () => void import('../online/friends').then((f) => f.setOnlineRoom(null, null)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seatedHere, code, room?.game, room?.daScegliere])

  useEffect(() => {
    if (room === null) scordaCalma(code)
    if (room === null || room?.status === 'finished') return clearLastRoom(code)
    if (!room || !seatedHere) return
    segnaStanza(code)
    // quelle con calma hanno il loro elenco nel menu
    if (calma) {
      segnaCalma(code)
      return clearLastRoom(code)
    }
    scordaCalma(code)
    saveLastRoom({ code, game: room.game, label: nomeStanza(room), at: Date.now() })
  }, [room?.status, room?.game, room?.daScegliere, seatedHere, code, room === null, calma])

  // uscendo dalla lobby: l'host rimasto solo chiude la stanza, gli altri liberano il posto
  const latest = useRef<{ room: RoomT | null | undefined; uid: string | null }>({ room: undefined, uid: null })
  latest.current = { room, uid }
  useEffect(
    () => () => {
      const { room: r, uid: me } = latest.current
      if (!r || !me || r.status !== 'lobby' || inCalma(r)) return
      clearLastRoom(r.code)
      const seat = r.seats.findIndex((s) => s?.uid === me)
      const others = r.seats.some((s) => s?.kind === 'human' && s.uid !== me)
      if (r.host === me && !others) deleteRoom(r.code).catch(() => {})
      else if (seat >= 0 && r.host !== me) leaveSeat(r.code, seat).catch(() => {})
    },
    [],
  )

  // non ho un posto e la partita è iniziata: guardo (e chi gioca vede quanti guardano)
  const watching = !!room && !!uid && room.status !== 'lobby' && !room.noWatch && !room.seats.some((s) => s?.uid === uid || s?.was === uid)
  useEffect(() => {
    if (!watching) return
    let off: (() => void) | undefined
    let gone = false
    trackPresence(code)
      .then((f) => (gone ? f() : (off = f)))
      .catch(() => {})
    return () => {
      gone = true
      off?.()
    }
  }, [watching, code])

  // se l'host sparisce per più di 8 secondi, il primo giocatore presente prende il suo posto
  const hostNow = room ? effectiveHost(room) : null
  useEffect(() => {
    if (!room || !uid || hostNow !== uid || room.host === uid) return
    const t = setTimeout(() => claimHost(room.code).catch(() => {}), 8000)
    return () => clearTimeout(t)
  }, [room, uid, hostNow])

  // versioni diverse non giocano insieme: chi ha la pagina vecchia la ricarica (la partita è salvata nella stanza)
  const ver = room && uid ? roomVersions(room.seats, room.presence, uid) : null
  const [stale, setStale] = useState(false)
  useEffect(() => {
    if (ver?.meOld && !reloadFor(ver.newest)) setStale(true)
  }, [ver?.meOld, ver?.newest])

  if (!firebaseEnabled) return <Message title="Online non attivo" text="In questa versione l’online è spento. Puoi giocare coi bot o passarti il telefono." />
  if (room === null) return <Message title="Stanza non trovata" text={`Nessuna stanza con codice ${code}.`} />
  if (room && !siVede(room.game)) return <Message title="Qui non si può" text={`${GAME_NAMES[room.game].classic} non c’è in questa versione del gioco: chiedi a chi ospita di sceglierne un altro.`} />
  if (room === undefined || !uid) return <Message title="Mi collego…" text={error ?? 'Entro nella stanza.'} attesa={!error} />

  const mySeat = room.seats.findIndex((s) => s?.uid === uid)
  const bench = mySeat < 0 ? room.seats.find((s) => s?.kind === 'bot' && s.was === uid) : null
  if (bench?.idle)
    return (
      <Screen title="Sei in panchina" back="/">
        <Panel>
          <p className="mb-4 text-muted">La rivincita è partita e un bot gioca al posto tuo.</p>
          <Button disabled={(room.rematchVotes?.[uid] as unknown) === 'torno'} onClick={() => askSeatBack(room.code).catch(console.error)}>
            {(room.rematchVotes?.[uid] as unknown) === 'torno' ? 'Ti ridò il posto…' : 'Riprendi il posto'}
          </Button>
        </Panel>
      </Screen>
    )
  if (bench) return <Message title="Torni al tavolo…" text="Un bot ha tenuto il tuo posto: tra qualche secondo te lo ridà." />
  if (watching) {
    if (room.game === 'intesa') return <Message title="Partita in corso" text="Intesa non si può guardare: si vedrebbe la parola segreta." />
    if (!hostNow) return <Message title="Tavolo vuoto" text="Al tavolo non c’è più nessuno." />
    return (
      <>
        <NetBanner />
        <OnlineMatch room={room} uid={uid} mySeat={-1} />
        <VersionNotice ver={ver} stale={stale} block />
      </>
    )
  }
  if (mySeat < 0 && room.status !== 'lobby') return <Message title="Partita in corso" text="Chi ospita ha scelto di non far guardare questa partita." />
  // guardavo, e adesso si è tornati in stanza: se c'è un posto libero ci si può sedere
  if (mySeat < 0 && room.seats.some((s) => !s) && !error) return <Siediti code={room.code} nome={nickname} avatar={myAvatar} />
  if (mySeat < 0) return <Message title={room.seats.every(Boolean) ? 'Stanza piena' : 'Non puoi entrare'} text={room.seats.every(Boolean) && !room.noWatch ? 'La stanza è piena. Resta qui: quando iniziano puoi guardare.' : (error ?? 'La stanza è piena.')} />

  if (room.status === 'lobby')
    return (
      <>
        <Lobby room={room} uid={uid} />
        <RoomChat code={room.code} room={room} uid={uid} />
        <VersionNotice ver={ver} stale={stale} block={false} />
        <NetBanner />
      </>
    )
  return (
    <>
      <NetBanner />
      <OnlineMatch room={room} uid={uid} mySeat={mySeat} recall={recall} />
      <VersionNotice ver={ver} stale={stale} block />
    </>
  )
}

/** avviso quando nella stanza ci sono versioni diverse del gioco; durante la partita blocca il tavolo */
function VersionNotice({ ver, stale, block }: { ver: RoomVersions | null; stale: boolean; block: boolean }) {
  if (!ver || (!ver.meOld && !ver.old.length)) return null
  const text = ver.meOld
    ? stale
      ? nellApp ? 'C’è una versione nuova del gioco: torna al menu e riavvia l’app quando te lo chiede.' : 'C’è una versione nuova del gioco: ricarica la pagina per continuare.'
      : 'Aggiorno il gioco alla versione nuova…'
    : `${ver.old.join(', ')} ${ver.old.length > 1 ? 'devono' : 'deve'} aggiornare il gioco: chiudere e riaprire la pagina. Con versioni diverse non si può giocare insieme.`
  return (
    <div className={block ? 'fixed inset-0 z-[70] flex items-center justify-center bg-fondo-950/85 p-6' : 'pointer-events-none fixed inset-x-0 top-3 z-[70] flex justify-center px-3'}>
      <p role="status" className="pointer-events-auto max-w-sm rounded-2xl border border-oro bg-fondo-900 px-4 py-3 text-center text-sm text-oro shadow-[0_6px_16px_rgb(0_0_0/0.45)]">
        {text}
      </p>
    </div>
  )
}

function Message({ title, text, attesa }: { title: string; text: string; /** sta ancora cercando: niente tasto */ attesa?: boolean }) {
  return (
    <Screen title={title} back="/">
      <Vuoto chi="zio" tasto={attesa ? undefined : 'Gioca coi bot'} a="/?giochi=tutti">{text}</Vuoto>
    </Screen>
  )
}

function Siediti({ code, nome, avatar }: { code: string; nome: string; avatar?: string }) {
  const [vado, setVado] = useState(false)
  return (
    <Screen title="C’è posto" back="/">
      <Panel>
        <p className="mb-4 text-muted">In questa stanza c’è un posto libero. Vuoi sederti?</p>
        <Button disabled={vado} onClick={() => { setVado(true); joinRoom(code, nome, avatar).catch(console.error).finally(() => setVado(false)) }}>Siediti</Button>
      </Panel>
    </Screen>
  )
}

function Lobby({ room, uid }: { room: RoomT; uid: string }) {
  useStatoDiscord({ come: 'attesa', stanza: room.code, ...(room.daScegliere ? {} : { game: room.game, poteri: !!room.opts?.poteri }), gente: [room.seats.filter((s) => s?.kind === 'human').length, room.n] })
  const canale = useDiscord((s) => !!s.chi?.tessera)
  const [peek, setPeek] = useState<string | null>(null)
  const isHost = effectiveHost(room) === uid
  const [copied, setCopied] = useState(false)
  const [botLevel, setBotLevel] = useState<BotLevel>('medio')
  // in tornei e serate i giochi cambiano: si possono scegliere tutti i caratteri
  const moods = room.tour || room.playlist ? ALL_MOODS : GAME_MOODS[room.game]
  const [picked, setBotMood] = useState<MoodChoice | undefined>()
  const botMood = moods && (picked === 'sorpresa' || moods.some((x) => x === picked)) ? picked : undefined
  const full = room.seats.every(Boolean)
  const seduti = room.seats.filter(Boolean).length
  /** tornati dopo una partita: con quanti posti si rifà il gioco di prima (0 = non si può) */
  const diNuovo = room.daScegliere && room.ultimo ? postiUltimo(room.ultimo, room.seats.filter((s) => s?.kind === 'human').length) : 0
  const ver = roomVersions(room.seats, room.presence, uid)
  const sameVersion = !ver.meOld && !ver.old.length
  const link = shareLink(room.code)
  // stanza aperta: l'host tiene aggiornata la voce nell'elenco finché si è in attesa
  const seatsKey = room.seats.map((s) => s?.uid ?? s?.name ?? '-').join('|')
  useEffect(() => {
    if (!isHost || !room.public) return
    publishRoom(room).catch(console.error)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, room.public, room.perTutti, room.game, room.n, room.daScegliere, seatsKey])
  useEffect(() => {
    if (!isHost || !room.public) return
    return () => {
      unpublishRoom(room.code).catch(() => {})
    }
  }, [isHost, room.public, room.code])
  const people = (r: RoomT) => r.seats.filter((s) => s?.kind === 'human').length
  const prevCount = useRef(room.seats.filter(Boolean).length)
  const prevPeople = useRef(people(room))
  useEffect(() => {
    const c = room.seats.filter(Boolean).length
    if (c > prevCount.current) sfx('deal')
    else if (people(room) < prevPeople.current) sfx('leave')
    prevCount.current = c
    prevPeople.current = people(room)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.seats])

  const share = async () => {
    const text = `Vieni a giocare ${room.tour ? 'un torneo' : room.playlist ? `la serata «${room.playlist.name}»` : room.daScegliere ? 'con noi' : `a ${GAME_NAMES[room.game].classic}${room.opts?.poteri ? ' coi poteri' : ''}`} ${BRAND.nelLocale} ${BRAND.dei}! Codice ${room.code}${(() => {
      const who = room.seats.filter((x) => x && x.kind !== 'bot').map((x) => x!.name)
      const free = room.seats.filter((x) => !x).length
      return `${who.length ? `\nAl tavolo: ${who.join(', ')}.` : ''}${free ? ` ${free === 1 ? 'Manca 1 posto' : `Mancano ${free} posti`}.` : ''}`
    })()}`
    if (inDiscord && (await invitaDiscord(text, room.code).catch(() => false))) return
    if (navigator.share) await navigator.share({ title: BRAND.siteName, text, url: link }).catch(() => {})
    else {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }

  /** giochi coi poteri di questa stanza: ognuno sceglie i suoi 3 */
  /** chi sta con chi conta: lo decide chi ospita. In tornei e serate basta che ci sia un gioco a coppie */
  const aSquadre = !room.daScegliere && (room.tour?.seq ?? room.playlist?.seq ?? [{ game: room.game }]).some((m) => (room.n === 4 && !SOLO_GAMES.includes(m.game)) || (m.game === 'intesa' && room.n >= 4))
  const powerGames = [...new Set((room.tour?.seq ?? room.playlist?.seq ?? [{ game: room.game, opts: room.opts }]).flatMap((m) => (m.opts?.poteri ? [m.game] : [])))]
  const lobbySeat = room.seats.findIndex((s) => s?.uid === uid)
  const chiuso = useBar((x) => !!x.chiuso && !x.capo)
  // se ho cambiato poteri altrove (o sono rientrato), il mio posto si aggiorna
  useEffect(() => {
    for (const g of lobbySeat >= 0 ? powerGames : []) if (room.seats[lobbySeat]?.picks?.[g]?.join() !== myPicks(g).join()) savePicks(room, lobbySeat, g, myPicks(g)).catch(console.error)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lobbySeat])

  return (
    <Screen title={room.tour ? `Torneo ${BRAND.dei}` : room.playlist ? room.playlist.name : room.daScegliere ? 'La stanza' : room.opts?.poteri ? `⚡ ${GAME_NAMES[room.game].classic} coi poteri` : GAME_NAMES[room.game].name} back="/">
      {room.playlist && (
        <p className="-mt-4 mb-4 text-sm text-muted">
          Serata: {room.playlist.seq.map((m) => GAME_NAMES[m.game].classic).join(' · ')}
        </p>
      )}
      {room.tour && (
        <p className="-mt-4 mb-4 text-sm text-muted">
          Scaletta: {room.tour.seq.map((m) => GAME_NAMES[m.game].classic).join(' · ')}
        </p>
      )}
      {room.tour && !room.tour.event && (
        <Panel className="mb-4">
          <PrizeBox quick prize={room.tour.prize ?? DEFAULT_PRIZE} />
        </Panel>
      )}
      <Panel pink className="text-center sm:grid sm:grid-cols-[auto_1fr] sm:items-center sm:gap-x-8 sm:text-left">
        <div>
        <p className="font-cifre text-[11px] uppercase tracking-widest text-muted">Codice stanza</p>
        <motion.p className="my-2 font-cifre text-5xl max-sm:text-[min(3rem,12vw)] tracking-[0.2em] text-suo md:text-6xl md:tracking-[0.3em]" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          {room.code}
        </motion.p>
        </div>
        <div className="flex flex-wrap justify-center gap-2 sm:justify-end">
          <InviteFriends code={room.code} game={room.daScegliere ? null : room.game} label={nomeStanza(room)} />
          <Button variant="outline" size="sm" icon={<Share2 size={16} />} onClick={share}>{copied ? 'Link copiato!' : 'Manda il link'}</Button>
        </div>
      </Panel>

      {!room.tour && !room.playlist ? <StanzaGioco room={room} uid={uid} isHost={isHost} /> : (room.tour ?? room.playlist)!.seq.some((m) => tempoVale(m.game, m.opts)) && <Panel className="mt-5"><TempoPerMossa room={room} isHost={isHost} /></Panel>}

      <div className={clsx('mt-5 grid grid-cols-2 gap-3 sm:gap-4', room.n > 2 && 'sm:grid-cols-3', room.n === 4 && 'lg:grid-cols-4')}>
        {/* finché non c'è un gioco i posti sono sei: se ne mostra uno vuoto solo */}
        {room.seats.map((s, i) => (room.daScegliere && !s && i !== room.seats.findIndex((x) => !x) ? null : (
          <motion.div key={i} layout className={clsx('posto flex flex-col items-center justify-center gap-3 rounded-3xl p-4', s && 'posto-preso')}>
            <AnimatePresence mode="wait">
              {s ? (
                <motion.div key={s.uid ?? s.name} className="flex flex-col items-center gap-2" initial={{ y: -30, opacity: 0, scale: 0.7 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
                  <button disabled={s.kind !== 'human' || !s.uid || s.uid === uid} onClick={() => setPeek(s.uid ?? null)} aria-label={`Profilo di ${s.name}`}>
                    <Avatar name={s.name} avatar={s.avatar ?? (s.kind === 'bot' ? `bot-${s.level ?? 'medio'}` : undefined)} size={88} bot={s.kind === 'bot'} offline={s.kind === 'human' && !!s.uid && !room.presence[s.uid]} />
                  </button>
                  <p className="flex items-center gap-1 font-semibold">
                    {s.uid === room.host && <Crown size={14} className="text-oro" />}
                    {s.name}
                    {s.uid === uid && <span className="text-xs text-muted">(tu)</span>}
                  </p>
                  {aSquadre && <p className="font-cifre text-[11px] text-muted">SQUADRA {(i % 2) + 1}</p>}
                  {isHost && s.uid !== uid && (
                    <button onClick={() => setSeat(room.code, i, null)} className="flex items-center gap-1 text-xs text-suo hover:underline">
                      <UserX size={12} /> Libera il posto
                    </button>
                  )}
                </motion.div>
              ) : (
                <motion.div key="empty" className="flex flex-col items-center gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <div className="flex h-[88px] w-[88px] items-center justify-center rounded-full border-2 border-dashed border-filo/50">
                    <motion.span className="h-2 w-2 rounded-full bg-mio" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1.4 }} />
                  </div>
                  <p className="text-sm text-muted">In attesa…</p>
                  {isHost && !room.daScegliere && (
                    <Button size="sm" variant="outline" icon={<Bot size={14} />} onClick={() => setSeat(room.code, i, { kind: 'bot', ...compagnia(botLevel, botMood, 1, room.seed + i, room.seats.map((x) => x?.avatar))[0], level: botLevel, ...(botMood ? { mood: botMood } : {}) })}>
                      Metti un bot
                    </Button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )))}
      </div>
      {isHost && aSquadre && (
        <div className="mt-3 flex justify-center">
          <Button variant="outline" size="sm" icon={<Shuffle size={15} />} onClick={() => cambiaSquadre(room).catch(console.error)}>Cambia squadre</Button>
        </div>
      )}

      {isHost && !full && !room.daScegliere && (
        <Panel className="mt-5">
          <h2 className="mb-3 font-cifre text-[11px] uppercase tracking-widest text-muted">I bot da far sedere</h2>
          <SceltaBot value={botLevel} onChange={setBotLevel} />
          {moods && (
            <div className="mt-4">
              <p className="mb-2 font-cifre text-[11px] uppercase tracking-widest text-muted">Carattere</p>
              <MoodPicker moods={moods} value={botMood} onChange={setBotMood} />
            </div>
          )}
        </Panel>
      )}

      {isHost ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-filo/40 bg-fondo-900/60 px-4 py-3">
          <span className="flex min-w-0 items-center gap-2 text-sm">
            <Globe size={16} className="shrink-0 text-mio" />
            <span>
              <b>Chi la vede</b>
              <span className="block text-xs text-muted">{{ nessuno: 'Entra solo chi ha il codice o un tuo invito', amici: 'I tuoi amici la trovano in Stanze aperte', tutti: 'Chiunque la trova in Stanze aperte e può entrare' }[chiVede(room)]}</span>
            </span>
          </span>
          <Seg<ChiVede> options={[['nessuno', 'Col codice'], ['amici', 'Amici'], ['tutti', 'Tutti']]} value={chiVede(room)} onChange={(v) => setChiVede(room, v).catch(console.error)} />
        </div>
      ) : (
        room.public && <p className="mt-3 flex items-center justify-center gap-1 text-xs text-muted">{room.perTutti ? <Globe size={12} /> : <Users size={12} />} {room.perTutti ? 'La possono trovare tutti' : 'La trovano gli amici di chi ospita'}</p>
      )}
      {room.game !== 'intesa' && !room.daScegliere &&
        (isHost ? (
          <div className="mt-2 rounded-2xl border border-white/10 bg-fondo-900/60 px-4 py-3">
            <Toggle
              nome="Nessuno guarda"
              label={<span className="flex items-center gap-2 text-sm">
              <EyeOff size={16} className="text-mio" />
              <span>
                <b>Nessuno guarda</b>
                <span className="block text-xs text-muted">Se è spento, {chiVede(room) === 'tutti' ? 'chiunque può' : 'i tuoi amici possono'} seguire la partita, a carte coperte</span>
              </span>
            </span>}
              checked={!!room.noWatch}
              onChange={(v) => setNoWatch(room.code, v).catch(console.error)}
            />
          </div>
        ) : (
          <p className="mt-2 text-center text-xs text-muted">{room.noWatch ? 'Nessuno può guardare questa partita.' : 'Questa partita si può guardare, a carte coperte.'}</p>
        ))}

      {isHost && canale && room.game !== 'intesa' && (
        <div className="mt-2 rounded-2xl border border-white/10 bg-fondo-900/60 px-4 py-3">
            <Toggle
              nome="Risultati su Discord"
              label={<span className="flex items-center gap-2 text-sm">
            <Megaphone size={16} className="shrink-0 text-mio" />
            <span>
              <b>Risultati su Discord</b>
              <span className="block text-xs text-muted">{room.tour ? 'A torneo finito' : room.playlist ? 'A serata finita' : 'A partita finita'} il canale Discord sa chi ha vinto</span>
            </span>
          </span>}
              checked={room.canale ?? true}
              onChange={(v) => setCanale(room.code, v).catch(console.error)}
            />
          </div>
      )}

      {powerGames.length > 0 && lobbySeat >= 0 && (
        <div className="mt-6 space-y-2">
          {powerGames.map((g) => <PicksCard key={g} game={g} onSaved={(p) => savePicks(room, lobbySeat, g, p).catch(console.error)} />)}
        </div>
      )}
      {!isHost && <p className="mt-6 text-center text-muted">{room.daScegliere ? 'Aspetta che chi ospita scelga il gioco.' : 'Aspetta che chi ospita faccia partire la partita.'}</p>}
      {inCalma(room) && <p className="mt-3 text-center text-sm text-oro">{full ? 'Ci siete tutti: si può partire anche se qualcuno adesso non c’è.' : 'Puoi uscire: il posto resta tuo, e la stanza la ritrovi nel menu.'}</p>}
      <p className="mt-3 text-center text-[11px] text-muted">Tocca l’avatar di un giocatore per vedere il profilo e aggiungerlo agli amici.</p>
      <PlayerProfileModal uid={peek} me={uid} onClose={() => setPeek(null)} />
      {/* sotto resta lo spazio per la barra, o per il tasto della chat */}
      <StickySpacer />
      {isHost && (
        <>
          <StickyBar summary={<><span className="font-semibold text-text">{diNuovo ? `Di nuovo ${GAME_NAMES[room.ultimo!.game].classic}` : room.daScegliere ? 'Gioco da scegliere' : nomeStanza(room)}</span><br />{room.daScegliere ? (seduti === 1 ? 'Ci sei solo tu' : `Siete in ${seduti}`) : `${seduti} su ${room.n} al tavolo`}</>}>
            <Button size="lg" icon={<PlayIcon size={18} />} disabled={chiuso || (room.daScegliere ? !diNuovo || !sameVersion : !full || !sameVersion)} onClick={() => (room.daScegliere ? rifaiUltimo(room, diNuovo) : startRoom(room)).catch(console.error)}>
              {chiuso ? 'Torniamo tra poco' : !sameVersion ? 'Versioni diverse' : room.daScegliere ? (diNuovo ? 'Inizia' : 'Scegli il gioco') : full ? 'Inizia' : 'Aspetto gli altri'}
            </Button>
          </StickyBar>
        </>
      )}
    </Screen>
  )
}

function OnlineMatch({ room, uid, mySeat, recall }: { room: RoomT; uid: string; mySeat: number; recall?: number }) {
  // chi muove i bot: l'host se c'è, altrimenti il primo giocatore collegato
  const isHost = effectiveHost(room) === uid
  const nickname = useSettings((x) => x.nickname) || 'Ospite'
  /** ognuno gioca quando può: chi non c'è non è "uscito" */
  const calma = inCalma(room)
  const contata = () => wasCounted(room.code, room.seed) || (calma && useSettings.getState().calme[room.code] === room.seed)
  const [elo, setElo] = useState<{ delta: number; elo: number } | null>(null)
  const recordedSeed = useRef<number | null>(null)
  /** partita finita (seme): non è più da guardare finché non parte la rivincita */
  // sono tornato in una partita già finita: aspetto la rivincita senza rivedere (e ricontare) tutte le mosse
  const [backSeed] = useState(() => (mySeat >= 0 && !room.tour && !room.playlist && (recall === room.seed || contata()) ? room.seed : null))
  const [overSeed, setOverSeed] = useState<number | null>(backSeed)

  // serata: un gioco può usare solo alcuni posti (gli altri guardano) o aggiungere dei bot
  const lineup = room.playlist?.phase === 'match' && room.playlist.lineup ? room.playlist.lineup : room.seats.map((_, i) => i)
  // senza un posto nella stanza si guarda e basta (−1 in lineup sono i bot aggiunti)
  const guest = mySeat < 0
  const gameSeat = guest ? -1 : lineup.indexOf(mySeat)
  const spectator = gameSeat < 0
  useEffect(() => {
    // per "Rigioca" in Home: una stanza nuova con lo stesso gioco e le stesse regole (non per tornei e serate)
    if (!guest && !room.tour && !room.playlist) saveLast({ online: true, game: room.game, n: room.n, opts: cleanOpts(room.opts) })
    if (room.host === uid && !room.tour && !room.playlist) segnaRegole(room.game, room.n, room.opts)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.seed])
  // finché sono al tavolo il risultato lo conto io, alla fine
  useEffect(() => (spectator || calma || backSeed === room.seed ? undefined : miSiedo(room.code, room.seed)), [spectator, calma, room.code, room.seed, backSeed])
  // chi entra a guardare salta subito alle mosse già giocate, chi torna a una partita con calma a quelle dopo la sua.
  // Chi rientra in una partita normale non rivede tutto da capo mentre l'orologio corre: riparte dalla sua ultima mossa
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const resume = useMemo(() => (guest ? room.moves.map((m) => m.m) : calma ? giaViste(room.moves, uid) : giaViste(room.moves, uid).slice(0, -1)), [room.seed])
  const cfg: MatchConfig = useMemo(
    () => ({
      game: room.game,
      seats: lineup.map((ri, i) => {
        if (ri < 0) return { name: `Bot ${i + 1}`, kind: 'bot', level: 'medio', avatar: 'bot-medio' }
        const s = room.seats[ri]
        return s?.kind === 'bot' ? { name: s.name, kind: 'bot', level: s.level, avatar: s.avatar, ...(s.mood ? { mood: s.mood } : {}) } : { name: s?.name ?? `Giocatore ${ri + 1}`, kind: s?.uid === uid ? 'human' : 'remote', uid: s?.uid, avatar: s?.avatar }
      }),
      seed: room.seed,
      opts: opzioniStanza(room),
      mode: 'online',
      roomCode: room.code,
      isHost,
      tempo: room.tempo,
      // chi guarda vede il tavolo dal primo posto, senza poter giocare
      mySeat: spectator ? 0 : gameSeat,
      ...(spectator ? { spectator: true } : {}),
      ...(guest ? { guest: true } : {}),
      ...(resume?.length || guest ? { resume } : {}),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [room.seed, JSON.stringify(room.seats), isHost, uid, room.tour?.idx, JSON.stringify(lineup), room.rules, room.tempo],
  )
  const remoteMoves = useMemo(() => room.moves.map((m) => m.m), [room.moves])
  const remoteTimes = useMemo(() => room.moves.map((m) => m.t), [room.moves])
  useAttimoDellaStanza(room, uid, !guest)
  useLayoutEffect(() => useOreServer.setState({ inizio: room.startedAt, mosse: remoteTimes, qui: Object.keys(room.presence) }), [room.startedAt, remoteTimes, room.presence])
  const tour = room.tour
  const playlist = room.playlist
  const lista = tour ?? playlist
  useStatoDiscord({ come: guest ? 'guarda' : 'online', game: room.game, poteri: !!room.opts?.poteri, stanza: room.code, gente: [room.seats.filter((s) => s?.kind === 'human').length, room.n], ...(lista ? { passo: `gioco ${Math.min(lista.idx + 1, lista.seq.length)} di ${lista.seq.length}` } : {}), ...(room.startedAt ? { da: room.startedAt } : {}) })
  /** il canale Discord: scrive chi ospita, se è entrato con Discord e non l'ha spento */
  const canaleAcceso = !guest && room.canale !== false && room.seats.filter((s) => s?.kind === 'human').length > 1
  const nelCanale = isHost && canaleAcceso
  const listResults: (ListResult | null)[] = playlist ? playlist.seq.map((_, i) => {
        const r = playlist.results?.[i]
        // il database non salva le liste vuote: in un pareggio i vincitori mancano
        return r ? { ...r, winners: r.winners ?? [], scores: r.scores ?? [] } : null
      }) : []
  const tourResults: (TourResult | null)[] = tour
    ? tour.seq.map((_, i) => normalizeResult(tour.results?.[i]))
    : []

  useEffect(() => setElo(null), [room.seed])
  // torneo online a due: il lancio della moneta si vede prima della prima partita
  const [tossSeen, setTossSeen] = useState(false)

  // serata: i colpi migliori di questo gioco, coi posti della stanza (i bot aggiunti non contano)
  const listMoments = (result: GameResult): Moment[] => {
    if (room.game === 'intesa') return []
    try {
      return momentsOf({ engine: ENGINES[room.game], game: room.game, seed: room.seed, seats: lineup.length, opts: cfg.opts, moves: live.current.room.moves.map((m) => JSON.parse(m.m)), result })
        .map((m) => ({ ...m, s: m.s.map((i) => lineup[i]).filter((ri) => ri >= 0) }))
        .filter((m) => m.s.length)
        .slice(0, 4)
    } catch (e) {
      console.error(e)
      return []
    }
  }

  const duelDetail = (result: GameResult, me: number, opp: number) => {
    if (room.game === 'intesa' || me < 0) return undefined
    try {
      return detailOf({ engine: ENGINES[room.game], game: room.game, seed: room.seed, seats: lineup.length, opts: cfg.opts, moves: live.current.room.moves.map((m) => JSON.parse(m.m)), result }, me, opp)
    } catch (e) {
      console.error(e) // il conto di vinte e perse si salva lo stesso
      return undefined
    }
  }

  const onOver = (result: GameResult, viewerTeam: number) => {
    if (recordedSeed.current === room.seed) return
    recordedSeed.current = room.seed
    setOverSeed(room.seed)
    if (room.host === uid) segnaFinita(room).catch(console.error)
    // torneo: il risultato lo salva l'host, uguale per tutti
    if (tour && isHost && !tour.results?.[tour.idx]) saveTourResult(room.code, tour.idx, toResult(room.game, result, room.n)).catch(console.error)
    // serata: l'host salva chi ha vinto questo gioco
    if (playlist && isHost && !playlist.results?.[playlist.idx])
      saveListResult(room.code, playlist.idx, {
        winners: lineup.flatMap((ri, i) => (ri >= 0 && result.winners.includes(teamOfIn(room.game, i, lineup.length)) ? [ri] : [])),
        scores: room.seats.map((_, ri) => (lineup.includes(ri) ? (result.teamScores[teamOfIn(room.game, lineup.indexOf(ri), lineup.length)] ?? 0) : 0)),
        moments: listMoments(result),
      }).catch(console.error)
    // con calma ognuno vede la fine a un'ora diversa: scrive una volta sola chi ha fatto l'ultima mossa
    const scrivo = calma ? live.current.room.moves.at(-1)?.by === uid : isHost
    if ((calma ? canaleAcceso && scrivo : nelCanale) && !tour && !playlist && room.game !== 'intesa' && !contata())
      scriviRisultato({ tipo: 'partita', titolo: nomeStanza(room), chiave: `${room.code}-${room.seed}`, giocatori: room.seats.map((s, i) => ({ nome: s?.name ?? '', punti: result.teamScores[teamOfIn(room.game, i, room.n)], vince: result.winners.includes(teamOfIn(room.game, i, room.n)) })) }).catch(console.error)
    // chi se n'è andato e non è tornato ha perso: glielo si scrive
    if (scrivo && !calma && room.game !== 'intesa' && !contata()) lasciaBiglietti(live.current.room, lineup).catch(console.error)
    // i numeri del bancone: una volta sola per partita, senza dire chi c'era
    if (scrivo && !contata()) contaPartita(room.game, 'online').catch(() => {})
    if (spectator) return // chi ha solo guardato non muove l'ELO
    // riaperta dopo la fine: su questo dispositivo è già stata contata
    if (contata()) return
    markCounted(room.code, room.seed)
    if (calma) segnaCalma(room.code, room.seed)
    // vittorie della stanza: le conta l'host
    if (scrivo && !tour && !playlist && result.winners.length)
      (room.host === uid ? Promise.resolve() : claimHost(room.code)).then(() => addTally(room.code, room.seats.flatMap((_, i) => (result.winners.includes(teamOfIn(room.game, i, room.n)) ? [i] : [])))).catch(console.error)
    // chi perde si mette il cappello, chi vince se lo toglie
    if (PRONTI.length) {
      const { dentro, fuori } = penitenze(room.game, result, lineup.map((ri) => ri >= 0 && room.seats[ri]?.kind === 'human'))
      const mio = lineup.findIndex((ri) => ri >= 0 && room.seats[ri]?.uid === uid)
      if (dentro.includes(mio)) useMiaPena.setState({ pena: qualePena(room.seed, mio) })
      else if (fuori.includes(mio)) useMiaPena.setState({ pena: null })
      const nuovi = Object.fromEntries([...dentro, ...fuori].flatMap((i) => {
        const a = room.seats[lineup[i]]?.avatar
        const b = a && conPena(a, dentro.includes(i) ? qualePena(room.seed, i) : null)
        return b && b !== a ? [[lineup[i], b]] : []
      }))
      if (scrivo && Object.keys(nuovi).length) (room.host === uid ? Promise.resolve() : claimHost(room.code)).then(() => saveAvatars(room.code, nuovi)).catch(console.error)
    }
    const visti = lineup.flatMap((ri) => { const s = room.seats[ri]; return s?.kind === 'human' && s.uid && s.uid !== uid ? [{ uid: s.uid, name: s.name, avatar: s.avatar && conPena(s.avatar, null) }] : [] })
    if (visti.length) useStats.getState().segnaVisti(visti, room.game)
    const n = lineup.length
    const opponents = lineup
      .map((ri, i) => ({ s: ri >= 0 ? room.seats[ri] : null, i }))
      .filter(({ s, i }) => s?.kind === 'human' && s.uid && s.uid !== uid && teamOfIn(room.game, i, n) !== viewerTeam)
      .map(({ s, i }) => ({ uid: s!.uid!, name: s!.name, seat: i }))
    if (!opponents.length) return // contro soli bot non si muove l'ELO
    // testa a testa con ogni avversario vero, coi colpi rifatti dalle mosse
    const mySeat = lineup.findIndex((ri) => ri >= 0 && room.seats[ri]?.uid === uid)
    useStats.getState().recordH2H(opponents.map((o) => ({ ...o, detail: duelDetail(result, mySeat, o.seat) })), room.game, result.winners.length === 0 ? 'draw' : result.winners.includes(viewerTeam) ? 'win' : 'lose')
    if (room.opts?.poteri) return // Sala dei poteri: niente ELO
    const score = result.winners.length === 0 ? 0.5 : result.winners.includes(viewerTeam) ? 1 : 0
    recordOnlineResult(room.game, opponents, score).then(setElo).catch(console.error)
  }

  // rivincita veloce: ognuno dice "pronto", quando ci sono tutti si riparte
  const votes = room.rematchVotes ?? {}
  const canRematch = !tour && !playlist && !guest
  const over = overSeed === room.seed
  // chi non è nella stanza ha ancora il gioco aperto? allora lo si può richiamare
  const others = room.seats.flatMap((s) => { const u = s?.kind === 'human' ? s.uid : s?.was; return u && u !== uid ? [u] : [] }).join()
  const [online, setOnline] = useState<Record<string, unknown> | null>(null)
  useEffect(() => {
    if (!canRematch || calma || !over || !others) return setOnline(null)
    const uids = others.split(',')
    let heard = 0
    let off = () => {}
    let stop = false
    import('../online/friends')
      .then((f) => {
        // la prima volta si aspetta la risposta per tutti, se no chi non è ancora arrivato sembra uscito
        if (!stop) off = f.subscribeOnline(uids, (on) => ++heard >= uids.length && setOnline(on))
      })
      .catch(console.error)
    return () => {
      stop = true
      off()
    }
  }, [canRematch, over, others])
  const [askedAt, setAskedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  // io sono qui per forza, anche se la mia presenza deve ancora arrivare
  // con calma il sì vale anche se poi si esce, e non si parte mai senza qualcuno
  const presenti = { ...room.presence, ...(mySeat >= 0 ? { [uid]: true } : {}) }
  const again = rematchState({ ...room, presence: calma ? Object.fromEntries(room.seats.flatMap((s) => (s?.uid ? [[s.uid, true]] : []))) : presenti }, online, askedAt, now)
  if (calma) again.starter = again.list.find((x) => presenti[x.uid])?.uid ?? null
  useEffect(() => {
    const t = Date.now()
    setNow(t)
    setAskedAt(again.asked ? t : null)
  }, [again.asked, room.seed, room.next?.game])
  const waiting = canRematch && !calma && again.asked && again.missing.length > 0
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [waiting])
  // chi è tornato dall'avviso ha già detto sì
  useEffect(() => {
    if (backSeed !== null && recall === backSeed) voteRematch(room.code, true).catch(console.error)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // richiamo chi è uscito ma ha il gioco aperto: un avviso solo per partita (e per gioco proposto)
  const recalled = useRef(new Set<string>())
  const nextGame = room.next?.game ?? room.game
  const nextLabel = `${GAME_NAMES[nextGame].classic}${(room.next ? room.next.opts : room.opts)?.poteri ? ' coi poteri' : ''}`
  const away = canRematch && over && online && again.starter === uid ? again.missing.filter((x) => !x.here && x.open).map((x) => x.uid).join() : ''
  useEffect(() => {
    for (const to of away ? away.split(',') : []) {
      const k = `${room.seed}:${nextGame}:${to}`
      if (recalled.current.has(k)) continue
      recalled.current.add(k)
      import('../online/friends').then((f) => f.sendInvite(to, { code: room.code, game: nextGame, label: nextLabel, rematch: room.seed })).catch(console.error)
    }
  }, [away, room.seed, room.code, nextGame, nextLabel])

  const setEnd = useOnlineEnd((x) => x.set)
  const endState = useOnlineEnd((x) => x.end)
  const force = again.canForce && again.starter === uid
  useEffect(() => {
    if (!canRematch) return setEnd(null)
    setEnd({
      ready: again.list.map((s) => ({ name: s.name, avatar: s.avatar, ok: s.ok, me: s.uid === uid, ...(s.here || !online ? {} : { note: s.open ? 'uscito' : 'gioco chiuso' }) })),
      mine: votes[uid] === true,
      onVote: (on) => voteRematch(room.code, on).catch(console.error),
      tally: room.seats.map((s, i) => ({ name: s?.uid === uid ? 'Tu' : (s?.name ?? `Giocatore ${i + 1}`), wins: room.tally?.[i] ?? 0, me: s?.uid === uid })),
      wait: waiting
        ? { names: again.missing.map((x) => (x.uid === uid ? 'te' : x.name)), left: again.left, ...(force ? { run: () => rematchRoom(live.current.room, again.missing.map((x) => x.seat)).catch(console.error) } : {}) }
        : null,
      next: room.next?.game ?? null,
      stanza: room.host === uid && !calma ? () => tornaInStanza(live.current.room).catch(console.error) : null,
      swap:
        room.host === uid
          ? {
              games: swapGames(room.n, tombolaOpen()),
              now: nextGame,
              powers: (g) => keepPowers(room.opts, g, room.n),
              pick: (g) => {
                const opts = { ...regoleStanza(g).opts, ...(keepPowers(room.opts, g, room.n) ? { poteri: true } : {}) }
                proposeGame(live.current.room, g === room.game ? null : { game: g, opts }).catch(console.error)
              },
            }
          : null,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(votes), JSON.stringify(room.tally), JSON.stringify(again.list), again.left, force, waiting, online, canRematch, room.host, room.game, room.seed, room.next?.game, uid])
  useEffect(() => () => setEnd(null), [setEnd])
  // "Avanti" tra le smazzate: chi gioca questa partita ed è collegato
  const gameHumans = lineup.flatMap((ri) => {
    const s = ri >= 0 ? room.seats[ri] : null
    return s?.kind === 'human' && s.uid && room.presence[s.uid] ? [{ uid: s.uid, name: s.name }] : []
  })
  useEffect(() => {
    useRoomReady.setState({ code: room.code, me: uid, humans: gameHumans, votes })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.code, uid, JSON.stringify(gameHumans), JSON.stringify(votes)])
  useEffect(() => () => useRoomReady.setState({ code: null, me: null, humans: [], votes: {} }), [])
  const barChiuso = useBar((x) => !!x.chiuso && !x.capo)
  const go = !barChiuso && canRematch && again.allReady && again.starter === uid
  useEffect(() => {
    if (!go) return
    const t = setTimeout(() => rematchRoom(live.current.room).catch(console.error), 900)
    return () => clearTimeout(t)
  }, [go, room.code])

  // serata: chi guarda punta su chi vince; l'host registra le scommesse finché sono aperte
  const betting = !!playlist && playlist.phase === 'match'
  const bets = betting ? playlist.bets?.[playlist.idx] : null
  useEffect(() => {
    if (!betting || room.host !== uid || room.moves.length > BET_MOVES + 2 || listResults[playlist.idx]) return
    room.seats.forEach((s, ri) => {
      if (!s?.uid || lineup.includes(ri) || bets?.[ri]) return
      const b = readBet(votes[s.uid], room.seed, room.game, lineup, chipsOf(ri, playlist.bets, listResults, playlist.idx))
      if (b) saveListBet(room.code, playlist.idx, ri, b).catch(console.error)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [betting, uid, room.host, room.seed, room.moves.length, JSON.stringify(votes), JSON.stringify(bets)])

  // poteri cambiati fuori dalla sala d'attesa: chi ospita li scrive nel posto di chi li ha scelti
  const picksCard = (game: GameId) => <PicksCard key={game} game={game} onSaved={(p) => savePicks(room, mySeat, game, p).catch(console.error)} />
  useEffect(() => {
    if (room.host !== uid) return
    room.seats.forEach((s, i) => {
      const x = s?.uid && s.uid !== uid ? readPicksCode(votes[s.uid]) : null
      if (x && s!.picks?.[x.game]?.join() !== x.picks.join()) savePicks(room, i, x.game, x.picks).catch(console.error)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, room.host, JSON.stringify(votes)])

  // giocatori disconnessi: dopo 60 secondi l'host li sostituisce con un bot
  // io sono qui per forza: non mi segno mai come disconnesso (né mi faccio sostituire da un bot)
  const offline = calma ? [] : room.seats.flatMap((s, i) => (s?.kind === 'human' && s.uid && s.uid !== uid && !room.presence[s.uid] ? [i] : []))
  const since = useRef<Record<number, number>>({})
  // chi se ne va durante la partita: si aspetta qualche secondo, magari è solo la rete che salta
  const gone = offline.join()
  const told = useRef(new Set(offline))
  useEffect(() => {
    const now = new Set(gone ? gone.split(',').map(Number) : [])
    told.current.forEach((i) => now.has(i) || told.current.delete(i))
    if ([...now].every((i) => told.current.has(i))) return
    const t = setTimeout(() => {
      told.current = now
      sfx('leave')
    }, 4000)
    return () => clearTimeout(t)
  }, [gone])
  // l'intervallo legge sempre la stanza più recente (le mosse la cambiano di continuo)
  const live = useRef({ room, offline })
  live.current = { room, offline }
  useEffect(() => {
    if (!isHost) return
    const t = setInterval(() => {
      const { room: r, offline: off } = live.current
      const now = Date.now()
      // chi ha chiesto un attimo può avere il telefono spento: finché dura non lo si sostituisce
      if (attimoInCorso(r.pause, serverNow())) {
        since.current = {}
        return
      }
      for (const i of off) {
        since.current[i] ??= now
        if (now - since.current[i] > BOT_REPLACE_MS) {
          const s = r.seats[i]!
          setSeat(r.code, i, benched(s))
          delete since.current[i]
        }
      }
      for (const k of Object.keys(since.current)) if (!off.includes(Number(k))) delete since.current[Number(k)]
      // chi era stato sostituito ed è tornato riprende il suo posto
      for (const i of seatsToGiveBack(r)) {
        const b = r.seats[i]!
        setSeat(r.code, i, { kind: 'human', uid: b.was, name: b.wasName ?? b.name.replace(/ \(bot\)$/, ''), ...(b.avatar ? { avatar: b.avatar } : {}), ...(b.picks ? { picks: b.picks } : {}) })
      }
    }, 3000)
    return () => clearInterval(t)
  }, [isHost, room.code])

  // sfida di un evento: a torneo finito chi ospita scrive il vincitore nel tabellone dell'evento
  const tourDone = !!tour && tourResults.filter(Boolean).length >= tour.seq.length
  const reported = useRef(false)
  useEffect(() => {
    if (!tour?.event || !tourDone || !isHost || reported.current) return
    reported.current = true
    const st = standings(tourResults, 2)
    const tot = [0, 1].map((p) => tourResults.reduce((t, r) => t + (r?.scores?.[p] ?? 0), 0))
    // a pari punti e vittorie passa chi ha fatto più punti in totale; se anche lì pari, il primo posto
    const winSeat = st.leader ?? (tot[1] > tot[0] ? 1 : 0)
    const idOf = (i: number) => room.seats[i]?.uid ?? `bot:${room.seats[i]?.name ?? i}`
    const winner = idOf(winSeat)
    import('../online/events').then((m) => m.reportEventMatch(tour.event!.id, tour.event!.match, winner, { [idOf(0)]: st.points[0], [idOf(1)]: st.points[1] }))
  }, [tourDone, isHost, tour, tourResults, room.seats])

  // il riepilogo di fine partita sa di essere in un torneo (e se è l'ultima)
  // Natale: Serata online finita, con almeno 3 giochi ("Tombolata tra amici")
  const listDone = !!playlist && playlist.seq.length >= SERATA_MIN && listResults.filter(Boolean).length >= playlist.seq.length
  useEffect(() => {
    if (listDone && mySeat >= 0 && isXmas()) useStats.getState().markXmas(['n12'])
  }, [listDone, mySeat])

  // a cose finite il canale Discord sa com'è andata (una volta: chi riapre la stanza non lo riscrive)
  const annunciato = useRef(tourDone || (!!playlist && listResults.filter(Boolean).length >= playlist.seq.length))
  const tuttoFinito = tourDone || (!!playlist && listResults.filter(Boolean).length >= playlist.seq.length)
  useEffect(() => {
    if (!tuttoFinito) return void (annunciato.current = false)
    if (annunciato.current || !nelCanale) return
    annunciato.current = true
    const punti = tour ? standings(tourResults, room.n).points : listStandings(listResults, room.n).wins
    const max = Math.max(...punti)
    const pari = punti.every((p) => p === max)
    scriviRisultato({ tipo: tour ? 'torneo' : 'serata', titolo: tour ? (tour.name ?? `il Torneo ${BRAND.dei}`) : playlist!.name, chiave: `${room.code}-${room.seed}-fine`, giocatori: room.seats.map((s, i) => ({ nome: s?.name ?? '', punti: punti[i] ?? 0, vince: !pari && punti[i] === max })) }).catch(console.error)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tuttoFinito, nelCanale])

  const tourActive = (!!tour && tour.phase === 'match') || (!!playlist && playlist.phase === 'match')
  const tourLast = tour ? tour.idx === tour.seq.length - 1 : !!playlist && playlist.idx === playlist.seq.length - 1
  const kind = playlist ? 'lista' : 'torneo'

  // elenco "In corso" in Home: lo tiene aggiornato chi ospita, finché si gioca
  const live4all = isHost && !guest && !calma && !room.noWatch && room.game !== 'intesa' && (tour ? !tourDone : playlist ? listResults.filter(Boolean).length < playlist.seq.length : overSeed !== room.seed)
  useEffect(() => {
    if (!live4all) return
    const put = () => publishLive(live.current.room).catch(console.error)
    // al rientro della rete la voce va rimessa: il server l'ha tolta quando è caduta
    const off = watchConnection((on) => on && put())
    const t = setInterval(put, LIVE_EVERY_MS)
    return () => {
      off()
      clearInterval(t)
    }
  }, [live4all, room.seed])
  useEffect(() => {
    if (!live4all) return
    return () => void unpublishRoom(room.code).catch(() => {})
  }, [live4all, room.code])
  useEffect(() => {
    useTourCtx.setState({ active: tourActive, last: tourLast, kind, spectator: (guest || tourActive) && spectator, guest })
    return () => useTourCtx.setState({ active: false, last: false, kind: 'torneo', spectator: false, guest: false })
  }, [tourActive, tourLast, kind, spectator, guest])
  const watchers = watchersOf(room)
  useEffect(() => {
    useTourCtx.setState({ watchers })
    return () => useTourCtx.setState({ watchers: 0 })
  }, [watchers])

  if (guest && (tour?.phase === 'board' || playlist?.phase === 'board')) {
    const points = tour ? standings(tourResults, room.n).points : listStandings(listResults, room.n).wins
    const done = (tour ? tourResults : listResults).filter(Boolean).length
    return (
      <>
        <WatchBoard room={room} points={points} done={done} />
        <RoomChat code={room.code} room={room} uid={uid} guestName={nickname} />
      </>
    )
  }

  if (!guest && tour && tour.phase === 'match' && tour.idx === 0 && room.n === 2 && !tossSeen && !tour.results?.[0]) {
    return <CoinToss cfg={{ ...cfg, seed: codeSeed(room.code) }} subtitle="Chi vince inizia la prima partita, poi si alterna" onDone={() => setTossSeen(true)} />
  }

  if (playlist && playlist.phase === 'board') {
    // il voto sul colpo della serata sta dove ognuno scrive già il suo "pronto"
    const votoDi = (u: string) => {
      const v = room.rematchVotes?.[u] as unknown
      return typeof v === 'string' && v.startsWith(VOTO) ? v.slice(VOTO.length) : undefined
    }
    const next = listResults.filter(Boolean).length
    return (
      <>
        <PlaylistBoard
          name={playlist.name}
          seq={playlist.seq.map((m) => ({ ...m, opts: m.opts ?? {} }))}
          results={listResults}
          bets={playlist.bets}
          players={room.seats.map((s, i) => ({ name: s?.name ?? `Giocatore ${i + 1}`, avatar: s?.avatar ?? (s?.kind === 'bot' ? `bot-${s.level ?? 'medio'}` : undefined), bot: s?.kind === 'bot' }))}
          viewer={mySeat}
          onNext={isHost && next < playlist.seq.length ? () => startListMatch(room, next, { ...playlist.seq[next], opts: playlist.seq[next].opts ?? {} }) : undefined}
          extra={playlist.seq[next]?.opts?.poteri && lineupFor(playlist.seq[next].game, room.n, next).includes(mySeat) ? picksCard(playlist.seq[next].game) : undefined}
          voto={room.seats.filter((s) => s?.kind === 'human').length > 1 ? {
            id: `serata:${room.code}:${room.startedAt ?? room.seed}`,
            voti: room.seats.flatMap((s) => (s?.uid ? votoDi(s.uid) ?? [] : [])),
            mio: votoDi(uid),
            vota: (k) => setReady(room.code, k === votoDi(uid) ? '' : VOTO + k).catch(console.error),
            io: mySeat,
          } : undefined}
          onRestart={isHost ? () => restartList(room.code, playlist) : undefined}
        />
        <RoomChat code={room.code} room={room} uid={uid} />
      </>
    )
  }

  if (tour && tour.phase === 'board') {
    const next = tourResults.filter(Boolean).length
    return (
      <>
        <TournamentBoard
          name={tour.name}
          prize={tour.prize}
          seq={tour.seq.map((m) => ({ ...m, opts: m.opts ?? {} }))}
          results={tourResults}
          players={room.seats.map((s, i) => ({ name: s?.name ?? `Giocatore ${i + 1}`, avatar: s?.avatar ?? (s?.kind === 'bot' ? `bot-${s.level ?? 'medio'}` : undefined), bot: s?.kind === 'bot' }))}
          viewer={mySeat}
          onNext={isHost && next < tour.seq.length ? () => startTourMatch(room, next, { ...tour.seq[next], opts: tour.seq[next].opts ?? {} }) : undefined}
          extra={tour.seq[next]?.opts?.poteri && mySeat >= 0 ? picksCard(tour.seq[next].game) : undefined}
        />
        <RoomChat code={room.code} room={room} uid={uid} />
      </>
    )
  }

  if (backSeed === room.seed) return <><RematchWait online={endState} game={room.next?.game ?? room.game} /><RoomChat code={room.code} room={room} uid={uid} /></>

  return (
    <>
      <GameView
        cfg={cfg}
        nextLabel={tour ? 'Tabellone' : playlist ? 'Avanti' : undefined}
        key={tour ? `t-${tour.idx}-${room.seed}` : playlist ? `l-${playlist.idx}-${room.seed}` : `g-${room.game}`}
        remoteMoves={remoteMoves}
        remoteTimes={remoteTimes}
        startedAt={room.startedAt}
        elo={elo}
        onOver={onOver}
        offline={offline.map((ri) => lineup.indexOf(ri)).filter((i) => i >= 0)}
        onRematch={isHost ? () => (tour ? showTourBoard(room.code) : playlist ? showListBoard(room.code) : rematchRoom(room)) : undefined}
      />
      {playlist && <MatchSplash key={`s-${playlist.idx}-${room.seed}`} index={playlist.idx} total={playlist.seq.length} game={playlist.seq[playlist.idx].game} power={!!playlist.seq[playlist.idx].opts?.poteri} serata players={lineup.map((ri, i) => (ri < 0 ? `Bot ${i + 1}` : ri === mySeat ? 'Tu' : (room.seats[ri]?.name ?? `Giocatore ${ri + 1}`)))} watching={spectator} />}
      {playlist && betting && !guest && (
        <BetPanel
          key={`b-${playlist.idx}-${room.seed}`}
          targets={betTargets(room.game, lineup)}
          players={room.seats.map((s, i) => ({ name: s?.name ?? `Giocatore ${i + 1}`, avatar: s?.avatar ?? (s?.kind === 'bot' ? `bot-${s.level ?? 'medio'}` : undefined), bot: s?.kind === 'bot' }))}
          viewer={mySeat}
          bets={bets ?? {}}
          chips={chipsOf(mySeat, playlist.bets, listResults, playlist.idx)}
          open={spectator && room.moves.length < BET_MOVES && !listResults[playlist.idx]}
          onBet={(on, a) => setReady(room.code, betCode(room.seed, on, a))}
        />
      )}
      {tour && <MatchSplash key={`s-${tour.idx}-${room.seed}`} index={tour.idx} total={tour.seq.length} game={tour.seq[tour.idx].game} power={!!tour.seq[tour.idx].opts?.poteri} />}
      {guest && <WatchNote />}
      <AttimoSulTavolo />
      {calma && !guest && <NotaCalma />}
      <RoomChat code={room.code} room={room} uid={uid} guestName={guest ? nickname : undefined} />
    </>
  )
}

/** "Un attimo": tiene aggiornato il tavolo su chi ha fermato la partita e fino a quando */
function useAttimoDellaStanza(room: RoomT, uid: string, seduto: boolean) {
  const chiave = JSON.stringify(room.pause ?? null)
  const giocabile = room.status === 'playing' && room.game !== 'intesa' && !inCalma(room)
  useEffect(() => {
    let t = 0
    const leggi = () => {
      const x = giocabile ? attimoInCorso(room.pause, serverNow()) : null
      const chi = x && room.seats.find((s) => s?.uid === x.uid || s?.was === x.uid)
      useAttimo.setState({
        attivo: x ? { nome: x.uid === uid ? 'Tu' : (chi?.wasName ?? chi?.name ?? 'Qualcuno'), mio: x.uid === uid, fine: x.fine } : null,
        fermi: trattiFermi(room.pause),
        chiedi: giocabile && seduto && !x && !room.pause?.[uid] ? () => chiediAttimo(room.code).catch(console.error) : null,
        riprendi: x?.uid === uid ? () => riprendiPartita(room.code).catch(console.error) : null,
      })
      if (x) t = window.setTimeout(leggi, x.fine - serverNow() + 50)
    }
    leggi()
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiave, giocabile, seduto, uid, room.code, room.seed])
  useEffect(() => () => useAttimo.setState({ attivo: null, fermi: [], chiedi: null, riprendi: null }), [])
}

/** chi guarda, tra un gioco e l'altro di un torneo o di una serata */
function WatchBoard({ room, points, done }: { room: RoomT; points: number[]; done: number }) {
  const total = (room.tour ?? room.playlist)!.seq.length
  return (
    <Screen title={room.playlist?.name ?? `Torneo ${BRAND.dei}`} back="/">
      <Panel>
        <p className="mb-3 text-sm text-muted">{done >= total ? 'Finito! Ecco com’è andata.' : `Giocati ${done} di ${total}. Il prossimo sta per iniziare: resta qui.`}</p>
        <ul className="space-y-2">
          {room.seats
            .map((s, i) => ({ name: s?.name ?? `Giocatore ${i + 1}`, p: points[i] ?? 0 }))
            .sort((a, b) => b.p - a.p)
            .map((x, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="truncate font-semibold">{x.name}</span>
                <span className="font-display text-mio">{x.p} {room.tour ? (x.p === 1 ? 'punto' : 'punti') : x.p === 1 ? 'vittoria' : 'vittorie'}</span>
              </li>
            ))}
        </ul>
      </Panel>
    </Screen>
  )
}

/** partita con calma: la prima volta che tocca a un altro si ricorda che si può uscire */
function NotaCalma() {
  const altri = useTempo((x) => x.fine !== null && !x.mio)
  const [vista, setVista] = useState<'no' | 'ora' | 'si'>('no')
  useEffect(() => {
    if (altri) setVista((v) => (v === 'no' ? 'ora' : v))
  }, [altri])
  useEffect(() => {
    if (vista !== 'ora') return
    const t = setTimeout(() => setVista('si'), 5000)
    return () => clearTimeout(t)
  }, [vista])
  if (vista !== 'ora') return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[calc(3.6rem*var(--hud,1))] z-40 flex justify-center px-3">
      <span className="flex items-center gap-2 rounded-full border border-oro/60 bg-fondo-950/95 px-4 py-1.5 text-sm"><Coffee size={15} className="shrink-0 text-oro" aria-hidden /> Puoi uscire: la ritrovi nel menu</span>
    </div>
  )
}

/** avviso breve quando si entra a guardare */
function WatchNote() {
  const [on, setOn] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setOn(false), 4500)
    return () => clearTimeout(t)
  }, [])
  if (!on) return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3">
      <span className="flex items-center gap-2 rounded-full border border-mio/60 bg-fondo-950/95 px-4 py-2 text-sm text-mio"><Eye size={16} /> Stai guardando a carte coperte</span>
    </div>
  )
}

/** Se cade la rete: avviso in alto finché il database non si ricollega da solo (le mosse partono al rientro). */
function NetBanner() {
  const [down, setDown] = useState(false)
  useEffect(() => {
    let t: number | undefined
    const off = watchConnection((on) => {
      clearTimeout(t)
      // all'avvio il collegamento arriva dopo un attimo: avviso solo se manca per più di 2 secondi
      if (on) setDown(false)
      else t = window.setTimeout(() => setDown(true), 2000)
    })
    return () => {
      clearTimeout(t)
      off()
    }
  }, [])
  // Firebase aspetta sempre di più tra un tentativo e l'altro, anche minuti: finché manca la rete glielo si richiede noi
  useEffect(() => {
    if (!down) return
    const t = setInterval(riprovaRete, 12_000)
    return () => clearInterval(t)
  }, [down])
  if (!down) return null
  return (
    <div role="status" className="fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-[80] flex justify-center px-3">
      <span className="rounded-full border border-suo/70 bg-fondo-900/95 px-4 py-1.5 text-sm text-suo shadow-[var(--shadow-suo)]">Connessione persa: mi ricollego da solo…</span>
    </div>
  )
}
