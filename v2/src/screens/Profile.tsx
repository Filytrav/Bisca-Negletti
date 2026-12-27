import { BRAND } from '../tema'
import { Shirt } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { myAvatarId } from '../core/settings'
import { ensureUser, firebaseEnabled } from '../online/firebase'
import { saveMyProfile } from '../online/profiles'
import { useSyncStatus } from '../online/sync'
import { Avatar } from '../ui/Avatar'
import { Panel, Screen } from '../ui/Screen'
import { AchievementsSection, ProfileStats } from './ProfileStats'
import { Account } from './Account'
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
const NICK = ['nickname'] as const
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
  const { nickname, set, avatar, frame, hat } = useSettings()
  const navigate = useNavigate()
  const account = useSyncStatus((x) => x.account)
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
  const salva = useSalva(NICK)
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
                <span className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 px-4 text-sm font-semibold"><Shirt size={16} /> Apri l’armadio</span>
              </button>
              <div className="w-full flex-1 space-y-3">
                <label className="block text-sm text-muted">
                  Nick
                  <input value={nickname} maxLength={20} disabled={!!account} onChange={(e) => set({ nickname: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-filo/50 bg-fondo-950/70 px-4 text-text focus:border-mio focus:outline-none disabled:opacity-60" />
                  {account && <span className="mt-1 block text-[11px]">È il nick del tuo account: è solo tuo.</span>}
                </label>
              </div>
            </div>
          </Panel>

          <MuroRicordi />

          {firebaseEnabled && <Account />}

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
