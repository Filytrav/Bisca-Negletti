import clsx from 'clsx'
import { Cloud, Dices, Info, Lock, LogIn, LogOut, RefreshCw, Shirt } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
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
import { MuroRicordi } from './MuroRicordi'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ownedAccessories, THEMED_EVENTS } from '../core/themed'
import { HAT, isXmas, XMAS_FRAME_NAMES, xmasDone, xmasFrames } from '../core/natale'
import { Vuoto } from '../ui/Vuoto'

const Anteprima = lazy(() => import('../ui/Anteprima'))

const PROFILE_TABS = [
  ['profilo', 'Profilo'],
  ['aspetto', 'Aspetto'],
  ['trofei', 'Trofei'],
  ['statistiche', 'Statistiche'],
] as const
type ProfileTab = (typeof PROFILE_TABS)[number][0]

/**
 * Il guardaroba: in alto il personaggio come sarà al tavolo, sotto avatar, cornici e accessori.
 * Anche quello che non hai ancora si può provare: resta solo nell'anteprima, con scritto come si vince.
 */
function Aspetto({ setInfo }: { setInfo: (t: UnlockTarget) => void }) {
  const { nickname, set, avatar, frame, hat } = useSettings()
  const all = totalsOf(useStats())
  const navigate = useNavigate()
  const mieNatale = xmasFrames(all)
  const nome = nickname || 'Ospite'
  /** cosa sto provando senza averlo */
  const [provo, setProvo] = useState<{ tipo: 'cornice' | 'accessorio'; id: string; nome: string; come: string; vedi: () => void } | null>(null)
  const metti = (x: Parameters<typeof set>[0]) => (setProvo(null), set(x))
  const natale = () => navigate('/natale')

  const cornici = [
    ...GAME_IDS.map((g) => ({ id: g as string, nome: GAME_NAMES[g].classic, ok: !!all.unlocked[PLATINUM[g].id], come: `Si vince col platino di ${GAME_NAMES[g].classic}.`, vedi: () => setInfo({ type: 'frame', game: g }), info: true })),
    // la Ghirlanda si vince con la prima sfida dell'Albero, l'altra con la Coppa
    ...(isXmas() ? Object.keys(XMAS_FRAME_NAMES) : mieNatale).map((f) => ({ id: f, nome: XMAS_FRAME_NAMES[f], ok: mieNatale.includes(f), come: 'Si vince con le sfide di Natale.', vedi: natale, info: false })),
    // vinte agli eventi
    ...[...new Set((all.trophies ?? []).map((t) => t.frame).filter((f) => f && !f.startsWith('natale')) as string[])].map((f) => ({ id: f, nome: 'Evento', ok: true, come: '', vedi: natale, info: false })),
  ]
  const miei = new Set(ownedAccessories(all).map((a) => a.id))
  const cappello = xmasDone(all, 'cappello')
  const accessori = [
    ...(cappello || isXmas() ? [{ id: HAT, nome: 'Cappello Natale 2026', ok: cappello, come: 'Si vince con le sfide di Natale.', vedi: natale }] : []),
    ...THEMED_EVENTS.map((e) => ({ id: e.accessory.id, nome: e.accessory.name, ok: miei.has(e.accessory.id), come: `Premio di "${e.name}", dal ${giorno(e.from)}.`, vedi: () => navigate('/eventi') })),
  ]
  const corniceOra = provo?.tipo === 'cornice' ? provo.id : frame
  const hatOra = provo?.tipo === 'accessorio' ? provo.id : hat
  const intero = myAvatarId({ avatar, frame: corniceOra, hat: hatOra })
  const aCaso = <T,>(x: T[]) => x[Math.floor(Math.random() * x.length)]

  return (
    <div className="lg:grid lg:grid-cols-[320px_1fr] lg:gap-8">
      <div className="sticky top-[3.75rem] z-20 -mx-1 mb-6 self-start rounded-3xl bg-night-950/85 p-1 backdrop-blur-md lg:mx-0">
        <Suspense fallback={<div className="h-56 rounded-3xl border-2 border-white/15 lg:h-80" />}>
          <Anteprima avatar={intero} nome={nome} className="h-56 lg:h-80" />
        </Suspense>
        <div className="pointer-events-none absolute left-4 top-4">
          <Avatar name={nome} avatar={intero} size={46} />
        </div>
        <button onClick={() => metti({ avatar: Math.floor(Math.random() * 12), frame: aCaso([null, ...cornici.filter((c) => c.ok).map((c) => c.id)]), hat: aCaso([null, ...accessori.filter((a) => a.ok).map((a) => a.id)]) })} aria-label="Vestimi a caso" title="Vestimi a caso" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-night-950/80 text-text transition active:scale-90">
          <Dices size={20} />
        </button>
        {provo && (
          <div className="mt-2 flex items-center gap-2 px-2 pb-1 flex-wrap" role="status">
            <Lock size={16} className="shrink-0 text-neon-gold" />
            <p className="min-w-0 flex-1 text-xs leading-snug min-w-[80%]"><b className="text-sm">{provo.nome}</b><br /><span className="text-muted">{provo.come}</span></p>
            <Button size="sm" variant="outline" onClick={() => setProvo(null)}>Togli</Button>
            <Button size="sm" onClick={provo.vedi}>Come si vince</Button>
          </div>
        )}
      </div>

      <div className="min-w-0">
        <h2 className="mb-3 font-display text-xl neon-text">Avatar</h2>
        <div className="grid grid-cols-6 gap-3 lg:grid-cols-8">
          {Array.from({ length: 12 }, (_, i) => (
            <button key={i} onClick={() => set({ avatar: i })} aria-pressed={avatar === i} aria-label={`Avatar ${i + 1}`} className={clsx('justify-self-center rounded-full p-0.5 transition', avatar === i ? 'ring-2 ring-neon-pink ring-offset-2 ring-offset-night-900' : 'opacity-70 hover:opacity-100')}>
              <Avatar name={nome} avatar={avatarId(i)} size={48} />
            </button>
          ))}
        </div>

        <h2 className="mb-1 mt-8 font-display text-xl neon-text">Accessori</h2>
        <p className="mb-3 text-xs text-muted">Quelli col lucchetto li puoi provare: restano tuoi quando li vinci.</p>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          <Pezzo nome="Nessuno" ok scelto={!hatOra} onClick={() => metti({ hat: null })}><Avatar name={nome} avatar={avatarId(avatar)} size={48} /></Pezzo>
          {accessori.map((a) => (
            <Pezzo key={a.id} nome={a.nome} ok={a.ok} scelto={hatOra === a.id} onClick={() => (a.ok ? metti({ hat: a.id }) : setProvo({ tipo: 'accessorio', ...a }))}>
              <Avatar name={nome} avatar={`${avatarId(avatar)}~~${a.id}`} size={48} />
            </Pezzo>
          ))}
        </div>

        <h2 className="mb-1 mt-8 font-display text-xl neon-text">Cornice</h2>
        <p className="mb-3 text-xs text-muted">Platina un gioco per sbloccare la sua cornice. La vedono tutti, anche online.</p>
        <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-5 lg:grid-cols-6">
          <Pezzo nome="Nessuna" ok scelto={!corniceOra} onClick={() => metti({ frame: null })}><Avatar name={nome} avatar={avatarId(avatar)} size={44} /></Pezzo>
          {cornici.map((c) => (
            <Pezzo key={c.id} nome={c.nome} ok={c.ok} scelto={corniceOra === c.id} onClick={() => (c.ok ? metti({ frame: c.id }) : setProvo({ tipo: 'cornice', ...c }))} info={c.info ? c.vedi : undefined}>
              <Avatar name={nome} avatar={`${avatarId(avatar)}~${c.id}`} size={44} />
            </Pezzo>
          ))}
        </div>
      </div>
    </div>
  )
}
const giorno = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })

