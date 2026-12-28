import clsx from 'clsx'
import { Clock, EyeOff, Star } from 'lucide-react'
import { useState } from 'react'
import { PREMI_ANNO } from '../core/accessori'
import { coverUrl } from '../core/art'
import { useBar, type Scelta } from '../core/bar'
import { GAME_NAMES } from '../core/brand'
import { COSMETICS, SET, type CosmeticKind } from '../core/cosmetics'
import { GAME_IDS, type GameId } from '../core/engine'
import { sfx } from '../core/fx'
import { DA_DARE, MAZZI } from '../core/mazzi'
import { PARTENZE, partenzaDi } from '../core/partenze'
import { isXmas, XMAS_CHALLENGES } from '../core/natale'
import { PHRASES, REACTIONS, REAZIONI_NATALE } from '../core/reazioni'
import { AVATAR, avatarId, type CardBack } from '../core/settings'
import { liveEvent, THEMED_EVENTS } from '../core/themed'
import { FUNZIONI, GIOCHI_MINIMI, NICK_OGNI, PER_COMINCIARE, regolaDi, useVetrina, type Funzione, type Scaffale } from '../core/vetrina'
import { cambiaPartenza, mazzoA, nickOgniGiorni, perIniziare, togli } from '../online/bancone'
import { ReactionIcon } from '../play/ReactionDock'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CardView } from '../ui/CardView'
import { CartaDalFoglio } from '../ui/CartaDalFoglio'
import { Seg, Toggle } from '../ui/Controlli'
import { Schede } from '../ui/Schede'
import { Panel } from '../ui/Screen'
import { Guaio, useMossa } from './Bancone'
import { Periodo, periodoIn } from './BanconePeriodo'

const PARTI = [['giochi', 'Giochi'], ['partenza', 'Partenza'], ['carte', 'Carte'], ['tavoli', 'Tavoli e set'], ['persone', 'Personaggi'], ['reazioni', 'Reazioni'], ['funzioni', 'Funzioni']] as const
type Parte = (typeof PARTI)[number][0]

/** Quello che si vede nel gioco: si tocca per toglierlo o rimetterlo, e vale subito per tutti (core/vetrina.ts). */
export function Vetrina() {
  const [parte, setParte] = useState<Parte>('giochi')
  const { guaio, fai } = useMossa()
  const { tolto } = useVetrina()
  const regole = useBar((s) => s.via)
  /** il prossimo tocco sceglie i giorni, invece di togliere e basta */
  const [tempo, setTempo] = useState(false)
  const [scelgo, setScelgo] = useState<{ dove: Scaffale; id: string; nome: string } | null>(null)
  const cambia: Di['cambia'] = (dove, id, nome) => {
    if (tempo) {
      sfx('tap')
      return setScelgo({ dove, id, nome })
    }
    const via = !tolto(dove, id)
    sfx(via ? 'tap' : 'chips')
    void fai(() => togli(dove, id, via || null, nome))
  }
  const di: Di = { tolto, cambia, quando: (dove, id) => periodoIn(regolaDi(regole, dove, id)), tempo }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Tocca una cosa per toglierla dal gioco, toccala di nuovo per rimetterla. Vale subito per tutti e non cancella niente: medaglie e premi vinti restano.</p>
      <div className="pannello rounded-2xl px-4 py-3"><Toggle nome="Scegli i giorni" label={<span className="leading-tight"><span className="flex items-center gap-1.5"><Clock size={16} className="text-oro" aria-hidden /> Scegli i giorni</span><span className="block text-xs text-muted">{tempo ? 'Adesso tocca una cosa: decidi da quando o fino a quando si vede.' : 'Per far arrivare o sparire una cosa in un giorno preciso.'}</span></span>} checked={tempo} onChange={(si) => { sfx('tap'); setTempo(si) }} /></div>
      <Schede piccole voci={PARTI} scelta={parte} onScelta={(p) => { sfx('tap'); setParte(p) }} nome="Parti della vetrina" file />
      {guaio && <Panel><Guaio>{guaio}</Guaio></Panel>}
      {parte === 'giochi' && <Giochi {...di} fai={fai} />}
      {parte === 'partenza' && <Partenze fai={fai} />}
      {parte === 'carte' && <><Mazzi fai={fai} /><Cose {...di} kind="back" /></>}
      {parte === 'tavoli' && <><Cose {...di} kind="table" /><Insiemi {...di} /></>}
      {parte === 'persone' && <Personaggi {...di} />}
      {parte === 'reazioni' && <Reazioni {...di} />}
      {parte === 'funzioni' && <Funzioni {...di} fai={fai} />}
      {scelgo && <Periodo nome={scelgo.nome} regola={regolaDi(regole, scelgo.dove, scelgo.id)} onClose={() => setScelgo(null)} onSalva={(r) => { setScelgo(null); void fai(() => togli(scelgo.dove, scelgo.id, r, scelgo.nome)) }} />}
    </div>
  )
}

