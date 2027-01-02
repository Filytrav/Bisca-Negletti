import clsx from 'clsx'
import { Shuffle } from 'lucide-react'
import { useState } from 'react'
import { coverUrl } from '../core/art'
import { GAME_NAMES } from '../core/brand'
import { GAME_IDS, type GameId } from '../core/engine'
import { useVetrina } from '../core/vetrina'
import { baseOpts, comeUltima, OPTION_FIELDS, regoleStanza } from '../core/gameOptions'
import { PLAYERS } from '../core/playlist'
import { tombolaOpen } from '../core/themed'
import { scegliGioco, setReady, setTempo, type Room } from '../online/rooms'
import { inCalma, TEMPI_CALMA } from '../online/calma'
import { TEMPI, tempoVale } from '../online/tempo'
import { Seg } from '../ui/Controlli'
import { Panel } from '../ui/Screen'

/** online Intesa va anche in 2 o 3, tutti insieme; il Blackjack da soli si fa fuori dalla stanza */
export const postiPossibili = (g: GameId) => (g === 'intesa' ? [2, 3, 4, 5, 6] : PLAYERS[g].filter((n) => n > 1))
/** posti con cui parte un gioco: il minimo che fa sedere chi c'è già (null = siete in troppi) */
export const postiIniziali = (g: GameId, gente: number) => postiPossibili(g).find((n) => n >= gente) ?? null

/** posti per rifare il gioco di prima: quelli di prima, se bastano per chi c'è adesso (0 = siete in troppi) */
export const postiUltimo = (u: { game: GameId; n: number }, gente: number) => (u.n >= gente ? u.n : (postiIniziali(u.game, gente) ?? 0))

const VOGLIO = 'voglio:'
/** cosa vorrebbe giocare ognuno: chi non ospita propone, chi ospita decide */
export const proposte = (room: Pick<Room, 'rematchVotes' | 'seats'>) =>
  room.seats.flatMap((s): { uid: string; name: string; game: GameId }[] => {
    const v = s?.kind === 'human' && s.uid ? (room.rematchVotes?.[s.uid] as unknown) : null
    return typeof v === 'string' && v.startsWith(VOGLIO) && GAME_IDS.includes(v.slice(VOGLIO.length) as GameId) ? [{ uid: s!.uid!, name: s!.name, game: v.slice(VOGLIO.length) as GameId }] : []
  })

