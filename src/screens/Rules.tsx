import clsx from 'clsx'
import { useNavigate, useParams } from 'react-router-dom'
import { GAME_NAMES } from '../core/brand'
import type { CardId } from '../core/cards'
import type { GameId } from '../core/engine'
import { CardView } from '../ui/CardView'
import { Panel, Screen } from '../ui/Screen'
import { cellXY, Storyboard, type StoryFrame, type StoryItem } from '../ui/Storyboard'

const GAMES: GameId[] = ['briscola', 'scopa', 'dama']

export default function Rules() {
  const { gameId } = useParams()
  const navigate = useNavigate()
  const game: GameId = GAMES.includes(gameId as GameId) ? (gameId as GameId) : 'briscola'

  return (
    <Screen title="Regolamento" back="/">
      <div role="tablist" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1">
        {GAMES.map((g) => (
          <button
            key={g}
            role="tab"
            aria-selected={game === g}
            onClick={() => navigate(`/regole/${g}`, { replace: true })}
            className={clsx('whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition', game === g ? 'neon-btn' : 'border border-neon-blue/40 bg-night-900/60 text-muted hover:text-text')}
          >
            {GAME_NAMES[g].classic}
          </button>
        ))}
      </div>
      {game === 'briscola' && <BriscolaRules />}
      {game === 'scopa' && <ScopaRules />}
      {game === 'dama' && <DamaRules />}
    </Screen>
  )
}

/* ---------------- componenti di impaginazione ---------------- */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 font-display text-xl neon-text">{title}</h2>
      {children}
    </section>
  )
}

function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="space-y-2">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-neon-pink" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

function TwoCol({ text, demo }: { text: React.ReactNode; demo: React.ReactNode }) {
  return (
    <div className="grid items-start gap-5 md:grid-cols-2">
      <div>{text}</div>
      <div>{demo}</div>
    </div>
  )
}

function CardRow({ cards, labels }: { cards: CardId[]; labels?: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {cards.map((c, i) => (
        <div key={c} className="flex flex-col items-center gap-1">
          <CardView card={c} width={46} />
          {labels && <span className="font-tech text-[10px] text-neon-gold">{labels[i]}</span>}
        </div>
      ))}
    </div>
  )
}

/* ---------------- Briscola ---------------- */

const c = (id: string, card: CardId, x: number, y: number, extra: Partial<StoryItem> = {}): StoryItem => ({ id, card, x, y, ...extra })

const BRISCOLA_FRAMES: StoryFrame[] = [
  { caption: 'Briscola di Denari. Tocca all’avversario: esce col Re di Spade.', items: [c('b', 'D4', -130, 0, { r: 90, scale: 0.8 }), c('a', 'S10', 0, -95)] },
  { caption: 'Il Re va in tavola.', items: [c('b', 'D4', -130, 0, { r: 90, scale: 0.8 }), c('a', 'S10', -30, -10, { r: -5 })] },
  { caption: 'Tu rispondi con il 2 di Denari: è briscola!', items: [c('b', 'D4', -130, 0, { r: 90, scale: 0.8 }), c('a', 'S10', -30, -10, { r: -5 }), c('m', 'D2', 30, 10, { r: 6 })] },
  { caption: 'La briscola batte qualsiasi carta di un altro seme: la mano è tua.', items: [c('b', 'D4', -130, 0, { r: 90, scale: 0.8 }), c('a', 'S10', -30, -10, { r: -5 }), c('m', 'D2', 30, 10, { r: 6, hl: 'gold' })] },
  { caption: 'Prendi le carte: 4 punti (il Re) nel tuo mazzetto.', badge: '+4', items: [c('b', 'D4', -130, 0, { r: 90, scale: 0.8 }), c('a', 'S10', 120, 80, { faceUp: false, r: 10, scale: 0.7 }), c('m', 'D2', 124, 76, { faceUp: false, r: 4, scale: 0.7 })] },
  { caption: 'Ora esci tu col 3 di Coppe (10 punti)…', items: [c('b', 'D4', -130, 0, { r: 90, scale: 0.8 }), c('x', 'C3', -30, 10, { r: -4 })] },
  { caption: '…ma l’avversario ha l’Asso di Coppe: stesso seme, vince la carta più forte.', items: [c('b', 'D4', -130, 0, { r: 90, scale: 0.8 }), c('x', 'C3', -30, 10, { r: -4 }), c('y', 'C1', 30, -10, { r: 5, hl: 'gold' })] },
  { caption: 'L’avversario prende Asso e Tre: 21 punti per lui.', badge: '+21 a lui', items: [c('b', 'D4', -130, 0, { r: 90, scale: 0.8 }), c('x', 'C3', 120, -80, { faceUp: false, r: -10, scale: 0.7 }), c('y', 'C1', 124, -84, { faceUp: false, scale: 0.7 })] },
]

