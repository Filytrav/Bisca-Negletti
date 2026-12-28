import clsx from 'clsx'
import { Dices, Info, Lock } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { GAME_NAMES } from '../core/brand'
import { COSMETICS, isListed, isUnlocked, pezziDi, SET, type Abbinato, type CosmeticKind } from '../core/cosmetics'
import { useDecks } from '../core/decks'
import { todayKey } from '../core/daily'
import { GAME_IDS } from '../core/engine'
import { MAZZI, useMazzo, useMieiMazzi } from '../core/mazzi'
import { giftOpened, HAT, isXmas, XMAS_FRAME_NAMES, xmasDone, xmasFrames } from '../core/natale'
import { PRONTE_MAX, sceglibili, useMieReazioni } from '../core/reazioni'
import { AVATAR, myAvatarId, useSettings, type CardBack } from '../core/settings'
import { GAME_ACHIEVEMENTS, PLATINUM, totalsOf, useStats } from '../core/stats'
import { PREMI_ANNO } from '../core/accessori'
import { eventi, ownedAccessories } from '../core/themed'
import { CORNICE_VETERANI } from '../core/veterani'
import { siGioca, useVetrina } from '../core/vetrina'
import { useVista } from '../tre/scena'
import { Avatar, avatarId } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { CartaDalFoglio } from '../ui/CartaDalFoglio'
import { Schede } from '../ui/Schede'
import { BarraSalva, useSalva } from '../ui/Salva'
import { Screen } from '../ui/Screen'
import { Pronte, ScegliReazioni } from './ScegliReazioni'
import { UnlockInfo, type UnlockTarget } from './UnlockInfo'

const Anteprima = lazy(() => import('../ui/Anteprima'))

const ANTE = [
  ['personaggio', 'Personaggio'],
  ['accessori', 'Accessori'],
  ['cornici', 'Cornici'],
  ['carte', 'Carte'],
  ['tavolo', 'Tavolo'],
  ['reazioni', 'Reazioni'],
] as const
type Anta = (typeof ANTE)[number][0]

/** una cosa che si può mettere: se manca si prova soltanto, con scritto come si vince */
interface Pezzo {
  id: string | null
  nome: string
  ok: boolean
  come: string
  /** a che punto sei: fatti, quanti ne servono */
  quanto?: [number, number]
  /** porta dove si vince */
  vedi?: () => void
  /** la scheda con la sfida si apre anche se è già tuo */
  info?: boolean
}
/** quello che si cambia qui: Annulla lo rimette com'era */
const CAMBIA = ['avatar', 'frame', 'hat', 'cardBack', 'mazzo', 'table', 'reazioni'] as const
const TOLTO = (nome: string): Pezzo => ({ id: null, nome, ok: true, come: '' })

/**
 * L'Armadio: tutto quello che si può cambiare, in un posto solo.
 * In alto (a sinistra da PC) si vede com'è adesso: il personaggio seduto, oppure le carte sul tavolo.
 */
