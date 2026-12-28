import { cardName, rankOf, SUIT_NAMES, suitOf, type CardId, type Rank, RANK_NAMES } from '../core/cards'
import type { GameId } from '../core/engine'
import { POINTS, trickWinner, type BriscolaMove, type BriscolaState } from '../games/briscola/engine'
import type { ScopaMove, ScopaState } from '../games/scopa/engine'
import { T_THIRDS, tressetteTrickWinner, type TressetteState } from '../games/tressette/engine'
import { MATTA, scoreOf, type SetteMezzoState, type SMove } from '../games/settemezzo/engine'
import { cardPoints, totalOf, type BJMove, type BlackjackState } from '../games/blackjack/engine'
import { dama, type DamaAnyMove, type DamaMove, type DamaState } from '../games/dama/engine'
import { forza4, type Forza4Move, type Forza4State } from '../games/forza4/engine'
import { totalDice, type DadiMove, type DadiState } from '../games/dadi/engine'
import { isTruthful, KIND_PLURAL, type BugieMove, type BugieState } from '../games/bugie/engine'
import { optionsFor, type RubaMove, type RubaState } from '../games/rubamazzo/engine'
import type { ChiamataMove, ChiamataState } from '../games/chiamata/engine'
import type { NavaleMove, NavaleState } from '../games/navale/engine'
import type { MemoryState } from '../games/memory/engine'
import type { TMove, TombolaState } from '../games/tombola/engine'

/**
 * Le lezioni della partita guidata. Ogni voce esce una volta sola, quando tocca a chi impara e succede quello di cui parla:
 * la prima dell'elenco che vale e non si è ancora vista. Frasi corte: sul telefono stanno in alto, sopra al tavolo.
 */
export type Lezione = [id: string, testo: string]
/** voci in ordine; false/undefined = adesso non c'entra */
type Voci = (Lezione | false | undefined | null)[]

