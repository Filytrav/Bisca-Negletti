import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { teamOfIn } from '../core/engine'
import { burst, sfx, vibrate } from '../core/fx'
import { indiziDi } from '../games/intesa/indizi'
import { setAttempt } from '../core/daily'
import { current, diTurno, GIUDIZIO_MS, INDIZIO_MS, indizioValido, intesa, RISPOSTA_MS, roleOf, timeLeft, type IntesaMove, type IntesaState } from '../games/intesa/engine'
import { serverNow } from '../online/clock'
import { Avatar } from '../ui/Avatar'
import { EndModal, ScoreChip, Stamp, TopBar } from './common'
import type { GameViewProps } from './GameView'

const ART = `${import.meta.env.BASE_URL}art/intesa/`
type Act = IntesaMove extends infer T ? (T extends IntesaMove ? Omit<T, 'at'> : never) : never

/** Intesa dei Negletti: "Sul tavolo" (un telefono solo) e "In voce" (ognuno col suo telefono). */
export default function IntesaView({ cfg, remoteMoves, onRematch, elo, onOver, series, nextLabel }: GameViewProps) {
  const online = cfg.mode === 'online'
  const n = cfg.seats.length
  const [local, setLocal] = useState<string[]>([])
  const moves = online ? (remoteMoves ?? []) : local
  const s: IntesaState = useMemo(
    () => moves.reduce((st, j) => intesa.apply(st, JSON.parse(j) as IntesaMove), intesa.create(cfg.seed, n, cfg.opts)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [moves, cfg.seed],
  )
  const [now, setNow] = useState(serverNow)
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), 150)
    return () => clearInterval(t)
  }, [])

  // una mossa alla volta: online la prima che arriva vince, le altre si scartano da sole
  const sent = useRef(-1)
  const push = (mv: Act) => {
    const full = { ...mv, at: Math.round(serverNow()) } as IntesaMove
    const daily = cfg.opts?.daily as string | undefined
    if (daily && mv.t === 'via' && !moves.length) setAttempt({ date: daily, done: false, started: true })
    if (!online) return setLocal((l) => [...l, JSON.stringify(full)])
    if (sent.current === moves.length || !cfg.roomCode) return
    sent.current = moves.length
    const code = cfg.roomCode
    import('../online/rooms').then(({ pushMove }) => pushMove(code, moves.length, full)).catch(() => (sent.current = -1))
  }

  const man = current(s)
  const left = timeLeft(s, now)
  const counting = s.phase === 'gioco' && now < s.runFrom
  const bot = cfg.mode === 'bot'
  /** si scrive: risposta (Allenamento e scritta) e indizi (scritta) */
  const typed = bot || s.scritta
  const viewer = online || bot ? (cfg.mySeat ?? 0) : null
  const role = viewer === null ? 'tavolo' : roleOf(s, viewer)
  const names = cfg.seats.map((x, i) => (i === viewer ? 'Tu' : x.name))

  // tempo scaduto e giudizio non dato: ci pensa il telefono
  useEffect(() => {
    if (s.phase === 'gioco' && left <= 0) push({ t: 'tempo' })
    else if (s.phase === 'prenotato' && s.bookedAt !== null && now - s.bookedAt >= (typed ? RISPOSTA_MS : GIUDIZIO_MS)) push({ t: 'esito', ok: !typed })
    else if (s.scritta && s.phase === 'gioco' && now >= s.runFrom && now - Math.max(s.clueFrom, s.runFrom) >= INDIZIO_MS) push({ t: 'salta' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, s.phase])

  // suoni del conto alla rovescia
  const sec = Math.ceil(left / 1000)
  const lastSec = useRef(sec)
  useEffect(() => {
    if (sec === lastSec.current) return
    lastSec.current = sec
    if (s.phase === 'gioco' && !counting && sec <= 10 && sec > 0) sfx(sec <= 5 ? 'tickUrgent' : 'tick')
    if (counting) sfx('count')
  }, [sec, s.phase, counting])

  // l'ultima parola giudicata: timbro e suono
  const [stamp, setStamp] = useState<{ text: string; color: 'pink' | 'blue' | 'gold' } | null>(null)
  const words = s.manches.reduce((t, m) => t + m.parole.length, 0)
  const seenWords = useRef(words)
  useEffect(() => {
    if (words <= seenWords.current) return
    seenWords.current = words
    const last = s.manches.flatMap((m) => m.parole).at(-1)
    if (!last) return
    const map = { giusta: ['GIUSTA!', 'gold', 'right'], sbagliata: ['SBAGLIATA', 'pink', 'miss'], passo: ['PASSO', 'blue', 'whoosh'], irregolare: ['IRREGOLARE!', 'pink', 'buzzer'] } as const
    const [text, color, sound] = map[last.esito]
    setStamp({ text: last.doppia ? `${text} ×2` : text, color })
    sfx(sound)
    if (last.esito === 'giusta') burst(0.5, 0.4, 40)
    else vibrate(60)
    const t = setTimeout(() => setStamp(null), 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words])

  // fine partita
  const result = s.phase === 'fine' ? intesa.result(s) : null
  const me = viewer ?? 0
  const myTeam = teamOfIn('intesa', me, n)
  const told = useRef(false)
  useEffect(() => {
    if (!result || told.current) return
    told.current = true
    onOver?.(result, myTeam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!result])
  const teamNames = s.coop ? ['Voi'] : s.teams.map((t, i) => `Squadra ${i + 1} (${t.map((p) => names[p]).join(', ')})`)
  const endInfo = useMemo(() => {
    if (!result) return null
    const mine = s.manches.filter((m) => m.guesser === me)
    const flags = [
      ...(mine.some((m) => m.parole.some((p) => p.esito === 'giusta' && (p.ms ?? 99999) < 3000)) ? ['telepatia'] : []),
      ...(mine.some((m) => !m.spareggio && m.parole.filter((p) => p.esito === 'giusta').length >= 10) ? ['dieci'] : []),
    ]
    return {
      result,
      viewerTeam: myTeam,
      teamNames,
      details: (
        <>
          {bot && <Record score={s.scores[0]} daily={!!cfg.opts?.daily} />}
          <Riepilogo s={s} names={names} />
        </>
      ),
      summary: { game: 'intesa' as const, flags, online, myScore: s.scores[s.coop ? 0 : myTeam], oppScore: s.coop ? 0 : s.scores[1 - myTeam] },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!result])

  const total = s.teams.length * s.manchePerSquadra
  const played = s.manches.filter((m) => !m.spareggio).length
  const next = s.phase === 'pronti' ? nextPlan(s) : null
  const turnTeam = man && s.phase !== 'pronti' ? man.team : next?.team
  const canDouble = s.raddoppio && !s.double && turnTeam !== undefined && s.doubles[turnTeam] > 0 && (s.phase === 'pronti' || (s.phase === 'gioco' && !counting))
  const isMyTeam = (team?: number) => viewer === null || (team !== undefined && s.teams[team].includes(viewer))
  const showWord = s.phase !== 'pronti' && s.phase !== 'fine' && !counting && role !== 'indovino'
  const urgent = s.phase === 'gioco' && !counting && sec <= 10

  return (
    <div className="relative z-10 flex h-dvh flex-col">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-cover bg-center opacity-35" style={{ backgroundImage: `url(${ART}sfondo.webp)` }} />
      <TopBar game="intesa">
        {s.coop ? (
          <ScoreChip label="Parole" value={s.scores[0]} />
        ) : (
          <>
            <ScoreChip label="Sq. 1" value={s.scores[0]} />
            <ScoreChip label="Sq. 2" value={s.scores[1]} color="pink" />
          </>
        )}
      </TopBar>

      <div className="flex flex-1 flex-col items-center gap-3 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <p className="font-tech text-[11px] uppercase tracking-widest text-muted">
          {man?.spareggio || next?.spareggio ? 'Spareggio · 15 secondi, una parola' : `Manche ${Math.min(played + (s.phase === 'pronti' ? 1 : 0), total)} di ${total}`}
          {turnTeam !== undefined && !s.coop ? ` · Squadra ${turnTeam + 1}` : ''}
        </p>

        {/* giocatori e ruoli */}
        <div className="flex flex-wrap justify-center gap-x-2 gap-y-3">
          {cfg.seats.map((seat, i) => {
            const r = s.phase === 'pronti' ? (next?.guesser === i ? 'indovino' : next && s.teams[next.team].includes(i) ? 'suggeritore' : 'avversario') : roleOf(s, i)
            return (
              <div key={i} className="flex w-[5.25rem] flex-col items-center text-center">
                <Avatar name={seat.name} avatar={seat.avatar} size={38} active={r === 'indovino'} />
                <span className="mt-0.5 w-full truncate text-[11px]">{names[i]}</span>
                <span className={clsx('font-tech text-[10px] uppercase tracking-tight', r === 'indovino' ? 'text-neon-gold' : r === 'suggeritore' ? 'text-neon-cyan' : 'text-muted')}>{s.coop || r !== 'avversario' ? r : `sq. ${teamOfIn('intesa', i, n) + 1}`}</span>
              </div>
            )
          })}
        </div>

        {s.phase === 'pronti' && next ? (
          <motion.div key={`p-${s.manches.length}`} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="neon-panel mt-2 w-full max-w-md rounded-3xl p-5 text-center">
            <p className="font-display text-xl">Indovina {names[next.guesser]}</p>
            <p className="mt-1 text-sm text-muted">
              {viewer === null
                ? `${cfg.seats[next.guesser].name}, non guardare lo schermo! Il telefono va a chi suggerisce: ${s.teams[next.team].filter((p) => p !== next.guesser).map((p) => cfg.seats[p].name).join(' e ')}.`
                : viewer === next.guesser
                  ? typed ? 'Tu indovini: leggi gli indizi e scrivi la risposta (quando inizi a scrivere il tempo si ferma, hai 10 secondi).' : 'Tu indovini: ascolta gli indizi e premi Prenoto quando hai la risposta.'
                  : isMyTeam(next.team)
                    ? typed ? 'Tu suggerisci: scrivi una parola a testa, a turno, entro 10 secondi.' : 'Tu suggerisci: una parola a testa, a turno.'
                    : 'Tocca agli altri: controlla che gli indizi siano regolari.'}
            </p>
            {s.manches.length > 0 && <p className="mt-2 text-xs text-muted">Ultima manche: {current(s)?.parole.filter((p) => p.esito === 'giusta').length ?? 0} parole indovinate.</p>}
            <div className="mt-4 flex flex-col gap-2">
              {isMyTeam(next.team) && (
                <button onClick={() => push({ t: 'via' })} className="neon-btn rounded-2xl py-3 font-display text-lg">
                  Via!
                </button>
              )}
              {canDouble && isMyTeam(next.team) && !next.spareggio && <DoubleBtn left={s.doubles[next.team]} onClick={() => push({ t: 'raddoppio' })} />}
              {s.double && <p className="text-sm text-neon-gold">La prima parola vale doppio!</p>}
            </div>
          </motion.div>
        ) : s.phase !== 'fine' ? (
          <>
            {/* tempo */}
            <div className={clsx('relative flex h-24 w-24 items-center justify-center rounded-full border-4 font-display text-4xl tabular', urgent ? 'border-neon-pink text-neon-pink shadow-[var(--shadow-neon-pink)]' : 'border-neon-blue text-neon-cyan', s.phase === 'prenotato' && 'opacity-60')}>
              {counting ? Math.ceil((s.runFrom - now) / 1000) : sec}
            </div>

            {/* la parola */}
            <div className="relative flex min-h-28 w-full max-w-md items-center justify-center rounded-3xl border border-white/15 bg-night-950/70 p-4 text-center">
              <AnimatePresence mode="wait">
                {counting ? (
                  <motion.p key="pronti" className="font-display text-2xl text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    Pronti…
                  </motion.p>
                ) : showWord ? (
                  <motion.p key={s.word} className="break-words font-display text-4xl uppercase tracking-wide neon-text" initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ rotateX: -90, opacity: 0 }}>
                    {s.word}
                  </motion.p>
                ) : (
                  <motion.p key="nascosta" className="font-display text-2xl text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    {typed ? 'Leggi gli indizi…' : 'Ascolta gli indizi…'}
                  </motion.p>
                )}
              </AnimatePresence>
              {s.double && <span className="absolute right-3 top-2 rounded-full bg-neon-gold px-2 py-0.5 font-display text-xs text-night-950">×2</span>}
            </div>
            {typed && !counting && s.phase !== 'pronti' && <Clues s={s} now={now} bot={bot} names={names} />}
            <p className="text-xs text-muted">
              {!man?.spareggio && `Passo: ${s.passes} · `}
              Indovinate: {man?.parole.filter((p) => p.esito === 'giusta').length ?? 0}
            </p>

            {/* comandi */}
            {typed ? (
              <Typed s={s} role={role} viewer={viewer ?? 0} bot={bot} counting={counting} names={names} now={now} push={push} canDouble={canDouble} />
            ) : s.phase === 'prenotato' ? (
              <Judge role={role} guesser={names[man!.guesser]} left={GIUDIZIO_MS - (now - (s.bookedAt ?? now))} onJudge={(ok) => push({ t: 'esito', ok })} />
            ) : (
              <div className="flex w-full max-w-md flex-col items-center gap-3">
                {(role === 'indovino' || role === 'tavolo') && (
                  <motion.button whileTap={{ scale: 0.92 }} disabled={counting} onClick={() => push({ t: 'prenoto' })} aria-label="Prenoto" className="relative disabled:opacity-50">
                    <img src={`${ART}pulsante.webp`} alt="" className="h-36 w-36 drop-shadow-[0_0_18px_#ff2bd6]" />
                    <span className="absolute inset-x-0 top-[38%] font-display text-lg text-white drop-shadow">PRENOTO</span>
                  </motion.button>
                )}
                {(role === 'suggeritore' || role === 'tavolo') && (
                  <div className="flex w-full gap-2">
                    {!man?.spareggio && (
                      <button disabled={counting || s.passes <= 0} onClick={() => push({ t: 'passo' })} className="flex-1 rounded-2xl border border-neon-blue/60 py-3 font-display text-neon-cyan disabled:opacity-40">
                        Passo ({s.passes})
                      </button>
                    )}
                    {canDouble && !man?.spareggio && <DoubleBtn left={s.doubles[man!.team]} onClick={() => push({ t: 'raddoppio' })} />}
                  </div>
                )}
                {!s.coop && (role === 'avversario' || role === 'tavolo') && (
                  <button disabled={counting} onClick={() => push({ t: 'irregolare' })} className="w-full rounded-2xl border border-neon-pink/70 py-3 font-display text-neon-pink disabled:opacity-40">
                    Irregolare! <span className="text-xs text-muted">(-1 punto)</span>
                  </button>
                )}
              </div>
            )}
          </>
        ) : null}
      </div>

      <Stamp text={stamp?.text ?? ''} show={!!stamp} color={stamp?.color} at="center" />
      <EndModal open={!!result} info={endInfo && { ...endInfo, elo }} onRematch={onRematch} rematchLabel={nextLabel} series={series} delay={900} />
    </div>
  )
}

/** chi gioca la prossima manche (lo stesso calcolo del motore, senza toccare lo stato) */
function nextPlan(s: IntesaState) {
  const probe = intesa.apply(s, { t: 'via', at: 0 })
  return probe.manches.length > s.manches.length ? current(probe) ?? null : null
}

function DoubleBtn({ left, onClick }: { left: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex-1 rounded-2xl border border-neon-gold/70 px-3 py-3 font-display text-neon-gold">
      Raddoppio ({left})
    </button>
  )
}

function Judge({ role, guesser, left, onJudge }: { role: string; guesser: string; left: number; onJudge: (ok: boolean) => void }) {
  const judge = role === 'suggeritore' || role === 'tavolo'
  return (
    <div className="w-full max-w-md text-center">
      <p className="font-display text-lg">Prenotato! Risponde {guesser}</p>
      <div className="mx-auto mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-neon-gold transition-[width] duration-150" style={{ width: `${Math.max(0, left / GIUDIZIO_MS) * 100}%` }} />
      </div>
      {judge ? (
        <div className="mt-3 flex gap-2">
          <button onClick={() => onJudge(true)} className="neon-btn flex-1 rounded-2xl py-3 font-display text-lg">
            Giusta
          </button>
          <button onClick={() => onJudge(false)} className="flex-1 rounded-2xl border border-neon-pink/70 py-3 font-display text-lg text-neon-pink">
            Sbagliata
          </button>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">Decidono i suggeritori (se nessuno tocca, vale come giusta).</p>
      )}
    </div>
  )
}

function Riepilogo({ s, names }: { s: IntesaState; names: string[] }) {
  return (
    <div className="max-h-48 space-y-1.5 overflow-y-auto text-left text-sm">
      {s.manches.map((m, i) => (
        <p key={i}>
          <b className="text-neon-cyan">{m.spareggio ? 'Spareggio' : s.coop ? `Manche ${i + 1}` : `Sq. ${m.team + 1}`}</b> · {names[m.guesser]}: {m.parole.filter((p) => p.esito === 'giusta').map((p) => p.w).join(', ') || 'nessuna'}
          {!m.spareggio && <span className="text-muted"> ({m.punti > 0 ? '+' : ''}{m.punti})</span>}
        </p>
      ))}
    </div>
  )
}

/** gli indizi della parola in corso: scritti dai suggeritori o detti dai bot, una parola ogni 2,5 secondi */
function Clues({ s, now, bot, names }: { s: IntesaState; now: number; bot: boolean; names: string[] }) {
  const list = bot ? botClues(s, now).map((w, i) => ({ by: 1 + (i % 2), w })) : s.clues
  return (
    <div className="flex min-h-9 w-full max-w-md flex-wrap justify-center gap-1.5">
      <AnimatePresence>
        {list.map((c, i) => (
          <motion.span key={`${s.word}-${i}`} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={clsx('rounded-full border px-3 py-1 text-sm', i % 2 ? 'border-neon-pink/60 text-neon-pink' : 'border-neon-blue/60 text-neon-cyan')} title={names[c.by]}>
            {c.w}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  )
}

export const BOT_CLUE_MS = 2500
/** quante parole delle frasi dei bot si vedono: il tempo della parola in corso (fermo col Prenoto) diviso 2,5 s */
export function botClues(s: IntesaState, now: number) {
  const all = indiziDi(s.word ?? '')
  const running = s.phase === 'gioco' && now > s.runFrom ? now - s.runFrom : 0
  const spent = s.usedMs + running - s.wordStart
  return all.slice(0, Math.min(all.length, Math.floor(spent / BOT_CLUE_MS) + 1))
}

type Push = (mv: Act) => void
/** comandi di Allenamento e scritta: si scrivono risposta e indizi */
function Typed({ s, role, viewer, bot, counting, names, now, push, canDouble }: { s: IntesaState; role: string; viewer: number; bot: boolean; counting: boolean; names: string[]; now: number; push: Push; canDouble: boolean }) {
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  const man = current(s)
  const word = s.word ?? ''
  useEffect(() => setText(''), [word])
  if (!man) return null
  const guesser = role === 'indovino'
  const myClue = !guesser && diTurno(s) === viewer
  const booked = s.phase === 'prenotato'
  const send = () => {
    const w = text.trim()
    if (!w) return
    if (guesser) {
      if (!booked) push({ t: 'prenoto' })
      push({ t: 'risposta', w })
      setText('')
    } else if (indizioValido(word, w)) {
      push({ t: 'indizio', w, by: viewer })
      setText('')
    } else {
      setBad(true)
      setTimeout(() => setBad(false), 1500)
    }
  }
  const turnLeft = Math.max(0, INDIZIO_MS - (now - Math.max(s.clueFrom, s.runFrom)))
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-2">
      {booked && <div className="h-1.5 w-40 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-neon-gold" style={{ width: `${(Math.max(0, RISPOSTA_MS - (now - (s.bookedAt ?? now))) / RISPOSTA_MS) * 100}%` }} /></div>}
      {(guesser || myClue) && !counting ? (
        <form
          className="flex w-full gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <input
            value={text}
            autoFocus
            enterKeyHint="send"
            autoCapitalize="off"
            autoComplete="off"
            onChange={(e) => {
              setText(e.target.value)
              // l'indovino che inizia a scrivere prenota: il tempo si ferma, 10 secondi per rispondere
              if (guesser && !booked && e.target.value.trim()) push({ t: 'prenoto' })
            }}
            placeholder={guesser ? 'Scrivi la risposta…' : 'Il tuo indizio (una parola)'}
            aria-label={guesser ? 'Risposta' : 'Indizio'}
            className={clsx('min-w-0 flex-1 rounded-2xl border bg-night-950/80 px-4 py-3 text-lg outline-none', bad ? 'border-neon-pink' : 'border-neon-blue/60 focus:border-neon-cyan')}
          />
          <button type="submit" className="neon-btn rounded-2xl px-4 font-display">
            {guesser ? 'Rispondi' : 'Invia'}
          </button>
        </form>
      ) : (
        <p className="text-sm text-muted">{booked ? `${names[man.guesser]} sta scrivendo la risposta…` : counting ? '' : `Tocca a ${names[diTurno(s)] ?? '…'} scrivere l’indizio (${Math.ceil(turnLeft / 1000)} s)`}</p>
      )}
      {bad && <p className="text-xs text-neon-pink">Una parola sola, e senza pezzi della parola segreta.</p>}
      {myClue && !counting && <p className="text-xs text-muted">Tocca a te: {Math.ceil(turnLeft / 1000)} secondi</p>}
      {!booked && !man.spareggio && (bot ? guesser : !guesser && role === 'suggeritore') && (
        <div className="flex w-full gap-2">
          <button disabled={counting || s.passes <= 0} onClick={() => push({ t: 'passo' })} className="flex-1 rounded-2xl border border-neon-blue/60 py-3 font-display text-neon-cyan disabled:opacity-40">
            Passo ({s.passes})
          </button>
          {canDouble && <DoubleBtn left={s.doubles[man.team]} onClick={() => push({ t: 'raddoppio' })} />}
        </div>
      )}
    </div>
  )
}

const RECORD_KEY = 'bisca-negletti:intesa-record'
/** Allenamento: il record di punti su questo telefono */
function Record({ score, daily }: { score: number; daily: boolean }) {
  const [prev] = useState(() => Number(localStorage.getItem(RECORD_KEY) ?? 0) || 0)
  useEffect(() => {
    if (score > prev) localStorage.setItem(RECORD_KEY, String(score))
  }, [score, prev])
  return (
    <p className="mb-2 text-center font-display text-lg">
      {score} {Math.abs(score) === 1 ? 'punto' : 'punti'}{daily ? ' nella Sfida del giorno' : ''} ·{' '}
      {score > prev ? <span className="text-neon-gold">nuovo record!</span> : <span className="text-muted">record {prev}</span>}
    </p>
  )
}
