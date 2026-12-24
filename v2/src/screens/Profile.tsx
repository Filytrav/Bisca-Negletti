import clsx from 'clsx'
import { Cloud, Info, Lock, LogIn, LogOut, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSettings } from '../core/settings'
import { PLATINUM, totalsOf, useStats } from '../core/stats'
import { GAME_IDS } from '../core/engine'
import { GAME_NAMES } from '../core/brand'
import { myAvatarId } from '../core/settings'
import { ensureUser, firebaseEnabled, loginAccount, logout, registerAccount, signInWithGoogle } from '../online/firebase'
import { getProfile, saveMyProfile } from '../online/profiles'
import { refreshAccount, startSync, syncNow, useSyncStatus } from '../online/sync'
import { Avatar, avatarId } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Panel, Screen } from '../ui/Screen'
import { AchievementsSection, ProfileStats } from './ProfileStats'
import { FriendsSection } from './Friends'
import { NearMini } from './NearMini'
import { UnlockInfo, type UnlockTarget } from './UnlockInfo'
import { TrophyCabinet } from './TrophyCabinet'
import { loadReplays } from '../core/replays'
import { ReplayRow } from './Replay'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ownedAccessories } from '../core/themed'
import { HAT, isXmas, XMAS_FRAME_NAMES, xmasDone, xmasFrames } from '../core/natale'
import { Vuoto } from '../ui/Vuoto'

const PROFILE_TABS = [
  ['profilo', 'Profilo'],
  ['aspetto', 'Aspetto'],
  ['trofei', 'Trofei'],
  ['statistiche', 'Statistiche'],
] as const
type ProfileTab = (typeof PROFILE_TABS)[number][0]