const chi = (nomi: string[], p: number) => nomi[p] ?? 'L’altro'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const LEZIONI: Partial<Record<GameId, (s: any, io: number, nomi: string[]) => Voci>> = {
  briscola: (s: BriscolaState, io, nomi) => {
    const t = SUIT_NAMES[s.trump], c = s.table[0]?.card, mia = s.lastTrick?.winner === io
    return [
      s.tricksPlayed === 0 && !c && ['via', `Vince chi supera 60 punti. La carta girata dice la briscola: ${t}, che batte tutti gli altri semi. Tocca una carta per giocarla.`],
      !!c && ['rispondi', `${chi(nomi, s.table[0].player)} ha messo ${cardName(c)}. Prendi con una carta più alta dello stesso seme o con ${t}. Se non conviene, butta una carta che vale zero.`],
      !!s.lastTrick && ['presa', mia ? 'Presa tua. Chi prende pesca per primo e gioca per primo.' : `Presa di ${chi(nomi, s.lastTrick.winner)}. Chi prende pesca per primo e gioca per primo.`],
      !c && s.tricksPlayed > 0 && ['punti', 'Tocca a te aprire. Valgono: Asso 11, Tre 10, Re 4, Cavallo 3, Fante 2. Apri con una carta da zero e tieni Assi e Tre per prendere.'],
      !!c && ['carico', rankOf(c) === 1 || rankOf(c) === 3 ? `Questo è un carico: vale tanto. Se hai una briscola di ${t}, è il momento di usarla.` : 'Si può sempre giocare quello che si vuole: qui non c’è obbligo di rispondere al seme.'],
      !s.deck.length && ['fine', 'Il mazzo è finito: sono le ultime carte. Pensa a quali briscole sono già uscite.'],
    ]
  },
  scopa: (s: ScopaState, io) => {
    const somma = s.table.reduce((a, c) => a + rankOf(c), 0)
    const scopa = s.hands[io].some((c) => s.table.length > 0 && (s.table.length === 1 ? rankOf(s.table[0]) === rankOf(c) : !s.table.some((x) => rankOf(x) === rankOf(c)) && somma === rankOf(c)))
    return [
      s.round === 0 && !s.lastMove && ['via', 'Prendi dal tavolo una carta uguale alla tua, o più carte che sommate fanno la tua. Fante 8, Cavallo 9, Re 10.'],
      scopa && ['scopa', 'Qui puoi prendere tutto quello che c’è in tavola: è una scopa e vale un punto.'],
      s.table.includes('D7') && ['settebello', 'In tavola c’è il Sette di Denari, il settebello: da solo vale un punto. Se puoi, prendilo.'],
      ['punti', 'A fine smazzata un punto a chi ha più carte, uno a chi ha più Denari, uno al settebello, uno alla primiera (contano soprattutto i Sette).'],
      s.table.length > 0 && somma <= 10 && ['occhio', `In tavola c’è ${somma} in tutto: se lasci 10 o meno, l’altro può fare scopa.`],
      !s.table.length && ['vuoto', 'Il tavolo è vuoto: qualsiasi carta metti si può prendere. Meglio una che è già uscita o una figura.'],
    ]
  },
  tressette: (s: TressetteState, io, nomi) => {
    const c = s.table[0]?.card, seme = c && suitOf(c)
    return [
      s.tricksPlayed === 0 && !c && ['via', 'Non c’è la briscola. Il più forte è il Tre, poi Due, Asso, Re, Cavallo, Fante e giù fino al Quattro.'],
      !!seme && (s.hands[io].some((x) => suitOf(x) === seme) ? ['seme', `Si è aperto a ${SUIT_NAMES[seme]}: chi ne ha deve giocarne una. Prende la più forte di quel seme.`] : ['liscio', `Non hai ${SUIT_NAMES[seme]}: puoi giocare quello che vuoi, ma non prendi. Dai via una carta che vale poco.`]),
      ['punti', 'L’Asso vale un punto intero. Tre, Due e figure valgono un terzo. Le altre niente. Chi fa l’ultima presa ne guadagna uno.'],
      !c && ['apri', 'Tocca a te aprire: con un Tre o un Due prendi quasi di sicuro. Un Asso da solo invece te lo portano via.'],
      s.drawn.length > 0 && ['pesca', `Si pesca a carte scoperte: guarda che cosa ha preso ${chi(nomi, 1 - io)}, prima o poi la gioca.`],
    ]
  },
  settemezzo: (s: SetteMezzoState, io, nomi) => {
    const mie = s.cards[io], punti = scoreOf(mie), punta = io !== s.banco && !s.bets[io]
    return [
      punta && ['punta', 'La prima carta la vedi solo tu. Più è buona, più conviene puntare: 7, figure e la matta sono le migliori.'],
      !punta && ['via', 'Devi avvicinarti a 7½ senza superarlo. Le figure valgono mezzo punto, le altre il loro numero.'],
      mie.includes(MATTA) && ['matta', 'Hai il Re di Denari, la matta: vale quello che ti serve.'],
      io === s.banco && !punta && ['banco', 'Adesso il banco sei tu: giochi per ultimo, paghi chi ti batte e a parità vinci tu.'],
      !punta && punti >= 5 && ['alto', `Sei a ${String(punti).replace('.5', '½')}: con un’altra carta rischi di sballare. Da 5 in su di solito ci si ferma.`],
      !punta && punti < 4 && ['basso', 'Sei basso: qui un’altra carta conviene quasi sempre.'],
      !!s.lastHand && ['giro', `Il banco passa di mano a ogni giro. Adesso è ${s.banco === io ? 'tuo' : `di ${chi(nomi, s.banco)}`}. A parità vince il banco.`],
    ]
  },
  blackjack: (s: BlackjackState, io) => {
    if (s.phase === 'bet') return [['punta', 'Prima si punta, con le fiches che vuoi. All’inizio resta su 10: conta quante ne hai alla fine.'], s.hand > 0 && ['ancora', 'Mano nuova, mazzo rimescolato: le carte uscite prima non contano più. Punta quanto te la senti.']]
    const h = s.seats[io]?.[s.sub]
    if (!h) return []
    const { total, soft } = totalOf(h.cards), banco = s.dealer[0] ? cardPoints(s.dealer[0]) : 0
    return [
      ['via', 'Avvicinati a 21 senza superarlo, e fai meglio del banco. Le figure valgono 10, l’Asso 1 oppure 11.'],
      soft && ['asso', `Hai un ${total} con l’Asso che vale 11: se peschi alto torna a valere 1, quindi non puoi sballare.`],
      !soft && total <= 11 && ['basso', `Con ${total} nessuna carta ti fa sballare: chiedi. Con 10 o 11 di solito si raddoppia.`],
      !soft && total >= 17 && ['alto', `Con ${total} fermati: quasi ogni carta ti farebbe sballare.`],
      !soft && total >= 12 && total <= 16 && ['mezzo', banco >= 2 && banco <= 6 ? `Il banco mostra ${banco}, una carta debole: spesso sballa lui. Con ${total} conviene fermarsi.` : `Il banco mostra una carta forte. Con ${total} fermarsi di solito perde: meglio chiedere.`],
      ['banco', 'Il banco non sceglie: pesca fino a 17 e poi si ferma. Un 21 con due carte paga una volta e mezza.'],
    ]
  },
  dama: (s: DamaState, io) => {
    const mosse = dama.legalMoves(s) as DamaMove[], presa = mosse.some((m) => m.captures?.length)
    return [
      s.moveCount < 2 && ['via', 'Tocca una pedina e poi la casella dove mandarla. Le pedine vanno avanti in diagonale, un passo alla volta.'],
      presa && ['presa', 'C’è una presa, ed è obbligatoria: si salta il pezzo dell’altro. Se puoi saltarne più di uno si va fino in fondo.'],
      ['vince', 'Vince chi mangia o blocca tutti i pezzi dell’altro. Prima di muovere guarda sempre se lasci una pedina senza niente dietro.'],
      s.board.some((v) => Math.abs(v) === 2) && ['dama', 'Chi arriva in fondo fa dama: muove anche indietro e una pedina semplice non la può mangiare.'],
      s.moveCount > 6 && ['fondo', 'Tieni qualche pedina sull’ultima riga: finché stanno lì l’altro non fa dama.'],
      s.board.filter((v) => (io ? v < 0 : v > 0)).length <= 8 && ['bordi', 'Le pedine sui bordi non si possono mangiare: quando sei in difficoltà è un buon rifugio.'],
    ]
  },
  forza4: (s: Forza4State, io) => {
    const vince = (chi: 0 | 1) => (forza4.legalMoves({ ...s, turn: chi }) as Forza4Move[]).some((m) => typeof m === 'number' && forza4.apply({ ...s, turn: chi }, m).winner === chi)
    return [
      vince(io as 0 | 1) && ['vinci', 'Guarda bene: hai tre gettoni in fila e il quarto posto è libero. Puoi vincere adesso!'],
      vince((1 - io) as 0 | 1) && ['ferma', 'Attenzione: l’altro ne ha tre in fila. Se non copri tu quel buco, al prossimo turno vince.'],
      s.moveCount < 2 && ['via', 'Quattro gettoni in fila e hai vinto: in orizzontale, in verticale o in diagonale. Tocca una colonna.'],
      ['centro', 'Le colonne in mezzo valgono di più: da lì passano più file da quattro.'],
      s.moveCount > 5 && ['sopra', 'Prima di giocare guarda la casella che liberi sopra al tuo gettone: potrebbe servire all’altro.'],
      s.moveCount > 9 && ['due', 'Il trucco è preparare due file insieme: l’altro ne può fermare una sola.'],
    ]
  },
  dadi: (s: DadiState, io, nomi) => {
    const tot = totalDice(s), b = s.bid
    return [
      !b && ['via', `In tavola ci sono ${tot} dadi, tu vedi solo i tuoi. Di’ quanti ce ne sono in tutto di un numero. Gli 1 sono jolly e valgono per tutti.`],
      !!b && ['rispondi', `${chi(nomi, b.by)} dice che ci sono almeno ${b.q} dadi con il ${b.v}. Puoi salire (più dadi, o un numero più alto) oppure dire «Bugiardo!».`],
      ['perde', 'Con «Bugiardo!» si alzano tutti i bicchieri. Chi ha torto perde un dado, chi resta senza è fuori.'],
      !!b && ['conto', `Un conto facile: dei dadi che non vedi circa uno su tre va bene, perché contano anche gli 1. Qui sono circa ${Math.round((tot - s.dice[io].length) / 3)}, più i tuoi.`],
      ['bugia', 'Le bugie migliori sono piccole: parti da un numero che hai davvero e aggiungi un dado.'],
    ]
  },
  bugie: (s: BugieState, io, nomi) => {
    const t = KIND_PLURAL[s.table], buone = s.hands[io].filter((c) => isTruthful(s, c)).length
    return [
      !s.lastPlay && ['via', `In questo giro si giocano solo ${t}. Posa coperte da 1 a 3 carte e tutti crederanno che siano ${t}. Il Jolly va sempre bene.`],
      !!s.lastPlay && ['rispondi', `${chi(nomi, s.lastPlay.by)} ha posato ${s.lastPlay.cards.length === 1 ? 'una carta' : `${s.lastPlay.cards.length} carte`}. Gli credi? Allora gioca tu. Se no premi «Bugiardo!».`],
      ['perde', 'Quando si va a vedere, chi ha torto perde un gettone. Finiti i tre gettoni sei fuori.'],
      buone === 0 && ['bluff', `Non hai ${t}: puoi solo bluffare. Una carta sola dà meno nell’occhio.`],
      buone > 0 && ['vere', `Hai ${buone} ${buone === 1 ? 'carta buona' : 'carte buone'}: giocarle è sicuro, ma tenerne una per dopo ti salva quando ti guardano male.`],
    ]
  },
  rubamazzo: (s: RubaState, io, nomi) => {
    const opz = s.hands[io].flatMap((c) => optionsFor(s, c))
    const ruba = opz.find((o) => o.kind === 'steal')
    return [
      ruba?.kind === 'steal' && ['ruba', `Hai una carta uguale a quella in cima al mazzetto di ${chi(nomi, ruba.from)}: giocala e il mazzetto è tuo!`],
      ['via', 'Vince chi finisce col mazzetto più alto. Giocando una carta prendi dal tavolo tutte quelle con lo stesso valore.'],
      opz.some((o) => o.kind === 'table') && ['prendi', 'Hai una carta che va d’accordo col tavolo: prendila, finisce sul tuo mazzetto.'],
      s.piles[io].length > 0 && ['cima', `In cima al tuo mazzetto c’è ${cardName(s.piles[io][s.piles[io].length - 1])}: chi ha una carta dello stesso valore te lo ruba tutto.`],
      !opz.some((o) => o.kind !== 'none') && ['niente', 'Qui non prendi niente: la carta resta in tavola. Lascia un valore che è già uscito tante volte.'],
    ]
  },
  chiamata: (s: ChiamataState, io, nomi) => [
    s.phase === 'auction' && !s.call && ['asta', 'È una Briscola in cinque. Chi vince l’asta gioca in coppia contro gli altri tre. Si chiama una carta: più è bassa, più è rischioso.'],
    s.phase === 'auction' && !!s.call && ['sali', `Siamo al ${RANK_NAMES[s.call]}. Per restare chiama una carta più debole. Se in mano non hai Assi, Tre e tante carte di un seme, passa.`],
    s.phase === 'suit' && ['seme', 'Hai vinto l’asta. Il seme che scegli diventa briscola, e chi ha quella carta è il tuo compagno, in segreto.'],
    s.phase === 'play' && ['squadre', s.caller === io ? 'Tu e il tuo compagno segreto dovete fare più di 60 punti. Non sai chi è: guarda chi ti regala carte buone.' : s.partner === io ? `La carta chiamata ce l’hai tu: sei il compagno di ${chi(nomi, s.caller ?? 0)}. Aiuta senza farti scoprire.` : `${chi(nomi, s.caller ?? 0)} ha vinto l’asta. Siete in tre contro due, ma non si sa chi sia il suo compagno.`],
    s.phase === 'play' && !!s.table.length && ['prese', 'Si gioca come a Briscola: puoi giocare qualsiasi carta, prende la più alta del seme aperto o la briscola.'],
    s.phase === 'play' && s.tricks > 1 && ['carichi', 'Metti Assi e Tre solo nelle prese che stanno andando a uno dei tuoi. Nel dubbio, carte da zero.'],
  ],
  navale: (s: NavaleState, io) => {
    const colpi = s.shots[io], ferite = colpi.some((x) => x.hit) && s.last?.by === io
    return s.phase === 'place'
      ? [['posa', 'Sistema la tua flotta: tocca una nave per girarla o spostarla, oppure lascia quella che ti propone. Poi premi «Pronto!».']]
      : [
          !colpi.length && ['via', 'Tocca una casella del mare nemico per sparare. Fiamme: hai colpito. Schizzo: acqua. Vince chi affonda tutte e cinque le navi.'],
          ferite && ['ferita', 'Colpita! Una nave è lunga da 2 a 5 caselle: prova quelle accanto, sopra, sotto o di lato.'],
          colpi.length > 1 && ['scacchi', 'Spara a scacchiera, una casella sì e una no: la nave più corta ne occupa due, prima o poi la trovi.'],
          colpi.some((x) => x.sunk !== null) && ['affondata', 'Affondata! Le navi nemiche ancora in giro le vedi accanto al mare: cerca prima le più lunghe.'],
        ]
  },
  memory: (s: MemoryState, io) => [
    s.open === null && ['via', 'Gira due carte: se sono uguali la coppia è tua e giochi ancora. Se no si coprono e tocca all’altro.'],
    s.open !== null && ['seconda', 'Ricordi dov’è la gemella? Se no gira una carta mai vista: almeno la scopri.'],
    s.moveCount > 5 && ['guarda', 'Guarda anche le carte che gira l’altro: valgono come le tue.'],
    s.scores[io] > 0 && ['ordine', 'Un trucco: gira per prima una carta che non conosci. Se ricordi la gemella hai fatto coppia, se no hai perso poco.'],
  ],
  tombola: (s: TombolaState) => [
    s.phase === 'buy' && ['cartelle', 'Scegli quante cartelle comprare, da 1 a 3. Più ne hai più è facile vincere, ma ognuna costa 10 fiches.'],
    s.phase === 'draw' && ['estrai', 'I numeri si segnano da soli. Due sulla stessa riga fanno ambo, poi terno, quaterna e cinquina. Cartella piena: tombola!'],
  ],
}

