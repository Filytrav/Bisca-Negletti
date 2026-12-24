import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { bisca, durationText, MIN_PLAYED, type Player } from '../core/numbers'
import { useSettings } from '../core/settings'
import { totalsOf, useStats } from '../core/stats'
import { firebaseEnabled } from '../online/config'
import { ensureUser } from '../online/firebase'
import { allProfiles, profileTotals } from '../online/profiles'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Panel, Screen } from '../ui/Screen'

/** Numeri della Bisca: tutti i Negletti insieme, dai progressi salvati sui profili. */
export default function Numbers() {
  const mine = totalsOf(useStats())
  const nickname = useSettings((x) => x.nickname) || 'Tu'
  const avatar = useMyAvatar()
  const [others, setOthers] = useState<Player[] | null>(firebaseEnabled ? null : [])
  const [failed, setFailed] = useState(false)
  const [online, setOnline] = useState(false)

  useEffect(() => {
    if (!firebaseEnabled) return
    let on = true
    ;(async () => {
      const u = await ensureUser()
      const list = await allProfiles()
      return list.flatMap((p) => {
        const stats = p.uid === u.uid ? null : profileTotals(p)
        return stats ? [{ uid: p.uid, name: p.name, avatar: p.avatar, stats }] : []
      })
    })()
      .then((l) => on && setOthers(l))
      .catch(() => {
        if (!on) return
        setFailed(true)
        setOthers([])
      })
    return () => {
      on = false
    }
  }, [])

  // i miei numeri sono quelli di questo telefono: sempre i più freschi
  const n = others && bisca([{ uid: 'io', name: nickname, avatar, stats: mine }, ...others], online)
  const most = n ? n.games.filter((g) => g.played > 0).sort((a, b) => b.played - a.played) : []
  const timed = n ? n.games.filter((g) => g.avg !== null).sort((a, b) => a.avg! - b.avg!) : []
  const top = most[0]?.played ?? 1
  const slowest = timed[timed.length - 1]?.avg ?? 1

  return (
    <Screen title="Numeri della Bisca" back="/profilo?scheda=statistiche">
      {!n ? (
        <p className="py-10 text-center text-sm text-muted">Conto le partite…</p>
      ) : (
        <>
          {failed && <p className="mb-3 rounded-xl bg-night-950/50 px-3 py-2 text-xs text-muted">Non riesco a leggere gli altri Negletti: per ora ci sono solo i tuoi numeri.</p>}
          <Panel pink className="!p-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                ['Negletti', n.players, 'text-neon-cyan'],
                ['Partite', n.played, 'text-neon-pink'],
                ['Tempo in tutto', n.seconds ? durationText(n.seconds) : '—', 'text-neon-gold'],
              ].map(([k, v, c]) => (
                <div key={k} className="rounded-xl bg-night-950/50 px-1 py-2">
                  <p className={clsx('tabular font-display text-lg', c)}>{v}</p>
                  <p className="text-[10px] text-muted">{k}</p>
                </div>
              ))}
            </div>
          </Panel>
          <div role="group" aria-label="Partite da contare" className="mt-4 grid grid-cols-2 gap-2">
            {([[false, 'Tutte le partite'], [true, 'Solo online']] as const).map(([v, label]) => (
              <button key={label} aria-pressed={online === v} onClick={() => setOnline(v)} className={clsx('min-h-11 rounded-xl border text-sm font-semibold', online === v ? 'border-neon-pink bg-neon-pink/15' : 'border-white/15 text-muted')}>
                {label}
              </button>
            ))}
          </div>

          <h2 className="mb-2 mt-6 font-display text-lg">Chi vince di più</h2>
          {n.winners.length ? (
            <ol className="space-y-2">
              {n.winners.slice(0, 5).map((r, i) => (
                <li key={r.uid} className="flex items-center gap-3 rounded-xl bg-night-950/50 px-3 py-2">
                  <span className={clsx('w-5 text-center font-display', i === 0 ? 'text-neon-gold' : 'text-muted')}>{i + 1}</span>
                  <Avatar name={r.name} avatar={r.avatar} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{r.name}</p>
                    <p className="text-[11px] text-muted">{r.won} vinte su {r.played}</p>
                  </div>
                  <span className="tabular font-display text-lg text-neon-cyan">{Math.round((100 * r.won) / r.played)}%</span>
                </li>
              ))}
            </ol>
          ) : (
            <Empty>Servono almeno {MIN_PLAYED} partite{online ? ' online' : ''} a testa.</Empty>
          )}

          <h2 className="mb-2 mt-6 font-display text-lg">I giochi più giocati</h2>
          {most.length ? (
            <div className="space-y-2">
              {most.map((g) => (
                <Row key={g.game} cover={coverUrl(g.game)} name={GAME_NAMES[g.game].classic} value={String(g.played)} part={g.played / top} color="bg-neon-pink" note={g.best ? `Vince di più ${g.best.name}, ${Math.round((100 * g.best.won) / g.best.played)}%` : undefined} />
              ))}
              <p className="text-[11px] text-muted">Ogni partita conta una volta per ogni Negletto che l’ha giocata. Per il migliore servono almeno {MIN_PLAYED} partite.</p>
            </div>
          ) : (
            <Empty>Ancora nessuna partita{online ? ' online' : ''}.</Empty>
          )}

          <h2 className="mb-2 mt-6 font-display text-lg">Quanto dura una partita</h2>
          {timed.length ? (
            <div className="space-y-2">
              {timed.map((g) => (
                <Row key={g.game} cover={coverUrl(g.game)} name={GAME_NAMES[g.game].classic} value={durationText(g.avg!)} part={g.avg! / slowest} color="bg-neon-cyan" note={`${g.timed} ${g.timed === 1 ? 'misurata' : 'misurate'} · la più lunga ${durationText(g.longest)}`} />
              ))}
              <p className="text-[11px] text-muted">Media di tutte le partite, online e no, dal 23 dicembre 2026.</p>
            </div>
          ) : (
            <Empty>Le durate si misurano dal 23 dicembre 2026: finisci una partita e compare qui.</Empty>
          )}
        </>
      )}
    </Screen>
  )
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-xl bg-night-950/40 p-4 text-center text-sm text-muted">{children}</p>

function Row({ cover, name, value, part, color, note }: { cover: string; name: string; value: string; part: number; color: string; note?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-night-950/50 px-3 py-2">
      <img src={cover} alt="" className="h-9 w-11 shrink-0 rounded-md object-cover" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-semibold">{name}</p>
          <span className="tabular shrink-0 font-display text-sm">{value}</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
          <motion.div className={clsx('h-full rounded-full', color)} initial={{ width: 0 }} animate={{ width: `${Math.max(3, part * 100)}%` }} transition={{ duration: 0.6 }} />
        </div>
        {note && <p className="mt-1 truncate text-[11px] text-muted">{note}</p>}
      </div>
    </div>
  )
}
