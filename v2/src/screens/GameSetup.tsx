import { Seg, Toggle } from '../ui/Controlli'
import { sfx } from '../core/fx'
import { loadDecks } from '../core/decks'
import { daFoglio, mazzoOra } from '../core/mazzi'
import clsx from 'clsx'
import { staleOrMessage } from '../core/lazy'
import { BookOpen, Bot, ChevronDown, Globe, GraduationCap, Keyboard, SlidersHorizontal, Smartphone, Zap } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { coverUrl } from '../core/art'
import { BOTS, GAME_NAMES, type BotLevel } from '../core/brand'
import { GAME_IDS, type GameId } from '../core/engine'
import { acceso, siGioca } from '../core/vetrina'
import { compagnia, GAME_MOODS, MOODS, moodName, type MoodChoice } from '../core/moods'
import type { Chi } from '../core/dialoghi'
import { guidedMatch } from '../play/guide'
import { haLezioni } from '../play/lezioni'
import { MoodPicker } from '../play/MoodPicker'
import { randomSeed } from '../core/rng'
import { useSettings } from '../core/settings'
import { eLaPrimaVolta, segnaProposta } from '../core/primaVolta'
import { useStats } from '../core/stats'
import { sceltePer, segnaScelte } from '../core/scelte'
import { inDiscord } from '../discord/dove'
import { firebaseEnabled } from '../online/config'
import type { MatchConfig, Seat } from '../play/useMatch'
import { avatarId, useMyAvatar } from '../ui/Avatar'
import { powerEvery, POWER_CHARGE, POWER_GAMES } from '../core/powers'
import { PicksCard, PowerPicker, useMyPicks } from '../play/PowerPicker'
import { Button } from '../ui/Button'
import { SceltaBot } from '../ui/SceltaBot'
import { Modal } from '../ui/Modal'
import { NomiTavolo, nomeAlTavolo } from '../ui/NomiTavolo'
import { Panel, Screen, StickyBar, StickySpacer } from '../ui/Screen'
import { RigaSospesa, useSospese } from './Sospese'

type Mode = 'bot' | 'online' | 'local' | 'scritta'