/** giochi con le lezioni (Intesa ha già il suo Allenamento) */
export const haLezioni = (g: GameId) => !!LEZIONI[g]

/** la lezione da mostrare adesso: la prima che vale e non si è ancora vista */
export function lezione(game: GameId, s: unknown, io: number, nomi: string[], viste: ReadonlySet<string>): Lezione | null {
  return (LEZIONI[game]?.(s, io, nomi) ?? []).find((x): x is Lezione => !!x && !viste.has(x[0])) ?? null
}

export interface Consiglio {
  testo: string
  /** dove brilla: selettori, oppure "=testo del tasto" */
  dove: string[]
}
const carta = (c: string) => `[data-carta="${c}"]`
const punto = (x: string | number) => `[data-mossa="${x}"]`
const tasto = (t: string) => `=${t}`
const il = (c: CardId) => (rankOf(c) === 1 ? `l’${cardName(c)}` : `il ${cardName(c)}`)
const lista = (l: CardId[]) => (l.length < 2 ? l.map(il).join('') : `${l.slice(0, -1).map(il).join(', ')} e ${il(l[l.length - 1])}`)

type Giocata = { player: number; card: CardId }
/** nei giochi a prese: perché proprio quella carta. Si dice solo quello che si vede sul tavolo */
function perche(tavolo: Giocata[], c: CardId, io: number, n: number, vince: (l: Giocata[]) => number, vale: (c: CardId) => number) {
  const punti = vale(c) > 0
  if (!tavolo.length) return punti ? 'qui conviene aprire forte' : 'vale zero, così apri senza rischiare punti'
  if (vince([...tavolo, { player: io, card: c }]) === io) {
    const ricca = tavolo.some((x) => vale(x.card) > 0)
    return tavolo.length === n - 1 ? (ricca ? 'la presa è tua, coi punti che ci sono' : 'la presa è tua') : 'per ora la presa è tua'
  }
  if (n === 4 && vince(tavolo) % 2 === io % 2) return punti ? 'sta prendendo il tuo compagno, regalagli punti' : 'sta prendendo il tuo compagno, non serve altro'
  return punti ? 'qualche punto lo perdi, ma tieni le carte migliori' : 'non prende, ma non regali punti'
}