interface Di {
  tolto: (dove: Scaffale, id: string) => boolean
  cambia: (dove: Scaffale, id: string, nome: string) => void
  /** "Arriva il 3 gen", "Fino al 10 gen": niente se non ha date */
  quando: (dove: Scaffale, id: string) => string
  /** si stanno scegliendo i giorni */
  tempo: boolean
}
type Fai = (cosa: () => Promise<unknown>) => Promise<boolean>

/** titolo di un riquadro, con quante cose si vedono */
const Titolo = ({ children, si, su, nota }: { children: string; si: number; su: number; nota?: string }) => (
  <>
    <h2 className="font-display text-xl">{children} <span className="font-cifre text-sm text-muted">{si === su ? 'si vedono tutti' : `${si} su ${su}`}</span></h2>
    {nota && <p className="mt-1 text-sm text-muted">{nota}</p>}
  </>
)

/** una cosa della vetrina: grigia e con l'occhio sbarrato quando è tolta */
function Casella({ nome, via, quando, onClick, children, muta }: { nome: string; via: boolean; /** le date, se è a tempo */ quando?: string; onClick: () => void; children: React.ReactNode; /** il nome si legge già nel disegno */ muta?: boolean }) {
  return (
    <button aria-pressed={!via} aria-label={`${nome}: ${via ? 'tolto' : 'si vede'}${quando ? `, ${quando.toLowerCase()}` : ''}`} onClick={onClick} className={clsx('relative flex flex-col items-center justify-between gap-2 rounded-xl p-2 text-center transition', via ? 'bg-fondo-950/70 ring-1 ring-suo/60' : 'bg-fondo-950/40 hover:bg-white/5')}>
      <span className={clsx('flex w-full flex-1 items-center justify-center', via && 'opacity-35 grayscale')}>{children}</span>
      {(!muta || via || quando) && <span className="w-full text-balance break-words text-xs leading-tight">{!muta && <b className="block font-semibold">{nome}</b>}{quando ? <span className="text-oro">{quando}</span> : via && <span className="text-suo">Tolto</span>}</span>}
      {via && <span className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-fondo-950 text-suo" aria-hidden><EyeOff size={14} /></span>}
      {!via && quando && <span className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-fondo-950 text-oro" aria-hidden><Clock size={14} /></span>}
    </button>
  )
}
const GRIGLIA = 'mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5'

function Giochi({ tolto, cambia, quando, tempo, fai }: Di & { fai: Fai }) {
  const { giochi, inizio } = useVetrina()
  const scelti = useBar((s) => s.inizio)
  const [no, setNo] = useState(false)
  // la Tombola c'è solo a Natale: non basta a tenere in piedi il menu
  const veri = giochi.filter((g) => g !== 'tombola').length
  const tocca = (g: GameId) => {
    // coi giorni non si sa cosa resta quel giorno: si contano i giochi senza date
    if (tempo) {
      const fissi = GAME_IDS.filter((x) => x !== 'tombola' && x !== g && !tolto('giochi', x) && !quando('giochi', x)).length
      setNo(fissi < GIOCHI_MINIMI)
      if (fissi >= GIOCHI_MINIMI) cambia('giochi', g, GAME_NAMES[g].classic)
      return
    }
    const troppo = !tolto('giochi', g) && g !== 'tombola' && veri <= GIOCHI_MINIMI
    setNo(troppo)
    if (!troppo) cambia('giochi', g, GAME_NAMES[g].classic)
  }
  const evento = liveEvent()
  const feste = [...(isXmas() ? XMAS_CHALLENGES.map((c) => ({ g: c.game, dove: 'Natale' })) : []), ...(evento?.challenges.map((c) => ({ g: c.game as GameId | undefined, dove: evento.name })) ?? [])]
  const ferme = [...new Set(feste.filter((x) => x.g && tolto('giochi', x.g)).map((x) => `${GAME_NAMES[x.g!].classic} (${x.dove})`))]
  const stella = (g: GameId) => {
    sfx('tap')
    const nuovi = inizio.includes(g) ? inizio.filter((x) => x !== g) : [...inizio, g]
    if (nuovi.length) void fai(() => perIniziare(nuovi.join() === PER_COMINCIARE.join() ? null : nuovi))
  }
  return (
    <>
      <Panel>
        <Titolo si={giochi.length} su={GAME_IDS.length} nota="Un gioco tolto sparisce da menu, stanze, serate, tornei e sfide. Chi ci sta già giocando finisce la partita.">Giochi</Titolo>
        {no && <p role="alert" className="mt-2 text-sm text-suo">Almeno {GIOCHI_MINIMI} giochi devono restare.</p>}
        {ferme.length > 0 && <p className="mt-2 text-sm text-oro">Con questi tolti, delle sfide in corso non si possono fare: {ferme.join(', ')}.</p>}
        <div className={GRIGLIA}>
          {GAME_IDS.map((g) => <Casella key={g} nome={GAME_NAMES[g].classic} via={tolto('giochi', g)} quando={quando('giochi', g)} onClick={() => tocca(g)}><img src={coverUrl(g)} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover" /></Casella>)}
        </div>
      </Panel>
      <Panel>
        <h2 className="font-display text-xl">Per cominciare</h2>
        <p className="mb-3 mt-1 text-sm text-muted">I giochi che chi apre il gioco per la prima volta vede davanti, nell’ordine in cui li tocchi.</p>
        <div className="flex flex-wrap gap-2">
          {giochi.filter((g) => g !== 'tombola').map((g) => {
            const i = inizio.indexOf(g)
            return <button key={g} aria-pressed={i >= 0} onClick={() => stella(g)} className={clsx('flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold', i >= 0 ? 'tasto border-transparent' : 'border-white/20')}>{i >= 0 && <span className="flex items-center gap-0.5 font-cifre text-xs"><Star size={12} aria-hidden />{i + 1}</span>}{GAME_NAMES[g].classic}</button>
          })}
        </div>
        {scelti && <Button size="sm" variant="outline" className="mt-3" onClick={() => void fai(() => perIniziare(null))}>Rimetti quelli di partenza</Button>}
      </Panel>
    </>
  )
}

/** come si apre la scheda di ogni gioco per chi non ha ancora scelto (core/partenze.ts) */
function Partenze({ fai }: { fai: Fai }) {
  const { giochi } = useVetrina()
  useBar((s) => s.partenze)
  const metti = (g: GameId, chiave: string, label: string, v: Scelta, base: Scelta, nome: string) => {
    sfx('tap')
    void fai(() => cambiaPartenza(g, chiave, v === base ? null : v, `${GAME_NAMES[g].classic}, ${label.toLowerCase()}: ${nome}`))
  }
  return (
    <>
      <p className="text-sm text-muted">Come si apre ogni gioco la prima volta. Chi ha già giocato ritrova le sue ultime scelte, e ognuno può sempre cambiarle.</p>
      {giochi.flatMap((g) => (PARTENZE[g] ? [{ g, l: PARTENZE[g]! }] : [])).map(({ g, l }) => (
        <Panel key={g}>
          <h2 className="flex items-center gap-3 font-display text-lg"><img src={coverUrl(g)} alt="" loading="lazy" className="h-9 w-13 rounded-md object-cover" />{GAME_NAMES[g].classic}</h2>
          <div className="mt-3 space-y-3">
            {l.map((p) => (
              <div key={p.chiave} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className="text-sm">{p.label}</span>
                <Seg options={p.scelte.map(([v, nome]) => [String(v), nome] as [string, string])} value={String(partenzaDi(g, p) ?? p.base)} onChange={(x) => { const [v, nome] = p.scelte.find(([y]) => String(y) === x)!; metti(g, p.chiave, p.label, v, p.base, nome) }} />
              </div>
            ))}
          </div>
        </Panel>
      ))}
    </>
  )
}

function Mazzi({ fai }: { fai: Fai }) {
  const regole = useBar((s) => s.mazzi)
  return (
    <Panel>
      <h2 className="font-display text-xl">Mazzi</h2>
      <p className="mt-1 text-sm text-muted">Il {MAZZI[0].nome} ce l’hanno sempre tutti. «A mano» vuol dire che li dai tu, da Persone.</p>
      <div className="mt-3 space-y-3">
        {DA_DARE.map((m) => {
          const chi = regole[m.id] ?? 'mano'
          return (
            <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-fondo-950/40 p-3">
              <span className={clsx('flex shrink-0', chi === 'nessuno' && 'opacity-35 grayscale')}>{['D10', 'C8', 'Q-h'].map((f, i) => <span key={f} className="h-16 w-10" style={{ marginLeft: i ? -12 : 0 }}><CartaDalFoglio mazzo={m} faccia={f} /></span>)}</span>
              <b className="min-w-16 flex-1">{m.nome}</b>
              <Seg options={[['mano', 'A mano'], ['tutti', 'A tutti'], ['nessuno', 'Nessuno']]} value={chi} onChange={(c) => { sfx('tap'); void fai(() => mazzoA(m.id, c)) }} />
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

function Cose({ tolto, cambia, quando, kind }: Di & { kind: CosmeticKind }) {
  const dove = kind === 'back' ? 'dorsi' : 'tavoli'
  const lista = COSMETICS.filter((c) => c.kind === kind)
  return (
    <Panel>
      <Titolo si={lista.filter((c) => !tolto(dove, c.id)).length} su={lista.length} nota={`${kind === 'back' ? 'L’insegna' : 'Il panno verde'} resta sempre. Chi sta usando ${kind === 'back' ? 'un dorso tolto' : 'un tavolo tolto'} se lo tiene finché non lo cambia.`}>{kind === 'back' ? 'Dorsi' : 'Tavoli'}</Titolo>
      <div className={GRIGLIA}>
        {lista.map((c) => <Casella key={c.id} nome={c.name} via={tolto(dove, c.id)} quando={quando(dove, c.id)} onClick={() => cambia(dove, c.id, c.name)}>{kind === 'back' ? <CardView faceUp={false} back={c.id as CardBack} width={48} /> : <span data-table-preview={c.id} className="table-swatch panno felt block h-14 w-full rounded-lg" />}</Casella>)}
      </div>
    </Panel>
  )
}

function Insiemi({ tolto, cambia, quando }: Di) {
  /** un set con un pezzo tolto non si vede comunque */
  const monco = (s: (typeof SET)[number]) => tolto('dorsi', s.dorso) || (!!s.tavolo && tolto('tavoli', s.tavolo))
  return (
    <Panel>
      <Titolo si={SET.filter((s) => !tolto('set', s.id) && !monco(s)).length} su={SET.length} nota="Se togli il dorso o il tavolo di un set, sparisce anche il set.">Set</Titolo>
      <div className={GRIGLIA}>
        {SET.map((s) => <Casella key={s.id} nome={s.nome} via={tolto('set', s.id) || monco(s)} quando={quando('set', s.id)} onClick={() => !monco(s) && cambia('set', s.id, s.nome)}><span data-table-preview={s.tavolo ?? undefined} className="table-swatch panno felt flex h-20 w-full items-center justify-center rounded-lg"><CardView faceUp={false} back={s.dorso as CardBack} width={34} /></span></Casella>)}
      </div>
    </Panel>
  )
}

function Personaggi({ tolto, cambia, quando }: Di) {
  const facce = Array.from({ length: AVATAR }, (_, i) => avatarId(i))
  const accessori = [...PREMI_ANNO, ...THEMED_EVENTS].map((x) => x.accessory)
  const vive = facce.filter((a) => !tolto('personaggi', a)).length
  return (
    <>
      <Panel>
        <Titolo si={vive} su={facce.length} nota="Chi ha già un personaggio tolto se lo tiene finché non lo cambia.">Personaggi</Titolo>
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {facce.map((a, i) => <Casella key={a} muta nome={`Personaggio ${i + 1}`} via={tolto('personaggi', a)} quando={quando('personaggi', a)} onClick={() => (vive > 1 || tolto('personaggi', a)) && cambia('personaggi', a, `Personaggio ${i + 1}`)}><Avatar name="" avatar={a} size={56} /></Casella>)}
        </div>
      </Panel>
      <Panel>
        <Titolo si={accessori.filter((a) => !tolto('accessori', a.id)).length} su={accessori.length} nota="Quelli degli eventi si vincono lo stesso, ma nell’Armadio non compaiono finché non li rimetti.">Accessori</Titolo>
        <div className={GRIGLIA}>
          {accessori.map((a) => <Casella key={a.id} nome={a.name} via={tolto('accessori', a.id)} quando={quando('accessori', a.id)} onClick={() => cambia('accessori', a.id, a.name)}><span className="pt-3"><Avatar name="" avatar={`a1~~${a.id}`} size={52} /></span></Casella>)}
        </div>
      </Panel>
    </>
  )
}

function Reazioni({ tolto, cambia, quando }: Di) {
  const adesivi = [...REACTIONS, ...REAZIONI_NATALE], frasi = PHRASES.map((f) => `t:${f}`)
  const si = [...adesivi, ...frasi].filter((r) => !tolto('reazioni', r)).length
  const tocca = (r: string) => (si > 1 || tolto('reazioni', r)) && cambia('reazioni', r, r.slice(2))
  return (
    <Panel>
      <Titolo si={si} su={adesivi.length + frasi.length} nota="Una reazione tolta non si può più mandare. Quelle di Natale le ha solo chi ha aperto il regalo.">Reazioni e frasi</Titolo>
      <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
        {adesivi.map((r) => <Casella key={r} muta nome={r.slice(2)} via={tolto('reazioni', r)} quando={quando('reazioni', r)} onClick={() => tocca(r)}><ReactionIcon r={r} size={52} /></Casella>)}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {frasi.map((r) => <Casella key={r} muta nome={r.slice(2)} via={tolto('reazioni', r)} quando={quando('reazioni', r)} onClick={() => tocca(r)}><span className="py-1 text-sm font-semibold leading-tight">{r.slice(2)}</span></Casella>)}
      </div>
    </Panel>
  )
}

function Funzioni({ tolto, cambia, quando, fai }: Di & { fai: Fai }) {
  const giorni = useBar((s) => s.nickOgni) ?? NICK_OGNI
  return (
    <>
      <Panel className="space-y-4">
        <h2 className="font-display text-xl">Funzioni</h2>
        {(Object.entries(FUNZIONI) as [Funzione, readonly [string, string]][]).map(([id, [nome, testo]]) => (
          <Toggle key={id} nome={nome} label={<span className="leading-tight">{nome}<span className="block text-xs text-muted">{testo}</span>{quando('funzioni', id) && <span className="block text-xs text-oro">{quando('funzioni', id)}</span>}</span>} checked={!tolto('funzioni', id)} onChange={() => cambia('funzioni', id, nome)} />
        ))}
      </Panel>
      <Panel>
        <h2 className="font-display text-xl">Cambio nick</h2>
        <p className="mb-3 mt-1 text-sm text-muted">Ogni quanto uno può cambiare il suo. Per fare un’eccezione: Persone, il giocatore, Nick.</p>
        <Seg pieno options={[[7, 'Settimana'], [30, 'Mese'], [90, '3 mesi'], [0, 'Sempre']]} value={giorni} onChange={(n) => { sfx('tap'); void fai(() => nickOgniGiorni(n)) }} />
      </Panel>
    </>
  )
}
