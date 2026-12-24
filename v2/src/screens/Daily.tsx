import clsx from 'clsx'
import { Play } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { BOTS, GAME_NAMES } from '../core/brand'
import { clearAttempt, dailyChallenge, dailyRank, getAttempt, reconcileAttempt, setAttempt } from '../core/daily'
import { loadSaved } from '../core/savedGame'
import { useSettings } from '../core/settings'
import { firebaseEnabled } from '../online/config'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { CalendarPage, CalendarTear } from './CalendarTear'

/** La sfida di oggi e il mio tentativo (anche se fatto su un altro dispositivo) */
export function useDaily() {
  const navigate = useNavigate()
  const nickname = useSettings((x) => x.nickname)
  const avatar = useMyAvatar()
  const ch = dailyChallenge()
  const [attempt, setAtt] = useState(() => getAttempt(ch.date))
  const saved = loadSaved()
  const inProgress = attempt && !attempt.done && saved?.cfg.opts?.daily === ch.date
  // iniziata ma senza nemmeno una mossa salvata: si può ricominciare (stesse carte, nessun vantaggio).
  // Se invece la partita salvata è stata scartata, conta come persa.
  useEffect(() => {
    if (attempt && !attempt.done && !inProgress) {
      if (attempt.started) {
        const a = { date: ch.date, done: true, won: false, score: 0 }
        setAttempt(a)
        setAtt(a)
        if (firebaseEnabled) import('../online/profiles').then(({ saveDaily }) => saveDaily(ch.date, ch.game, 0, false)).catch(() => {})
      } else {
        clearAttempt()
        setAtt(null)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // il tentativo sull'account: se è già finito o iniziato su un altro dispositivo qui non si rigioca
  const [elsewhere, setElsewhere] = useState(false)
  const checkAccount = async () => {
    if (!firebaseEnabled) return { elsewhere: false, attempt: getAttempt(ch.date) }
    const [{ getDailyTry, saveDaily }, { deviceId }] = await Promise.all([import('../online/profiles'), import('../online/sync')])
    const remote = await Promise.race([getDailyTry(ch.date), new Promise<null>((ok) => setTimeout(() => ok(null), 4000))])
    const r = reconcileAttempt(getAttempt(ch.date), remote, deviceId(), ch.date)
    if (r.attempt && r.attempt.done) setAttempt(r.attempt)
    if (r.push && r.attempt) saveDaily(ch.date, ch.game, r.attempt.score ?? 0, !!r.attempt.won).catch(() => {})
    setAtt(r.attempt)
    setElsewhere(r.elsewhere)
    return r
  }
  useEffect(() => {
    checkAccount().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const start = async () => {
    const r = await checkAccount().catch(() => null)
    if (r && (r.elsewhere || r.attempt?.done)) return
    go()
  }
  const go = () =>
    navigate('/partita', {
      state: {
        game: ch.game,
        mode: 'bot',
        mySeat: 0,
        seed: ch.seed,
        opts: ch.opts,
        seats:
          ch.game === 'intesa'
            ? [{ name: nickname || 'Tu', kind: 'human', avatar }, ...[1, 2].map((i) => ({ name: `${BOTS.medio.name} ${i}`, kind: 'bot', level: 'medio', avatar: 'bot-medio' }))]
            : [
                { name: nickname || 'Tu', kind: 'human', avatar },
                { name: BOTS.difficile.name, kind: 'bot', level: 'difficile', avatar: 'bot-difficile' },
              ],
      },
    })
  const resume = () => saved && navigate('/partita', { state: { ...saved.cfg, resume: saved.moves } })
  return { ch, attempt, inProgress: !!inProgress, elsewhere, start, resume }
}

/** Sfida del giorno: stessa partita per tutti contro il Professore, un tentativo valido, classifica del giorno */
export function DailyBanner({ intro }: { /** pagina Sfide: la prima volta del giorno si strappa il foglio */ intro?: boolean }) {
  const { ch, attempt, inProgress, elsewhere, start, resume } = useDaily()
  const [board, setBoard] = useState(false)
  return (
    <>
      {intro && <CalendarTear date={ch.date} game={GAME_NAMES[ch.game].classic} skip={!!attempt} />}
      <motion.div className="neon-panel neon-panel-pink relative overflow-hidden rounded-3xl p-3" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <img src={coverUrl(ch.game)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-r from-night-950 via-night-950/85 to-night-950/40" />
        <div className="relative flex items-center gap-3">
          <motion.div className="shrink-0 rounded-xl shadow-[0_0_14px_rgb(255_209_102/0.4)]" animate={attempt?.done ? {} : { rotate: [0, -4, 4, 0] }} transition={{ repeat: Infinity, duration: 3 }}>
            <CalendarPage date={ch.date} small />
          </motion.div>
          <div className="min-w-0 flex-1">
            <p className="font-tech text-[10px] uppercase tracking-widest text-neon-gold">Sfida del giorno</p>
            <p className="line-clamp-2 font-display leading-tight">{GAME_NAMES[ch.game].classic} {ch.game === 'intesa' ? '· 60 secondi' : 'contro il Professore'}</p>
            <p className="line-clamp-2 text-xs text-muted">
              {attempt?.done
                ? `${ch.game === 'intesa' ? 'Fatta' : attempt.won ? 'Vinta' : 'Persa'} · ${attempt.score ?? 0} ${ch.scoreLabel} · nuova sfida ${untilTomorrow()}`
                : inProgress
                  ? 'In corso: finiscila per entrare in classifica'
                  : elsewhere
                    ? 'Iniziata su un altro dispositivo: finiscila lì'
                  : 'Stesse carte per tutti, un solo tentativo'}
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5">
            {!attempt?.done && !(elsewhere && !inProgress) && (
              <Button size="sm" icon={<Play size={14} />} onClick={inProgress ? resume : start}>
                {inProgress ? 'Continua' : 'Gioca'}
              </Button>
            )}
            {firebaseEnabled && (
              <button className="text-xs text-neon-cyan underline-offset-2 hover:underline" onClick={() => setBoard(true)}>
                Classifica
              </button>
            )}
          </div>
        </div>
      </motion.div>
      <DailyBoardModal open={board} onClose={() => setBoard(false)} date={ch.date} label={ch.scoreLabel} />
    </>
  )
}

function untilTomorrow() {
  const now = new Date()
  const rome = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Rome' }))
  const mins = 24 * 60 - (rome.getHours() * 60 + rome.getMinutes())
  return mins > 60 ? `tra ${Math.floor(mins / 60)} h` : `tra ${mins} min`
}

function DailyBoardModal({ open, onClose, date, label }: { open: boolean; onClose: () => void; date: string; label: string }) {
  const [list, setList] = useState<{ uid: string; name: string; avatar?: string; score: number; won: boolean }[] | null>(null)
  const [me, setMe] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    setList(null)
    import('../online/profiles')
      .then(async ({ dailyBoard }) => {
        const { ensureUser } = await import('../online/firebase')
        setMe((await ensureUser()).uid)
        setList((await dailyBoard(date)).sort(dailyRank))
      })
      .catch(() => setList([]))
  }, [open, date])
  return (
    <Modal open={open} onClose={onClose} title={`Sfida del ${date.slice(8)}/${date.slice(5, 7)}`}>
      {list === null && <p className="py-6 text-center text-muted">Carico…</p>}
      {list?.length === 0 && <p className="py-6 text-center text-muted">Nessuno l’ha ancora giocata: fatti sotto.</p>}
      <ol className="max-h-[60vh] space-y-1.5 overflow-y-auto">
        {list?.map((e, i) => (
          <motion.li key={e.uid} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className={clsx('flex items-center gap-3 rounded-xl px-3 py-2', e.uid === me ? 'bg-neon-cyan/15' : 'bg-night-950/50')}>
            <span className={clsx('w-6 text-center font-display', i === 0 ? 'text-neon-gold' : 'text-muted')}>{i + 1}</span>
            <Avatar name={e.name} avatar={e.avatar} size={32} />
            <span className="min-w-0 flex-1 truncate">{e.name}</span>
            <span className={clsx('text-xs', e.won ? 'text-neon-cyan' : 'text-neon-pink')}>{e.won ? 'vinta' : 'persa'}</span>
            <span className="tabular w-16 text-right font-display">
              {e.score} <span className="text-[10px] text-muted">{label}</span>
            </span>
          </motion.li>
        ))}
      </ol>
      <p className="mt-3 text-center text-xs text-muted">Prima chi ha battuto il Professore, poi chi ha fatto più {label}.</p>
    </Modal>
  )
}