/** una mossa detta a parole, con il posto dove toccare. null = non c'è niente da consigliare */
export function consiglio(game: GameId, stato: unknown, mossa: unknown): Consiglio | null {
  switch (game) {
    case 'briscola': {
      const s = stato as BriscolaState, m = mossa as BriscolaMove
      if (typeof m !== 'string') return null
      return { testo: `Io giocherei ${il(m)}: ${perche(s.table, m, s.turn, s.n, (l) => trickWinner(l, s.trump), (c) => POINTS[rankOf(c)])}.`, dove: [carta(m)] }
    }
    case 'tressette': {
      const s = stato as TressetteState, m = mossa as CardId
      return { testo: `Io giocherei ${il(m)}: ${perche(s.table, m, s.turn, s.n, tressetteTrickWinner, (c) => T_THIRDS[rankOf(c)])}.`, dove: [carta(m)] }
    }
    case 'scopa': {
      const m = mossa as ScopaMove
      if ('t' in m) return null
      return { testo: m.take.length ? `Con ${il(m.card)} prendi ${lista(m.take)}.` : `Qui non si prende bene: calerei ${il(m.card)}.`, dove: [carta(m.card)] }
    }
    case 'rubamazzo': {
      const m = mossa as RubaMove
      return { testo: m.take.kind === 'steal' ? `Con ${il(m.card)} rubi un mazzetto.` : m.take.kind === 'table' ? `Con ${il(m.card)} prendi dal tavolo.` : `Lascerei ${il(m.card)}.`, dove: [carta(m.card)] }
    }
    case 'chiamata': {
      const s = stato as ChiamataState, m = mossa as ChiamataMove
      if (m.t === 'play') return { testo: `Io giocherei ${il(m.card)}: ${perche(s.table, m.card, s.turn, 5, (l) => trickWinner(l, s.trump!), (c) => POINTS[rankOf(c)])}.`, dove: [carta(m.card)] }
      if (m.t === 'pass') return { testo: 'Con queste carte passerei.', dove: [tasto('Passo')] }
      if (m.t === 'suit') return { testo: `Sceglierei ${SUIT_NAMES[m.suit]}.`, dove: [tasto(SUIT_NAMES[m.suit])] }
      return { testo: `Queste carte sono buone: chiamerei ${m.rank === 1 ? 'l’' : 'il '}${RANK_NAMES[m.rank as Rank]}.`, dove: [tasto(RANK_NAMES[m.rank as Rank])] }
    }
    case 'settemezzo': {
      const m = mossa as SMove
      return m.t === 'bet' ? { testo: `Punterei ${m.a} fiches.`, dove: [tasto(`Punta ${m.a}`)] } : m.t === 'card' ? { testo: 'Chiederei un’altra carta.', dove: [tasto('Carta')] } : { testo: 'Mi fermerei qui.', dove: [tasto('Sto')] }
    }
    case 'blackjack': {
      const m = mossa as BJMove
      if (m.t === 'bet') return { testo: `Punterei ${m.a} fiches.`, dove: [] }
      const t = { hit: ['Chiederei un’altra carta.', 'Carta'], stand: ['Mi fermerei qui.', 'Sto'], double: ['È il momento buono per raddoppiare.', 'Raddoppia'], split: ['Dividerei: due mani al posto di una.', 'Dividi'] }[m.t]
      return { testo: t[0], dove: [tasto(t[1])] }
    }
    case 'dama': {
      const m = mossa as DamaAnyMove
      if (!('path' in m)) return null
      return { testo: m.captures.length > 1 ? `Con questa ne mangi ${m.captures.length}.` : m.captures.length ? 'Mangerei con questa.' : 'Muoverei questa: toccala e brilla la casella dove mandarla.', dove: [punto(`p${m.path[0]}`), punto(`c${m.path[1]}`), punto(`c${m.path[m.path.length - 1]}`)] }
    }
    case 'forza4':
      return typeof mossa === 'number' ? { testo: `Metterei il gettone nella colonna ${mossa + 1}.`, dove: [punto(mossa)] } : null
    case 'dadi': {
      const s = stato as DadiState, m = mossa as DadiMove
      if (m.t === 'call') return { testo: 'Io non ci credo: direi «Bugiardo!».', dove: [tasto('BUGIARDO!')] }
      return m.t === 'bid' ? { testo: `Direi ${m.q} dadi con il ${m.v}${s.bid ? '' : ', tanto per cominciare'}.`, dove: [`[aria-label="Valore ${m.v}"]`] } : null
    }
    case 'bugie': {
      const s = stato as BugieState, m = mossa as BugieMove
      if (m.t === 'call') return { testo: 'Io non ci credo: direi «Bugiardo!».', dove: [tasto('BUGIARDO!')] }
      const false_ = m.cards.filter((c) => !isTruthful(s, c)).length
      return { testo: false_ ? `Bluffa con ${m.cards.length === 1 ? 'questa' : `queste ${m.cards.length}`}, e faccia tranquilla.` : `Gioca ${m.cards.length === 1 ? 'questa, che è vera' : `queste ${m.cards.length}, che sono vere`}.`, dove: m.cards.map((c) => carta(`b${c}`)) }
    }
    case 'navale': {
      const m = mossa as NavaleMove
      return m.t === 'shot' ? { testo: 'Sparerei qui.', dove: [punto(m.cell)] } : m.t === 'place' ? { testo: 'Questa flotta va bene: sparsa e lontana dai bordi. Premi «Pronto!».', dove: [punto('pronto')] } : null
    }
    case 'memory':
      return typeof mossa === 'number' ? { testo: 'Girerei questa.', dove: [`[data-carta$="-${mossa}"]`] } : null
    case 'tombola': {
      const m = mossa as TMove
      return m.t === 'buy' ? { testo: `Ne prenderei ${m.n}.`, dove: [punto(m.n)] } : null
    }
    default:
      return null
  }
}
