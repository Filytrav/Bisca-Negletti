import clsx from 'clsx'
import { motion } from 'motion/react'
import { Crown, Medal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { GAME_NAMES } from '../core/brand'
import { GAME_IDS, type GameId } from '../core/engine'
import { totalsOf, useStats } from '../core/stats'
import { ensureUser, firebaseEnabled } from '../online/firebase'
import { allProfiles, crewMembers, getProfile, monthKey, overall, topByElo, topThisWeek, type Profile } from '../online/profiles'
import { titleOf } from '../core/titles'
import { Avatar } from '../ui/Avatar'
import { Panel, Screen } from '../ui/Screen'
import { PlayerProfileModal } from './ProfileStats'
import { ChampionCard } from './Weekly'

type Tab = 'generale' | 'gioco' | 'settimana' | 'mese' | 'crew' | 'h2h'
type GameFilter = GameId | 'tutti'
const GAMES: GameId[] = GAME_IDS

interface Row {
  uid: string
  name: string
  avatar?: string
  value: number
  sub?: string
  title?: string | null
}

export default function Leaderboard() {
  const [tab, setTab] = useState<Tab>('generale')
  const [game, setGame] = useState<GameId>('briscola')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [me, setMe] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [crewGame, setCrewGame] = useState<GameFilter>('tutti')
  const [peek, setPeek] = useState<string | null>(null)

  useEffect(() => {
    if (!firebaseEnabled) return
    setRows(null)
    setError(null)
    ;(async () => {
      const u = await ensureUser()
      setMe(u.uid)
      if (tab === 'generale') {
        // tutti i giochi insieme: conta le vittorie, a parità la percentuale
        const list = await allProfiles()
        return list
          .map((p) => ({ p, o: overall(p) }))
          .filter(({ o }) => o.played > 0)
          .sort((a, b) => b.o.won - a.o.won || b.o.won / b.o.played - a.o.won / a.o.played)
          .map(({ p, o }) => ({ uid: p.uid, name: p.name, avatar: p.avatar, value: o.won, title: titleOf(p.won), sub: `${o.won}/${o.played} vinte · ${Math.round((100 * o.won) / o.played)}% · ${o.games} ${o.games === 1 ? 'gioco' : 'giochi'}` }))
      }
      if (tab === 'gioco') {
        const g = game
        const list = await topByElo(g)
        return list.filter((p) => p.played[g] > 0).map((p) => ({ uid: p.uid, name: p.name, avatar: p.avatar, value: p.elo[g], sub: `${p.won[g]}/${p.played[g]} vinte` }))
      }
      if (tab === 'settimana') {
        return (await topThisWeek()).filter((p) => p.wins > 0).map((p) => ({ uid: p.uid, name: p.name, avatar: p.avatar, value: p.wins, sub: 'vittorie' }))
      }
      if (tab === 'mese') {
        return (await topThisWeek(50, `m_${monthKey()}`)).filter((p) => p.wins > 0).map((p) => ({ uid: p.uid, name: p.name, avatar: p.avatar, value: p.wins, sub: 'vittorie questo mese' }))
      }
      const mine = await getProfile(u.uid)
      if (tab === 'crew') {
        if (!mine?.crew) return []
        const list: Profile[] = await crewMembers(mine.crew)
        if (crewGame === 'tutti')
          return list
            .map((p) => ({ p, o: overall(p) }))
            .sort((a, b) => b.o.won - a.o.won || b.o.elo - a.o.elo)
            .map(({ p, o }) => ({ uid: p.uid, name: p.name, avatar: p.avatar, value: o.won, sub: `${o.won}/${o.played} vinte · ELO medio ${o.elo}` }))
        const cg = crewGame
        return list.sort((a, b) => b.elo[cg] - a.elo[cg]).map((p) => ({ uid: p.uid, name: p.name, avatar: p.avatar, value: p.elo[cg], sub: p.played[cg] === 1 ? '1 partita' : `${p.played[cg]} partite` }))
      }
      return Object.entries(mine?.h2h ?? {})
        .map(([uid, h]) => ({ uid, name: h.name, value: h.w - h.l, sub: `${h.w} – ${h.l}` }))
        .sort((a, b) => b.value - a.value)
    })()
      .then(setRows)
      .catch((e) => setError((e as Error).message))
  }, [tab, crewGame, game])

  const tabs: [Tab, string][] = [
    ['generale', 'Generale'],
    ['gioco', 'Per gioco'],
    ['settimana', 'Settimana'],
    ['mese', 'Mese'],
    ['crew', 'Crew'],
    ['h2h', 'Testa a testa'],
  ]

  return (
    <Screen title="Classifiche" back="/">
      {!firebaseEnabled ? (
        <>
          <Panel className="mb-5">
            <p className="text-sm text-muted">Le classifiche online si attivano configurando Firebase (vedi README). Intanto ecco le tue statistiche su questo dispositivo.</p>
          </Panel>
          <LocalStats />
        </>
      ) : (
        <>
          <div className="mb-4 empty:hidden [&>button]:w-full">
            <ChampionCard />
          </div>
          <div role="tablist" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={clsx('whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition', tab === id ? 'neon-btn' : 'border border-neon-blue/40 bg-night-900/60 text-muted hover:text-text')}
              >
                {label}
              </button>
            ))}
          </div>
          {(tab === 'gioco' || tab === 'crew') && (
            <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
              {tab === 'crew' && <Chip on={crewGame === 'tutti'} onClick={() => setCrewGame('tutti')}>Tutti i giochi</Chip>}
              {GAMES.map((g) => (
                <Chip key={g} on={tab === 'gioco' ? game === g : crewGame === g} onClick={() => (tab === 'gioco' ? setGame(g) : setCrewGame(g))}>
                  {GAME_NAMES[g].classic}
                </Chip>
              ))}
            </div>
          )}
          {tab === 'generale' && <p className="-mt-2 mb-4 text-xs text-muted">Vittorie online in tutti i giochi; a parità conta la percentuale.</p>}
          <Panel>
            {error && <p className="text-sm text-neon-pink">{error}</p>}
            {!rows && !error && <p className="text-muted">Carico…</p>}
            {rows && rows.length === 0 && (
              <p className="text-muted">
                {tab === 'crew' ? 'Imposta il codice della tua crew nel Profilo per vedere la classifica degli amici.' : tab === 'h2h' ? 'Gioca online contro qualcuno per vedere il bilancio.' : 'Nessuno in classifica: gioca online e sali per primo.'}
              </p>
            )}
            <ol className="divide-y divide-white/10">
              {rows?.map((r, i) => (
                <motion.li key={r.uid} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} onClick={() => setPeek(r.uid)} className={clsx('flex cursor-pointer items-center gap-3 py-3 transition hover:bg-white/5', r.uid === me && 'rounded-xl bg-neon-blue/10 px-2')}>
                  <span className="w-7 text-center font-display text-lg">
                    {i === 0 ? <Crown size={20} className="mx-auto text-neon-gold drop-shadow-[0_0_6px_#ffd166]" /> : i < 3 ? <Medal size={18} className="mx-auto text-neon-cyan" /> : <span className="text-muted">{i + 1}</span>}
                  </span>
                  <Avatar name={r.name} avatar={r.avatar} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.name}{r.title && <span className="ml-1.5 font-tech text-[10px] uppercase tracking-wider text-neon-gold">{r.title}</span>}</p>
                    {r.sub && <p className="text-xs text-muted">{r.sub}</p>}
                  </div>
                  <span className="tabular font-display text-lg text-neon-cyan">{tab === 'h2h' && r.value > 0 ? `+${r.value}` : r.value}</span>
                </motion.li>
              ))}
            </ol>
          </Panel>
          <p className="mt-3 text-center text-xs text-muted">Tocca un giocatore per vedere il suo profilo</p>
          <PlayerProfileModal uid={peek} me={me} onClose={() => setPeek(null)} />
        </>
      )}
    </Screen>
  )
}

export function LocalStats() {
  const games = totalsOf(useStats()).games
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {GAMES.map((g) => {
        const st = games[g]
        const pct = st.played ? Math.round((st.won / st.played) * 100) : 0
        return (
          <Panel key={g}>
            <h3 className="font-display text-lg">{GAME_NAMES[g].name}</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                ['Partite', st.played],
                ['Vinte', `${pct}%`],
                ['Serie top', st.bestStreak],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-xl bg-night-950/50 p-2">
                  <p className="tabular font-display text-xl text-neon-cyan">{v}</p>
                  <p className="text-[10px] text-muted">{k}</p>
                </div>
              ))}
            </div>
          </Panel>
        )
      })}
    </div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={clsx('whitespace-nowrap rounded-lg border px-3 py-1 text-xs transition', on ? 'border-neon-pink/70 bg-neon-pink/20 text-neon-pink' : 'border-transparent text-muted hover:text-text')}>
      {children}
    </button>
  )
}