export default function GameSetup({ powers: daiPoteri = false }: { /** si arriva dalla voce Poteri: l'interruttore è già acceso */ powers?: boolean }) {
  const [powers, setPowers] = useState(daiPoteri)
  const { gameId } = useParams()
  const navigate = useNavigate()
  const nickname = useSettings((s) => s.nickname) || 'Ospite'
  const myAvatar = useMyAvatar()
  // dal manifesto nel Profilo si arriva qui con l'avversario già scelto
  const sfida = (useLocation().state as { sfida?: Chi } | null)?.sfida
  // si riparte da come si è giocato l'ultima volta a questo gioco
  const [prima] = useState(() => sceltePer(gameId as GameId))
  const [mode, setMode] = useState<Mode>(() => sfida ? 'bot' : prima('mode', gameId === 'intesa' ? (inDiscord && firebaseEnabled ? 'online' : 'local') : 'bot', firebaseEnabled ? ['bot', 'local', 'online', 'scritta'] : ['bot', 'local']))
  // mentre scegli, il telefono scarica già le immagini del tavolo: la partita parte liscia
  useEffect(() => {
    const base = import.meta.env.BASE_URL
    const urls: string[] = [`${base}art/gettone.webp`, `${base}art/end/win.webp`, `${base}art/end/lose.webp`, `${base}art/end/pari.webp`]
    const imgs = urls.map((u) => Object.assign(new Image(), { src: u }))
    if (gameId !== 'dama' && gameId !== 'forza4' && gameId !== 'dadi' && gameId !== 'navale' && gameId !== 'intesa' && !daFoglio(mazzoOra()))
      loadDecks().then((decks) => decks.forEach((d) => Object.values(d.art ?? {}).forEach((a) => imgs.push(Object.assign(new Image(), { src: `${base}decks/${d.id}/${a}` })))))
    return () => void imgs.length
  }, [gameId])
  const [players, setPlayers] = useState<1 | 2 | 3 | 4 | 5 | 6>(() => prima('players', gameId === 'intesa' ? 4 : gameId === 'blackjack' ? 1 : 2, gameId === 'blackjack' ? [1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6]))
  const [mani, setMani] = useState(() => prima('mani', 10, [5, 10, 15]))
  const [giri, setGiri] = useState(() => prima('giri', 3, [2, 3, 5]))
  const [pairs, setPairs] = useState(() => prima('pairs', 12, [8, 12, 18]))
  const [tTarget, setTTarget] = useState(() => prima('tTarget', 21, [21, 31]))
  const [level, setLevel] = useState<BotLevel>(() => sfida && sfida in BOTS ? (sfida as BotLevel) : prima('level', 'medio', Object.keys(BOTS) as BotLevel[]))
  const [mood, setMood] = useState<MoodChoice | undefined>(() => sfida ? (sfida in BOTS ? undefined : (sfida as MoodChoice)) : prima<MoodChoice | undefined>('mood', undefined, [...(GAME_MOODS[gameId as GameId] ?? []), 'sorpresa']))
  // le scelte in più stanno chiuse, a meno che l'ultima volta le hai cambiate
  const [altre, setAltre] = useState(!!mood)
  const [target, setTarget] = useState(() => prima('target', 11, [11, 21]))
  const [variant, setVariant] = useState(() => prima<'classica' | 'scopone' | 'assi'>('variant', 'classica', ['classica', 'scopone', 'assi']))
  const [bestOf, setBestOf] = useState(() => prima('bestOf', 1, [1, 3]))
  const [clock, setClock] = useState(() => prima('clock', 0, [0, 5, 10]))
  const [diff, setDiff] = useState(() => prima('diff', 'tutte', ['tutte', 'facile', 'media', 'difficile']))
  const [segnali, setSegnali] = useState(() => prima('segnali', false, [true, false]))
  const [raddoppio, setRaddoppio] = useState(() => prima('raddoppio', true, [true, false]))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sospesa = useSospese().lista.find((x) => x.a === '/partita' && x.game === gameId && !!(x.state as MatchConfig).opts?.poteri === powers && !(x.state as MatchConfig).opts?.daily && !(x.state as MatchConfig).opts?.batti)
  // la prima volta a un gioco si propone la partita guidata, e poi mai più
  const giocate = useStats((s) => s.games[gameId as GameId]?.played ?? 0)
  const [proponi, setProponi] = useState(() => !daiPoteri && !sfida && haLezioni(gameId as GameId) && eLaPrimaVolta(gameId as GameId, giocate))
  const rispondi = () => {
    segnaProposta(gameId as GameId)
    setProponi(false)
  }

  if (!GAME_IDS.includes(gameId as GameId) || !siGioca(gameId as GameId) || (powers && (!acceso('poteri') || !POWER_GAMES.includes(gameId as GameId)))) return <Navigate to="/" replace />
  const game = gameId as GameId
  const cards = !['dama', 'forza4', 'dadi', 'bugie', 'navale', 'chiamata', 'rubamazzo', 'memory', 'intesa', 'tombola'].includes(game)
  const multi = game === 'dadi' || game === 'bugie' || game === 'intesa' || game === 'tombola'
  const n = powers ? 2 : game === 'blackjack' ? players : game === 'chiamata' ? 5 : game === 'rubamazzo' || game === 'memory' ? Math.min(players, 4) : multi ? players : !cards ? 2 : game === 'settemezzo' ? Math.min(players, 4) : players === 3 ? 2 : Math.min(players, 4)
  const effVariant = variant === 'scopone' && n !== 4 ? 'classica' : variant
  const baseOpts =
    game === 'scopa'
      ? { target, variant: effVariant }
      : game === 'tressette'
        ? { target: tTarget }
        : game === 'settemezzo'
          ? { giri }
          : game === 'blackjack'
            ? { mani }
          : game === 'memory'
            ? { pairs }
          : game === 'intesa'
            ? mode === 'bot'
              ? { bot: true, manche: 1, raddoppio: false }
              : { diff, raddoppio, ...(mode === 'scritta' ? { scritta: true } : {}) }
          : { bestOf, ...(game === 'briscola' && n === 4 ? { segnali: segnali ? 1 : 0 } : {}), ...(game === 'dama' && clock ? { clock } : {}) }
  const opts = powers ? { ...baseOpts, poteri: true } : baseOpts

  const start = async () => {
    setError(null)
    segnaScelte(game, { mode, players, mani, giri, pairs, tTarget, level, mood, target, variant, bestOf, clock, diff, segnali, raddoppio })
    if (mode === 'online' || mode === 'scritta') {
      setBusy(true)
      try {
        const { createRoom } = await import('../online/rooms')
        const code = await createRoom(game, n, nickname, opts, myAvatar)
        navigate(`/stanza/${code}`)
      } catch (e) {
        setError(staleOrMessage(e))
      } finally {
        setBusy(false)
      }
      return
    }
    const seed = randomSeed()
    const facce = mode === 'bot' ? (game === 'intesa' ? compagnia('medio', undefined, 2, seed) : compagnia(level, mood, n - 1, seed)) : []
    const seats: Seat[] =
      game === 'intesa' && mode === 'bot'
        ? [{ name: nickname, kind: 'human', avatar: myAvatar }, ...facce.map((f) => ({ ...f, kind: 'bot' as const, level: 'medio' as const }))]
        : mode === 'bot'
        ? Array.from({ length: n }, (_, i) =>
            i === 0 ? { name: nickname, kind: 'human', avatar: myAvatar } : { ...facce[i - 1], kind: 'bot', level, ...(mood ? { mood } : {}) },
          )
        : Array.from({ length: n }, (_, i) => ({ name: i === 0 ? nickname : nomeAlTavolo(i), kind: 'human', avatar: i === 0 ? myAvatar : avatarId(i * 5) }))
    const cfg: MatchConfig = { game, seats, seed, opts, mode, mySeat: 0 }
    navigate('/partita', { state: cfg })
  }

  const intesa = game === 'intesa'
  const modes: { id: Mode; icon: React.ReactNode; title: string; text: string; disabled?: string }[] = intesa ? [
    { id: 'local', icon: <Smartphone size={22} />, title: 'Sul tavolo', text: 'Un telefono solo in mezzo: lo passate a chi suggerisce.' },
    { id: 'online', icon: <Globe size={22} />, title: 'In voce', text: inDiscord ? 'Siete già in chiamata: ognuno dal suo schermo.' : 'Ognuno col suo telefono, vicini o in chiamata.', disabled: firebaseEnabled ? undefined : 'Spento in questa versione di prova' },
    { id: 'scritta', icon: <Keyboard size={22} />, title: 'Scritta', text: 'Online senza chiamata: indizi e risposte si scrivono.', disabled: firebaseEnabled ? undefined : 'Spento in questa versione di prova' },
    { id: 'bot', icon: <Bot size={22} />, title: 'Allenamento', text: 'Da solo: due bot ti suggeriscono, tu scrivi. 60 secondi.' },
  ] : [
    { id: 'bot', icon: <Bot size={22} />, title: 'Contro i bot', text: 'Tre livelli, dal lag al genio.' },
    { id: 'online', icon: <Globe size={22} />, title: 'Online con gli amici', text: 'Crea una stanza e condividi il codice.', disabled: firebaseEnabled ? undefined : 'Spento in questa versione di prova' },
    { id: 'local', icon: <Smartphone size={22} />, title: 'Passa il telefono', text: 'Sullo stesso dispositivo.' },
  ]

  return (
    <Screen title={powers ? `${GAME_NAMES[game].classic} coi poteri` : GAME_NAMES[game].name} back={daiPoteri ? '/?giochi=poteri' : '/?giochi'}>
      <div className="grid items-start gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <div className="flex items-center gap-3 lg:sticky lg:top-4 lg:flex-col lg:items-stretch">
        <img src={coverUrl(game)} alt="" className="w-28 shrink-0 rounded-2xl border-[3px] border-[var(--bordo-su)] object-cover shadow-[0_6px_16px_rgb(0_0_0/0.45)] sm:w-40 lg:w-full lg:rounded-3xl" />
        <div className="min-w-0 flex-1 lg:text-center">
          <p className="font-display text-lg leading-tight lg:text-2xl">{GAME_NAMES[game].classic}</p>
          <p className="mt-0.5 text-sm text-muted">{GAME_NAMES[game].tagline}</p>
          <div className="mt-2 flex flex-wrap gap-2 lg:justify-center">
          <Link to={`/regole/${game}`} className="inline-flex items-center gap-1.5 rounded-lg voce-pausa px-3 py-1.5 font-display text-sm tracking-wide">
            <BookOpen size={16} /> Regole
          </Link>
          {haLezioni(game) && !powers && (
            <button onClick={() => navigate('/partita', { state: guidedMatch(game) })} className="inline-flex items-center gap-1.5 rounded-lg voce-pausa px-3 py-1.5 font-display text-sm tracking-wide">
              <GraduationCap size={16} /> Impara giocando
            </button>
          )}
          </div>
        </div>
      </div>
      <div className="min-w-0">
      {sospesa && <div className="mb-4"><RigaSospesa s={sospesa} /></div>}
      {POWER_GAMES.includes(game) && (
        <div className={clsx('mb-4 rounded-2xl border px-4 py-3', powers ? 'border-oro/70 bg-oro/10' : 'border-white/15 bg-fondo-950/40')}>
          <Toggle label={<span><span className="flex items-center gap-1.5 font-display text-base leading-tight"><Zap size={16} className="text-oro" /> Con i poteri</span><span className="mt-0.5 block text-xs leading-snug text-muted">{powers ? 'Si gioca in due. Non conta per ELO e medaglie classiche.' : 'Carichi energia e fai mosse speciali.'}</span></span>} nome="Con i poteri" checked={powers} onChange={(on) => { sfx(on ? 'power' : 'tap'); setPowers(on) }} />
        </div>
      )}
      {powers && <PowersSetup game={game} local={mode === 'local'} />}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-3">
        {modes.map((m, i) => (
          <motion.button
            key={m.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 * i }}
            disabled={!!m.disabled}
            onClick={() => setMode(m.id)}
            aria-pressed={mode === m.id}
            className="modo"
          >
            <span className={clsx('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', mode === m.id ? 'tasto' : 'bg-black/30 text-mio')}>{m.icon}</span>
            <span className="min-w-0">
              <span className="block font-display text-base leading-tight">{m.title}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted">{m.disabled ?? m.text}</span>
            </span>
          </motion.button>
        ))}
      </div>

      <Panel className="mt-4">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
          {game === 'blackjack' && (
            <>
              <Field label="Giocatori">
                <Seg options={[[1, 'Da solo'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']]} value={n} onChange={(v) => setPlayers(v as 1 | 2 | 3 | 4 | 5 | 6)} />
              </Field>
              <Field label="Mani">
                <Seg options={[[5, '5'], [10, '10'], [15, '15']]} value={mani} onChange={(v) => setMani(v as number)} />
              </Field>
              <p className="basis-full text-sm text-muted">Tutti contro il banco, che gioca da solo. Si parte con 100 fiches: {n === 1 ? 'vinci se finisci con più fiches di quante ne avevi.' : 'vince chi ne ha di più alla fine.'}</p>
            </>
          )}
          {cards && game !== 'settemezzo' && game !== 'blackjack' && !powers && (
            <Field label="Giocatori">
              <Seg options={[[2, '2'], [4, '4 a coppie']]} value={n} onChange={(v) => setPlayers(v as 2 | 4)} />
            </Field>
          )}
          {game === 'settemezzo' && (
            <Field label="Giocatori">
              <Seg options={[[2, '2'], [3, '3'], [4, '4']]} value={n} onChange={(v) => setPlayers(v as 2 | 3 | 4)} />
            </Field>
          )}
          {game === 'memory' && (
            <>
              <Field label="Giocatori">
                <Seg options={[[2, '2'], [3, '3'], [4, '4']]} value={n} onChange={(v) => setPlayers(v as 2 | 3 | 4)} />
              </Field>
              <Field label="Coppie">
                <Seg options={[[8, '8'], [12, '12'], [18, '18']]} value={pairs} onChange={(v) => setPairs(v as number)} />
              </Field>
            </>
          )}
          {game === 'rubamazzo' && (
            <Field label="Giocatori">
              <Seg options={[[2, '2'], [3, '3'], [4, '4']]} value={n} onChange={(v) => setPlayers(v as 2 | 3 | 4)} />
            </Field>
          )}
          {game === 'chiamata' && <p className="text-sm text-muted">Si gioca in 5: chiamante e compagno segreto contro gli altri tre.</p>}
          {multi && !(intesa && mode === 'bot') && (
            <Field label="Giocatori">
              <Seg options={[[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']]} value={n} onChange={(v) => setPlayers(v as 2 | 3 | 4 | 5 | 6)} />
            </Field>
          )}
          {intesa && mode !== 'bot' && (
            <>
              <Field label="Parole">
                <Seg options={[['tutte', 'Tutte'], ['facile', 'Facili'], ['media', 'Medie'], ['difficile', 'Difficili']]} value={diff} onChange={setDiff} />
              </Field>
              <Field label="Raddoppio">
                <Seg options={[[1, 'Sì'], [0, 'No']]} value={raddoppio ? 1 : 0} onChange={(v) => setRaddoppio(v === 1)} />
              </Field>
              <p className="basis-full text-sm text-muted">{n <= 3 ? 'In 2 o 3 giocate insieme: provate a fare più parole possibile.' : 'Due squadre: posti pari contro posti dispari, a turno uno indovina e gli altri suggeriscono.'}</p>
            </>
          )}
          {mode === 'local' && n > 1 && (
            <div className="basis-full"><Field label={`Chi gioca con te, ${nickname}?`}><NomiTavolo n={n} /></Field></div>
          )}
          {game === 'settemezzo' && (
            <Field label="Banco a testa">
              <Seg options={[[2, '2 volte'], [3, '3 volte'], [5, '5 volte']]} value={giri} onChange={(v) => setGiri(v as number)} />
            </Field>
          )}
          {game === 'tressette' && (
            <Field label="Si gioca a">
              <Seg options={[[21, '21'], [31, '31']]} value={tTarget} onChange={(v) => setTTarget(v as number)} />
            </Field>
          )}
          {(game === 'briscola' || game === 'dama' || game === 'forza4' || game === 'navale') && (
            <Field label="Partita">
              <Seg options={[[1, 'Singola'], [3, 'Al meglio di 3']]} value={bestOf} onChange={(v) => setBestOf(v as number)} />
            </Field>
          )}
          {game === 'briscola' && n === 4 && (
            <Field label="Segnali al compagno">
              <Seg options={[[0, 'No'], [1, 'Sì']]} value={segnali ? 1 : 0} onChange={(v) => setSegnali(v === 1)} />
            </Field>
          )}
          {game === 'dama' && (
            <Field label="Tempo a testa">
              <Seg options={[[0, 'Senza'], [5, '5 min'], [10, '10 min']]} value={clock} onChange={(v) => setClock(v as number)} />
            </Field>
          )}
          {game === 'scopa' && (
            <Field label="Variante">
              <Seg
                options={[['classica', 'Classica'], ['assi', 'D’assi'], ...(n === 4 ? [['scopone', 'Scopone'] as ['scopone', string]] : [])]}
                value={effVariant}
                onChange={(v) => setVariant(v as typeof variant)}
              />
            </Field>
          )}
          {game === 'scopa' && (
            <Field label="Si gioca a">
              <Seg options={[[11, '11'], [21, '21']]} value={target} onChange={(v) => setTarget(v as number)} />
            </Field>
          )}
          {mode === 'bot' && !intesa && (
            <Field label="Avversario">
              <SceltaBot value={level} onChange={setLevel} />
              {n > 2 && <p className="mt-1 text-xs text-muted">Gli altri al tavolo sono personaggi diversi, bravi quanto il livello che scegli.</p>}
            </Field>
          )}
          {mode === 'bot' && n > 1 && GAME_MOODS[game] && (
            <div className="basis-full">
              <button onClick={() => { sfx('tap'); setAltre(!altre) }} aria-expanded={altre} aria-controls="altre-scelte" className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-white/15 bg-fondo-950/40 px-3 text-left text-sm font-semibold">
                <SlidersHorizontal size={16} className="shrink-0 text-mio" aria-hidden /> Altre scelte
                <span className="min-w-0 truncate text-xs font-normal text-muted">Carattere: {!mood ? 'Normale' : mood === 'sorpresa' ? 'A sorpresa' : MOODS[mood].label}</span>
                <ChevronDown size={18} className={clsx('ml-auto shrink-0 text-muted transition-transform', altre && 'rotate-180')} aria-hidden />
              </button>
              {altre && (
                <div id="altre-scelte" className="mt-4">
                  <Field label="Carattere">
                    <MoodPicker moods={GAME_MOODS[game]} value={mood} onChange={setMood} />
                  </Field>
                </div>
              )}
            </div>
          )}
        </div>
        {error && <p className="mt-4 text-sm text-suo">{error}</p>}
      </Panel>
      </div>
      </div>
      <Modal
        open={proponi}
        onClose={rispondi}
        title={`Prima volta a ${GAME_NAMES[game].classic}?`}
        footer={<><Button variant="ghost" onClick={rispondi}>So già giocare</Button><Button onClick={() => { rispondi(); navigate('/partita', { state: guidedMatch(game) }) }}>Impara giocando</Button></>}
      >
        <p>Fai una partita vera, di quelle facili: le regole te le spiego mentre giochi.</p>
        <p className="mt-2 text-sm text-muted">Se cambi idea, il tasto resta accanto a Regole.</p>
      </Modal>
      <StickySpacer />
      <StickyBar summary={<><span className="font-semibold text-text">{powers ? `${GAME_NAMES[game].classic} coi poteri` : GAME_NAMES[game].classic}</span><br />{mode === 'scritta' ? 'Scritta online' : mode === 'online' ? (intesa ? 'In voce' : 'Online') : mode === 'local' ? (intesa ? 'Sul tavolo' : 'Passa il telefono') : mode === 'bot' ? (intesa ? 'Allenamento' : `Contro ${moodName(BOTS[level].name, mood)}${n > 2 && mood !== 'sorpresa' ? ' e compagnia' : ''}${mood && mood !== 'sorpresa' ? ` · ${level}` : ''}`) : ''}</>}>
        <Button size="lg" onClick={start} disabled={busy}>
          {mode === 'online' || mode === 'scritta' ? (busy ? 'Creo la stanza…' : 'Crea una stanza') : 'Gioca'}
        </Button>
      </StickyBar>
    </Screen>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-cifre text-[11px] uppercase tracking-widest text-muted">{label}</p>
      {children}
    </div>
  )
}

/** Come si carica l'energia e scelta dei 3 poteri (in cima alla schermata) */
function PowersSetup({ game, local }: { game: GameId; local: boolean }) {
  const [picks, setPicks] = useMyPicks(game)
  return (
    <div className="power-panel mb-6 rounded-3xl p-4">
      <p className="mb-1 flex items-center gap-2 font-display text-lg text-oro">⚡ Scegli i tuoi 3 poteri</p>
      <p className="mb-3 text-sm text-muted">{local ? 'Anche il secondo giocatore sceglie i suoi, qui sotto.' : 'Anche l’avversario ne avrà 3.'}</p>
      <PowerPicker game={game} value={picks} onChange={setPicks} />
      {local && (
        <div className="mt-3">
          <PicksCard game={game} guest title="Poteri del giocatore 2" />
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Come si carica: +1 energia {powerEvery(game)} e {POWER_CHARGE[game]} (massimo 6). I poteri si usano tutte le volte che hai energia{game === 'navale' && ', tranne il Siluro (uno a partita)'}. Queste partite non contano per le medaglie del gioco classico.</p>
    </div>
  )
}
