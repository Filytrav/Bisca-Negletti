import { BRAND } from '../tema'
import clsx from 'clsx'
import { motion } from 'motion/react'
import { Crown, Medal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { GAME_NAMES } from '../core/brand'
import { GAME_IDS, type GameId } from '../core/engine'
import { giochiAperti } from '../core/vetrina'
import { useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { ensureUser, firebaseEnabled } from '../online/firebase'
import { allProfiles, getProfile, monthKey, overall, profilesOf, titoloDi, topByElo, topThisWeek, weekKey, type Profile } from '../online/profiles'
import { Avatar } from '../ui/Avatar'
import { Seg } from '../ui/Controlli'
import { Schede } from '../ui/Schede'
import { Panel, Screen } from '../ui/Screen'
import { PlayerProfileModal } from './ProfileStats'
import { ChampionCard } from './Weekly'
import { Vuoto } from '../ui/Vuoto'
import { Numeri } from './Numbers'

const SCHEDE = [
  ['generale', 'Generale'],
  ['gioco', 'Per gioco'],
  ['settimana', 'Settimana'],
  ['mese', 'Mese'],
  ['h2h', 'Testa a testa'],
  ['numeri', `Numeri ${BRAND.delLocale}`],
] as const
type Tab = (typeof SCHEDE)[number][0]
type Chi = 'tutti' | 'amici'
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
  // la scheda sta nell'indirizzo: ai Numeri si arriva anche dal Profilo
  const [params, setParams] = useSearchParams()
  const tab: Tab = SCHEDE.find(([id]) => id === params.get('scheda'))?.[0] ?? 'generale'
  const setTab = (id: Tab) => setParams(id === 'generale' ? {} : { scheda: id }, { replace: true })
  const [chi, setChi] = useState<Chi>('tutti')
  const [game, setGame] = useState<GameId>('briscola')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [me, setMe] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [peek, setPeek] = useState<string | null>(null)
  const navigate = useNavigate()
  const friends = useSettings((s) => s.friends)
  const amici = chi === 'amici' && tab !== 'h2h'
  const soli = amici && !friends.length
  const quali = amici ? friends.map((f) => f.uid).join() : ''

  useEffect(() => {
    if (!firebaseEnabled || tab === 'numeri' || soli) return
    let via = false
    setRows(null)
    setError(null)
    ;(async (): Promise<Row[]> => {
      const u = await ensureUser()
      if (!via) setMe(u.uid)
      if (tab === 'h2h') {
        const mine = await getProfile(u.uid)
        return Object.entries(mine?.h2h ?? {})
          .map(([uid, h]) => ({ uid, name: h.name, value: h.w - h.l, sub: `${h.w} – ${h.l}` }))
          .sort((a, b) => b.value - a.value)
      }
      // gli amici si leggono uno per uno: chi è lontano dai primi posti ci sta lo stesso
      const miei: Profile[] | null = amici ? await profilesOf([u.uid, ...quali.split(',')]) : null
      if (tab === 'generale')
        // tutti i giochi insieme: conta le vittorie, a parità la percentuale
        return (miei ?? (await allProfiles()))
          .map((p) => ({ p, o: overall(p) }))
          .filter(({ o }) => o.played > 0)
          .sort((a, b) => b.o.won - a.o.won || b.o.won / b.o.played - a.o.won / a.o.played)
          .map(({ p, o }) => ({ uid: p.uid, name: p.name, avatar: p.avatar, value: o.won, title: titoloDi(p), sub: `${o.won}/${o.played} vinte · ${Math.round((100 * o.won) / o.played)}% · ${o.games} ${o.games === 1 ? 'gioco' : 'giochi'}` }))
      if (tab === 'gioco')
        return (miei ?? (await topByElo(game)))
          .filter((p) => p.played[game] > 0)
          .sort((a, b) => b.elo[game] - a.elo[game])
          .map((p) => ({ uid: p.uid, name: p.name, avatar: p.avatar, value: p.elo[game], sub: `${p.won[game]}/${p.played[game]} vinte` }))
      const chiave = tab === 'settimana' ? (`w_${weekKey()}` as const) : (`m_${monthKey()}` as const)
      return (miei?.map((p) => ({ ...p, wins: p[chiave] ?? 0 })) ?? (await topThisWeek(50, chiave)))
        .filter((p) => p.wins > 0)
        .sort((a, b) => b.wins - a.wins)
        .map((p) => ({ uid: p.uid, name: p.name, avatar: p.avatar, value: p.wins, sub: tab === 'settimana' ? 'vittorie' : 'vittorie questo mese' }))
    })()
      .then((r) => !via && setRows(r))
      .catch((e) => !via && setError((e as Error).message))
    return () => {
      via = true
    }
  }, [tab, game, amici, soli, quali])

  return (
    <Screen title="Classifiche" back="/">
      {!firebaseEnabled ? (
        <>
          <Vuoto chi="prof">Le classifiche si riempiono con le partite online. Intanto ecco i tuoi numeri su questo dispositivo.</Vuoto>
          <LocalStats />
        </>
      ) : (
        <>
          {tab !== 'numeri' && (
            <div className="mb-4 empty:hidden [&>button]:w-full">
              <ChampionCard />
            </div>
          )}
          <Schede voci={SCHEDE} scelta={tab} onScelta={setTab} nome="Classifiche" className="mb-3 lg:flex-wrap" />
          {tab !== 'h2h' && (
            <div className="mb-4">
              <Seg<Chi> options={[['tutti', 'Tutti'], ['amici', 'Amici']]} value={chi} onChange={setChi} />
            </div>
          )}
          {tab === 'gioco' && <Schede piccole voci={giochiAperti().map((g) => [g, GAME_NAMES[g].classic] as const)} scelta={game} onScelta={setGame} nome="Gioco" className="mb-3 lg:flex-wrap" />}
          {soli ? (
            <Vuoto chi="nonna" tasto="Aggiungi un amico" onClick={() => navigate('/profilo#amici')}>Non hai ancora amici qui dentro. Scrivi il loro nick nel Profilo e vi ritrovate in classifica.</Vuoto>
          ) : tab === 'numeri' ? (
            <Numeri soloAmici={amici} />
          ) : (
            <>
              {tab === 'generale' && <p className="mb-4 text-xs text-muted">Vittorie online in tutti i giochi; a parità conta la percentuale.</p>}
              <Panel>
                {error && <p className="text-sm text-suo">{error}</p>}
                {!rows && !error && <p className="text-muted">Carico…</p>}
                {rows && rows.length === 0 && (
                  <p className="text-muted">
                    {tab === 'h2h' ? 'Gioca online contro qualcuno per vedere il bilancio.' : amici ? 'Né tu né i tuoi amici avete ancora partite qui: giocatene una online.' : 'Nessuno in classifica: gioca online e sali per primo.'}
                  </p>
                )}
                <ol className="divide-y divide-white/10">
                  {rows?.map((r, i) => (
                    <motion.li key={r.uid} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} onClick={() => setPeek(r.uid)} className={clsx('flex cursor-pointer items-center gap-3 py-3 transition hover:bg-white/5', r.uid === me && 'rounded-xl bg-filo/10 px-2')}>
                      <span className="w-7 text-center font-display text-lg">
                        {i === 0 ? <Crown size={20} className="mx-auto text-oro drop-shadow-[0_2px_3px_rgb(0_0_0/0.55)]" /> : i < 3 ? <Medal size={18} className="mx-auto text-mio" /> : <span className="text-muted">{i + 1}</span>}
                      </span>
                      <Avatar name={r.name} avatar={r.avatar} size={38} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{r.name}{r.title && <span className="ml-1.5 font-cifre text-[11px] uppercase tracking-wider text-oro">{r.title}</span>}</p>
                        {r.sub && <p className="text-xs text-muted">{r.sub}</p>}
                      </div>
                      <span className="tabular font-display text-lg text-mio">{tab === 'h2h' && r.value > 0 ? `+${r.value}` : r.value}</span>
                    </motion.li>
                  ))}
                </ol>
              </Panel>
              {!!rows?.length && <p className="mt-3 text-center text-xs text-muted">Tocca un giocatore per vedere il suo profilo</p>}
            </>
          )}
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
            <h3 className="font-display text-lg">{GAME_NAMES[g].classic}</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                ['Partite', st.played],
                ['Vinte', `${pct}%`],
                ['Serie top', st.bestStreak],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-xl bg-fondo-950/50 px-0.5 py-2">
                  <p className="tabular font-display text-xl text-mio">{v}</p>
                  <p className="whitespace-nowrap text-[11px] tracking-tight text-muted">{k}</p>
                </div>
              ))}
            </div>
          </Panel>
        )
      })}
    </div>
  )
}
