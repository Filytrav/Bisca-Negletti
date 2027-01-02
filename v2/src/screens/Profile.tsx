import { BRAND } from '../tema'
import clsx from 'clsx'
import { CalendarDays, ChevronRight, Cloud, Shirt } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSettings } from '../core/settings'
import { achievementOf, progressOf, totalsOf, useStats, type StatsSnapshot } from '../core/stats'
import { GAME_IDS, type GameId } from '../core/engine'
import { TITLE_MIN_WINS, TITLES, titoliDi } from '../core/titles'
import { Medal } from '../play/common'
import { MedalModal } from './MedalModal'
import { myAvatarId } from '../core/settings'
import { ensureUser, firebaseEnabled } from '../online/firebase'
import { getProfile, saveMyProfile } from '../online/profiles'
import { useSyncStatus } from '../online/sync'
import { Avatar } from '../ui/Avatar'
import { Panel, Screen } from '../ui/Screen'
import { AchievementsSection, ProfileStats } from './ProfileStats'
import { FriendsSection } from './Friends'
import { NearMini } from './NearMini'
import { TrophyCabinet } from './TrophyCabinet'
import { loadReplays } from '../core/replays'
import { ReplayRow } from './Replay'
import { MuroRicordi } from './MuroRicordi'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Vuoto } from '../ui/Vuoto'
import { BarraSalva, useSalva } from '../ui/Salva'
import { Schede } from '../ui/Schede'

const PROFILE_TABS = [
  ['profilo', 'Profilo'],
  ['trofei', 'Trofei'],
  ['statistiche', 'Statistiche'],
] as const
const SALVA = ['nickname', 'titolo'] as const
type ProfileTab = (typeof PROFILE_TABS)[number][0]

export default function Profile() {
  // i vestiti stanno nell'Armadio: i link di prima ci portano ancora
  const vecchio = new URLSearchParams(useLocation().search).get('scheda') === 'aspetto'
  return vecchio ? <Navigate to="/armadio" replace /> : <Scheda />
}

