import { ENGINES } from '../play/useMatch'
import type { BlackjackState } from '../games/blackjack/engine'
import { isBlackjack, rankOf as bjRango, suitOf as bjSeme, totalOf } from '../games/blackjack/engine'
import type { BugieState, Kind } from '../games/bugie/engine'
import type { DadiState } from '../games/dadi/engine'
import type { DamaState } from '../games/dama/engine'
import type { Forza4State } from '../games/forza4/engine'
import type { MemoryState } from '../games/memory/engine'
import type { NavaleState } from '../games/navale/engine'
import { fmt, type SetteMezzoState } from '../games/settemezzo/engine'
import { thirdsOf } from '../games/tressette/engine'
import { PRIZE_NAME, type TombolaState } from '../games/tombola/engine'
import type { CardId } from './cards'
import { teamOfIn } from './engine'
import { MOMENTS, momentsOf } from './moments'
import { colpoDi } from './moviola'
import type { Replay } from './replays'

/**
 * Condividi il momento: che cosa mettere nella foto di una partita. È la mano migliore di chi la condivide,
 * ritrovata rigiocando le mosse salvate; nei giochi senza carte è il tavolo com'era.
 */
export type Disegno =
  | { t: 'forza4'; board: number[]; fila: number[] }
  | { t: 'dama'; board: number[]; via: number[]; gira: boolean }
  | { t: 'navale'; navi: number[][]; colpi: { cell: number; hit: boolean }[] }
  | { t: 'dadi'; dadi: number[]; vale: number; jolly: boolean }
  | { t: 'tombola'; cartella: number[]; usciti: number[] }

export interface Scena {
  titolo: string
  testo: string
  /** facce da stendere sul tavolo, come nei fogli delle carte: l'ultima è la più importante */
  carte?: string[]
  /** le carte dell'altro (il banco), più piccole */
  altre?: { nome: string; carte: string[] }
  disegno?: Disegno
}

const FIGURE: Record<Exclude<Kind, 'J'>, string> = { F: 'J', C: 'Q', R: 'K' }
const DICHIARATE: Record<Exclude<Kind, 'J'>, string> = { F: 'Fanti', C: 'Donne', R: 'Re' }
const bj = (c: string) => `${bjRango(c)}-${bjSeme(c)}`
const punti = (n: number) => (n === 1 ? '1 punto' : `${n} punti`)