function BriscolaRules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          text={
            <List
              items={[
                'Mazzo italiano da 40 carte, in 2 oppure in 4 a coppie (il compagno è quello di fronte).',
                'Si danno 3 carte a testa. La carta dopo si gira: il suo seme è la briscola e va in fondo al mazzo.',
                'A turno ognuno gioca una carta. Non c’è obbligo di rispondere al seme.',
                'Vince la mano la briscola più alta; se non ci sono briscole, la carta più alta del seme di chi è uscito.',
                'Chi prende pesca per primo e poi gioca per primo la mano dopo. L’ultima carta pescata è la briscola girata.',
              ]}
            />
          }
          demo={<Storyboard frames={BRISCOLA_FRAMES} />}
        />
      </Section>
      <Section title="Forza e punti delle carte">
        <Panel>
          <p className="mb-3 text-sm text-muted">Dalla più forte alla più debole:</p>
          <CardRow cards={['B1', 'B3', 'B10', 'B9', 'B8', 'B7', 'B6', 'B5', 'B4', 'B2']} labels={['11', '10', '4', '3', '2', '0', '0', '0', '0', '0']} />
          <p className="mt-4 text-sm">In tutto il mazzo vale <b className="text-neon-gold">120 punti</b>: vince chi ne fa più di 60. Con 60 a 60 è pareggio.</p>
        </Panel>
      </Section>
      <Section title="Consigli da bar">
        <List items={['I “carichi” sono Assi e Tre: non buttarli a caso.', 'Le carte senza punti (“lisci”) servono per non regalare niente.', 'Tieni qualche briscola per prendere i carichi dell’avversario.']} />
      </Section>
    </>
  )
}

/* ---------------- Scopa ---------------- */

const SCOPA_FRAMES: StoryFrame[] = [
  { caption: 'In tavola ci sono un 2, un 3 e un 9. Tu hai un 5.', items: [c('t1', 'S2', -70, -30), c('t2', 'B3', 0, -30), c('t3', 'C9', 70, -30), c('h', 'D5', 0, 95)] },
  { caption: 'Nessun 5 in tavola, ma 2 + 3 fa 5: prendi per somma.', items: [c('t1', 'S2', -70, -30, { hl: 'gold' }), c('t2', 'B3', 0, -30, { hl: 'gold' }), c('t3', 'C9', 70, -30), c('h', 'D5', -35, 40, { hl: 'pink' })] },
  { caption: 'Le tre carte vanno nel tuo mazzetto.', items: [c('t1', 'S2', 140, 95, { faceUp: false, scale: 0.6 }), c('t2', 'B3', 143, 92, { faceUp: false, scale: 0.6 }), c('h', 'D5', 146, 89, { faceUp: false, scale: 0.6 }), c('t3', 'C9', 0, -30)] },
  { caption: 'Ora in tavola c’è solo il 9 di Coppe. Tu hai il 9 di Spade…', items: [c('t3', 'C9', 0, -30), c('h2', 'S9', 0, 95), c('p', 'S2', 140, 95, { faceUp: false, scale: 0.6 })] },
  { caption: '…lo giochi e prendi l’ultima carta: hai svuotato il tavolo.', items: [c('t3', 'C9', 0, -30, { hl: 'gold' }), c('h2', 'S9', 0, 30, { hl: 'pink' }), c('p', 'S2', 140, 95, { faceUp: false, scale: 0.6 })] },
  { caption: 'È SCOPA: un punto in più a fine smazzata.', badge: 'SCOPA! +1', items: [c('t3', 'C9', 138, 92, { faceUp: false, scale: 0.6, r: 90 }), c('h2', 'S9', 140, 95, { faceUp: false, scale: 0.6 }), c('p', 'S2', 140, 95, { faceUp: false, scale: 0.6 })] },
]