/** In sala d'attesa: che gioco si fa, con che regole e quanto tempo c'è per ogni mossa. Decide chi ospita, gli altri propongono. */
export function StanzaGioco({ room, uid, isHost }: { room: Room; uid: string; isHost: boolean }) {
  const [aperta, setAperta] = useState(false)
  const gente = room.seats.filter((s) => s?.kind === 'human').length
  const idee = proposte(room)
  const mia = idee.find((x) => x.uid === uid)?.game
  const scelta = room.daScegliere || aperta
  const { giochi: aperti, acceso } = useVetrina()
  const giochi = aperti.filter((g) => g !== 'tombola' || tombolaOpen())
  const tocca = (g: GameId) => {
    if (!isHost) return void setReady(room.code, VOGLIO + g).catch(console.error)
    setAperta(false)
    if (g === room.game && !room.daScegliere) return
    const di = room.daScegliere && room.ultimo?.game === g ? room.ultimo : null
    const mie = regoleStanza(g)
    scegliGioco(room, g, di ? postiUltimo(di, gente) : mie.n && mie.n >= gente && postiPossibili(g).includes(mie.n) ? mie.n : (postiIniziali(g, gente) ?? 2), di?.opts ?? mie.opts).catch(console.error)
  }
  const campi = OPTION_FIELDS[room.game].filter((f) => (f.key !== 'poteri' || (room.n === 2 && (acceso('poteri') || !!room.opts?.poteri))) && (f.key !== 'segnali' || room.n === 4))
  const numeri = postiPossibili(room.game).filter((n) => n >= gente)
  const conTempo = tempoVale(room.game, room.opts)
  return (
    <Panel className="mt-5">
      <div className="flex items-center gap-3">
        {(!room.daScegliere || room.ultimo) && <img src={coverUrl(room.daScegliere ? room.ultimo!.game : room.game)} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />}
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-tight">{room.daScegliere ? (room.ultimo ? `Di nuovo ${GAME_NAMES[room.ultimo.game].classic}?` : 'A cosa giocate?') : `${room.opts?.poteri ? '⚡ ' : ''}${GAME_NAMES[room.game].classic}`}</h2>
          <p className="text-xs text-muted">
            {room.daScegliere ? (isHost ? (room.ultimo ? 'Il gioco di prima è già pronto: parti col tasto in basso, o toccane un altro.' : 'Scegli tu, gli altri possono proporre.') : 'Sceglie chi ospita. Tocca un gioco per proporlo.') : !isHost && inCalma(room) ? `Con calma: ${TEMPI_CALMA.find(([s]) => s === room.tempo)?.[1] ?? 'più giorni'} per ogni mossa. Puoi uscire, il posto resta tuo.` : !isHost && conTempo && room.tempo ? `Tempo per mossa: ${TEMPI.find(([s]) => s === room.tempo)?.[1] ?? `${room.tempo} s`}` : GAME_NAMES[room.game].tagline}
          </p>
        </div>
        {!room.daScegliere && (
          <button onClick={() => setAperta(!aperta)} aria-expanded={aperta} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg voce-pausa px-3 font-display text-sm tracking-wide">
            <Shuffle size={15} /> {isHost ? 'Cambia gioco' : 'Proponi'}
          </button>
        )}
      </div>

      {scelta && (
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {giochi.map((g) => {
            const troppi = postiIniziali(g, gente) === null
            const chi = idee.filter((x) => x.game === g).map((x) => (x.uid === uid ? 'tu' : x.name))
            const on = isHost ? g === (room.daScegliere ? room.ultimo?.game : room.game) : g === mia
            return (
              <button key={g} disabled={troppi} aria-pressed={on} onClick={() => tocca(g)} className={clsx('flex flex-col items-center gap-1 rounded-2xl border p-1.5 transition', on ? 'border-oro bg-oro/15' : 'border-white/10 bg-fondo-950/40', troppi && 'opacity-45')}>
                <img src={coverUrl(g)} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover" />
                <span className="text-center text-xs font-semibold leading-tight">{GAME_NAMES[g].classic}</span>
                {troppi ? <span className="text-[11px] leading-tight text-muted">al massimo in {Math.max(...PLAYERS[g])}</span> : chi.length > 0 && <span className="w-full break-words text-center text-[11px] leading-tight text-oro">Lo vuole {chi.join(', ')}</span>}
              </button>
            )
          })}
        </div>
      )}
      {isHost && !scelta && idee.length > 0 && <p className="mt-2 text-sm text-oro">{idee.map((x) => `${x.name} propone ${GAME_NAMES[x.game].classic}`).join(' · ')}</p>}

      {isHost && !scelta && (
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-4">
          {numeri.length > 1 && (
            <Riga label="Giocatori">
              <Seg options={numeri.map((n): [number, string] => [n, String(n)])} value={room.n} onChange={(n) => scegliGioco(room, room.game, n, senzaPoteri(room, n)).catch(console.error)} />
            </Riga>
          )}
          {campi.map((f) => (
            <Riga key={f.key} label={f.label}>
              <Seg options={f.choices} value={valore(room.opts?.[f.key], f.choices[0][0])} onChange={(v) => scegliGioco(room, room.game, room.n, { ...room.opts, [f.key]: f.key === 'poteri' ? !!v : v }).catch(console.error)} />
            </Riga>
          ))}
          {comeUltima(room.game, room.opts) && (
            <p className="w-full text-sm text-muted">
              Le regole sono quelle dell’ultima volta. <button onClick={() => scegliGioco(room, room.game, room.n, { ...baseOpts(room.game), ...(room.opts?.poteri ? { poteri: true } : {}) }).catch(console.error)} className="min-h-11 text-oro underline underline-offset-2">Torna a quelle normali</button>
            </p>
          )}
          {conTempo && (
            <TempoPerMossa room={room} isHost />
          )}
        </div>
      )}
    </Panel>
  )
}

/** i poteri vanno solo in due */
const senzaPoteri = (room: Room, n: number) => {
  const { poteri, ...opts } = room.opts ?? {}
  return n === 2 && poteri ? { ...opts, poteri } : opts
}
const valore = (v: unknown, base: string | number) => (typeof v === 'boolean' ? Number(v) : ((v as string | number | undefined) ?? base))

/** quanto tempo c'è per ogni mossa: lo sceglie chi ospita, gli altri lo leggono. Vale anche per tutti i giochi di tornei e serate */
export function TempoPerMossa({ room, isHost }: { room: Room; isHost: boolean }) {
  // a giorni solo le partite singole: in un torneo o in una serata ci si vede tutti insieme
  const scelte: [number, string][] = room.tour || room.playlist ? TEMPI : [...TEMPI, ...TEMPI_CALMA]
  return (
    <Riga label="Tempo per mossa">
      {isHost ? <Seg options={scelte} value={room.tempo ?? 0} onChange={(t) => setTempo(room.code, t).catch(console.error)} /> : <p className="font-semibold">{scelte.find(([s]) => s === (room.tempo ?? 0))?.[1] ?? `${room.tempo} s`}</p>}
      <p className="mt-1.5 max-w-xs text-xs text-muted">{inCalma(room) ? 'Con calma: ognuno apre, gioca e chiude quando vuole. Nel menu trovi quando tocca a te. Non arrivano notifiche.' : room.tempo ? 'Se il tempo finisce, quella mossa la fa un bot.' : 'Nessun limite: se uno si addormenta, si aspetta.'}</p>
    </Riga>
  )
}
function Riga({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-cifre text-[11px] uppercase tracking-widest text-muted">{label}</p>
      {children}
    </div>
  )
}