function Scheda() {
  // schede: il profilo era lungo quasi 9 schermate; la scheda sta nell'indirizzo (es. /profilo?scheda=trofei)
  const [params, setParams] = useSearchParams()
  const tab: ProfileTab = PROFILE_TABS.some(([id]) => id === params.get('scheda')) ? (params.get('scheda') as ProfileTab) : 'profilo'
  const setTab = (id: ProfileTab) => {
    setParams(id === 'profilo' ? {} : { scheda: id }, { replace: true })
    window.scrollTo({ top: 0 })
  }
  const { nickname, set, avatar, frame, hat, titolo } = useSettings()
  const navigate = useNavigate()
  const account = useSyncStatus((x) => x.account)
  const logged = useSyncStatus((x) => x.account ?? x.email)
  const all = totalsOf(useStats())
  const [myUid, setMyUid] = useState<string | null>(null)
  useEffect(() => {
    if (firebaseEnabled) ensureUser().then((u) => setMyUid(u.uid)).catch(() => {})
  }, [])
  // da "Con gli amici" si arriva dritti agli amici
  const { hash } = useLocation()
  useEffect(() => {
    if (hash !== '#amici') return
    const t = setTimeout(() => document.getElementById('amici')?.scrollIntoView({ behavior: 'smooth' }), 400)
    return () => clearTimeout(t)
  }, [hash])
  const unlocked = all.unlocked
  // il nick si vede subito qui; con Salva lo vedono anche gli altri
  const salva = useSalva(SALVA)
  const conferma = () => {
    salva.salva()
    if (firebaseEnabled) saveMyProfile({ name: nickname.trim() || BRAND.uno, avatar: myAvatarId() }).catch(console.error)
  }

  return (
    <Screen title="Profilo" back="/">
      <Schede voci={PROFILE_TABS} scelta={tab} onScelta={setTab} nome="Sezioni del profilo" className="sticky top-0 z-30 mb-6 bg-fondo-950/85 backdrop-blur-md" />

      {tab === 'profilo' && (
        <>
          <Panel pink>
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <button onClick={() => navigate('/armadio')} className="flex shrink-0 flex-col items-center gap-3 pt-6">
                <Avatar name={nickname || 'Ospite'} avatar={myAvatarId({ avatar, frame, hat })} size={96} />
                <span className="flex min-h-11 items-center gap-1.5 rounded-lg voce-pausa px-4 font-display text-sm tracking-wide"><Shirt size={16} /> Apri l’armadio</span>
              </button>
              <div className="w-full flex-1 space-y-3">
                <label className="block text-sm text-muted">
                  Nick
                  <input value={nickname} maxLength={20} disabled={!!account} onChange={(e) => set({ nickname: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-filo/50 bg-fondo-950/70 px-4 text-text focus:border-mio focus:outline-none disabled:opacity-60" />
                </label>
                {account && <Link to="/impostazioni?scheda=account&nick" className="-mt-2 inline-flex min-h-11 items-center text-sm text-mio underline">Cambia nick</Link>}
                {firebaseEnabled && <ScegliTitolo uid={myUid} scelto={titolo} onScelta={(g) => set({ titolo: g })} />}
              </div>
            </div>
          </Panel>

          <Numeri all={all} onStatistiche={() => setTab('statistiche')} />

          <MuroRicordi />

          <Link to="/mese" className="voce-pausa mt-6 flex min-h-13 items-center gap-3 rounded-xl px-3.5 py-2">
            <CalendarDays size={20} className="shrink-0 text-mio" aria-hidden />
            <span className="min-w-0 flex-1 leading-tight"><span className="block font-semibold">Il tuo mese al bar</span><span className="block truncate text-xs text-muted">Partite, bestia nera e colpo del mese, da mandare agli amici</span></span>
            <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
          </Link>

          {firebaseEnabled && (
            <Link to="/impostazioni?scheda=account" className="voce-pausa mt-6 flex min-h-13 items-center gap-3 rounded-xl px-3.5 py-2">
              <Cloud size={20} className="shrink-0 text-mio" aria-hidden />
              <span className="min-w-0 flex-1 leading-tight"><span className="block font-semibold">Account e salvataggio</span><span className="block truncate text-xs text-muted">{logged ? `Sei ${logged}. Qui esci o cambi account` : 'Entra e ritrovi tutto sugli altri dispositivi'}</span></span>
              <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
            </Link>
          )}

          {firebaseEnabled && <FriendsSection me={myUid} />}
        </>
      )}

      {tab === 'trofei' && (
        <>
          <TrophyCabinet />
          <div className="my-4 flex empty:hidden">
            <NearMini />
          </div>
          <AchievementsSection unlocked={unlocked} totals={all} />
        </>
      )}

      {tab === 'statistiche' && (
        <>
          <ProfileStats />
          <ReplaySection />
        </>
      )}
      <BarraSalva {...salva} salva={conferma} />
    </Screen>
  )
}

/** Il titolo che gli altri vedono accanto al nick. Si vincono online, quindi i conti sono quelli del profilo online. */
function ScegliTitolo({ uid, scelto, onScelta }: { uid: string | null; scelto: GameId | null; onScelta: (g: GameId | null) => void }) {
  const [miei, setMiei] = useState<GameId[] | null>(null)
  useEffect(() => {
    if (!uid) return
    let via = false
    getProfile(uid).then((p) => !via && setMiei(titoliDi(p?.won))).catch(() => {})
    return () => void (via = true)
  }, [uid])
  // senza rete non si sa quali titoli ha: meglio niente che una lista sbagliata
  if (!miei) return null
  const ora = scelto && miei.includes(scelto) ? scelto : null
  return (
    <div>
      <p className="text-sm text-muted" id="titolo">Il tuo titolo</p>
      {miei.length ? (
        <>
          <div role="group" aria-labelledby="titolo" className="mt-1 flex flex-wrap gap-2">
            {[null, ...miei].map((g) => (
              <button key={g ?? 'auto'} aria-pressed={ora === g} onClick={() => onScelta(g)} className={clsx('min-h-10 rounded-full border px-3.5 text-sm font-semibold', ora === g ? 'tasto border-transparent' : 'border-white/20 text-text')}>
                {g ? TITLES[g] : 'Automatico'}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">{ora ? 'Lo vedono gli altri in classifica e nel tuo profilo.' : `Adesso gli altri vedono “${TITLES[miei[0]]}”, dal gioco in cui vinci di più.`}</p>
        </>
      ) : (
        <p className="mt-1 text-xs text-muted">Vinci {TITLE_MIN_WINS} partite online allo stesso gioco e prendi il suo titolo, per esempio “{TITLES.scopa}”.</p>
      )}
    </div>
  )
}

/** i numeri di chi gioca, a colpo d'occhio: il resto è in Statistiche e Trofei */
function Numeri({ all, onStatistiche }: { all: StatsSnapshot; onStatistiche: () => void }) {
  const [medaglia, setMedaglia] = useState<string | null>(null)
  const giochi = GAME_IDS.map((g) => all.games[g])
  const ultima = Object.entries(all.unlocked).filter(([id, t]) => t > 1 && achievementOf(id)).sort((a, b) => b[1] - a[1])[0]?.[0]
  const numeri = [
    ['Partite', giochi.reduce((t, x) => t + (x?.played ?? 0), 0)],
    ['Vittorie', giochi.reduce((t, x) => t + (x?.won ?? 0), 0)],
    ['Serie migliore', progressOf('streak-5', all)?.cur ?? 0],
  ] as const
  return (
    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-[1fr_1fr_1fr_1.6fr]">
      {numeri.map(([nome, n]) => (
        <button key={nome} onClick={onStatistiche} aria-label={`${nome}: ${n}. Apri le statistiche`} className="pannello rounded-2xl px-1 py-2 text-center">
          <span className="tabular block font-display text-2xl leading-tight">{n}</span>
          <span className="block text-xs text-muted">{nome}</span>
        </button>
      ))}
      <button onClick={() => setMedaglia(ultima ?? null)} disabled={!ultima} className="pannello col-span-3 flex items-center gap-3 rounded-2xl px-3 py-2 text-left sm:col-span-1">
        {ultima ? <Medal id={ultima} size={44} /> : <span className="text-2xl" aria-hidden>🏅</span>}
        <span className="min-w-0 leading-tight">
          <span className="block text-xs text-muted">Ultima medaglia</span>
          <span className="line-clamp-2 font-semibold">{ultima ? achievementOf(ultima)!.title : 'Ancora nessuna: la prossima è tua'}</span>
        </span>
      </button>
      <MedalModal id={medaglia} onClose={() => setMedaglia(null)} onPick={setMedaglia} />
    </div>
  )
}

/** ultime partite da rivedere */
function ReplaySection() {
  const list = loadReplays().slice(0, 3)
  return (
    <>
      <div className="mb-3 mt-8 flex items-end justify-between gap-3">
        <h2 className="font-display text-xl insegna">Replay</h2>
        <Link to="/replay" className="text-sm text-mio">Tutte</Link>
      </div>
      {list.length ? (
        <div className="space-y-2">
          {list.map((r, i) => (
            <ReplayRow key={r.id} r={r} index={i} />
          ))}
        </div>
      ) : (
        <Vuoto chi="zio" tasto="Gioca" a="/?giochi">Le partite che finisci si salvano qui, così le rivedi mossa per mossa. Anche quelle dove ho perso io.</Vuoto>
      )}
    </>
  )
}
