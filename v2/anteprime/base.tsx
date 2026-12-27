import type { Seat } from '../src/play/useMatch'
import { Tavolo } from '../src/tre/bisca'
import { Tutte as Carte, manoDi, type CartaSpec } from '../src/tre/carte'
import { Personaggio, type Prova } from '../src/tre/giocatori'
import { useAlto } from '../src/tre/momenti/regia'
import type { V3 } from '../src/tre/scena'

export { liscia, tra, useAlto, usePassi, useTempo } from '../src/tre/momenti/regia'

export const ZIO: Seat = { name: 'Zio Lag', kind: 'bot', level: 'facile', avatar: 'bot-facile' }
export const PING: Seat = { name: 'Nonna Ping', kind: 'bot', level: 'medio', avatar: 'bot-medio' }
export const DON: Seat = { name: 'Don Fiches', kind: 'bot', avatar: 'don-fiches' }

type Umore = 'felice' | 'triste' | 'fiero'
export const misure = (alto: boolean): [number, number] => (alto ? [6.6, 9.4] : [12.4, 7.4])

/** il tavolo con chi ci sta seduto di fronte */
export function Sala({ chi = [ZIO], umori = [], prove = [], guarda = [], mano = 0, via, s = 1.35 }: { chi?: Seat[]; umori?: (Umore | undefined)[]; prove?: (Prova | null)[]; guarda?: number[]; mano?: number; /** nessuno in scena (primi piani sul tavolo) */ via?: boolean; s?: number }) {
  const alto = useAlto()
  const [w, d] = misure(alto)
  const k = chi.length > 1 ? 0.88 : 1
  const posti = chi.map((seat, i) => ({ seat, at: [(i - (chi.length - 1) / 2) * (alto ? 3.1 : 5.8), -0.42, -d / 2 - 0.95] as V3 }))
  return (
    <>
      <Tavolo w={w} d={d} />
      {!via && posti.map((p, i) => <Personaggio key={i} seat={p.seat} posto={i + 1} at={p.at} yaw={0} s={s * k} umore={umori[i]} prova={prove[i]} guarda={guarda[i] ?? 0} />)}
      {!via && mano > 0 && <Carte carte={posti.flatMap((p, j) => Array.from({ length: mano }, (_, i): CartaSpec => ({ id: `m${j}-${i}`, su: false, ...manoDi({ at: p.at, yaw: 0, s: s * k, p: j + 1 }, i, mano) })))} />}
    </>
  )
}
/** dove stanno gli occhi di chi siede di fronte */
export const occhi = (x: number, alto: boolean): V3 => [x, 2.35, (alto ? -4.7 : -3.7) - 0.95]