export default function Armadio() {
  const [params, setParams] = useSearchParams()
  const anta = (ANTE.find(([id]) => id === params.get('scheda'))?.[0] ?? 'personaggio') as Anta
  const da = (useLocation().state as { da?: string } | null)?.da ?? '/profilo'
  const s = useSettings()
  const { set, avatar } = s
  const all = totalsOf(useStats())
  const navigate = useNavigate()
  const nome = s.nickname || 'Ospite'
  const [info, setInfo] = useState<UnlockTarget>(null)
  const [provo, setProvo] = useState<{ anta: Anta; x: Pezzo; /** un set si prova tutto insieme */ set?: Abbinato } | null>(null)
  const natale = () => navigate('/natale')

  const { tolto } = useVetrina()
  // chi ha addosso un personaggio tolto dal bancone se lo tiene finché non lo cambia
  const personaggi = Array.from({ length: AVATAR }, (_, i) => i).filter((i) => i === avatar || !tolto('personaggi', avatarId(i)))
  const mieNatale = xmasFrames(all)
  const cornici: Pezzo[] = [
    TOLTO('Nessuna'),
    ...GAME_IDS.filter((g) => siGioca(g) || !!all.unlocked[PLATINUM[g].id]).map((g) => ({ id: g as string, nome: GAME_NAMES[g].classic, ok: !!all.unlocked[PLATINUM[g].id], come: `Si vince con la coppa d’oro di ${GAME_NAMES[g].classic}.`, quanto: [GAME_ACHIEVEMENTS[g].filter((m) => all.unlocked[m.id]).length, GAME_ACHIEVEMENTS[g].length] as [number, number], vedi: () => setInfo({ type: 'frame', game: g }), info: true })),
    ...(all.unlocked[CORNICE_VETERANI] ? [{ id: CORNICE_VETERANI, nome: 'Dalla 1', ok: true, come: '' }] : []),
    // la Ghirlanda si vince con la prima sfida dell'Albero, l'altra con la Coppa
    ...(isXmas() ? Object.keys(XMAS_FRAME_NAMES) : mieNatale).map((f) => ({ id: f, nome: XMAS_FRAME_NAMES[f], ok: mieNatale.includes(f), come: 'Si vince con le sfide di Natale.', vedi: natale })),
    // vinte agli eventi
    ...[...new Map((all.trophies ?? []).filter((t) => t.frame && !t.frame.startsWith('natale')).map((t) => [t.frame!, t.name]))].map(([id, n]) => ({ id, nome: n, ok: true, come: '' })),
  ]
  const oggi = todayKey()
  const miei = new Set(ownedAccessories(all).map((a) => a.id))
  const cappello = xmasDone(all, 'cappello')
  const accessori: Pezzo[] = [
    TOLTO('Nessuno'),
    ...(cappello || isXmas() ? [{ id: HAT, nome: 'Cappello Natale 2026', ok: cappello, come: 'Si vince con le sfide di Natale.', vedi: natale }] : []),
    ...PREMI_ANNO.map((p) => ({ id: p.accessory.id, nome: p.accessory.name, ok: p.need(all) >= p.target, come: `${p.text}.`, quanto: [Math.min(p.need(all), p.target), p.target] as [number, number] })),
    // lo stesso accessorio può tornare in un evento fatto dal bancone: si dice quello che arriva
    ...[...new Map([...eventi()].sort((x, y) => Number(x.to >= oggi) - Number(y.to >= oggi)).map((e) => [e.accessory.id, e])).values()].map((e) => ({ id: e.accessory.id, nome: e.accessory.name, ok: miei.has(e.accessory.id), come: `Premio di "${e.name}"${e.from > e.to ? '' : `, dal ${giorno(e.from)}`}.`, vedi: () => navigate('/eventi') })),
  ].filter((x) => !x.id || !tolto('accessori', x.id))
  const premi = (kind: CosmeticKind): Pezzo[] =>
    COSMETICS.filter((c) => c.kind === kind && isListed(c, all)).map((c) => ({ id: c.id, nome: c.name, ok: isUnlocked(c, all), come: `${c.text}.`, quanto: [Math.min(c.need(all), c.target), c.target] as [number, number], vedi: () => setInfo({ type: 'cosmetic', id: c.id }), info: true }))
  const dorsi: Pezzo[] = [{ id: 'logo', nome: 'Insegna', ok: true, come: '' }, ...premi('back')]
  const mazzi: Pezzo[] = useMieiMazzi().map((m) => ({ id: m.id, nome: m.nome, ok: true, come: '' }))
  const mazzoOra = useMazzo()
  const tavoli: Pezzo[] = [TOLTO('Panno verde'), ...premi('table')]

  /** quello che si vede: cosa ho addosso, o cosa sto provando */
  const ora = (a: Anta, mio: string | null) => (provo?.anta === a ? provo.x.id : mio)
  const cornice = ora('cornici', s.frame)
  const addosso = ora('accessori', s.hat)
  const dorso = (provo?.set ? provo.set.dorso : ora('carte', s.cardBack)) as CardBack
  const tavolo = provo?.set ? provo.set.tavolo : ora('tavolo', s.table)
  const intero = myAvatarId({ avatar, frame: cornice, hat: addosso })

  const scegli = (a: Anta, x: Pezzo, metti: () => void) => {
    if (!x.ok) return setProvo({ anta: a, x })
    setProvo(null)
    metti()
  }
  /** tavolo e dorso insieme: se manca qualcosa si prova, con scritto cosa */
  const abbinati = SET.filter((x) => !tolto('set', x.id) && pezziDi(x).every((c) => isListed(c, all))).map((x) => ({ x, mancano: pezziDi(x).filter((c) => !isUnlocked(c, all)) }))
  const scegliSet = ({ x, mancano }: (typeof abbinati)[number]) => {
    if (!mancano.length) {
      setProvo(null)
      return set({ table: x.tavolo, cardBack: x.dorso as CardBack })
    }
    setProvo({ anta, set: x, x: { id: x.id, nome: `Set ${x.nome}`, ok: false, come: `Ti manca: ${mancano.map((c) => `${c.kind === 'back' ? 'dorso' : 'tavolo'} ${c.name} (${c.text.toLowerCase()})`).join(' e ')}.` } })
  }
  const apri = (id: Anta) => {
    setProvo(null)
    setParams({ scheda: id }, { replace: true, state: { da } })
  }
  const aMazzo = <T,>(x: T[]) => x.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v)
  const aCaso = <T,>(x: T[]) => x[Math.floor(Math.random() * x.length)]
  const mio = (l: Pezzo[]) => aCaso(l.filter((x) => x.ok)).id
  const sorpresa = () => {
    setProvo(null)
    if (anta === 'reazioni') set({ reazioni: aMazzo(sceglibili(natalizie)).slice(0, PRONTE_MAX) })
    else if (vesti) set({ avatar: aCaso(personaggi), frame: mio(cornici), hat: mio(accessori) })
    else set({ mazzo: mio(mazzi)!, cardBack: mio(dorsi) as CardBack, table: mio(tavoli) })
  }
  const vesti = anta !== 'carte' && anta !== 'tavolo' && anta !== 'reazioni'
  const natalizie = giftOpened(all)
  const mie = useMieReazioni(natalizie)
  // nella colonna stretta (telefono di lato) le carte stanno una sotto l'altra, più piccole
  const largo = useVista((v) => v.w < 640 || v.w >= 1024)
  const [deck] = useDecks()
  const salva = useSalva(CAMBIA)

  // sul telefono le schede stanno su due file e scorrono via: in alto resta in vista l'anteprima
  return (
    <Screen title="Armadio" back={da}>
      <Schede voci={ANTE} scelta={anta} onScelta={apri} nome="Ante dell’armadio" file className="mb-4 sm:sticky sm:top-0 sm:z-30 sm:bg-fondo-950/85 sm:backdrop-blur-md" />
      <div className="sm:grid sm:grid-cols-[230px_1fr] sm:gap-5 lg:grid-cols-[320px_1fr] lg:gap-8">
        <div className="sticky top-2 z-20 -mx-1 sm:top-[3.75rem] mb-6 self-start rounded-3xl bg-fondo-950/85 p-1 backdrop-blur-md lg:mx-0">
          {vesti ? (
            <>
              <Suspense fallback={<div className="mb-[3.25rem] h-48 rounded-3xl border-2 border-white/15 lg:h-80" />}>
                <Anteprima avatar={intero} nome={nome} className="h-48 lg:h-80" />
              </Suspense>
              <div className="pointer-events-none absolute left-4 top-4">
                <Avatar name={nome} avatar={intero} size={anta === 'cornici' ? 64 : 46} />
              </div>
            </>
          ) : anta === 'reazioni' ? (
            <Pronte mie={mie} />
          ) : (
            <div data-table-preview={tavolo ?? undefined} className="table-swatch panno felt flex h-48 items-center justify-center gap-2 rounded-3xl sm:max-lg:flex-col lg:h-80 lg:flex-col lg:gap-5" role="img" aria-label="Come vengono le carte sul tavolo">
              <div className="flex gap-2">
                <CardView faceUp={false} back={dorso} width={largo ? 72 : 54} />
                <CardView faceUp={false} back={dorso} width={largo ? 72 : 54} className="-ml-10 rotate-6" />
              </div>
              <div className="flex">
                {(['D1', 'S3', 'C10'] as const).map((c, i) => <CardView key={c} card={c} width={largo ? 72 : 54} style={{ rotate: `${(i - 1) * 8}deg`, marginLeft: i ? -22 : 0, translate: `0 ${i === 1 ? -6 : 0}px` }} />)}
              </div>
            </div>
          )}
          <button onClick={sorpresa} aria-label="Scegli a caso" title="Scegli a caso" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-fondo-950/80 text-text transition active:scale-90">
            <Dices size={20} />
          </button>
          {provo && (
            <div className="mt-2 flex flex-wrap items-center gap-2 px-2 pb-1" role="status">
              <Lock size={16} className="shrink-0 text-oro" />
              <p className="min-w-[80%] flex-1 text-xs leading-snug"><b className="text-sm">{provo.x.nome}</b><br /><span className="text-muted">{provo.x.come}{provo.x.quanto && ` Sei a ${provo.x.quanto[0]} su ${provo.x.quanto[1]}.`}</span></p>
              <Button size="sm" variant="outline" onClick={() => setProvo(null)}>Togli</Button>
              {provo.x.vedi && <Button size="sm" onClick={provo.x.vedi}>Come si vince</Button>}
            </div>
          )}
        </div>

        <div className="min-w-0">
          {anta === 'personaggio' && (
            <>
              <Titolo>Chi sei al tavolo</Titolo>
              <div className="grid grid-cols-4 gap-3 lg:grid-cols-6">
                {personaggi.map((i) => (
                  <button key={i} onClick={() => set({ avatar: i })} aria-pressed={avatar === i} aria-label={`Avatar ${i + 1}`} className={clsx('justify-self-center rounded-full p-0.5 transition', avatar === i ? 'ring-2 ring-oro ring-offset-2 ring-offset-fondo-900' : 'opacity-70 hover:opacity-100')}>
                    <Avatar name={nome} avatar={avatarId(i)} size={64} />
                  </button>
                ))}
              </div>
            </>
          )}

          {anta === 'accessori' && (
            <>
              <Titolo lista={accessori}>Accessori</Titolo>
              <Griglia lista={accessori} ora={addosso} onScelta={(x) => scegli('accessori', x, () => set({ hat: x.id }))}>
                {(x) => <Avatar name={nome} avatar={x.id ? `${avatarId(avatar)}~~${x.id}` : avatarId(avatar)} size={52} />}
              </Griglia>
            </>
          )}

          {anta === 'cornici' && (
            <>
              <Titolo lista={cornici} nota="La vedono tutti, anche online.">Cornici</Titolo>
              <Griglia lista={cornici} ora={cornice} onScelta={(x) => scegli('cornici', x, () => set({ frame: x.id }))}>
                {(x) => <Avatar name={nome} avatar={x.id ? `${avatarId(avatar)}~${x.id}` : avatarId(avatar)} size={48} />}
              </Griglia>
            </>
          )}

          {anta === 'carte' && (
            <>
              <Titolo nota="Lo vedi solo tu: gli altri al tavolo giocano col loro.">Il mazzo</Titolo>
              <Griglia lista={mazzi} ora={mazzoOra.id} largo onScelta={(x) => scegli('carte', x, () => set({ mazzo: x.id! }))}>
                {(x) => (
                  <span className="flex justify-center">
                    {['D10', 'S1', 'Q-h'].map((f, i) => <span key={f} className="block h-[90px] w-14 shadow-[var(--shadow-card)]" style={{ marginLeft: i ? -16 : 0, rotate: `${(i - 1) * 8}deg`, translate: `0 ${i === 1 ? -4 : 0}px` }}><CartaDalFoglio mazzo={MAZZI.find((m) => m.id === x.id)!} faccia={f} /></span>)}
                  </span>
                )}
              </Griglia>
              <div className="h-7" />
              <Titolo lista={dorsi}>Il dorso</Titolo>
              <Griglia lista={dorsi} ora={dorso} onScelta={(x) => scegli('carte', x, () => set({ cardBack: x.id as CardBack }))}>
                {(x) => <CardView faceUp={false} back={x.id as CardBack} width={56} />}
              </Griglia>
              <Link to="/mazzo" className="mt-6 inline-flex min-h-11 items-center text-sm text-mio underline">Guarda tutte le carte (italiane e francesi)</Link>
              {deck?.credits && <p className="text-xs text-muted">Crediti: {deck.credits}</p>}
            </>
          )}

          {anta === 'tavolo' && (
            <>
              <Titolo lista={tavoli}>Il tappeto</Titolo>
              <Griglia lista={tavoli} ora={tavolo} largo onScelta={(x) => scegli('tavolo', x, () => set({ table: x.id }))}>
                {(x) => <span data-table-preview={x.id ?? undefined} className="table-swatch panno felt block h-16 w-full rounded-xl" />}
              </Griglia>
              <div className="h-7" />
              <h2 className="font-display text-xl insegna">I set<span className="ml-2 font-cifre text-sm text-muted">{abbinati.filter((x) => !x.mancano.length).length} su {abbinati.length}</span></h2>
              <p className="mb-3 mt-1 text-xs text-muted">Un tavolo e il suo dorso. Quando hai tutti e due, li metti con un tocco.</p>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                {abbinati.map((q) => {
                  const { x, mancano } = q, ok = !mancano.length
                  const scelto = tavolo === x.tavolo && dorso === x.dorso
                  return (
                    <button key={x.id} onClick={() => scegliSet(q)} aria-pressed={scelto} aria-label={ok ? `Set ${x.nome}` : `Set ${x.nome}, non completo: provalo`} className={clsx('relative flex flex-col items-center gap-2 rounded-2xl p-2 transition', scelto ? (ok ? 'bg-mio/15 ring-2 ring-mio' : 'bg-oro/10 ring-2 ring-oro') : 'bg-fondo-950/40 hover:bg-fondo-950/70')}>
                      <span data-table-preview={x.tavolo ?? undefined} className="table-swatch panno felt flex h-24 w-full items-center justify-center rounded-xl"><CardView faceUp={false} back={x.dorso as CardBack} width={46} /></span>
                      <span className="text-center text-xs leading-tight">{x.nome}<span className={clsx('mt-0.5 block text-[11px]', ok ? 'text-oro' : 'text-muted')}>{ok ? 'Completo' : `Manca ${mancano.map((c) => (c.kind === 'back' ? 'il dorso' : 'il tavolo')).join(' e ')}`}</span></span>
                      {!ok && <span className="absolute right-1 top-1"><Lucchetto /></span>}
                    </button>
                  )
                })}
              </div>
            </>
          )}

          {anta === 'reazioni' && <ScegliReazioni mie={mie} natale={natalizie} onScelta={(reazioni) => set({ reazioni })} />}
        </div>
      </div>
      <BarraSalva {...salva} />
      <UnlockInfo target={info} onClose={() => setInfo(null)} nickname={s.nickname} avatar={avatarId(avatar)} />
    </Screen>
  )
}
const giorno = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })

/** titolo di un'anta, con quanti pezzi hai già */
function Titolo({ children, lista, nota }: { children: React.ReactNode; lista?: Pezzo[]; nota?: string }) {
  const veri = lista?.filter((x) => x.id !== null) ?? []
  const manca = veri.some((x) => !x.ok)
  return (
    <>
      <h2 className="font-display text-xl insegna">{children}{lista && <span className="ml-2 font-cifre text-sm text-muted">{veri.filter((x) => x.ok).length} su {veri.length}</span>}</h2>
      <p className="mb-3 mt-1 text-xs text-muted">{[manca && 'Quelli col lucchetto li puoi provare: restano tuoi quando li vinci.', nota].filter(Boolean).join(' ')}</p>
    </>
  )
}

/** si vede a colori anche quello che manca: il lucchetto dice che è da vincere */
const Lucchetto = () => <span className="grid h-6 w-6 place-items-center rounded-full border border-[var(--bordo-su)] bg-fondo-950 text-oro shadow-[0_2px_5px_rgb(0_0_0/0.5)]"><Lock size={13} /></span>
/** quanto manca per averlo */
const Quanto = ({ fatti, su }: { fatti: number; su: number }) => (
  <span className="mx-auto mt-1.5 block max-w-24">
    <span className="block h-1.5 overflow-hidden rounded-full bg-white/15"><span className="block h-full rounded-full bg-oro" style={{ width: `${(fatti / su) * 100}%` }} /></span>
    <span className="tabular mt-0.5 block text-[11px] text-muted">{fatti} su {su}</span>
  </span>
)

