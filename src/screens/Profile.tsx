import clsx from 'clsx'
import { Cloud, Lock, LogIn, RefreshCw } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useSettings } from '../core/settings'
import { ACHIEVEMENTS, totalsOf, useStats } from '../core/stats'
import { MEDALS } from '../core/art'
import { Medal } from '../play/common'
import { ensureUser, firebaseEnabled, signInWithGoogle } from '../online/firebase'
import { getProfile, saveMyProfile } from '../online/profiles'
import { startSync, syncNow, useSyncStatus } from '../online/sync'
import { Avatar, avatarId } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Panel, Screen } from '../ui/Screen'
import { LocalStats } from './Leaderboard'

export default function Profile() {
  const { nickname, set, avatar } = useSettings()
  const all = totalsOf(useStats())
  const unlocked = all.unlocked
  const totals = { scope: all.totalScope, sette: all.totalSettebelli, capture: all.bestCapture }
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
    await saveMyProfile({ name: nickname || 'Negletto', crew: crew.trim().toUpperCase() || null, avatar: avatarId(avatar) })
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <Screen title="Profilo" back="/">
      <Panel pink>
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <Avatar name={nickname || 'Ospite'} avatar={avatarId(avatar)} size={96} />
          <div className="w-full flex-1 space-y-3">
            <label className="block text-sm text-muted">
              Nickname
              <input value={nickname} maxLength={20} onChange={(e) => set({ nickname: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-neon-blue/50 bg-night-950/70 px-4 text-text focus:border-neon-cyan focus:outline-none" />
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

      <h2 className="mb-3 mt-8 font-display text-xl neon-text">Avatar</h2>
      <div className="grid grid-cols-6 gap-3 sm:grid-cols-12">
        {Array.from({ length: 12 }, (_, i) => (
          <button key={i} onClick={() => set({ avatar: i })} aria-pressed={avatar === i} aria-label={`Avatar ${i + 1}`} className={clsx('rounded-full p-0.5 transition', avatar === i ? 'ring-2 ring-neon-pink ring-offset-2 ring-offset-night-900' : 'opacity-70 hover:opacity-100')}>
            <Avatar name={nickname || 'Ospite'} avatar={avatarId(i)} size={48} />
          </button>
        ))}
      </div>

      <h2 className="mb-3 mt-8 font-display text-xl neon-text">Statistiche</h2>
      <LocalStats />
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[
          ['Scope totali', totals.scope],
          ['Settebelli', totals.sette],
          ['Presa record', totals.capture],
        ].map(([k, v]) => (
          <Panel key={k as string} className="!p-3">
            <p className="tabular font-display text-2xl text-neon-pink">{v}</p>
            <p className="text-[11px] text-muted">{k}</p>
          </Panel>
        ))}
      </div>

      <h2 className="mb-3 mt-8 font-display text-xl neon-text">Obiettivi</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {ACHIEVEMENTS.map((a, i) => {
          const got = !!unlocked[a.id]
          return (
            <motion.div key={a.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }} className={clsx('rounded-2xl border p-3', got ? 'border-neon-gold/70 bg-neon-gold/10 shadow-[0_0_16px_rgb(255_209_102/0.25)]' : 'border-white/10 bg-night-950/40 opacity-60')}>
              <div className="flex items-center gap-2">
                {got || MEDALS.has(a.id) ? <Medal id={a.id} size={44} locked={!got} /> : <Lock size={16} className="text-muted" />}
                <p className={clsx('text-sm font-semibold', got ? 'text-neon-gold' : 'text-text')}>{a.title}</p>
              </div>
              <p className="mt-1 text-xs text-muted">{a.text}</p>
            </motion.div>
          )
        })}
      </div>
    </Screen>
  )
}

/** Salvataggio dei progressi e accesso con Google per usarli su più dispositivi. */
function SyncPanel({ google, onGoogle }: { google: string | null; onGoogle: (email: string) => void }) {
  const status = useSyncStatus()
  useEffect(() => {
    startSync().catch(() => {})
  }, [])
  const [error, setError] = useState<string | null>(null)
  const login = async () => {
    setError(null)
    try {
      const u = await signInWithGoogle()
      onGoogle(u.email ?? 'Google')
      await syncNow()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const when = status.at ? new Date(status.at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : null
  return (
    <Panel className="mt-6">
      <div className="flex items-start gap-3">
        <Cloud className="mt-0.5 shrink-0 text-neon-cyan" size={22} />
        <div className="flex-1">
          <h2 className="font-display text-lg">Salvataggio progressi</h2>
          <p className="mt-1 text-sm text-muted">
            Statistiche, obiettivi e impostazioni vengono salvati online in automatico.
            {google ? ' Accedi con lo stesso account Google sugli altri dispositivi per ritrovarli.' : ' Per ritrovarli su un altro telefono o sul PC accedi con Google qui e sull\'altro dispositivo.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {google ? (
              <span className="rounded-full border border-neon-cyan/50 px-3 py-1 text-xs text-neon-cyan">Account: {google}</span>
            ) : (
              <Button size="sm" variant="outline" icon={<LogIn size={14} />} onClick={login}>Accedi con Google</Button>
            )}
            <Button size="sm" variant="ghost" icon={<RefreshCw size={14} className={status.state === 'syncing' ? 'animate-spin' : ''} />} onClick={() => syncNow()}>Sincronizza ora</Button>
            <span className="text-xs text-muted">
              {status.state === 'error' ? 'Errore di salvataggio, riprova' : status.state === 'syncing' ? 'Salvo…' : when ? `Salvato alle ${when}` : ''}
            </span>
          </div>
          {error && <p className="mt-2 text-xs text-neon-pink">{error}</p>}
        </div>
      </div>
    </Panel>
  )
}
