import { BRAND } from '../tema'
import { rivalsOf } from '../core/titles'
import clsx from 'clsx'
import { TrophyCabinet } from './TrophyCabinet'
import { AnimatePresence, motion } from 'motion/react'
import { BarChart3, Bot, ChevronDown, ChevronRight, Flame, Globe, Lock, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { durationText } from '../core/numbers'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { cardName } from '../core/cards'
import { currentRun, KEEP, topCard, topShots } from '../core/faceoff'
import { MOMENTS } from '../core/moments'
import { CardView } from '../ui/CardView'
import { GAME_IDS, type GameId } from '../core/engine'
import { siGioca } from '../core/vetrina'
import { IMPOSSIBILI } from '../core/impossibili'
import { ACHIEVEMENTS, GAME_ACHIEVEMENTS, GENERAL_ACHIEVEMENTS, PLATINUM, totalsOf, useStats, VETERANO, visibleMedal, XMAS_ACHIEVEMENTS, type Achievement, type GameStats, type HistoryEntry, type H2H, type StatsSnapshot } from '../core/stats'
import { Medal } from '../play/common'
import { profileTotals, getProfile, overall, titoloDi, type Profile } from '../online/profiles'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { useSettings } from '../core/settings'
import { Modal } from '../ui/Modal'
import { MedalModal, MedalProgress } from './MedalModal'
import { FriendButton } from './Friends'
import { Panel } from '../ui/Screen'
import { POWER_GAMES } from '../core/powers'
import { weeksFull } from '../core/weekly'
import { THEMED_EVENTS, themedCount } from '../core/themed'
import { Vuoto } from '../ui/Vuoto'

const pctOf = (won: number, played: number) => (played ? Math.round((won / played) * 100) : 0)
const short = (g: GameId) => GAME_NAMES[g].classic

/** anello con la percentuale di vittorie */
export function WinRing({ pct, size = 64, stroke = 7, label = true }: { pct: number; size?: number; stroke?: number; label?: boolean }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(255 255 255 / 0.1)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ring-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct / 100) }}
          transition={{ duration: 1, ease: 'easeOut', delay: 0.15 }}
          style={{ filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / .55))' }}
        />
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--mio)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--suo)' }} />
          </linearGradient>
        </defs>
      </svg>
      {label && <span className="absolute inset-0 flex items-center justify-center font-display tabular" style={{ fontSize: size * 0.24 }}>{pct}%</span>}
    </div>
  )
}

export function when(t: number) {
  const d = Date.now() - t
  if (d < 60_000) return 'adesso'
  if (d < 3_600_000) return `${Math.floor(d / 60_000)} min fa`
  if (d < 86_400_000) return `${Math.floor(d / 3_600_000)} h fa`
  if (d < 7 * 86_400_000) return `${Math.floor(d / 86_400_000)} g fa`
  return new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })
}

const OUT = { win: ['V', 'bg-mio/20 text-mio border-mio/60'], lose: ['S', 'bg-suo/15 text-suo border-suo/50'], draw: ['P', 'bg-white/10 text-muted border-white/20'] } as const

function HistoryRow({ h, showGame = true }: { h: HistoryEntry; showGame?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-fondo-950/50 px-3 py-2">
      <span className={clsx('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-display text-sm', OUT[h.o][1])}>{OUT[h.o][0]}</span>
      {showGame && <img src={coverUrl(h.g)} alt="" className="h-8 w-10 shrink-0 rounded-md object-cover" />}
      <div className="min-w-0 flex-1">
        {showGame && <p className="truncate text-sm font-semibold">{short(h.g)}</p>}
        <p className="flex items-center gap-1 text-[11px] text-muted">
          {h.online ? <><Globe size={11} /> online</> : h.bot ? <><Bot size={11} /> bot {h.bot}</> : 'in locale'}
          <span className="whitespace-nowrap">· {when(h.t)}</span>
        </p>
      </div>
      {h.me !== undefined && (
        <span className="tabular font-display text-sm">
          <span className={h.o === 'win' ? 'text-mio' : 'text-text'}>{h.me}</span>
          <span className="text-muted"> – </span>
          <span className={h.o === 'lose' ? 'text-suo' : 'text-text'}>{h.opp}</span>
        </span>
      )}
    </div>
  )
}

