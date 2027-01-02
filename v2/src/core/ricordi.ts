import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { ENGINES } from '../play/useMatch'
import type { CardId } from './cards'
import { teamOfIn, type GameId } from './engine'
import { MOMENTS, momentsOf } from './moments'
import { colpoDi } from './moviola'
import type { Replay } from './replays'

/** Una foto del muro dei ricordi: un colpo mio, con la data e chi c'era. Resta su questo telefono. */
export interface Ricordo {
  /** quello della partita salvata: finché c'è si può rivedere */
  id: string
  g: GameId
  titolo: string
  testo: string
  t: number
  peso: number
  /** le carte del colpo: l'ultima è la mia */
  carte?: CardId[]
  /** chi c'era */
  con: string[]
}
/** sotto non si scatta la foto */
const DA_FOTO = 42
const QUANTE = 30

/** il mio colpo più bello di una partita, per i conti del mese */
export function colpoMio(r: Replay) {
  try {
    const [m] = momentsOf({ engine: ENGINES[r.game], game: r.game, seed: r.seed, seats: r.seats.length, opts: r.opts, moves: r.moves.map((x) => JSON.parse(x)), result: { winners: r.winners, teamScores: r.scores } }).filter((x) => x.s.includes(r.mySeat))
    return m ? { k: m.k, v: m.v } : null
  } catch {
    return null
  }
}

/** la foto di una partita, se c'è stato un colpo mio da ricordare */
export function fotoDi(r: Replay): Ricordo | null {
  if (r.seats.filter((x) => !x.bot).length > 1 && !r.online) return null
  const io = r.mySeat, n = r.seats.length, squadra = teamOfIn(r.game, io, n)
  const base = { id: r.id, g: r.game, t: r.at, con: r.seats.filter((_, i) => i !== io).map((x) => x.name) }
  const foto: Ricordo[] = []
  const c = colpoDi(r)
  if (c && c.chi === io) foto.push({ ...base, titolo: c.titolo, testo: c.contro === null ? `con ${c.sotto.length + 1} carte` : `ai danni di ${r.seats[c.contro].name}`, peso: c.peso, carte: [...c.sotto.slice(-3), c.carta] })
  try {
    const [m] = momentsOf({ engine: ENGINES[r.game], game: r.game, seed: r.seed, seats: n, opts: r.opts, moves: r.moves.map((x) => JSON.parse(x)), result: { winners: r.winners, teamScores: r.scores } }).filter((x) => x.s.includes(io))
    if (m) foto.push({ ...base, titolo: MOMENTS[m.k].title, testo: MOMENTS[m.k].text(m.v), peso: MOMENTS[m.k].weight(m.v) })
  } catch { /* partita di regole vecchie: niente foto */ }
  const best = foto.sort((a, b) => b.peso - a.peso)[0]
  // le foto più belle sono quelle delle partite vinte
  return best && best.peso + (r.winners.includes(squadra) ? 8 : 0) >= DA_FOTO ? best : null
}

/** quali foto appendere: prima la più bella di ogni gioco, poi le altre; in ordine di data */
export function daAppendere(l: Ricordo[], n: number) {
  const belle = [...l].sort((a, b) => b.peso - a.peso)
  const prime = belle.filter((x, i) => belle.findIndex((y) => y.g === x.g) === i)
  return [...prime, ...belle.filter((x) => !prime.includes(x))].slice(0, n).sort((a, b) => b.t - a.t)
}

interface Ricordi {
  l: Ricordo[]
  /** partite già guardate, per non riproporre una foto staccata */
  viste: string[]
  scatta: (r: Replay[]) => void
  stacca: (id: string) => void
  /** una foto scelta da tutti (il colpo della serata): se c'è già, quella nuova la sostituisce */
  appendi: (r: Ricordo) => void
}
export const useRicordi = create<Ricordi>()(
  persist(
    (set, get) => ({
      l: [],
      viste: [],
      scatta: (r) => {
        const nuove = r.filter((x) => !get().viste.includes(x.id))
        if (!nuove.length) return
        const foto = nuove.flatMap((x) => fotoDi(x) ?? [])
        set((s) => ({ l: daAppendere([...s.l, ...foto], QUANTE), viste: [...nuove.map((x) => x.id), ...s.viste].slice(0, 60) }))
      },
      appendi: (r) => set((s) => ({ l: daAppendere([...s.l.filter((x) => x.id !== r.id), r], QUANTE) })),
      stacca: (id) => set((s) => ({ l: s.l.filter((x) => x.id !== id) })),
    }),
    { name: 'bisca-negletti:ricordi', version: 1 },
  ),
)