const ASSI_FRAMES: StoryFrame[] = [
  { caption: 'Scopa d’assi: in tavola un 4, un 6 e un 2. Tu hai l’Asso di Denari.', items: [c('a', 'C4', -70, -30), c('b', 'S6', 0, -30), c('d', 'B2', 70, -30), c('h', 'D1', 0, 95)] },
  { caption: 'L’asso prende tutto quello che c’è in tavola…', items: [c('a', 'C4', -70, -30, { hl: 'gold' }), c('b', 'S6', 0, -30, { hl: 'gold' }), c('d', 'B2', 70, -30, { hl: 'gold' }), c('h', 'D1', 0, 40, { hl: 'pink' })] },
  { caption: '…ma non vale come scopa. Se in tavola c’è già un asso, prende solo quello.', items: [c('a', 'C4', 140, 95, { faceUp: false, scale: 0.6 }), c('b', 'S6', 142, 93, { faceUp: false, scale: 0.6 }), c('d', 'B2', 144, 91, { faceUp: false, scale: 0.6 }), c('h', 'D1', 146, 89, { faceUp: false, scale: 0.6 })] },
]

function ScopaRules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          text={
            <List
              items={[
                'Mazzo da 40 carte, in 2 oppure in 4 a coppie. Si mettono 4 carte scoperte in tavola e se ne danno 3 a testa.',
                'Al tuo turno giochi una carta: se in tavola c’è una carta uguale la devi prendere (presa singola obbligatoria).',
                'Se non c’è la carta uguale puoi prendere più carte la cui somma è uguale alla tua. Fante vale 8, Cavallo 9, Re 10.',
                'Se non puoi prendere niente, la carta resta in tavola.',
                'Se prendi tutte le carte in tavola fai SCOPA (1 punto). L’ultima giocata della smazzata non vale scopa.',
                'Finite le carte in mano se ne danno altre 3. A fine mazzo, le carte rimaste in tavola vanno a chi ha preso per ultimo.',
              ]}
            />
          }
          demo={<Storyboard frames={SCOPA_FRAMES} />}
        />
      </Section>
      <Section title="Punti a fine smazzata">
        <Panel>
          <List
            items={[
              <><b className="text-neon-cyan">Carte</b>: 1 punto a chi ne ha prese di più (più di 20).</>,
              <><b className="text-neon-cyan">Denari</b>: 1 punto a chi ha più carte di Denari (più di 5).</>,
              <><b className="text-neon-cyan">Settebello</b>: 1 punto a chi prende il 7 di Denari.</>,
              <><b className="text-neon-cyan">Primiera</b>: 1 punto a chi ha la combinazione migliore (la carta più alta per ogni seme, contata come sotto).</>,
              <><b className="text-neon-cyan">Scope</b>: 1 punto per ogni scopa.</>,
            ]}
          />
          <p className="mb-2 mt-4 text-sm text-muted">Valori della primiera:</p>
          <CardRow cards={['C7', 'C6', 'C1', 'C5', 'C4', 'C3', 'C2', 'C10']} labels={['21', '18', '16', '15', '14', '13', '12', '10']} />
          <p className="mt-4 text-sm">In caso di parità su una voce il punto non va a nessuno. Si gioca fino a <b className="text-neon-gold">11</b> o <b className="text-neon-gold">21</b> punti.</p>
        </Panel>
      </Section>
      <Section title="Varianti">
        <TwoCol
          text={
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 font-display text-lg">Scopa d’assi</h3>
                <List items={['L’asso prende tutte le carte in tavola, ma non conta come scopa.', 'Se in tavola c’è già un asso, l’asso prende solo quello (presa singola).', 'Tutto il resto è come la scopa classica.']} />
              </div>
              <div>
                <h3 className="mb-2 font-display text-lg">Scopone scientifico</h3>
                <List items={['Solo in 4, a coppie.', 'Si danno tutte le carte: 10 a testa, e il tavolo parte vuoto.', 'Non ci sono altre distribuzioni: si gioca fino a esaurire le mani.', 'Punti come la scopa classica: qui conta tantissimo la memoria delle carte uscite.']} />
              </div>
            </div>
          }
          demo={<Storyboard frames={ASSI_FRAMES} />}
        />
      </Section>
    </>
  )
}