function Griglia({ lista, ora, largo, onScelta, children }: { lista: Pezzo[]; ora: string | null; /** caselle larghe: i tavoli */ largo?: boolean; onScelta: (x: Pezzo) => void; children: (x: Pezzo) => React.ReactNode }) {
  return (
    <div className={clsx('grid gap-3', largo ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-5')}>
      {lista.map((x) => {
        const scelto = ora === x.id
        return (
          <div key={x.id ?? 'niente'} className="relative">
            <button onClick={() => onScelta(x)} aria-pressed={scelto} aria-label={x.ok ? x.nome : `${x.nome}, da vincere: provalo`} className={clsx('flex h-full w-full flex-col items-center justify-between gap-3 rounded-2xl p-2 pt-5 transition', scelto ? (x.ok ? 'bg-mio/15 ring-2 ring-mio' : 'bg-oro/10 ring-2 ring-oro') : 'bg-fondo-950/40 hover:bg-fondo-950/70')}>
              <span className={clsx(largo && 'w-full')}>{children(x)}</span>
              <span className="w-full text-balance break-words text-center text-xs leading-tight">{x.nome}{!x.ok && x.quanto && <Quanto fatti={x.quanto[0]} su={x.quanto[1]} />}</span>
            </button>
            {x.info ? (
              <button onClick={x.vedi} aria-label={`Come si sblocca: ${x.nome}`} className={clsx('absolute -right-1 -top-1 flex h-10 w-10 items-start justify-end', x.ok ? 'p-2' : 'p-2 pt-1.5', x.ok && 'text-mio')}>{x.ok ? <Info size={15} /> : <Lucchetto />}</button>
            ) : !x.ok && <span className="absolute right-1 top-1"><Lucchetto /></span>}
          </div>
        )
      })}
    </div>
  )
}
