import clsx from 'clsx'
import { staleOrMessage } from '../core/lazy'
import { ArrowDown, ArrowUp, Coins, Crown, Home, ListMusic, Play, Plus, RotateCcw, Shuffle, SlidersHorizontal, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { BRAND, GAME_NAMES } from '../core/brand'
import { betDelta, chipsOf, type ListBets } from '../core/bets'
import type { GameId } from '../core/engine'
import { bestMoments, MOMENTS } from '../core/moments'
import { sfx, victoryConfetti } from '../core/fx'
import { baseOpts, describeOpts, OPTION_FIELDS, type OptField } from '../core/gameOptions'
import { lineupFor, lineupText, listStandings, whyNotInList, type ListMatch, type ListResult } from '../core/playlist'
import { acceso, giochiAperti, siGioca } from '../core/vetrina'
import { createRng, randomSeed, shuffle } from '../core/rng'
import { useSettings } from '../core/settings'
import { tombolaOpen } from '../core/themed'
import { hasPowers } from '../core/tournament'
import { firebaseEnabled } from '../online/config'
import { Avatar, useMyAvatar } from '../ui/Avatar'
import { Cerimonia, conPremi, type InGara } from '../play/Premiazione'
import { Button } from '../ui/Button'
import { Panel, Screen, SfondoPagina, StickyBar, StickySpacer } from '../ui/Screen'
import { EveningMoments, type Voto } from './EveningMoments'
import { Seg } from '../ui/Controlli'

const POWER_CHIP = 'flex items-center gap-2 rounded-xl border border-oro/60 bg-oro/10 py-1 pl-1 pr-3 text-xs font-semibold text-oro transition hover:border-oro'
const MAX = 10

/** regole di un gioco per la serata (a 4 la Scopa può essere anche Scopone) */
function fieldsFor(game: GameId, n: number): OptField[] {
  const f = OPTION_FIELDS[game]
  if (game === 'scopa' && lineupFor(game, n, 0).length === 4) return f.map((x) => (x.key === 'variant' ? { ...x, choices: [...x.choices, ['scopone', 'Scopone']] } : x))
  return f.filter((x) => x.key !== 'segnali' || lineupFor(game, n, 0).length === 4)
}

/** Crea una serata: nome, quanti giocatori, la lista dei giochi (con le loro regole). Poi si apre la stanza online. */
export default function PlaylistSetup() {
  const navigate = useNavigate()
  const nickname = useSettings((s) => s.nickname) || BRAND.uno
  const avatar = useMyAvatar()
  const [name, setName] = useState('')
  const [n, setN] = useState(2)
  const [list, setList] = useState<ListMatch[]>(() => (['briscola', 'scopa', 'dadi'] as GameId[]).filter(siGioca).map((game) => ({ game, opts: baseOpts(game) })))
  const [open, setOpen] = useState<number | null>(null)
  const [random, setRandom] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // tutti i giochi: se il numero non torna si gioca a turno (gli altri guardano) o si aggiungono bot
  const why = (g: GameId) => whyNotInList(g, n, tombolaOpen())
  const ok = giochiAperti().filter((g) => !why(g))
  const valid = list.filter((m) => !why(m.game))

  const move = (i: number, d: number) =>
    setList((l) => {
      const j = i + d
      if (j < 0 || j >= l.length) return l
      const c = [...l]
      ;[c[i], c[j]] = [c[j], c[i]]
      return c
    })

  const create = async () => {
    setError(null)
    if (valid.length < 1) return setError('Metti almeno un gioco nella lista')
    setBusy(true)
    try {
      const { createRoom } = await import('../online/rooms')
      const picked = valid.map((m) => ({ game: m.game, opts: m.opts }))
      const seq = random ? shuffle(picked, createRng(randomSeed())) : picked
      const code = await createRoom(seq[0].game, n, nickname, seq[0].opts, avatar, { playlist: { name: name.trim().slice(0, 40) || `Serata ${BRAND.dei}`, seq, ...(random ? { random: true } : {}), idx: 0, phase: 'board', results: {} } })
      navigate(`/stanza/${code}`)
    } catch (e) {
      setError(staleOrMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen title="Serata" back="/">
      <p className="-mt-4 mb-5 text-muted">Una lista di giochi da fare uno dopo l’altro nella stessa stanza online, con gli stessi amici. Niente punti torneo né coppe: alla fine si vede chi ne ha vinti di più, con i momenti migliori da condividere. Chi guarda un gioco può scommettere fiches finte su chi vince.</p>
      {!firebaseEnabled && <p className="mb-4 text-suo">La serata si gioca online, e in questa versione l’online è spento.</p>}
      <Panel>
        <label className="block">
          <span className="mb-2 block font-cifre text-[11px] uppercase tracking-widest text-muted">Nome</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={`Serata ${BRAND.dei}`} className="h-12 w-full rounded-xl border border-filo/50 bg-fondo-950/70 px-4 text-base text-text placeholder:text-muted/50 focus:border-mio focus:outline-none" />
        </label>
        <div className="mt-4">
          <span className="mb-2 block font-cifre text-[11px] uppercase tracking-widest text-muted">Giocatori</span>
          <Seg options={[[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']]} value={n} onChange={(v) => setN(v as number)} />
          <p className="mt-2 text-xs text-muted">Ci sono tutti i giochi: quelli a due si giocano a turno mentre gli altri guardano, la Briscola chiamata si completa con i bot. In 4 Briscola, Scopa e Tressette sono a coppie. I posti vuoti della stanza si riempiono con i bot.</p>
        </div>
      </Panel>

      <Panel className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-cifre text-[11px] uppercase tracking-widest text-muted">La lista</h2>
          <span className="font-cifre text-xs text-mio">{valid.length} giochi</span>
        </div>
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {list.map((m, i) => {
              const bad = why(m.game)
              const good = !bad
              const how = bad ?? (m.game === 'intesa' ? 'solo persone vere, niente bot' : lineupText(m.game, n))
              const fields = fieldsFor(m.game, n)
              return (
                <motion.li key={`${m.game}-${i}`} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className={clsx('rounded-2xl border p-2', good ? 'border-white/10 bg-fondo-950/40' : 'border-suo/40 opacity-60')}>
                  <div className="flex items-center gap-2">
                    <span className="w-5 text-center font-display text-sm text-muted">{random ? '?' : i + 1}</span>
                    <img src={coverUrl(m.game)} alt="" className="h-9 w-12 shrink-0 rounded-lg object-cover max-[430px]:hidden" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-tight">{GAME_NAMES[m.game].classic}</p>
                      <p className="text-[11px] leading-tight text-muted">{[describeOpts(m.game, m.opts) || 'regole base', how].filter(Boolean).join(' · ')}</p>
                    </div>
                    {fields.length > 0 && good && (
                      <button onClick={() => setOpen((o) => (o === i ? null : i))} aria-label="Regole" className={clsx('rounded-full border p-1.5', open === i ? 'border-mio text-mio' : 'border-white/15 text-muted')}>
                        <SlidersHorizontal size={14} />
                      </button>
                    )}
                    <button onClick={() => move(i, -1)} disabled={random || i === 0} aria-label="Su" className="rounded-full p-1.5 text-muted disabled:opacity-25">
                      <ArrowUp size={15} />
                    </button>
                    <button onClick={() => move(i, 1)} disabled={random || i === list.length - 1} aria-label="Giù" className="rounded-full p-1.5 text-muted disabled:opacity-25">
                      <ArrowDown size={15} />
                    </button>
                    <button onClick={() => setList((l) => l.filter((_, k) => k !== i))} aria-label="Togli" className="rounded-full p-1.5 text-suo">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  {open === i && good && (
                    <div className="mt-2 flex flex-wrap gap-x-6 gap-y-3 rounded-xl bg-fondo-950/50 p-3">
                      {fields.map((f) => (
                        <div key={f.key}>
                          <p className="mb-1.5 font-cifre text-[11px] uppercase tracking-widest text-muted">{f.label}</p>
                          <Seg options={f.choices} value={m.opts[f.key] as string | number} onChange={(v) => setList((l) => l.map((x, k) => (k === i ? { ...x, opts: { ...x.opts, [f.key]: v } } : x)))} />
                        </div>
                      ))}
                    </div>
                  )}
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
        {list.length > 1 && (
          <button onClick={() => setRandom((v) => !v)} aria-pressed={random} className={clsx('mt-3 flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition', random ? 'border-oro bg-oro/10 text-oro' : 'border-white/15 text-muted')}>
            <Shuffle size={16} className="shrink-0" />
            <span>{random ? 'Ordine a sorpresa: si mescolano quando crei la stanza' : 'Ordine a sorpresa'}</span>
          </button>
        )}
        {list.length < MAX && (
          <>
            <p className="mb-2 mt-4 flex items-center gap-1.5 text-xs text-muted">
              <Plus size={12} /> Aggiungi un gioco
            </p>
            <div className="flex flex-wrap gap-2">
              {ok.flatMap((g): { g: GameId; p: number }[] => (hasPowers(g) && acceso('poteri') ? [{ g, p: 0 }, { g, p: 1 }] : [{ g, p: 0 }])).map(({ g, p }) => (
                <button key={`${g}${p}`} onClick={() => setList((l) => [...l, { game: g, opts: p ? { ...baseOpts(g), poteri: 1 } : baseOpts(g) }])} aria-label={`Aggiungi ${GAME_NAMES[g].classic}${p ? ' coi poteri' : ''}`} className={p ? POWER_CHIP : "flex items-center gap-2 rounded-xl border border-filo/40 bg-fondo-950/50 py-1 pl-1 pr-3 text-xs font-semibold transition hover:border-mio"}>
                  <img src={coverUrl(g)} alt="" className="h-7 w-9 rounded-md object-cover" />
                  {p ? '⚡ ' : ''}{GAME_NAMES[g].classic}
                </button>
              ))}
            </div>
          </>
        )}
        {error && <p className="mt-4 text-sm text-suo">{error}</p>}
      </Panel>
      <StickySpacer />
      <StickyBar summary={<><span className="font-semibold text-text">{valid.length} {valid.length === 1 ? 'gioco' : 'giochi'}</span> in scaletta</>}>
        <Button size="lg" icon={<ListMusic size={18} />} onClick={create} disabled={busy || !firebaseEnabled || !valid.length}>
          {busy ? 'Creo la stanza…' : 'Crea una stanza'}
        </Button>
      </StickyBar>
    </Screen>
  )
}

export interface ListPlayer {
  name: string
  avatar?: string
  bot?: boolean
}

/** Tra un gioco e l'altro: la lista con i vincitori, le vittorie di ognuno e il prossimo gioco. Alla fine, chi ne ha vinti di più. */
export function PlaylistBoard({ name, seq, results, bets, players, viewer, onNext, onRestart, extra, voto }: { name: string; seq: ListMatch[]; results: (ListResult | null)[]; bets?: ListBets | null; players: ListPlayer[]; viewer: number; onNext?: () => void; onRestart?: () => void; /** scelta dei poteri del prossimo gioco */ extra?: React.ReactNode; /** il voto sul colpo della serata */ voto?: Voto }) {
  const navigate = useNavigate()
  const played = results.filter(Boolean).length
  const done = played >= seq.length
  const st = listStandings(results, players.length)
  const order = players.map((_, i) => i).sort((a, b) => st.wins[b] - st.wins[a])
  // fine serata: prima il podio di chi ha vinto più giochi
  const gara = useMemo<InGara[]>(() => order.map((i) => ({ seat: { name: players[i].name || `Giocatore ${i + 1}`, avatar: players[i].avatar, kind: players[i].bot ? 'bot' : 'human' }, posto: 1 + st.wins.filter((w) => w > st.wins[i]).length, conto: `${st.wins[i]} ${st.wins[i] === 1 ? 'gioco' : 'giochi'}`, io: i === viewer })), [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const premiabile = done && st.leaders.length > 0 && st.leaders.length < players.length && conPremi()
  const [premi, setPremi] = useState(premiabile)
  useEffect(() => setPremi(premiabile), [premiabile])
  const once = useRef(false)
  useEffect(() => {
    if (!done || once.current) return
    once.current = true
    if (premiabile) return // la fanfara la fa la premiazione
    if (st.leaders.includes(viewer)) {
      sfx('win')
      victoryConfetti()
    } else sfx('medal')
  }, [done, st.leaders, viewer, premiabile])
  const names = players.map((p, i) => p.name || `Giocatore ${i + 1}`)
  // le fiches si vedono solo se qualcuno ha scommesso
  const betsOf = (i: number) => Object.entries(bets?.[i] ?? {}).filter(([, b]) => b)
  const anyBet = seq.some((_, i) => results[i] && betsOf(i).length > 0)
  const gamblers = [...new Set(seq.flatMap((_, i) => betsOf(i).map(([s]) => Number(s))))]
  const richest = Math.max(...gamblers.map((i) => chipsOf(i, bets, results)))
  const kings = gamblers.filter((i) => chipsOf(i, bets, results) === richest)
  const best = done ? bestMoments(seq.map((m, i) => ({ game: m.game, moments: results[i]?.moments }))) : []
  const who = (i: number) => (i === viewer ? 'Tu' : players[i]?.name ?? `Giocatore ${i + 1}`)
  /** chi ha vinto un gioco: "Vinci tu", "Vince Marco", "Vincete tu e Marco", "Vincono Marco e Gino" */
  const winText = (w: number[]) => {
    const me = w.includes(viewer)
    const list = w.map((i) => (i === viewer ? 'tu' : who(i))).join(' e ')
    return `${w.length > 1 ? (me ? 'Vincete' : 'Vincono') : me ? 'Vinci' : 'Vince'} ${list}`
  }

  return (
    <>
    {premi && premiabile && <Cerimonia nome={name} gara={gara} coppa={{ color: 'oro' }} titolo={st.leaders.length === 1 && st.leaders[0] === viewer ? 'La serata è tua!' : `${st.leaders.length > 1 ? 'Vincono' : 'Vince'} ${st.leaders.map((i) => names[i]).join(' e ')}`} onChiudi={() => setPremi(false)} chiudi="Momenti della serata" onHome={() => navigate('/')} />}
    <motion.main className="premi-dietro pagina relative z-10 mx-auto flex w-full max-w-xl flex-col px-4 pb-24 pt-[max(1rem,env(safe-area-inset-top))]" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
      {!(premi && premiabile) && <SfondoPagina />}
      <div className="foglio">
      <div className="mb-4 flex items-center justify-between">
        <button onClick={() => navigate('/')} aria-label="Menu" className="rounded-full border border-filo/40 bg-fondo-900/60 p-2.5 text-mio">
          <Home size={18} />
        </button>
        <span className="font-cifre text-[11px] uppercase tracking-widest text-muted">
          Serata · {Math.min(played + (done ? 0 : 1), seq.length)}/{seq.length}
        </span>
      </div>
      <h1 className="text-center font-display text-3xl insegna">{done ? 'Serata finita!' : name}</h1>
      {done && (
        <p className="mt-1 text-center text-sm text-muted">
          {st.leaders.length === 1 ? `${who(st.leaders[0])} ${st.leaders[0] === viewer ? 'hai' : 'ha'} vinto più giochi` : st.leaders.length ? `Pari in testa: ${st.leaders.map(who).join(', ')}` : 'Nessun vincitore'}
        </p>
      )}

      {/* vittorie di ognuno */}
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {order.map((i, k) => (
          <motion.div key={i} className={clsx('pannello flex w-24 flex-col items-center gap-1 rounded-2xl p-3', st.leaders.includes(i) && 'pannello-acceso')} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.06 }}>
            <div className="relative">
              <Avatar name={players[i]?.name ?? ''} avatar={players[i]?.avatar} size={44} bot={players[i]?.bot} />
              {st.leaders.includes(i) && <Crown size={18} className="absolute -top-3 left-1/2 -translate-x-1/2 text-oro drop-shadow-[0_2px_3px_rgb(0_0_0/0.55)]" />}
            </div>
            <p className="w-full truncate text-center text-xs font-semibold">{who(i)}</p>
            <p className={clsx('font-display text-2xl', i === viewer ? 'text-mio' : 'text-suo')}>{st.wins[i]}</p>
            <p className="text-[11px] text-muted">vint{st.wins[i] === 1 ? 'o' : 'i'}</p>
            {anyBet && (
              <p className="flex items-center gap-1 text-xs text-oro" aria-label={`${chipsOf(i, bets, results)} fiches`}>
                <Coins size={12} /> {chipsOf(i, bets, results)}
              </p>
            )}
          </motion.div>
        ))}
      </div>

      {done && anyBet && richest > 100 && <p className="mt-3 text-center text-sm text-oro">Re delle scommesse: {kings.map(who).join(' e ')}, con {richest} fiches</p>}

      {done && <EveningMoments title={name} headline={st.leaders.length === 1 ? `Vince ${names[st.leaders[0]]}` : st.leaders.length ? `Pari in testa: ${st.leaders.map((i) => names[i]).join(', ')}` : 'Nessun vincitore'} moments={best} names={names} wins={st.wins} voto={voto} />}

      <ul className="mt-6 space-y-2">
        {seq.map((m, i) => {
          const r = results[i]
          const current = i === played
          return (
            <motion.li key={i} className={clsx('flex items-center gap-3 rounded-2xl border px-3 py-2.5', current ? 'border-suo/70 bg-suo/10' : 'border-white/10 bg-fondo-900/50')} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.04 }}>
              <img src={coverUrl(m.game)} alt="" className="h-9 w-12 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {i + 1}. {GAME_NAMES[m.game].classic}
                </p>
                <p className="truncate text-xs text-muted">{r ? (r.winners.length ? winText(r.winners) : 'Pareggio') : current ? 'Si gioca adesso' : 'Da giocare'}</p>
                {!done && r?.moments?.[0] && (
                  <p className="truncate text-xs text-oro">
                    {MOMENTS[r.moments[0].k].title}: {r.moments[0].s.map(who).join(' e ')}
                  </p>
                )}
                {r && betsOf(i).length > 0 && (
                  <p className="text-xs text-muted">
                    Scommesse: {betsOf(i).map(([s, b]) => `${who(Number(s))} ${betDelta(b, r) > 0 ? '+' : ''}${betDelta(b, r)}`).join(', ')}
                  </p>
                )}
              </div>
              {r && r.winners.includes(viewer) && <Crown size={16} className="text-oro" />}
            </motion.li>
          )
        })}
      </ul>

      {!done && extra && <div className="mt-6">{extra}</div>}
      <div className="mt-6 flex flex-col items-center gap-3">
        {!done && (onNext ? <Button size="lg" icon={<Play size={18} />} onClick={onNext}>Gioca: {GAME_NAMES[seq[played].game].classic}</Button> : <p className="text-sm text-muted">Chi ospita fa partire il prossimo gioco…</p>)}
        {done && onRestart && (
          <Button variant="ghost" icon={<RotateCcw size={16} />} onClick={onRestart}>
            Rifacciamo la serata
          </Button>
        )}
      </div>
      </div>
    </motion.main>
    </>
  )
}