/** una casella del guardaroba */
function Pezzo({ nome, ok, scelto, onClick, info, children }: { nome: string; ok: boolean; scelto: boolean; onClick: () => void; /** come si sblocca, o come l'hai preso */ info?: () => void; children: React.ReactNode }) {
  return (
    <div className="relative">
      <button onClick={onClick} aria-pressed={scelto} aria-label={ok ? nome : `${nome}, da vincere: provalo`} className={clsx('flex h-full w-full flex-col items-center justify-between gap-3 rounded-2xl p-2 pt-5 transition', scelto ? (ok ? 'bg-neon-cyan/15 ring-2 ring-neon-cyan' : 'bg-neon-gold/10 ring-2 ring-neon-gold') : 'bg-night-950/40')}>
        <span className={clsx(!ok && !scelto && 'opacity-45 grayscale')}>{children}</span>
        <span className="w-full text-balance break-words text-center text-xs leading-tight">{nome}</span>
      </button>
      {info ? (
        <button onClick={info} aria-label={`Come si sblocca: ${nome}`} className={clsx('absolute -right-1 -top-1 flex h-10 w-10 items-start justify-end p-2', ok ? 'text-neon-cyan' : 'text-muted')}>{ok ? <Info size={15} /> : <Lock size={14} />}</button>
      ) : !ok && <Lock size={14} className="absolute right-2 top-2 text-muted" />}
    </div>
  )
}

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
              <button onClick={() => setTab('aspetto')} className="flex shrink-0 flex-col items-center gap-3 pt-6">
                <Avatar name={nickname || 'Ospite'} avatar={myAvatarId({ avatar, frame, hat })} size={96} />
                <span className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 px-4 text-sm font-semibold"><Shirt size={16} /> Cambia aspetto</span>
              </button>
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

          <MuroRicordi />

          {firebaseEnabled && <SyncPanel google={google} onGoogle={(e) => setGoogle(e)} />}

          {firebaseEnabled && <FriendsSection me={myUid} />}
        </>
      )}

      {tab === 'aspetto' && <Aspetto setInfo={setInfo} />}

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
                  <input type="checkbox" checked={stay} onChange={(e) => setStay(e.target.checked)} className="h-4 w-4 accent-[var(--mio)]" />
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