/** Sala dei poteri: partite e vittorie coi poteri, tenute a parte dal gioco classico */
function PowerStats({ all }: { all: StatsSnapshot }) {
  const rows = POWER_GAMES.map((g) => ({ g, p: all.games[g]?.powers ?? [0, 0] })).filter((x) => x.p[0] > 0)
  if (!rows.length && !all.powersUsed) return null
  const played = rows.reduce((t, x) => t + x.p[0], 0)
  const won = rows.reduce((t, x) => t + x.p[1], 0)
  return (
    <div className="power-panel mt-4 rounded-3xl p-4">
      <div className="mb-2 flex items-end justify-between">
        <h3 className="flex items-center gap-1.5 font-display text-lg text-oro">⚡ Sala dei poteri</h3>
        <p className="text-xs text-muted">
          {won}/{played} vinte · {all.powersUsed ?? 0} poteri usati
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {rows.map(({ g, p }) => (
          <div key={g} className="flex items-center gap-2 rounded-xl bg-fondo-950/60 px-2 py-1.5">
            <img src={coverUrl(g)} alt="" className="h-7 w-9 rounded-md object-cover" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{short(g)}</p>
              <p className="text-[11px] text-muted">
                {p[1]}/{p[0]} vinte · {pctOf(p[1], p[0])}%
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** una casella per gioco: vittorie in percentuale, e toccandola tutto il resto */
function Caselle({ giochi, onApri }: { giochi: { g: GameId; st: GameStats }[]; onApri: (g: GameId) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {giochi.map(({ g, st }, i) => (
        <motion.button
          key={g}
          onClick={() => onApri(g)}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.03 }}
          whileTap={{ scale: 0.96 }}
          className={clsx('relative overflow-hidden rounded-2xl border p-3 text-left max-[359px]:p-2', st.played ? 'border-filo/50' : 'border-white/10')}
        >
          <img src={coverUrl(g)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-t from-fondo-950 via-fondo-950/80 to-fondo-950/30" />
          <div className="relative flex items-center gap-2">
            {st.played > 0 && <WinRing pct={pctOf(st.won, st.played)} size={44} stroke={5} />}
            <div className="min-w-0">
              <p className="break-words font-display text-sm leading-tight max-[359px]:text-[11px]">{short(g)}</p>
              {st.played > 0 && <p className="text-[11px] text-muted">{st.won} vinte su {st.played}</p>}
            </div>
          </div>
        </motion.button>
      ))}
    </div>
  )
}

export function ProfileStats() {
  const stats = useStats()
  const all = totalsOf(stats)
  const history = stats.history ?? []
  const [open, setOpen] = useState<GameId | null>(null)
  const games = GAME_IDS.map((g) => ({ g, st: all.games[g] }))
  const played = games.reduce((t, x) => t + x.st.played, 0)
  const won = games.reduce((t, x) => t + x.st.won, 0)
  const best = Math.max(0, ...games.map((x) => x.st.bestStreak))
  const fav = games.filter((x) => x.st.played).sort((a, b) => b.st.played - a.st.played)[0]
  const [altri, setAltri] = useState(false)
  const fatti = games.filter((x) => x.st.played).sort((a, b) => b.st.played - a.st.played || (b.st.last ?? 0) - (a.st.last ?? 0))
  const mai = games.filter((x) => !x.st.played)

  return (
    <>
      <Panel pink className="!p-4">
        <div className="flex items-center gap-4">
          <WinRing pct={pctOf(won, played)} size={92} stroke={9} />
          <div className="grid flex-1 grid-cols-3 gap-2 text-center">
            {[
              ['Partite', played, 'text-mio'],
              ['Vinte', won, 'text-suo'],
              ['Tornei', all.tournamentsWon ?? 0, 'text-oro'],
            ].map(([k, v, c]) => (
              <div key={k as string} className="rounded-xl bg-fondo-950/50 py-2">
                <p className={clsx('tabular font-display text-2xl', c)}>{v}</p>
                <p className="text-[11px] text-muted">{k}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-2 rounded-xl bg-fondo-950/50 px-3 py-2">
            <Flame size={18} className="text-oro" />
            <div>
              <p className="font-display">{all.streak} <span className="text-xs text-muted">di fila ora</span></p>
              <p className="text-[11px] text-muted">record {best}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-fondo-950/50 px-3 py-2">
            {fav ? <img src={coverUrl(fav.g)} alt="" className="h-8 w-10 rounded-md object-cover" /> : <Trophy size={18} className="text-muted" />}
            <div className="min-w-0">
              <p className="truncate font-display">{fav ? short(fav.g) : '—'}</p>
              <p className="text-[11px] text-muted">gioco preferito</p>
            </div>
          </div>
        </div>
      </Panel>

      <Link to="/classifiche?scheda=numeri" className="mt-4 flex min-h-12 items-center gap-3 rounded-2xl border border-mio/40 bg-fondo-950/50 px-4 py-2">
        <BarChart3 size={18} className="text-mio" />
        <span className="min-w-0 flex-1 text-sm"><b>Numeri {BRAND.delLocale}</b> <span className="text-muted">· tutti i {BRAND.gruppo} insieme</span></span>
        <ChevronRight size={18} className="text-muted" />
      </Link>

      <PowerStats all={all} />

      <h3 className="mb-2 mt-6 font-display text-lg">Per gioco</h3>
      {fatti.length > 0 ? <Caselle giochi={fatti} onApri={setOpen} /> : <p className="text-sm text-muted">Dopo la prima partita trovi qui come vai in ogni gioco.</p>}
      {mai.length > 0 && (
        <div className="mt-3">
          <button onClick={() => setAltri(!altri)} aria-expanded={altri} aria-controls="mai-giocati" className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-white/10 bg-fondo-950/40 px-4 text-left text-sm text-muted">
            Mai giocati ({mai.length})
            <ChevronDown size={18} className={clsx('ml-auto transition-transform', altri && 'rotate-180')} aria-hidden />
          </button>
          {altri && <div id="mai-giocati" className="mt-3"><Caselle giochi={mai} onApri={setOpen} /></div>}
        </div>
      )}

      <h3 className="mb-2 mt-6 font-display text-lg">Ultime partite</h3>
      {history.length === 0 ? (
        <Vuoto chi="nonna" tasto="Gioca" a="/?giochi">Ancora niente, tesoro. Fai una partita e te la segno qui.</Vuoto>
      ) : (
        <div className="space-y-2">
          {history.slice(0, 10).map((h, i) => <HistoryRow key={`${h.t}-${i}`} h={h} />)}
        </div>
      )}

      <GameStatsModal game={open} st={open ? all.games[open] : null} history={history} extra={all} onClose={() => setOpen(null)} />
    </>
  )
}

function GameStatsModal({ game, st, history, extra, onClose }: { game: GameId | null; st: GameStats | null; history: HistoryEntry[]; extra: ReturnType<typeof totalsOf>; onClose: () => void }) {
  if (!game || !st) return <Modal open={false} onClose={onClose} title=""><div /></Modal>
  const lost = st.lost ?? Math.max(0, st.played - st.won - (st.draws ?? 0))
  const draws = st.draws ?? 0
  const mine = history.filter((h) => h.g === game)
  const bar = (n: number, c: string) => <motion.div className={clsx('h-full', c)} initial={{ width: 0 }} animate={{ width: `${st.played ? (n / st.played) * 100 : 0}%` }} transition={{ duration: 0.8, delay: 0.2 }} />
  const pair = (p?: [number, number]) => (p && p[0] ? `${p[1]}/${p[0]} · ${pctOf(p[1], p[0])}%` : '—')
  const records: [string, string | number][] =
    game === 'scopa' ? [['Scope totali', extra.totalScope], ['Settebelli', extra.totalSettebelli]] : game === 'dama' ? [['Presa record', `${extra.bestCapture} pezzi`]] : []
  const best = mine.filter((h) => h.o === 'win' && h.me !== undefined).sort((a, b) => b.me! - b.opp! - (a.me! - a.opp!))[0]
  return (
    <Modal open onClose={onClose} title={GAME_NAMES[game].classic}>
      <div className="relative -mx-1 mb-4 overflow-hidden rounded-2xl">
        <img src={coverUrl(game)} alt="" className="h-28 w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-fondo-900 to-transparent" />
      </div>
      <div className="flex items-center gap-4">
        <WinRing pct={pctOf(st.won, st.played)} size={84} stroke={8} />
        <div className="flex-1 space-y-1.5 text-sm">
          <div className="flex h-3 overflow-hidden rounded-full bg-white/10">
            {bar(st.won, 'bg-mio')}
            {bar(draws, 'bg-white/40')}
            {bar(lost, 'bg-suo')}
          </div>
          <p className="flex justify-between text-xs">
            <span className="text-mio">{st.won} vinte</span>
            {draws > 0 && <span className="text-muted">{draws} pari</span>}
            <span className="text-suo">{lost} perse</span>
          </p>
          <p className="text-xs text-muted">
            Serie: <b className="text-text">{st.streak}</b> ora · record <b className="text-oro">{st.bestStreak}</b>
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
        {(['facile', 'medio', 'difficile'] as const).map((l) => (
          <div key={l} className="flex items-center justify-between rounded-xl bg-fondo-950/50 px-3 py-2">
            <span className="flex items-center gap-1 text-muted"><Bot size={12} /> Bot {l}</span>
            <span className="tabular font-semibold">{pair(st.bots?.[l])}</span>
          </div>
        ))}
        <div className="flex items-center justify-between rounded-xl bg-fondo-950/50 px-3 py-2">
          <span className="flex items-center gap-1 text-muted"><Globe size={12} /> Online</span>
          <span className="tabular font-semibold">{pair(st.online)}</span>
        </div>
        {!!st.time?.[0] && (
          <div className="col-span-2 flex items-center justify-between rounded-xl bg-fondo-950/50 px-3 py-2">
            <span className="text-muted">Durata media</span>
            <span className="tabular font-semibold">{durationText(st.time[1] / st.time[0])} · la più lunga {durationText(st.longest ?? 0)}</span>
          </div>
        )}
      </div>
      {(records.length > 0 || best) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {records.map(([k, v]) => (
            <span key={k} className="rounded-full border border-oro/40 bg-oro/10 px-3 py-1 text-xs">{k}: <b>{v}</b></span>
          ))}
          {best && <span className="rounded-full border border-oro/40 bg-oro/10 px-3 py-1 text-xs">Vittoria più larga: <b>{best.me}–{best.opp}</b></span>}
        </div>
      )}
      <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Ultime partite</p>
      {mine.length ? (
        <div className="max-h-56 space-y-1.5 overflow-y-auto">{mine.slice(0, 15).map((h, i) => <HistoryRow key={`${h.t}-${i}`} h={h} showGame={false} />)}</div>
      ) : (
        <p className="text-sm text-muted">{st.played ? 'Le partite giocate prima di questo aggiornamento non hanno la cronologia.' : 'Non ci hai ancora giocato.'}</p>
      )}
    </Modal>
  )
}

/** Profilo di un altro Negletto (dati online): statistiche per gioco, ELO e scontri diretti con te. */
const DUEL_VIEWS = [
  ['conto', 'Punteggio'],
  ['colpi', 'Colpi'],
  ['ultime', 'Ultime sfide'],
] as const
/** righe di giochi mostrate: il resto si somma in "Altri giochi", così la scheda non si allunga */
const DUEL_ROWS = 5

/**
 * Testa a testa: dalle mie partite online contro di lui.
 * Tre viste corte invece di una lunga: ognuna sta intera nello schermo del telefono, senza scorrere.
 */
function FaceOff({ uid, name, avatar, legacy }: { uid: string; name: string; avatar?: string; legacy?: { w: number; l: number } }) {
  const myName = useSettings((x) => x.nickname) || 'Tu'
  const myAvatar = useMyAvatar()
  const mine = totalsOf(useStats()).h2h?.[uid]
  const [view, setView] = useState<(typeof DUEL_VIEWS)[number][0]>('conto')
  const games = mine ? (Object.entries(mine.g) as [GameId, [number, number, number]][]).filter(([, t]) => t[0] + t[1] + t[2] > 0).sort((a, b) => b[1][0] + b[1][1] - (a[1][0] + a[1][1])) : []
  const sum = (list: typeof games, k: 0 | 1) => list.reduce((t, [, x]) => t + x[k], 0)
  // vecchie partite (prima del dettaglio per gioco): l'ELO le contava dal suo punto di vista
  const W = Math.max(sum(games, 0), legacy?.l ?? 0)
  const L = Math.max(sum(games, 1), legacy?.w ?? 0)
  const never = W + L === 0 && !games.length
  const side = (who: string, av: string | undefined, x: number, color: string) => (
    <motion.div initial={{ x, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex w-24 min-w-0 flex-col items-center text-center">
      <Avatar name={who} avatar={av} size={52} />
      <span className={clsx('mt-1 w-full truncate text-xs', color)}>{who}</span>
    </motion.div>
  )
  return (
    <>
      <div className="flex items-center justify-around rounded-2xl bg-gradient-to-r from-filo/15 via-transparent to-suo/15 py-2.5 [@media(max-height:620px)]:py-1.5">
        {side(myName, myAvatar, -40, 'text-mio')}
        <motion.div initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.25, type: 'spring', stiffness: 300, damping: 14 }} className="shrink-0 text-center">
          <p className="tabular whitespace-nowrap font-display text-3xl">
            {never ? <span className="text-oro">VS</span> : <><span className="text-mio">{W}</span> – <span className="text-suo">{L}</span></>}
          </p>
          {!never && <p className="text-[11px] text-muted">{W > L ? 'Sei avanti tu' : W < L ? 'Sei sotto' : 'Siete pari'}</p>}
        </motion.div>
        {side(name, avatar, 40, 'text-suo')}
      </div>
      {never ? (
        <p className="mt-3 text-center text-sm text-muted">Non vi siete ancora sfidati online. Dalla prima partita qui trovi punteggio, colpi migliori e ultime sfide.</p>
      ) : (
        <>
          <div role="tablist" aria-label="Testa a testa" className="mt-2 flex gap-1 rounded-xl bg-fondo-950/50 p-1">
            {DUEL_VIEWS.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)} className={clsx('min-h-9 flex-1 whitespace-nowrap rounded-lg px-1 text-xs font-semibold transition', view === id ? 'bg-filo/25 text-text' : 'text-muted')}>
                {label}
              </button>
            ))}
          </div>
          <div className="mt-2">
            {view === 'conto' && <DuelScore games={games} d={mine} name={name} />}
            {view === 'colpi' && <DuelShots d={mine} name={name} />}
            {view === 'ultime' && <DuelLast d={mine} />}
          </div>
        </>
      )}
    </>
  )
}

const DuelEmpty = () => <p className="px-2 py-4 text-center text-sm text-muted">Si riempie dalla prossima partita online tra voi.</p>

/** Vinte e perse per gioco, serie in corso e vittorie più larghe */
function DuelScore({ games, d, name }: { games: [GameId, [number, number, number]][]; d?: H2H; name: string }) {
  const shown = games.length > DUEL_ROWS ? games.slice(0, DUEL_ROWS - 1) : games
  const rest = games.slice(shown.length)
  const rows = [
    ...shown.map(([g, t]) => ({ key: g as string, cover: g as GameId | null, label: short(g), w: t[0], l: t[1] })),
    ...(rest.length ? [{ key: 'altri', cover: null, label: rest.length === 1 ? 'Un altro gioco' : `Altri ${rest.length} giochi`, w: rest.reduce((a, [, t]) => a + t[0], 0), l: rest.reduce((a, [, t]) => a + t[1], 0) }] : []),
  ]
  const run = currentRun(d?.last)
  const wide = [
    { label: 'La tua più larga', x: d?.wide?.me, a: d?.wide?.me?.me, b: d?.wide?.me?.opp, color: 'text-mio' },
    { label: 'La sua più larga', x: d?.wide?.opp, a: d?.wide?.opp?.opp, b: d?.wide?.opp?.me, color: 'text-suo' },
  ].filter((w) => w.x)
  return (
    <div className="space-y-2">
      {run && (
        <p className="flex items-center justify-center gap-1.5 rounded-xl bg-fondo-950/50 px-3 py-1.5 text-sm">
          <Flame size={16} className={clsx('shrink-0', run.o === 'win' ? 'text-oro' : 'text-suo')} />
          <span className="min-w-0 truncate">{run.o === 'win' ? 'Hai vinto tu' : `Ha vinto ${name}`}</span>
          <b className="shrink-0">{run.n === 1 ? 'l’ultima' : run.n >= KEEP ? `le ultime ${KEEP} e oltre` : `le ultime ${run.n}`}</b>
        </p>
      )}
      {rows.length > 0 && (
        <div className="space-y-1 rounded-xl bg-fondo-950/50 px-3 py-2">
          {rows.map((r) => (
            <div key={r.key} className="flex items-center gap-2 text-xs">
              {r.cover ? <img src={coverUrl(r.cover)} alt="" className="h-5 w-7 shrink-0 rounded object-cover" /> : <span className="w-7 shrink-0 text-center text-muted">+</span>}
              <span className="w-28 truncate">{r.label}</span>
              <div className="flex h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10">
                <div className="bg-mio" style={{ width: `${(r.w / (r.w + r.l || 1)) * 100}%` }} />
                <div className="bg-suo" style={{ width: `${(r.l / (r.w + r.l || 1)) * 100}%` }} />
              </div>
              <span className="tabular shrink-0 whitespace-nowrap text-right">
                <b className="text-mio">{r.w}</b>–<b className="text-suo">{r.l}</b>
              </span>
            </div>
          ))}
        </div>
      )}
      {wide.length > 0 && (
        <div className={clsx('grid gap-2 text-center', wide.length > 1 && 'grid-cols-2')}>
          {wide.map((w) => (
            <div key={w.label} className="min-w-0 rounded-xl bg-fondo-950/50 px-2 py-1.5">
              <p className="text-[11px] leading-tight text-muted">{w.label}</p>
              <p className={clsx('tabular font-display text-lg leading-tight', w.color)}>{w.a} – {w.b}</p>
              <p className="truncate text-[11px] leading-tight text-text">{short(w.x!.g)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** La mia carta migliore e i colpi più belli di tutti e due */
function DuelShots({ d, name }: { d?: H2H; name: string }) {
  const card = topCard(d?.cards)
  const shots = [
    { who: 'Tu', color: 'text-mio', list: topShots(d?.shots?.me) },
    { who: name, color: 'text-suo', list: topShots(d?.shots?.opp) },
  ]
  if (!d?.last?.length) return <DuelEmpty />
  return (
    <div className="space-y-2">
      {card && (
        <div className="flex items-center gap-3 rounded-xl bg-fondo-950/50 px-3 py-1.5">
          <CardView card={card.card} width={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-tight">{cardName(card.card)}</p>
            <p className="text-[11px] leading-tight text-muted">
              La tua carta migliore: <b className="whitespace-nowrap text-oro">{card.points === 1 ? '1 punto' : `${card.points} punti`}</b> · {short(card.g)}
            </p>
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {shots.map((s, i) => (
          <div key={i} className="min-w-0 rounded-xl bg-fondo-950/50 px-2.5 py-1.5">
            <p className={clsx('mb-0.5 truncate text-xs font-semibold', s.color)}>{s.who}</p>
            {s.list.length === 0 && <p className="text-xs text-muted">Ancora niente</p>}
            {s.list.map((x) => (
              <div key={x.k} className="mb-1 last:mb-0 [@media(max-height:620px)]:[&:nth-of-type(3)]:hidden">
                <p className="text-[13px] font-semibold leading-tight">{MOMENTS[x.k].title}</p>
                <p className="text-[11px] leading-tight text-muted">{MOMENTS[x.k].text(x.v)}</p>
                <p className="truncate text-[11px] leading-tight text-text">{short(x.g)}</p>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Le ultime cinque sfide, una riga ciascuna */
function DuelLast({ d }: { d?: H2H }) {
  if (!d?.last?.length) return <DuelEmpty />
  return (
    <div className="space-y-1">
      {d.last.slice(0, 5).map((x, i) => (
        <div key={`${x.t}-${i}`} className="flex items-center gap-2 rounded-xl bg-fondo-950/50 px-2.5 py-1.5">
          <span className={clsx('flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border font-display text-xs', OUT[x.o][1])}>{OUT[x.o][0]}</span>
          <img src={coverUrl(x.g)} alt="" className="h-6 w-8 shrink-0 rounded object-cover" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{short(x.g)}</span>
          <span className="shrink-0 whitespace-nowrap text-[11px] text-muted">{when(x.t)}</span>
          {x.me !== undefined && (
            <span className="tabular shrink-0 whitespace-nowrap font-display text-sm">
              <span className={x.o === 'win' ? 'text-mio' : 'text-text'}>{x.me}</span>
              <span className="text-muted"> – </span>
              <span className={x.o === 'lose' ? 'text-suo' : 'text-text'}>{x.opp}</span>
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

const FRIEND_TABS = [
  ['profilo', 'Profilo'],
  ['trofei', 'Trofei'],
  ['giochi', 'Giochi'],
  ['sfide', 'Sfide'],
  ['contro', 'Testa a testa'],
] as const
type FriendTab = (typeof FRIEND_TABS)[number][0]

/** Profilo di un altro giocatore: intestazione fissa e quattro schede, come il proprio profilo */
export function PlayerProfileModal({ uid, me, onClose }: { uid: string | null; me: string | null; onClose: () => void }) {
  const [p, setP] = useState<Profile | null | undefined>(undefined)
  const [tab, setTab] = useState<FriendTab>('profilo')
  useEffect(() => {
    if (!uid) return
    setP(undefined)
    setTab('profilo')
    getProfile(uid).then(setP).catch(() => setP(null))
  }, [uid])
  if (!uid) return <Modal open={false} onClose={onClose} title=""><div /></Modal>
  const o = p ? overall(p) : null
  const h2h = p && me ? p.h2h?.[me] : undefined
  const list = p ? GAME_IDS.filter((g) => (p.played[g] ?? 0) > 0).sort((a, b) => p.played[b] - p.played[a]) : []
  // profilo pubblico: progressi di tutti i suoi dispositivi (bot, amici, tornei)
  const t = p ? profileTotals(p) : null
  const played = t ? GAME_IDS.reduce((x, g) => x + (t.games?.[g]?.played ?? 0), 0) : 0
  const won = t ? GAME_IDS.reduce((x, g) => x + (t.games?.[g]?.won ?? 0), 0) : 0
  const medals = t ? ACHIEVEMENTS.filter((m) => t.unlocked?.[m.id]).length : 0
  return (
    <Modal open onClose={onClose} title={p?.name ?? 'Profilo'}>
      {p === undefined && <p className="py-6 text-center text-muted">Carico…</p>}
      {p === null && <p className="py-6 text-center text-muted">Profilo non disponibile.</p>}
      {p && o && (
        <>
          {/* nel testa a testa l'avatar è già nel confronto: si risparmia spazio */}
          {tab !== 'contro' && <div className="flex items-center gap-4">
            <Avatar name={p.name} avatar={p.avatar} size={64} />
            <div className="min-w-0 flex-1">
              {titoloDi(p) && <p className="font-cifre text-[11px] uppercase tracking-wider text-oro">★ {titoloDi(p)}</p>}
              <p className="text-xs text-muted">ELO medio {o.elo} · {o.games} {o.games === 1 ? 'gioco' : 'giochi'} online</p>
            </div>
            <WinRing pct={pctOf(o.won, o.played)} size={56} stroke={6} />
          </div>}
          <div role="tablist" aria-label="Sezioni del profilo" className="sticky top-0 z-10 -mx-1 mb-2 flex gap-1 bg-fondo-900/95 px-1 py-1.5">
            {FRIEND_TABS.filter(([id]) => id !== 'contro' || uid !== me).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={clsx('min-h-10 flex-auto whitespace-nowrap rounded-full border px-1 text-[11px] font-semibold tracking-tight min-[400px]:text-xs sm:text-[13px]', tab === id ? 'tasto border-transparent' : 'border-white/15 text-muted')}>
                {label}
              </button>
            ))}
          </div>
          {tab === 'profilo' && (
            <>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[[played, 'Partite'], [won, 'Vinte'], [medals, 'Medaglie'], [t?.tournamentsWon ?? 0, 'Tornei']].map(([v, l]) => (
                  <div key={l} className="rounded-xl bg-fondo-950/50 py-2">
                    <p className="font-display text-xl text-mio">{v}</p>
                    <p className="text-[11px] text-muted">{l}</p>
                  </div>
                ))}
              </div>
              <Rivals h2h={p.h2h} />
              {uid !== me && <FriendButton uid={uid} name={p.name} avatar={p.avatar} />}
            </>
          )}
          {tab === 'trofei' && (t ? <TrophyCabinet totals={t} title="Bacheca trofei" compact /> : <p className="text-sm text-muted">Ancora nessun trofeo.</p>)}
          {tab === 'giochi' && (
            <div className="space-y-1.5">
              {list.length === 0 && <p className="text-sm text-muted">Nessuna partita online.</p>}
              {list.map((g) => (
                <div key={g} className="flex items-center gap-3 rounded-xl bg-fondo-950/50 px-3 py-2">
                  <img src={coverUrl(g)} alt="" className="h-8 w-10 rounded-md object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{short(g)}</p>
                    <p className="text-[11px] text-muted">{p.won[g] ?? 0}/{p.played[g]} vinte · {pctOf(p.won[g] ?? 0, p.played[g])}%</p>
                  </div>
                  <span className="tabular font-display text-sm text-mio">{p.elo[g] ?? 1000}</span>
                </div>
              ))}
            </div>
          )}
          {tab === 'contro' && uid !== me && <FaceOff name={p.name} avatar={p.avatar} uid={uid} legacy={h2h} />}
          {tab === 'sfide' && (
            <div className="grid grid-cols-2 gap-2 text-center">
              {[
                [t?.dailyWins ?? 0, 'Sfide del giorno vinte'],
                [t ? weeksFull(t) : 0, 'Settimane piene'],
                [t ? THEMED_EVENTS.filter((e) => themedCount(t, e) >= e.need).length : 0, 'Eventi a tema completati'],
                [t?.tournamentsWon ?? 0, 'Tornei vinti'],
              ].map(([v, l]) => (
                <div key={l} className="rounded-xl bg-fondo-950/50 px-2 py-3">
                  <p className="font-display text-2xl text-mio">{v}</p>
                  <p className="text-[11px] text-muted">{l}</p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Modal>
  )
}

/** Obiettivi: generali e per gioco, con il platino quando un gioco è completo */
export function AchievementsSection({ unlocked, totals }: { unlocked: Record<string, number>; /** per le barre di avanzamento */ totals?: StatsSnapshot }) {
  const [open, setOpen] = useState<GameId | null>(null)
  /** medaglia aperta nel pop-up */
  const [medal, setMedal] = useState<string | null>(null)
  const plats = GAME_IDS.filter((g) => unlocked[PLATINUM[g].id]).length
  const got = ACHIEVEMENTS.filter((a) => unlocked[a.id]).length
  const xmas = XMAS_ACHIEVEMENTS.filter((a) => visibleMedal(a, unlocked))
  const grid = (list: Achievement[]) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {list.map((a, i) => {
        const ok = !!unlocked[a.id]
        return (
          <motion.button key={a.id} onClick={() => setMedal(a.id)} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }} className={clsx('rounded-2xl border p-3 text-left', ok ? 'border-oro/70 bg-oro/10 shadow-[0_6px_16px_rgb(0_0_0/0.45)]' : 'border-white/10 bg-fondo-950/40 opacity-60')}>
            <div className="flex items-center gap-2">
              <Medal id={a.id} size={44} locked={!ok} />
              <p className={clsx('text-sm font-semibold', ok ? 'text-oro' : 'text-text')}>{a.title}</p>
            </div>
            <p className="mt-1 text-xs text-muted">{a.text}</p>
            {totals && !ok && <MedalProgress id={a.id} totals={totals} got={false} className="mt-1.5" />}
          </motion.button>
        )
      })}
    </div>
  )
  // di un gioco tolto dal bancone restano solo le medaglie già vinte
  const giochi = GAME_IDS.filter((g) => siGioca(g) || progress(g, unlocked) > 0)
  const order = [...giochi].sort((a, b) => progress(b, unlocked) - progress(a, unlocked))
  return (
    <>
      <div className="mb-3 mt-8 flex items-end justify-between gap-3">
        <h2 className="font-display text-xl insegna">Medaglie</h2>
        <p className="text-sm text-muted">
          {got}/{ACHIEVEMENTS.filter((a) => visibleMedal(a, unlocked)).length} · <span className="text-mio">{plats} {plats === 1 ? 'coppa' : 'coppe'} d’oro</span>
        </p>
      </div>

      {/* trofei di platino, in fila */}
      <div className="-mx-4 mb-4 flex gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-wrap lg:px-0">
        {giochi.map((g) => (
          <button key={g} onClick={() => setMedal(PLATINUM[g].id)} className="flex w-16 shrink-0 flex-col items-center gap-1">
            <Medal id={PLATINUM[g].id} size={52} locked={!unlocked[PLATINUM[g].id]} />
            <span className={clsx('w-full text-balance break-words text-center text-[11px] leading-tight', unlocked[PLATINUM[g].id] ? 'text-mio' : 'text-muted')}>{short(g)}</span>
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {order.map((g) => {
          const list = GAME_ACHIEVEMENTS[g]
          const n = list.filter((a) => unlocked[a.id]).length
          const plat = !!unlocked[PLATINUM[g].id]
          const isOpen = open === g
          return (
            <div key={g} className={clsx('overflow-hidden rounded-2xl border', plat ? 'border-mio/70 shadow-[0_6px_16px_rgb(0_0_0/0.45)]' : 'border-white/10')}>
              <button onClick={() => setOpen(isOpen ? null : g)} className="relative flex w-full items-center gap-3 p-3 text-left">
                <img src={coverUrl(g)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />
                <div className="absolute inset-0 bg-gradient-to-r from-fondo-950 via-fondo-950/85 to-fondo-950/60" />
                <div className="relative flex min-w-0 flex-1 items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display max-[359px]:text-sm">{short(g)}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                        <motion.div className={clsx('h-full rounded-full', plat ? 'bg-gradient-to-r from-mio via-white to-suo' : 'bg-gradient-to-r from-filo to-mio')} initial={{ width: 0 }} animate={{ width: `${(n / list.length) * 100}%` }} transition={{ duration: 0.8 }} />
                      </div>
                      <span className="tabular text-xs text-muted">{n}/{list.length}</span>
                    </div>
                  </div>
                  <div className="flex -space-x-2">
                    {list.map((a) => (
                      <div key={a.id} className="rounded-full ring-2 ring-fondo-950">
                        <Medal id={a.id} size={26} locked={!unlocked[a.id]} />
                      </div>
                    ))}
                  </div>
                  <ChevronDown size={16} className={clsx('shrink-0 text-muted transition', isOpen && 'rotate-180')} />
                </div>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                    <div className="space-y-2 p-3 pt-0">
                      {[...list, PLATINUM[g]].map((a, i) => {
                        const ok = !!unlocked[a.id]
                        return (
                          <motion.button key={a.id} onClick={() => setMedal(a.id)} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className={clsx('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left', a.tier === 'platino' ? (ok ? 'bg-gradient-to-r from-mio/20 to-suo/20' : 'bg-fondo-950/60') : ok ? 'bg-oro/10' : 'bg-fondo-950/50')}>
                            <Medal id={a.id} size={a.tier === 'platino' ? 52 : 44} locked={!ok} />
                            <div className="min-w-0 flex-1">
                              <p className={clsx('text-sm font-semibold', ok ? (a.tier === 'platino' ? 'text-mio' : 'text-oro') : 'text-text')}>{a.title}</p>
                              <p className="text-xs text-muted">{a.text}</p>
                              {totals && !ok && <MedalProgress id={a.id} totals={totals} got={false} className="mt-1" />}
                            </div>
                            {ok ? <span className="text-[11px] text-muted">{new Date(unlocked[a.id]).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</span> : <Lock size={14} className="shrink-0 text-muted" />}
                          </motion.button>
                        )
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>

      <h3 className="mb-2 mt-6 font-display text-lg">Generali</h3>
      {grid(unlocked[VETERANO.id] ? [VETERANO, ...GENERAL_ACHIEVEMENTS] : GENERAL_ACHIEVEMENTS)}
      <h3 className="mb-1 mt-6 font-display text-lg">Quasi impossibili</h3>
      <p className="mb-2 text-xs text-muted">Non servono per le coppe d’oro. Chi ne ha una se la può tirare per anni.</p>
      {grid(IMPOSSIBILI)}
      {xmas.length > 0 && (
        <>
          <h3 className="mb-2 mt-6 font-display text-lg">Natale 2026</h3>
          {grid(xmas)}
        </>
      )}
      <MedalModal id={medal} onClose={() => setMedal(null)} onPick={setMedal} unlocked={unlocked} totals={totals} />
    </>
  )
}
const progress = (g: GameId, u: Record<string, number>) => GAME_ACHIEVEMENTS[g].filter((a) => u[a.id]).length + (u[PLATINUM[g].id] ? 1 : 0)

/** Vittima preferita (chi batte di più) e bestia nera (chi lo batte di più), dalle partite online */
export function Rivals({ h2h }: { h2h: Profile['h2h'] }) {
  const { vittima, bestia } = rivalsOf(h2h)
  if (!vittima && !bestia) return null
  return (
    <div className="mt-2 grid grid-cols-2 gap-2 text-center">
      {[['Vittima preferita', vittima, vittima && vittima.w === 1 ? '1 vinta' : `${vittima.w} vinte`, 'text-mio'], ['Bestia nera', bestia, bestia && bestia.l === 1 ? '1 persa' : `${bestia.l} perse`, 'text-suo']].map(([label, h, sub, color]) => (
        <div key={label as string} className="rounded-xl bg-fondo-950/50 px-2 py-2">
          <p className="text-[11px] text-muted">{label as string}</p>
          <p className={clsx('truncate font-display text-sm', color as string)}>{h ? (h as { name: string }).name : '—'}</p>
          {sub && <p className="text-[11px] text-muted">{sub as string}</p>}
        </div>
      ))}
    </div>
  )
}