export function scenaDi(r: Replay): Scena | null {
  const io = r.mySeat, n = r.seats.length
  const nome = (i: number) => (i === io ? 'io' : r.seats[i]?.name ?? '')
  const vinta = r.winners.includes(teamOfIn(r.game, io, n))
  let best: (Scena & { peso: number }) | null = null
  const prova = (peso: number, x: Scena) => {
    if (!best || peso > best.peso) best = { ...x, peso }
  }
  // i colpi della moviola, se sono miei, hanno già il titolo giusto
  const c = colpoDi(r)
  if (c?.chi === io) prova(1000, { titolo: c.titolo, testo: c.contro === null ? `con ${c.sotto.length + 1} carte` : `ai danni di ${nome(c.contro)}`, carte: [...c.sotto.slice(-5), c.carta] })

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const engine = ENGINES[r.game] as any
    let s = engine.create(r.seed, n, r.opts)
    let fila: CardId[] = []
    for (const testo of r.moves) {
      const mossa = JSON.parse(testo), chi = engine.current(s) as number
      const d = engine.apply(s, mossa)
      switch (r.game) {
        case 'briscola':
        case 'chiamata':
        case 'tressette':
          if (d.lastTrick && d.lastTrick !== s.lastTrick && d.lastTrick.winner === io) {
            const presa = d.lastTrick.cards as { player: number; card: CardId }[]
            const mia = presa.find((x) => x.player === io)!.card, altre = presa.filter((x) => x.player !== io).map((x) => x.card)
            const v = r.game === 'tressette' ? Math.floor(thirdsOf(presa.map((x) => x.card)) / 3) : (d.lastTrick.points as number)
            prova(v, { titolo: v > 1 ? `Presa da ${punti(v)}` : 'La mano è mia', testo: 'la mia presa migliore', carte: [...altre, mia] })
          }
          break
        case 'scopa':
          if (chi === io && mossa.take?.length) prova(mossa.take.length, { titolo: `${mossa.take.length + 1} carte prese`, testo: 'la mia presa migliore', carte: [...mossa.take, mossa.card] })
          break
        case 'rubamazzo':
          if (chi === io && d.last?.got?.length) prova(d.last.got.length + d.last.stolen * 2, { titolo: d.last.stolen ? 'Mazzetto rubato' : 'Buona presa', testo: `${d.last.got.length + 1} carte nel mazzetto`, carte: [...(d.last.got as CardId[]).slice(-5), d.last.card] })
          break
        case 'settemezzo': {
          const h = (d as SetteMezzoState).lastHand
          if (h && h !== s.lastHand && !h.bust[io]) prova(h.delta[io] + (h.reale[io] ? 500 : h.totals[io] === 7.5 ? 50 : 0), { titolo: h.reale[io] ? 'Sette e mezzo reale' : h.totals[io] === 7.5 ? 'Sette e mezzo!' : `${fmt(h.totals[io])} in mano`, testo: h.delta[io] > 0 ? `${h.delta[io]} fiches vinte` : 'la mia mano migliore', carte: h.cards[io] })
          break
        }
        case 'blackjack': {
          const h = (d as BlackjackState).lastHand
          if (h && h !== s.lastHand)
            h.hands[io].forEach((x, k) => {
              const o = h.outcomes[io][k], t = totalOf(x.cards).total
              if (o === 'win' || o === 'blackjack' || o === 'push') prova((isBlackjack(x) ? 500 : 0) + (o === 'push' ? 0 : x.bet + t), { titolo: isBlackjack(x) ? 'Blackjack!' : t === 21 ? 'Ventuno!' : o === 'push' ? 'Pari col banco' : h.dealerTotal > 21 ? 'Il banco ha sballato' : `${t} contro ${h.dealerTotal}`, testo: o === 'push' ? 'puntata salva' : `${o === 'blackjack' ? Math.floor(x.bet * 1.5) : x.bet} fiches vinte`, carte: x.cards.map(bj), altre: { nome: 'Il banco', carte: h.dealer.map(bj) } })
            })
          break
        }
        case 'bugie': {
          const l = (d as BugieState).last
          if (l && l !== s.last && l.loser !== io && (l.by === io || l.caller === io)) {
            const kinds = (s as BugieState).kinds
            const carte = l.cards.map((x) => (kinds[x] === 'J' ? 'jolly' : `${FIGURE[kinds[x] as Exclude<Kind, 'J'>]}-${'hdcs'[x % 4]}`))
            prova(l.caller === io ? 20 + l.cards.length : l.cards.length, l.caller === io ? { titolo: 'Bugiardo!', testo: `${nome(l.by)} diceva ${DICHIARATE[l.table as Exclude<Kind, 'J'>]}`, carte } : { titolo: 'Era tutto vero', testo: `${nome(l.caller)} non ci credeva`, carte })
          }
          break
        }
        case 'dadi': {
          const l = (d as DadiState).last
          if (l && l !== s.last && l.loser !== io && (l.caller === io || l.bid.by === io)) {
            const jolly = !l.noJoker
            prova(l.caller === io ? 30 + l.bid.q - l.count : l.count, { titolo: l.caller === io ? 'Bugiardo!' : 'Avevo ragione io', testo: `${l.bid.q} dadi col ${l.bid.v}? Erano ${l.count}`, disegno: { t: 'dadi', dadi: l.dice.flat().sort((a, b) => Number(b === l.bid.v || (jolly && b === 1)) - Number(a === l.bid.v || (jolly && a === 1))), vale: l.bid.v, jolly } })
          }
          break
        }
        case 'memory': {
          const l = (d as MemoryState).last
          if (l && l !== s.last) {
            if (l.by !== io || !l.match) fila = []
            else {
              fila = [...fila, d.cards[l.a], d.cards[l.b]]
              const q = fila.length / 2
              prova(q, { titolo: q > 1 ? `${q} coppie di fila` : 'Coppia!', testo: 'memoria di ferro', carte: [...new Set(fila)].slice(-6) })
            }
          }
          break
        }
        case 'dama':
          if (chi === io && mossa.captures?.length) prova(mossa.captures.length, { titolo: mossa.captures.length > 1 ? `${mossa.captures.length} pedine in un colpo` : 'Pedina mangiata', testo: 'un attimo prima della presa', disegno: { t: 'dama', board: s.board, via: mossa.path, gira: io === 1 } })
          break
      }
      s = d
    }
    if (r.game === 'forza4') {
      const f = s as Forza4State
      prova(1, { titolo: vinta ? 'Quattro in fila!' : f.line ? 'Ci sono cascato' : 'Pari e patta', testo: vinta ? `in ${Math.ceil(f.moveCount / 2)} mosse` : `dopo ${f.moveCount} gettoni`, disegno: { t: 'forza4', board: f.board, fila: f.line ?? [] } })
    } else if (r.game === 'dama') {
      const f = s as DamaState
      prova(0, { titolo: 'Come è finita', testo: `dopo ${f.moveCount} mosse`, disegno: { t: 'dama', board: f.board, via: [], gira: io === 1 } })
    } else if (r.game === 'navale') {
      const f = s as NavaleState, colpi = f.shots[io], dentro = colpi.filter((x) => x.hit).length
      if (f.ships[1 - io]) prova(1, { titolo: vinta ? 'Flotta affondata!' : `${dentro} colpi a segno`, testo: `${dentro} centri su ${colpi.length} colpi`, disegno: { t: 'navale', navi: f.ships[1 - io]!, colpi } })
    } else if (r.game === 'tombola') {
      const f = s as TombolaState
      const premi = f.won.filter((w) => w.winners.some(([p]) => p === io))
      const segnati = (x: number[]) => x.filter((v) => v && f.drawn.includes(v)).length
      const mia = [...f.cards[io]].sort((a, b) => segnati(b) - segnati(a))[0]
      const top = premi.at(-1)
      const k = top?.winners.find(([p]) => p === io)?.[1]
      if (mia) prova(1, { titolo: top ? `${PRIZE_NAME[top.prize]}!` : `${segnati(mia)} numeri su 15`, testo: premi.length > 1 ? `${premi.length} premi vinti` : top ? 'premio vinto' : 'ci è mancato poco', disegno: { t: 'tombola', cartella: k === undefined ? mia : f.cards[io][k], usciti: f.drawn } })
    }
  } catch {
    // partita di regole vecchie: resta quello che si è trovato fin lì
  }
  return best
}