/* ---------------- Dama ---------------- */

const S = 6
const CELL = 38
const p = (id: string, piece: 'cyan' | 'pink', r: number, col: number, extra: Partial<StoryItem> = {}): StoryItem => ({ id, piece, ...cellXY(r, col, S, CELL), ...extra })

const DAMA_MOVE: StoryFrame[] = [
  { caption: 'La pedina si muove in avanti, in diagonale, di una casa.', items: [p('a', 'cyan', 4, 0), p('e', 'pink', 1, 3)] },
  { caption: 'Una casa avanti in diagonale, solo sulle case scure.', items: [p('a', 'cyan', 3, 1), p('e', 'pink', 1, 3)] },
  { caption: 'Pedina avversaria davanti e casa dietro libera: la presa è obbligatoria.', items: [p('a', 'cyan', 3, 1, { hl: 'blue' }), p('e', 'pink', 2, 2)] },
  { caption: 'Si salta il pezzo e lo si mangia.', badge: 'PRESA', items: [p('a', 'cyan', 1, 3)] },
  { caption: 'Arrivata in fondo, la pedina diventa dama.', badge: 'DAMA!', items: [p('a', 'cyan', 0, 4, { king: true, hl: 'blue' })] },
  { caption: 'La dama si muove anche all’indietro, sempre di una casa.', items: [p('a', 'cyan', 1, 5, { king: true })] },
]

const DAMA_MULTI: StoryFrame[] = [
  { caption: 'Presa multipla: se dopo un salto puoi mangiare ancora, continui.', items: [p('a', 'cyan', 5, 1), p('x', 'pink', 4, 2), p('y', 'pink', 2, 4)] },
  { caption: 'Primo salto…', items: [p('a', 'cyan', 3, 3), p('y', 'pink', 2, 4)] },
  { caption: '…secondo salto: due pezzi in una mossa.', badge: 'COMBO ×2', items: [p('a', 'cyan', 1, 5)] },
  { caption: 'Attenzione: la pedina NON può mangiare la dama avversaria.', items: [p('b', 'cyan', 4, 2), p('k', 'pink', 3, 3, { king: true, hl: 'pink' })] },
]

function DamaRules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          text={
            <List
              items={[
                'Damiera 8×8: si gioca solo sulle case scure, con la casa scura in basso a destra.',
                'Ognuno ha 12 pedine. Muove per primo il Ciano (il bianco della dama classica).',
                'Le pedine vanno solo avanti, in diagonale, di una casa.',
                'Quando una pedina arriva sull’ultima riga diventa dama: si muove di una casa, avanti e indietro.',
                'Se arriva in fondo mangiando, la mossa finisce lì.',
              ]}
            />
          }
          demo={<Storyboard frames={DAMA_MOVE} board={{ size: S, cell: CELL }} height={250} />}
        />
      </Section>
      <Section title="Prese">
        <TwoCol
          text={
            <>
              <List
                items={[
                  'Mangiare è obbligatorio: si salta il pezzo avversario vicino se la casa dietro è libera.',
                  'Se dopo il salto si può mangiare ancora, si continua nella stessa mossa.',
                  'La pedina non può mangiare la dama. La dama mangia sia pedine che dame.',
                ]}
              />
              <Panel className="mt-4">
                <p className="mb-2 text-sm font-semibold text-neon-cyan">Se ci sono più prese possibili si sceglie, in ordine:</p>
                <ol className="list-decimal space-y-1 pl-5 text-sm">
                  <li>quella che mangia più pezzi;</li>
                  <li>a parità, quella fatta con la dama;</li>
                  <li>a parità, quella che mangia più dame;</li>
                  <li>a parità, quella in cui si incontra prima una dama.</li>
                </ol>
                <p className="mt-2 text-xs text-muted">Il gioco evidenzia da solo i pezzi che sono obbligati a mangiare.</p>
              </Panel>
            </>
          }
          demo={<Storyboard frames={DAMA_MULTI} board={{ size: S, cell: CELL }} height={250} />}
        />
      </Section>
      <Section title="Fine partita">
        <List items={['Vince chi lascia l’avversario senza pezzi o senza mosse possibili.', 'È patta se si giocano 40 mosse a testa senza prese né promozioni.']} />
      </Section>
    </>
  )
}