export default function Profile() {
  // schede: il profilo era lungo quasi 9 schermate; la scheda sta nell'indirizzo (es. /profilo?scheda=trofei)
  const [params, setParams] = useSearchParams()
  const tab: ProfileTab = PROFILE_TABS.some(([id]) => id === params.get('scheda')) ? (params.get('scheda') as ProfileTab) : 'profilo'
  const setTab = (id: ProfileTab) => {
    setParams(id === 'profilo' ? {} : { scheda: id }, { replace: true })
    window.scrollTo({ top: 0 })
  }
  const { nickname, set, avatar, frame, hat } = useSettings()
  const [info, setInfo] = useState<UnlockTarget>(null)
  const account = useSyncStatus((x) => x.account)
  const all = totalsOf(useStats())
  const [myUid, setMyUid] = useState<string | null>(null)
  useEffect(() => {
    if (firebaseEnabled) ensureUser().then((u) => setMyUid(u.uid)).catch(() => {})
  }, [])
  const unlocked = all.unlocked
  const mineXmas = xmasFrames(all)
  const navigate = useNavigate()
  const [crew, setCrew] = useState('')
  const [google, setGoogle] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!firebaseEnabled) return
    ensureUser()
      .then(async (u) => {
        if (!u.isAnonymous) setGoogle(u.email ?? u.displayName ?? 'Google')
        const p = await getProfile(u.uid)
        if (p?.crew) setCrew(p.crew)
      })
      .catch(() => {})
  }, [])

  const save = async () => {
    if (!firebaseEnabled) return
    await saveMyProfile({ name: nickname || 'Negletto', crew: crew.trim().toUpperCase() || null, avatar: myAvatarId() })
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <Screen title="Profilo" back="/">
      <div role="tablist" aria-label="Sezioni del profilo" className="sticky top-0 z-30 -mx-4 mb-6 flex gap-1 overflow-x-auto bg-night-950/85 px-4 py-2 backdrop-blur-md">
        {PROFILE_TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={clsx('min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition', tab === id ? 'border-neon-pink bg-neon-pink/15 text-text shadow-[var(--shadow-neon-pink)]' : 'border-white/15 text-muted')}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'profilo' && (
        <>
          <Panel pink>
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <Avatar name={nickname || 'Ospite'} avatar={myAvatarId({ avatar, frame, hat })} size={96} />
              <div className="w-full flex-1 space-y-3">
                <label className="block text-sm text-muted">
                  Nickname
                  <input value={nickname} maxLength={20} disabled={!!account} onChange={(e) => set({ nickname: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-neon-blue/50 bg-night-950/70 px-4 text-text focus:border-neon-cyan focus:outline-none disabled:opacity-60" />
                  {account && <span className="mt-1 block text-[11px]">È il nick del tuo account: è solo tuo.</span>}
                </label>
                {firebaseEnabled && (
                  <>
                    <label className="block text-sm text-muted">
                      Codice crew (uguale per tutti gli amici, es. NEGLETTI)
                      <input value={crew} maxLength={16} onChange={(e) => setCrew(e.target.value.toUpperCase())} className="mt-1 h-11 w-full rounded-xl border border-neon-blue/50 bg-night-950/70 px-4 font-tech tracking-widest text-text focus:border-neon-cyan focus:outline-none" />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={save}>{saved ? 'Salvato!' : 'Salva profilo online'}</Button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </Panel>

          {firebaseEnabled && <SyncPanel google={google} onGoogle={(e) => setGoogle(e)} />}

          {firebaseEnabled && <FriendsSection me={myUid} />}
        </>
      )}

      {tab === 'aspetto' && (
        <>
      <h2 className="mb-3 font-display text-xl neon-text">Avatar</h2>
      <div className="grid grid-cols-6 gap-3 sm:grid-cols-12">
        {Array.from({ length: 12 }, (_, i) => (
          <button key={i} onClick={() => set({ avatar: i })} aria-pressed={avatar === i} aria-label={`Avatar ${i + 1}`} className={clsx('rounded-full p-0.5 transition', avatar === i ? 'ring-2 ring-neon-pink ring-offset-2 ring-offset-night-900' : 'opacity-70 hover:opacity-100')}>
            <Avatar name={nickname || 'Ospite'} avatar={avatarId(i)} size={48} />
          </button>
        ))}
      </div>

      <h2 className="mb-1 mt-8 font-display text-xl neon-text">Cornice</h2>
      <p className="mb-3 text-xs text-muted">Platina un gioco per sbloccare la sua cornice. La vedono tutti, anche online.</p>
      <div className="grid grid-cols-4 gap-x-3 gap-y-6 pt-2 sm:grid-cols-6 lg:grid-cols-12">
        <button onClick={() => set({ frame: null })} aria-pressed={!frame} className={clsx('flex flex-col items-center gap-2 rounded-2xl p-2 transition', !frame ? 'bg-neon-pink/15 ring-2 ring-neon-pink' : 'opacity-70')}>
          <Avatar name={nickname || 'Ospite'} avatar={avatarId(avatar)} size={44} />
          <span className="text-[10px]">Nessuna</span>
        </button>
        {GAME_IDS.map((g) => {
          const ok = !!unlocked[PLATINUM[g].id]
          return (
            <div key={g} className="relative">
              {/* bloccata: tocchi e vedi come si sblocca; sbloccata: la indossi (la "i" mostra come l'hai presa) */}
              <button onClick={() => (ok ? set({ frame: g }) : setInfo({ type: 'frame', game: g }))} aria-pressed={frame === g} className={clsx('flex w-full flex-col items-center gap-4 rounded-2xl p-2 pt-4 transition', frame === g ? 'bg-neon-cyan/15 ring-2 ring-neon-cyan' : ok ? 'opacity-90 hover:opacity-100' : 'opacity-35 grayscale')}>
                <Avatar name={nickname || 'Ospite'} avatar={`${avatarId(avatar)}~${g}`} size={44} />
                <span className="w-full text-balance break-words text-center text-[10px] leading-tight">{GAME_NAMES[g].classic}</span>
              </button>
              <button onClick={() => setInfo({ type: 'frame', game: g })} aria-label={`Come si sblocca la cornice ${GAME_NAMES[g].classic}`} className={clsx('absolute -right-1 -top-1 flex h-10 w-10 items-start justify-end p-1.5', ok ? 'text-neon-cyan' : 'text-muted')}>
                {ok ? <Info size={15} /> : <Lock size={14} />}
              </button>
            </div>
          )
        })}
        {/* cornici di Natale: la Ghirlanda si vince con la prima sfida dell'Albero, l'altra con la Coppa */}
        {(isXmas() ? Object.keys(XMAS_FRAME_NAMES) : mineXmas).map((f) => {
          const ok = mineXmas.includes(f)
          return (
            <button key={f} onClick={() => (ok ? set({ frame: f }) : navigate('/natale'))} aria-pressed={frame === f} aria-label={`Cornice ${XMAS_FRAME_NAMES[f]}${ok ? '' : ', bloccata: vedi come si vince'}`} className={clsx('relative flex flex-col items-center gap-4 rounded-2xl p-2 pt-4 transition', frame === f ? 'bg-neon-cyan/15 ring-2 ring-neon-cyan' : ok ? 'opacity-90 hover:opacity-100' : 'opacity-35 grayscale')}>
              <Avatar name={nickname || 'Ospite'} avatar={`${avatarId(avatar)}~${f}`} size={44} />
              <span className="w-full text-balance break-words text-center text-[10px] leading-tight">{XMAS_FRAME_NAMES[f]}</span>
              {!ok && <Lock size={12} className="absolute right-1 top-1 text-muted" />}
            </button>
          )
        })}
        {/* cornici vinte agli eventi */}
        {[...new Set((all.trophies ?? []).map((t) => t.frame).filter((f) => f && !f.startsWith('natale')) as string[])].map((f) => (
          <button key={f} onClick={() => set({ frame: f })} aria-pressed={frame === f} className={clsx('flex flex-col items-center gap-4 rounded-2xl p-2 pt-4 transition', frame === f ? 'bg-neon-cyan/15 ring-2 ring-neon-cyan' : 'opacity-90 hover:opacity-100')}>
            <Avatar name={nickname || 'Ospite'} avatar={`${avatarId(avatar)}~${f}`} size={44} />
            <span className="w-full text-balance break-words text-center text-[10px] leading-tight">Evento</span>
          </button>
        ))}
      </div>

      {(xmasDone(all, 'cappello') || ownedAccessories(all).length > 0) && (
        <>
          <h2 className="mb-3 mt-8 font-display text-xl neon-text">Accessori</h2>
          <div className="flex flex-wrap gap-3">
            {[...(xmasDone(all, 'cappello') ? [{ id: HAT, name: 'Cappello Natale 2026' }] : []), ...ownedAccessories(all)].map((a) => {
              const on = hat === a.id
              return (
                <button key={a.id} onClick={() => set({ hat: on ? null : a.id })} aria-pressed={on} className={clsx('flex items-center gap-4 rounded-2xl p-3 pr-5 text-left transition', on ? 'bg-neon-pink/15 ring-2 ring-neon-pink' : 'bg-night-950/40')}>
                  <span className="pt-2">
                    <Avatar name={nickname || 'Ospite'} avatar={`${avatarId(avatar)}~~${a.id}`} size={48} />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{a.name}</span>
                    <span className="block text-xs text-muted">{on ? 'Indossato · tocca per toglierlo' : 'Tocca per indossarlo'}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </>
      )}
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
      <UnlockInfo target={info} onClose={() => setInfo(null)} nickname={nickname} avatar={avatarId(avatar)} />
    </Screen>
  )
}

/** Salvataggio dei progressi e accesso con Google per usarli su più dispositivi. */
function SyncPanel({ google: googleName, onGoogle }: { google: string | null; onGoogle: (email: string) => void }) {
  const status = useSyncStatus()
  const { nickname } = useSettings()
  useEffect(() => {
    startSync().catch(() => {})
  }, [])
  const [tab, setTab] = useState<'login' | 'new'>('new')
  const [nick, setNick] = useState(nickname)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [stay, setStay] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    setError(null)
    setBusy(true)
    try {
      await fn()
      setPw('')
      setPw2('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const submit = () =>
    run(async () => {
      if (tab === 'new' && pw !== pw2) throw new Error('Le due password non sono uguali')
      if (tab === 'new') await registerAccount(nick, pw, stay)
      else await loginAccount(nick, pw, stay)
      await refreshAccount()
    })
  const google = async () =>
    run(async () => {
      const u = await signInWithGoogle()
      onGoogle(u.email ?? 'Google')
      await syncNow()
    })
  const when = status.at ? new Date(status.at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : null
  const logged = status.account ?? status.email ?? googleName
  return (
    <Panel className="mt-6">
      <div className="flex items-start gap-3">
        <Cloud className="mt-0.5 shrink-0 text-neon-cyan" size={22} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg">Account e salvataggio</h2>
          {logged ? (
            <>
              <p className="mt-1 text-sm text-muted">
                Sei collegato come <b className="text-neon-cyan">{logged}</b>. Statistiche, medaglie e impostazioni si salvano da sole: entra con lo stesso account sugli altri dispositivi per ritrovarle.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button size="sm" variant="ghost" icon={<RefreshCw size={14} className={status.state === 'syncing' ? 'animate-spin' : ''} />} onClick={() => syncNow()}>
                  Sincronizza ora
                </Button>
                <Button size="sm" variant="ghost" icon={<LogOut size={14} />} onClick={() => run(async () => { await logout(); await refreshAccount(); onGoogle('') })}>
                  Esci
                </Button>
                <span className="text-xs text-muted">{status.state === 'error' ? 'Errore di salvataggio, riprova' : status.state === 'syncing' ? 'Salvo…' : when ? `Salvato alle ${when}` : ''}</span>
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">Crea un account con nick e password: lo usi su telefono, PC e app installata, e i progressi ti seguono ovunque. Quelli che hai già qui restano.</p>
              <div className="mt-3 flex gap-1 rounded-2xl bg-night-950/70 p-1">
                {([['new', 'Crea account'], ['login', 'Ho già un account']] as const).map(([k, l]) => (
                  <button key={k} onClick={() => setTab(k)} className={clsx('flex-1 rounded-xl py-2 text-sm font-semibold transition', tab === k ? 'bg-neon-cyan/20 text-neon-cyan' : 'text-muted')}>
                    {l}
                  </button>
                ))}
              </div>
              <form
                className="mt-3 space-y-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  void submit()
                }}
              >
                <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} autoComplete="username" placeholder="Nick" className="h-11 w-full rounded-xl border border-neon-blue/50 bg-night-950/70 px-4 text-text focus:border-neon-cyan focus:outline-none" />
                <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete={tab === 'new' ? 'new-password' : 'current-password'} placeholder="Password (almeno 6 caratteri)" className="h-11 w-full rounded-xl border border-neon-blue/50 bg-night-950/70 px-4 text-text focus:border-neon-cyan focus:outline-none" />
                {tab === 'new' && <input value={pw2} onChange={(e) => setPw2(e.target.value)} type="password" autoComplete="new-password" placeholder="Ripeti la password" className="h-11 w-full rounded-xl border border-neon-blue/50 bg-night-950/70 px-4 text-text focus:border-neon-cyan focus:outline-none" />}
                <label className="flex items-center gap-2 text-sm text-muted">
                  <input type="checkbox" checked={stay} onChange={(e) => setStay(e.target.checked)} className="h-4 w-4 accent-[#3ff0ff]" />
                  Resta collegato su questo dispositivo
                </label>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button size="sm" icon={<LogIn size={14} />} disabled={busy || !nick.trim() || !pw}>
                    {busy ? 'Attendi…' : tab === 'new' ? 'Crea account' : 'Entra'}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={google} disabled={busy}>
                    Oppure Google
                  </Button>
                </div>
                {tab === 'new' && <p className="text-[11px] text-muted">Non serve l’email: ricordati la password, non si può recuperare.</p>}
              </form>
            </>
          )}
          {error && <p className="mt-2 text-sm text-neon-pink">{error}</p>}
        </div>
      </div>
    </Panel>
  )
}

/** ultime partite da rivedere */
function ReplaySection() {
  const list = loadReplays().slice(0, 3)
  return (
    <>
      <div className="mb-3 mt-8 flex items-end justify-between gap-3">
        <h2 className="font-display text-xl neon-text">Replay</h2>
        <Link to="/replay" className="text-sm text-neon-cyan">Tutte</Link>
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