/** una riga su com'è andata: "Vinta 72 a 48 contro Zio Lag" */
export function esitoDi(r: Replay): string {
  const n = r.seats.length, mia = teamOfIn(r.game, r.mySeat, n)
  const contro = r.seats.filter((_, i) => teamOfIn(r.game, i, n) !== mia).map((x) => x.name)
  const chi = contro.length > 2 ? `altri ${contro.length}` : contro.length ? contro.length > 1 ? `${contro.slice(0, -1).join(', ')} e ${contro.at(-1)}` : contro[0] : 'il banco'
  const conti = r.scores.length === 2 && !['forza4', 'navale', 'dama', 'dadi', 'bugie'].includes(r.game) ? ` ${r.scores[mia]} a ${r.scores[1 - mia]}` : ''
  return `${!r.winners.length ? 'Pari' : r.winners.includes(mia) ? 'Vinta' : 'Persa'}${conti} ${contro.length > 2 ? 'al tavolo con' : 'contro'} ${chi}`
}

/** un merito in più da scrivere sotto: rimonta, vittoria lampo, dominio */
export function meritoDi(r: Replay): string | null {
  try {
    const m = momentsOf({ engine: ENGINES[r.game], game: r.game, seed: r.seed, seats: r.seats.length, opts: r.opts, moves: r.moves.map((x) => JSON.parse(x)), result: { winners: r.winners, teamScores: r.scores } }).find((x) => x.s.includes(r.mySeat) && ['rimonta', 'lampo', 'dominio'].includes(x.k))
    return m ? `${MOMENTS[m.k].title}: ${MOMENTS[m.k].text(m.v)}` : null
  } catch {
    return null
  }
}
