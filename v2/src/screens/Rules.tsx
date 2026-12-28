import { tintaPosto } from '../core/tinta'
import { PEZZI } from '../core/pezzi'
import { SIGN_INFO } from '../games/briscola/signs'
import clsx from 'clsx'
import { LayoutGroup, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { LayoutGrid } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { BRAND, GAME_NAMES } from '../core/brand'
import type { CardId } from '../core/cards'
import { GAME_IDS, type GameId } from '../core/engine'
import { acceso, giochiAperti } from '../core/vetrina'
import { CardView } from '../ui/CardView'
import { FrenchCard } from '../ui/FrenchCard'
import { Cup, Die } from '../ui/Dice'
import { Panel, Screen } from '../ui/Screen'
import { coverUrl } from '../core/art'
import { sfx } from '../core/fx'
import { cellXY, Storyboard, type StoryFrame, type StoryItem } from '../ui/Storyboard'
import { powerEvery, POWER_CHARGE, POWER_GAMES, POWER_RULES } from '../core/powers'

const GAMES: GameId[] = GAME_IDS

export default function Rules() {
  const { gameId } = useParams()
  if (!GAMES.includes(gameId as GameId)) return <Copertine />
  const game = gameId as GameId
  return (
    <Screen title={`Regole: ${GAME_NAMES[game].classic}`} back="/regole">
      <RegoleDi game={game} />
      <Link to="/regole" className="voce-pausa mx-auto inline-flex min-h-11 items-center gap-2 rounded-xl px-4 font-display tracking-wide"><LayoutGrid size={18} /> Tutti i giochi</Link>
    </Screen>
  )
}

/** tutti i giochi davanti, con la loro copertina */
function Copertine() {
  return (
    <Screen title="Regole" back="/">
      <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-4 lg:grid-cols-5">
        {giochiAperti().map((g) => (
          <li key={g}>
            <Link to={`/regole/${g}`} onClick={() => sfx('tap')} className="copertina-regole flex h-full flex-col overflow-hidden rounded-2xl">
              <img src={coverUrl(g)} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <span className="flex flex-1 items-center justify-center text-balance px-1 py-2 text-center text-[13px] font-semibold leading-tight sm:text-base">{GAME_NAMES[g].classic}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Screen>
  )
}

/** le regole di un gioco, senza la pagina attorno: si aprono anche dal menu di pausa */
export function RegoleDi({ game }: { game: GameId }) {
  return (
    <>
      {game === 'briscola' && <BriscolaRules />}
      {game === 'scopa' && <ScopaRules />}
      {game === 'tressette' && <TressetteRules />}
      {game === 'settemezzo' && <SetteMezzoRules />}
      {game === 'blackjack' && <BlackjackRules />}
      {game === 'tombola' && <TombolaRules />}
      {game === 'dama' && <DamaRules />}
      {game === 'forza4' && <Forza4Rules />}
      {game === 'dadi' && <DadiRules />}
      {game === 'bugie' && <BugieRules />}
      {game === 'rubamazzo' && <RubamazzoRules />}
      {game === 'chiamata' && <ChiamataRules />}
      {game === 'navale' && <NavaleRules />}
      {game === 'memory' && <MemoryRules />}
      {game === 'intesa' && <IntesaRules />}
      {acceso('poteri') && POWER_GAMES.includes(game) && <PowerRules game={game} />}
    </>
  )
}

/** i poteri, per i giochi che li hanno: prima si leggevano solo prima della partita */
function PowerRules({ game }: { game: GameId }) {
  return (
    <Section title="Coi poteri">
      <p className="mb-3 text-sm text-muted">
        Nella versione coi poteri si gioca con le stesse regole, più l’energia ⚡. Si guadagna 1 energia {powerEvery(game)} e se ne tengono al massimo 6. Energia extra: {POWER_CHARGE[game]}. Un potere si usa nel proprio turno e costa l’energia indicata.
      </p>
      <List
        items={POWER_RULES[game].map(([name, text]) => (
          <>
            <b className="text-oro">{name}</b>: {text}
          </>
        ))}
      />
      <p className="mt-3 text-xs text-muted">Le partite coi poteri contano a parte: non valgono per le medaglie del gioco classico.</p>
    </Section>
  )
}

/* ---------------- componenti di impaginazione ---------------- */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 font-display text-xl insegna">{title}</h2>
      {children}
    </section>
  )
}

function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="space-y-2">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-suo" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

function TwoCol({ text, demo }: { text: React.ReactNode; demo: React.ReactNode }) {
  return (
    <div className="griglia-regole grid items-start gap-5 md:grid-cols-2">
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
          {labels && <span className="font-cifre text-[11px] text-oro">{labels[i]}</span>}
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
          <p className="mt-4 text-sm">In tutto il mazzo vale <b className="text-oro">120 punti</b>: vince chi ne fa più di 60. Con 60 a 60 è pareggio.</p>
        </Panel>
      </Section>
      <Section title="In 4: i segnali al compagno">
        <Panel>
          <p className="mb-3 text-sm text-muted">Nel tuo turno, prima di giocare la carta, puoi fare un segnale al compagno: uno per presa e sempre sincero. Una volta su quattro gli avversari se ne accorgono e lo leggono anche loro. I segnali sono spenti: si accendono prima della partita. Nella versione coi poteri non ci sono.</p>
          <List
            items={Object.values(SIGN_INFO).map((x) => (
              <>
                <span className="text-3xl leading-none">{x.face}</span> <b className="text-oro">{x.name}</b> ({x.gesture}): {x.text}.
              </>
            ))}
          />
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
              <><b className="text-mio">Carte</b>: 1 punto a chi ne ha prese di più (più di 20).</>,
              <><b className="text-mio">Denari</b>: 1 punto a chi ha più carte di Denari (più di 5).</>,
              <><b className="text-mio">Settebello</b>: 1 punto a chi prende il 7 di Denari.</>,
              <><b className="text-mio">Primiera</b>: 1 punto a chi ha la combinazione migliore (la carta più alta per ogni seme, contata come sotto).</>,
              <><b className="text-mio">Scope</b>: 1 punto per ogni scopa.</>,
            ]}
          />
          <p className="mb-2 mt-4 text-sm text-muted">Valori della primiera:</p>
          <CardRow cards={['C7', 'C6', 'C1', 'C5', 'C4', 'C3', 'C2', 'C10']} labels={['21', '18', '16', '15', '14', '13', '12', '10']} />
          <p className="mt-4 text-sm">In caso di parità su una voce il punto non va a nessuno. Si gioca fino a <b className="text-oro">11</b> o <b className="text-oro">21</b> punti.</p>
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

/* ---------------- Tressette ---------------- */

const TRESSETTE_FRAMES: StoryFrame[] = [
  { caption: 'Esce l’avversario con il Re di Coppe.', items: [c('a', 'C10', 0, -95)] },
  { caption: 'Il Re va in tavola. Tu hai Coppe in mano: devi rispondere a Coppe.', items: [c('a', 'C10', -30, -10, { r: -5 }), c('h1', 'C3', -40, 95, { hl: 'blue' }), c('h2', 'S1', 40, 95, { hl: null })] },
  { caption: 'Giochi il Tre di Coppe: è la carta più forte del seme.', items: [c('a', 'C10', -30, -10, { r: -5 }), c('h1', 'C3', 30, 10, { r: 6, hl: 'gold' }), c('h2', 'S1', 40, 95)] },
  { caption: 'La mano è tua: Re e Tre valgono un terzo di punto ciascuno.', badge: '+2/3', items: [c('a', 'C10', 120, 80, { faceUp: false, scale: 0.7, r: 10 }), c('h1', 'C3', 124, 76, { faceUp: false, scale: 0.7 }), c('h2', 'S1', 0, 95)] },
  { caption: 'Ora esci tu con l’Asso di Spade…', items: [c('h2', 'S1', -30, 10, { r: -4 }), c('p', 'C1', 120, 80, { faceUp: false, scale: 0.7, r: 10 })] },
  { caption: '…l’avversario non ha Spade e scarta un 4 di Bastoni: vince chi è uscito.', items: [c('h2', 'S1', -30, 10, { r: -4, hl: 'gold' }), c('y', 'B4', 30, -10, { r: 5 }), c('p', 'C1', 120, 80, { faceUp: false, scale: 0.7, r: 10 })] },
  { caption: 'L’Asso vale un punto intero: è tuo.', badge: '+1', items: [c('h2', 'S1', 124, 76, { faceUp: false, scale: 0.7 }), c('y', 'B4', 120, 80, { faceUp: false, scale: 0.7, r: 6 }), c('p', 'C1', 120, 80, { faceUp: false, scale: 0.7, r: 10 })] },
]

function TressetteRules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          text={
            <List
              items={[
                'Mazzo da 40 carte, in 2 oppure in 4 a coppie (il compagno è quello di fronte). Non c’è briscola.',
                'Si danno 10 carte a testa. In 2 restano 20 carte nel mazzo.',
                'Chi esce sceglie il seme: gli altri devono rispondere con lo stesso seme se ce l’hanno.',
                'Se non hai il seme puoi giocare quello che vuoi, ma non prendi: vince sempre la carta più forte del seme di uscita.',
                'Chi prende esce per primo nella mano dopo.',
                'In 2: dopo ogni mano chi ha preso pesca per primo, poi l’altro. Le carte pescate si mostrano all’avversario.',
              ]}
            />
          }
          demo={<Storyboard frames={TRESSETTE_FRAMES} />}
        />
      </Section>
      <Section title="Forza e punti delle carte">
        <Panel>
          <p className="mb-3 text-sm text-muted">Dalla più forte alla più debole:</p>
          <CardRow cards={['S3', 'S2', 'S1', 'S10', 'S9', 'S8', 'S7', 'S6', 'S5', 'S4']} labels={['1/3', '1/3', '1', '1/3', '1/3', '1/3', '0', '0', '0', '0']} />
          <List
            items={[
              <>L’<b className="text-mio">Asso</b> vale 1 punto. <b className="text-mio">Tre, Due e figure</b> valgono un terzo di punto. Le altre carte zero.</>,
              <>Chi prende l’<b className="text-mio">ultima mano</b> guadagna 1 punto in più.</>,
              'A fine smazzata si contano i punti: i terzi che avanzano (1/3 o 2/3) non valgono niente.',
              <>In una smazzata ci sono <b className="text-oro">11 punti</b>. Si gioca a <b className="text-oro">11</b>, <b className="text-oro">21</b> o <b className="text-oro">31</b>: vince chi ci arriva per primo a fine smazzata.</>,
            ]}
          />
          <p className="mt-3 text-xs text-muted">Qui si gioca senza accusi (napoletana e buongioco) e senza segnali al compagno.</p>
        </Panel>
      </Section>
      <Section title="Consigli da bar">
        <List
          items={[
            'Il Tre è la carta più forte: usalo per catturare gli Assi degli altri.',
            'Esci con una carta che vince di sicuro solo se nel seme c’è ancora un Asso da prendere.',
            'Quando non hai il seme, scarta carte che non valgono niente. Se prende il compagno, regalagli l’Asso.',
            'In 2 guarda le carte pescate dall’avversario: sai cosa ha in mano.',
          ]}
        />
      </Section>
    </>
  )
}

/* ---------------- Sette e mezzo ---------------- */

const SETTE_FRAMES: StoryFrame[] = [
  { caption: 'Ricevi una carta coperta: la vedi solo tu. È un 5.', items: [c('a', 'C5', 0, 60)] },
  { caption: 'Punti le fiches e chiedi carta: arriva una figura, vale mezzo punto.', items: [c('a', 'C5', -30, 60, { r: -5 }), c('b', 'S9', 30, 60, { r: 5 })] },
  { caption: 'Hai 5 e mezzo. Chiedi ancora: un 2. Sei a 7 e mezzo!', badge: '7½', items: [c('a', 'C5', -60, 60, { r: -8 }), c('b', 'S9', 0, 55), c('d', 'B2', 60, 60, { r: 8, hl: 'gold' })] },
  { caption: 'Tocca al banco: ha un 6 e chiede carta…', items: [c('a', 'C5', -60, 60, { r: -8 }), c('b', 'S9', 0, 55), c('d', 'B2', 60, 60, { r: 8 }), c('x', 'D6', -30, -70), c('y', 'B4', 30, -70)] },
  { caption: '…un 4: fa 10, ha sballato. Il banco ti paga la puntata.', badge: '+10', items: [c('a', 'C5', -60, 60, { r: -8 }), c('b', 'S9', 0, 55), c('d', 'B2', 60, 60, { r: 8 }), c('x', 'D6', -30, -70, { hl: 'pink' }), c('y', 'B4', 30, -70, { hl: 'pink' })] },
]

const MATTA_FRAMES: StoryFrame[] = [
  { caption: 'Il Re di Denari è la matta: vale quello che ti serve.', items: [c('m', 'D10', 0, 0, { hl: 'gold' })] },
  { caption: 'Con un 3 la matta diventa 4: fai 7.', items: [c('m', 'D10', -30, 0, { r: -5, hl: 'gold' }), c('a', 'C3', 30, 0, { r: 5 })] },
  { caption: 'Con una figura diventa 7: è sette e mezzo reale, pagato doppio.', badge: 'REALE ×2', items: [c('m', 'D10', -30, 0, { r: -5, hl: 'gold' }), c('b', 'C8', 30, 0, { r: 5, hl: 'gold' })] },
]

function TombolaRules() {
  return (
    <>
      <Section title="Come si gioca">
        <List
          items={[
            'Si gioca solo a Natale: torna ogni anno dal 16 dicembre al 6 gennaio. Da 2 a 6, con gli amici o coi bot.',
            'Ognuno compra da 1 a 3 cartelle, 10 fiches l’una: le fiches vanno tutte nel piatto.',
            'Ogni cartella ha 15 numeri su 3 righe. I numeri li estrae Don Fiches, uno ogni 4 secondi, e dice la sua frase della smorfia napoletana.',
            'Le cartelle si segnano da sole. Chi ha il telefono che estrae può mettere in pausa; il Tabellone mostra tutti i numeri usciti.',
          ]}
        />
      </Section>
      <Section title="Premi">
        <List
          items={[
            'Ambo (2 numeri sulla stessa riga) 10% del piatto, terno 15%, quaterna 20%, cinquina (riga intera) 25%, tombola (tutta la cartella) 30%.',
            'I premi vanno in ordine: prima l’ambo, poi il terno, e così via. Se due fanno lo stesso premio con lo stesso numero, si dividono la vincita.',
            'Alla fine vince chi ha più fiches nette (premi vinti meno le cartelle comprate).',
          ]}
        />
      </Section>
    </>
  )
}

function BlackjackRules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          text={
            <List
              items={[
                'Da 1 a 6 giocatori, tutti contro il banco, che gioca da solo. Si usa il mazzo francese (due mazzi mescolati a ogni mano).',
                'Ognuno parte con 100 fiches. A inizio mano punti quanto vuoi, da 1 fiche a tutte (i tasti veloci sono 5, 10, 25, 50 e tutto).',
                'Ricevi due carte scoperte; il banco ne ha una scoperta e una coperta.',
                'L’obiettivo è arrivare a 21 o andarci vicino senza superarlo. Se superi 21 hai sballato e perdi subito la puntata.',
                'Al tuo turno: Carta (ne chiedi un’altra), Sto (ti fermi), Raddoppia (raddoppi la puntata, prendi una sola carta e ti fermi), Dividi (con due carte dello stesso valore fai due mani, ognuna con la sua puntata; se dividi due assi ricevi una sola carta per mano).',
                'Quando tutti hanno finito, il banco scopre la sua carta e tira finché non arriva almeno a 17.',
              ]}
            />
          }
          demo={
            <Panel>
              <p className="mb-2 text-sm text-muted">Valore delle carte</p>
              <List items={['Dal 2 al 10: il loro numero.', 'Fante, Donna e Re: 10.', 'Asso: 1 oppure 11, come conviene.']} />
            </Panel>
          }
        />
      </Section>
      <Section title="Pagamenti">
        <List
          items={[
            'Blackjack (Asso + una carta da 10 con le prime due carte): vinci una volta e mezza la puntata (senza i mezzi).',
            'Se batti il banco, o il banco sballa, vinci quanto hai puntato.',
            'A pari punteggio riprendi la puntata. Se il banco ha più di te, la perdi.',
            'Da solo vinci la partita se alla fine hai più di 100 fiches; in più giocatori vince chi ne ha di più.',
          ]}
        />
      </Section>
    </>
  )
}

function SetteMezzoRules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          text={
            <List
              items={[
                'Mazzo da 40 carte, da 2 a 4 giocatori. Ognuno parte con 100 fiches e si gioca ognuno per sé.',
                'A turno un giocatore fa il banco: gioca contro tutti gli altri.',
                'All’inizio della mano ognuno riceve una carta coperta.',
                'Al tuo turno punti 5, 10 o 20 fiches, poi chiedi carta quante volte vuoi oppure stai.',
                'L’obiettivo è arrivare a 7 e mezzo o andarci vicino senza superarlo. Se superi 7 e mezzo hai sballato e perdi subito la puntata.',
                'Il banco gioca per ultimo e vede le carte scoperte di tutti.',
              ]}
            />
          }
          demo={<Storyboard frames={SETTE_FRAMES} />}
        />
      </Section>
      <Section title="Valori e pagamenti">
        <TwoCol
          text={
            <Panel>
              <p className="mb-3 text-sm text-muted">Valore delle carte:</p>
              <CardRow cards={['B1', 'B2', 'B5', 'B7', 'B8', 'B9', 'B10', 'D10']} labels={['1', '2', '5', '7', '½', '½', '½', 'matta']} />
              <List
                items={[
                  'Dall’Asso al 7 valgono il loro numero. Fante, Cavallo e Re valgono mezzo punto.',
                  'Se il banco sballa paga tutti quelli che non hanno sballato.',
                  'Altrimenti vince chi ha il punteggio più alto. A pari punteggio vince il banco.',
                  <><b className="text-oro">Sette e mezzo reale</b> (7 e mezzo con due sole carte) è pagato doppio. Vale anche per il banco: se perdi contro il suo reale paghi il doppio.</>,
                  'Il banco gira dopo ogni mano. La partita finisce dopo i giri scelti o quando qualcuno resta senza fiches: vince chi ne ha di più.',
                ]}
              />
            </Panel>
          }
          demo={<Storyboard frames={MATTA_FRAMES} />}
        />
      </Section>
      <Section title="Consigli da bar">
        <List
          items={[
            'Con 5 chiedere carta è testa o croce: metà delle carte ti fa sballare. Da 6 in su sono più della metà.',
            'Il pari va al banco: per battere un banco prudente serve stare alto.',
            'Se la carta coperta è un 7, una figura o la matta, punta forte.',
          ]}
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
                'Ognuno ha 12 pedine. Muove per primo chi ha i pezzi chiari (il bianco della dama classica).',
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
                <p className="mb-2 text-sm font-semibold text-mio">Se ci sono più prese possibili si sceglie, in ordine:</p>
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
        <List items={['Vince chi lascia l’avversario senza pezzi o senza mosse possibili.', 'È patta se si giocano 40 mosse a testa senza prese né promozioni.', 'Dal menu di pausa ti puoi arrendere o proporre la patta: finisce pari solo se l’altro accetta.']} />
      </Section>
    </>
  )
}

/* ---------------- Forza 4 ---------------- */

// sequenza della demo: [colonna, giocatore]; l'ultima mossa chiude la diagonale del Ciano
const F4_SEQ: [number, number][] = [[3, 0], [4, 1], [4, 0], [5, 1], [5, 0], [6, 1], [5, 0], [6, 1], [6, 0], [2, 1], [6, 0]]
const F4_CAPTIONS = ['Si lascia cadere un gettone in una colonna: scende fino in fondo.', 'A turno, un gettone a testa.', 'Vale in orizzontale, in verticale e in diagonale.', 'Quattro in fila: FORZA 4!']

function Forza4Demo() {
  const { colori } = PEZZI
  const [n, setN] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setN((x) => (x >= F4_SEQ.length + 3 ? 0 : x + 1)), 900)
    return () => clearInterval(id)
  }, [])
  const shown = F4_SEQ.slice(0, Math.min(n, F4_SEQ.length))
  const heights = Array(7).fill(0)
  const discs = shown.map(([c, pl]) => ({ c, r: 5 - heights[c]++, pl }))
  const done = n >= F4_SEQ.length
  const win = new Set(['3,5', '4,4', '5,3', '6,2'])
  const caption = done ? F4_CAPTIONS[3] : n < 2 ? F4_CAPTIONS[0] : n < 6 ? F4_CAPTIONS[1] : F4_CAPTIONS[2]
  const cell = 40
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative rounded-2xl border-2 border-terzo bg-fondo-950/70 p-2 shadow-[0_6px_16px_rgb(0_0_0/0.45)]" style={{ width: cell * 7 + 16, height: cell * 6 + 16 }}>
        {Array.from({ length: 42 }, (_, i) => (
          <span key={i} className="absolute rounded-full border border-terzo/40" style={{ left: 8 + (i % 7) * cell + 3, top: 8 + Math.floor(i / 7) * cell + 3, width: cell - 6, height: cell - 6 }} />
        ))}
        {discs.map((d, i) => (
          <motion.span
            key={i}
            className="absolute rounded-full"
            style={{
              left: 8 + d.c * cell + 4,
              top: 8 + d.r * cell + 4,
              width: cell - 8,
              height: cell - 8,
              background: colori[d.pl],
              boxShadow: done && d.pl === 0 && win.has(`${d.c},${d.r}`) ? '0 0 0 3px var(--oro), 0 0 16px var(--oro)' : `0 0 8px ${colori[d.pl]}66`,
            }}
            initial={{ y: -(d.r + 1) * cell }}
            animate={{ y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 15 }}
          />
        ))}
      </div>
      <p className="min-h-[2.5rem] text-center text-sm text-muted">{caption}</p>
    </div>
  )
}

function Forza4Rules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          text={
            <List
              items={[
                'Griglia verticale da 7 colonne e 6 righe, 21 gettoni a testa.',
                'Chi comincia lo decide la moneta. A turno si sceglie una colonna e il gettone cade nella prima casella libera dal basso.',
                'Vince chi mette per primo 4 gettoni in fila: orizzontale, verticale o diagonale.',
                'Se la griglia si riempie senza quaterne è patta.',
                'Il primo gettone della partita non può andare nella colonna centrale: chi inizia sarebbe troppo avvantaggiato. Dal secondo si può.',
                `Consiglio ${BRAND.daUno}: la colonna centrale vale oro, e occhio alle minacce doppie.`,
              ]}
            />
          }
          demo={<Forza4Demo />}
        />
      </Section>
    </>
  )
}

/* ---------------- Dadi bugiardi ---------------- */

const DADI_HANDS = [[1, 4, 4, 2, 6], [4, 3, 5, 5, 1], [2, 2, 6, 4, 3]]
const DADI_STEPS = [
  { text: 'Tutti agitano il bicchiere: ognuno vede solo i suoi 5 dadi.', bid: null as null | [number, number], reveal: false },
  { text: 'Il primo punta: “ci sono almeno 3 dadi da 4 sul tavolo”.', bid: [3, 4] as [number, number], reveal: false },
  { text: 'Il prossimo deve alzare: più dadi, oppure stesso numero e valore più alto.', bid: [4, 4] as [number, number], reveal: false },
  { text: '“Bugiardo!” Si alzano i bicchieri: i 4 e gli 1 (jolly) sono 6. La puntata era vera: chi ha dubitato perde un dado.', bid: [4, 4] as [number, number], reveal: true },
]

function DadiDemo() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % DADI_STEPS.length), 2600)
    return () => clearInterval(id)
  }, [])
  const st = DADI_STEPS[i]
  return (
    <div className="panno flex flex-col items-center gap-3 rounded-3xl p-4">
      <div className="flex w-full justify-around">
        {DADI_HANDS.map((h, p) => (
          <div key={p} className="flex flex-col items-center">
            <Cup color={tintaPosto(p)} n={5} lifted={st.reveal} shaking={i === 0} size={48} />
            {st.reveal && (
              <div className="-mt-5 flex gap-0.5">
                {h.map((d, k) => (
                  <Die key={k} v={d} size={18} hit={d === 4 || d === 1} dim={!(d === 4 || d === 1)} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="flex h-16 items-center">
        {st.bid && (
          <motion.div key={st.bid.join()} initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="flex items-center gap-2 rounded-2xl border-2 border-suo bg-fondo-950/80 px-4 py-1">
            <span className="font-display text-3xl">{st.bid[0]}</span>
            <span className="text-muted">×</span>
            <Die v={st.bid[1]} size={36} />
          </motion.div>
        )}
      </div>
      <p className="min-h-[3.5rem] text-center text-sm text-muted">{st.text}</p>
    </div>
  )
}

function DadiRules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          text={
            <List
              items={[
                'Da 2 a 6 giocatori, 5 dadi a testa nascosti sotto il bicchiere.',
                'A turno si punta su quanti dadi di un valore (dal 2 al 6) ci sono in totale sul tavolo, contando anche quelli degli altri.',
                'Gli 1 sono jolly: valgono come qualsiasi valore.',
                'Chi viene dopo può alzare (più dadi, oppure stesso numero con valore più alto) o dire “Bugiardo!”.',
                'Si scoprono i dadi: se la puntata era vera perde un dado chi ha dubitato, altrimenti chi ha puntato.',
                'Chi perde un dado apre il giro dopo. Chi resta senza dadi è fuori: vince l’ultimo con dadi in mano.',
              ]}
            />
          }
          demo={<DadiDemo />}
        />
      </Section>
      <Section title={`Consigli ${BRAND.daUno}`}>
        <List items={['In media un dado su tre vale per la puntata (il valore o il jolly).', 'Chi cambia valore di solito ne ha qualcuno sotto il bicchiere.', 'Con pochi dadi in gioco, le puntate alte sono quasi sempre bugie.', 'I gesti dei bot arrivano a caso: chi guarda di lato può mentire come dire il vero.']} />
      </Section>
    </>
  )
}

/* ---------------- Carte bugiarde ---------------- */

function BugieDemo() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % 4), 2400)
    return () => clearInterval(id)
  }, [])
  const caps = ['Esce la carta del tavolo: in questo giro si dicono solo Re.', 'Zio Lag posa 2 carte coperte: “Due Re!”', 'Nonna Ping non ci crede: “Bugiardo!”', 'Si girano: un Re e una Donna. Zio Lag mentiva e perde un gettone.']
  return (
    <div className="panno flex flex-col items-center gap-3 rounded-3xl p-4">
      <div className="flex h-36 items-center gap-6">
        <FrenchCard figure="K" suit="d" width={54} highlight="gold" style={{ rotate: -6 }} />
        <div className="relative h-28 w-24">
          {i >= 1 && (
            <>
              <motion.div className="absolute" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1, rotate: 6 }} style={{ left: 0, top: 6 }}>
                {i >= 3 ? <FrenchCard figure="K" suit="h" width={50} highlight="gold" /> : <CardView faceUp={false} width={50} />}
              </motion.div>
              <motion.div className="absolute" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1, rotate: 16 }} style={{ left: 24, top: 10 }}>
                {i >= 3 ? <FrenchCard figure="Q" suit="s" width={50} highlight="pink" /> : <CardView faceUp={false} width={50} />}
              </motion.div>
            </>
          )}
        </div>
      </div>
      {i === 2 && <span className="font-display text-2xl text-suo">BUGIARDO!</span>}
      <p className="min-h-[2.5rem] text-center text-sm text-muted">{caps[i]}</p>
    </div>
  )
}

function BugieRules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          text={
            <List
              items={[
                'Da 2 a 6 giocatori, 3 gettoni a testa. Mazzo francese di sole figure: Fanti, Donne, Re e 2 Jolly.',
                'A ogni giro si danno 5 carte a testa (4 se siete in 5 o 6) ed esce la carta del tavolo: Fante, Donna o Re.',
                'A turno si posano da 1 a 3 carte coperte dicendo che sono tutte del tipo del tavolo. Il Jolly vale sempre.',
                'Il giocatore dopo può crederci e giocare a sua volta, oppure dire “Bugiardo!” e far girare l’ultima giocata.',
                'Se c’era anche una sola carta sbagliata perde un gettone chi ha giocato, altrimenti chi ha dubitato.',
                'Dopo ogni sfida si rimescola e si riparte. Senza gettoni si è fuori: vince l’ultimo rimasto.',
              ]}
            />
          }
          demo={<BugieDemo />}
        />
      </Section>
      <Section title="Casi particolari">
        <List items={['Chi ha finito le carte salta il turno.', 'Se nessun altro ha più carte in mano, chi è di turno deve per forza andare a vedere.', 'I gesti dei bot arrivano a caso: chi guarda di lato può mentire come dire il vero.']} />
      </Section>
    </>
  )
}

/* ---------------- Rubamazzo ---------------- */

const RUBA_STEPS = [
  'In tavola ci sono carte scoperte; ognuno ha il suo mazzetto con la carta in cima visibile.',
  'Giochi un 5: in tavola c’è un 5, lo prendi e va sul tuo mazzetto.',
  'Nonna Ping ha un 7 in cima al mazzetto… tu giochi un 7:',
  'RUBATO! Tutto il suo mazzetto passa a te.',
]

function RubaDemo() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % RUBA_STEPS.length), 2300)
    return () => clearInterval(id)
  }, [])
  const W = 46
  const table: CardId[] = i === 0 ? ['C5', 'S2', 'B9'] : ['S2', 'B9']
  const myPile: CardId[] = i === 0 ? [] : i < 3 ? ['C5', 'D5'] : ['C5', 'D5', 'C1', 'S7', 'B7']
  const herPile: CardId[] = i < 3 ? ['C1', 'S7'] : []
  return (
    <LayoutGroup>
      <div className="panno flex flex-col items-center gap-3 rounded-3xl p-4">
        <div className="flex items-end gap-2">
          <span className="text-xs text-muted">Nonna Ping</span>
          <div className="relative" style={{ width: W, height: W * 1.6 }}>
            {herPile.map((c, k) => <CardView key={c} layoutId={`r-${c}`} card={c} width={W} className="absolute inset-0" style={{ rotate: k * 4 }} highlight={i === 2 && k === herPile.length - 1 ? 'pink' : null} />)}
            {!herPile.length && <div className="absolute inset-0 rounded-md border-2 border-dashed border-white/15" />}
          </div>
        </div>
        <div className="flex h-20 items-center gap-2">
          {table.map((c) => <CardView key={c} layoutId={`r-${c}`} card={c} width={W} />)}
        </div>
        <div className="flex items-end gap-3">
          <div className="relative" style={{ width: W, height: W * 1.6 }}>
            {myPile.map((c, k) => <CardView key={c} layoutId={`r-${c}`} card={c} width={W} className="absolute inset-0" style={{ rotate: k * 3 - 4 }} highlight={k === myPile.length - 1 ? 'blue' : null} />)}
            {!myPile.length && <div className="absolute inset-0 rounded-md border-2 border-dashed border-white/15" />}
          </div>
          <div className="flex gap-1">
            {i === 0 && <CardView layoutId="r-D5" card="D5" width={W} highlight="gold" />}
            {i < 3 && <CardView layoutId="r-B7" card="B7" width={W} highlight={i === 2 ? 'gold' : null} />}
          </div>
          <span className="text-xs text-muted">Tu</span>
        </div>
        {i === 3 && <motion.span className="font-display text-xl text-oro" initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1] }}>RUBATO!</motion.span>}
        <p className="min-h-[2.5rem] text-center text-sm text-muted">{RUBA_STEPS[i]}</p>
      </div>
    </LayoutGroup>
  )
}


function RubamazzoRules() {
  return (
    <Section title="Come si gioca">
      <TwoCol
        demo={<RubaDemo />}
        text={
      <List
        items={[
          'Da 2 a 4 giocatori, ognuno per sé. 3 carte a testa e 4 scoperte in tavola; quando finiscono le mani se ne danno altre 3.',
          'Giochi una carta: se in tavola c’è una carta dello stesso valore la prendi e la metti sul tuo mazzetto, con la tua sopra.',
          'Se invece la carta in cima al mazzetto di un avversario ha lo stesso valore, gli rubi tutto il mazzetto!',
          'Se non prendi niente, la carta resta in tavola.',
          'La carta in cima al tuo mazzetto la vedono tutti: occhio a non lasciare un valore facile da rubare.',
          'Finito il mazzo e giocate le ultime carte, vince chi ha il mazzetto più alto. Le carte rimaste in tavola non vanno a nessuno.',
        ]}
      />
        }
      />
    </Section>
  )
}

/* ---------------- Briscola chiamata ---------------- */

const CH_NAMES = ['Tu', 'Zio Lag', 'Nonna Ping', 'Prof', 'Marco']
const CH_STEPS: { bids: (string | null)[]; text: string; reveal?: boolean; suit?: boolean }[] = [
  { bids: ['Asso', null, null, null, null], text: 'Asta: si chiama un valore, sempre più basso…' },
  { bids: ['Asso', 'Tre', null, null, null], text: '…oppure si passa.' },
  { bids: ['Passo', 'Tre', 'Re', 'Passo', 'Passo'], text: 'Resta Nonna Ping col Re: ha vinto l’asta.' },
  { bids: [null, null, 'Re di Coppe', null, null], text: 'Sceglie Coppe: briscola a Coppe, e chi ha il Re di Coppe è il compagno segreto.', suit: true },
  { bids: [null, null, null, null, null], text: 'Il compagno si scopre solo quando gioca quella carta!', reveal: true },
]

function ChiamataDemo() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % CH_STEPS.length), 2300)
    return () => clearInterval(id)
  }, [])
  const st = CH_STEPS[i]
  const pos = [
    [50, 86],
    [12, 52],
    [24, 12],
    [76, 12],
    [88, 52],
  ]
  return (
    <div className="panno relative h-64 rounded-3xl">
      {CH_NAMES.map((nm, p) => (
        <div key={nm} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${pos[p][0]}%`, top: `${pos[p][1]}%` }}>
          <span className={clsx('rounded-full border px-2 py-0.5 text-xs', p === 2 && i >= 2 ? 'border-oro text-oro' : st.reveal && p === 4 ? 'border-suo text-suo' : 'border-white/20 text-muted')}>
            {p === 2 && i >= 2 ? '👑 ' : ''}
            {nm}
          </span>
          {st.bids[p] && (
            <motion.span key={`${i}-${p}`} className={clsx('mt-1 rounded-full px-2 py-0.5 font-display text-xs', st.bids[p] === 'Passo' ? 'bg-white/10 text-muted' : 'bg-oro/20 text-oro')} initial={{ scale: 0 }} animate={{ scale: 1 }}>
              {st.bids[p]}
            </motion.span>
          )}
        </div>
      ))}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        {st.suit && <motion.div initial={{ rotateY: 90 }} animate={{ rotateY: 0 }}><CardView card="C10" width={48} highlight="gold" /></motion.div>}
        {st.reveal && (
          <motion.div className="flex flex-col items-center" initial={{ x: 80, y: 0, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
            <CardView card="C10" width={48} highlight="pink" />
            <span className="mt-1 whitespace-nowrap font-display text-xs text-suo">Il compagno è Marco!</span>
          </motion.div>
        )}
      </div>
      <p className="absolute inset-x-3 bottom-[-3.2rem] min-h-[2.5rem] text-center text-sm text-muted">{st.text}</p>
    </div>
  )
}

function ChiamataRules() {
  return (
    <>
      <Section title="Come si gioca">
        <TwoCol
          demo={<div className="pb-14"><ChiamataDemo /></div>}
          text={
        <List
          items={[
            'In 5, con 8 carte a testa. Prima c’è l’asta: a turno si chiama un valore, sempre più basso (Asso, Tre, Re, Cavallo, Fante, 7, 6, 5, 4, 2), oppure si passa.',
            'Chi passa è fuori dall’asta. Chi resta per ultimo (o chi chiama il 2, il più basso) l’ha vinta: sceglie il seme, che diventa briscola. La prima mano la apre chi ha aperto l’asta.',
            'Chi ha in mano la carta chiamata è il suo compagno segreto: nessuno lo sa finché non la gioca. Se la carta ce l’ha il chiamante, gioca da solo contro tutti.',
            'Poi si gioca come la Briscola, senza pescare: 8 mani, chi vince la mano apre la successiva.',
            'Chiamante e compagno vincono con almeno 61 punti su 120; altrimenti vincono gli altri tre.',
          ]}
        />
          }
        />
      </Section>
      <Section title={`Consigli ${BRAND.daUno}`}>
        <List items={['Più scendi con la chiamata, più devi essere sicuro della tua mano.', 'Se sei il compagno segreto, aiuta il chiamante senza farti scoprire troppo presto.']} />
      </Section>
    </>
  )
}

/* ---------------- Battaglia navale ---------------- */

const NAV_SHOTS = [
  { cell: 12, hit: false, text: 'Spari nelle acque nemiche: acqua!' },
  { cell: 32, hit: true, text: 'Colpito! C’è una nave…' },
  { cell: 33, hit: true, text: 'Le navi sono dritte: provi accanto. Colpito ancora!' },
  { cell: 34, hit: true, text: 'Terzo colpo in fila…' },
]

function NavaleDemo() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % (NAV_SHOTS.length + 1)), 1800)
    return () => clearInterval(id)
  }, [])
  const done = NAV_SHOTS.slice(0, i)
  const sunk = i >= NAV_SHOTS.length
  const cell = 26
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="navale-sea relative" style={{ width: cell * 7 + 8, height: cell * 7 + 8 }}>
        <div className="navale-grid absolute inset-1" style={{ backgroundSize: `${cell}px ${cell}px` }} />
        {sunk && <motion.div className="absolute rounded-full border-2" style={{ left: 4 + 4 * cell + 2, top: 4 + 4 * cell + 3, width: cell * 3 - 4, height: cell - 6, borderColor: '#ff5d3b', boxShadow: '0 0 12px #ff5d3b', background: '#3a1610' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} />}
        {done.map((sh, k) => {
          const c = sh.cell % 7
          const r = Math.floor(sh.cell / 7)
          return (
            <motion.span
              key={k}
              className="absolute rounded-full"
              style={{ left: 4 + c * cell + cell * 0.2, top: 4 + r * cell + cell * 0.2, width: cell * 0.6, height: cell * 0.6, background: sh.hit ? 'radial-gradient(circle, var(--oro), #ff5d3b 60%, #8a1a10)' : 'color-mix(in srgb,var(--mio) 70%,transparent)', boxShadow: sh.hit ? '0 0 10px #ff5d3b' : undefined }}
              initial={{ scale: 0, y: -40 }}
              animate={{ scale: sh.hit ? [0, 1.8, 1] : [0, 1], y: 0 }}
              transition={{ duration: 0.5 }}
            />
          )
        })}
      </div>
      <p className="min-h-[2.5rem] text-center text-sm text-muted">{sunk ? 'Affondato! Vince chi affonda per primo tutta la flotta.' : (NAV_SHOTS[Math.max(0, i - 1)].text ?? '')}</p>
    </div>
  )
}

function NavaleRules() {
  return (
    <Section title="Come si gioca">
      <TwoCol
        demo={<NavaleDemo />}
        text={
      <List
        items={[
          'Griglia 10×10 a testa. Flotta: Portaerei (5), Corazzata (4), due Incrociatori (3) e Cacciatorpediniere (2).',
          'Prima schieri le navi: trascinale dove vuoi e tocca una nave due volte per ruotarla, oppure rimescolale a caso.',
          'Poi si spara un colpo a testa, a turno, nelle acque nemiche: “Acqua”, “Colpito” o “Affondato”.',
          'Vince chi affonda per primo tutta la flotta avversaria.',
          'Consiglio: quando colpisci, prova le caselle accanto; le navi sono dritte, in orizzontale o in verticale.',
        ]}
      />
        }
      />
    </Section>
  )
}


/* ---------------- Memory ---------------- */

const MEM_CARDS: CardId[] = ['C10', 'S1', 'D8', 'S1', 'C10', 'B9']
// passi: [carte scoperte, coppie prese, testo]
const MEM_STEPS: [number[], number[], string][] = [
  [[], [], 'Le carte sono coperte, a coppie uguali.'],
  [[0], [], 'Giri una carta…'],
  [[0, 1], [], '…e un’altra: non sono uguali.'],
  [[], [], 'Si ricoprono e tocca al prossimo. Ricordati dov’erano!'],
  [[1, 3], [], 'Il prossimo trova la coppia…'],
  [[], [1, 3], 'Coppia presa: la tiene e rigioca.'],
  [[0, 4], [1, 3], 'E con la memoria arriva anche la seconda!'],
  [[], [0, 1, 3, 4], 'Vince chi a fine partita ha più coppie.'],
]

function MemoryDemo() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % MEM_STEPS.length), 1700)
    return () => clearInterval(id)
  }, [])
  const [up, taken, text] = MEM_STEPS[i]
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="grid grid-cols-3 gap-2">
        {MEM_CARDS.map((c, k) => (
          <motion.div key={k} animate={{ opacity: taken.includes(k) ? 0.45 : 1, scale: taken.includes(k) ? 0.9 : 1 }} className="relative rounded-[10%/6.25%]" style={taken.includes(k) ? { boxShadow: `0 0 0 2px ${tintaPosto(k === 0 || k === 4 ? 0 : 1)}` } : undefined}>
            <CardView card={c} faceUp={up.includes(k) || taken.includes(k)} width={58} />
          </motion.div>
        ))}
      </div>
      <p className="min-h-10 max-w-[16rem] text-center text-sm text-muted">{text}</p>
    </div>
  )
}

function MemoryRules() {
  return (
    <Section title="Come si gioca">
      <TwoCol
        demo={<MemoryDemo />}
        text={
          <List
            items={[
              'Da 2 a 4 giocatori, contro i bot, online o passandovi il telefono. Si sceglie quante coppie: 8, 12 o 18.',
              'Al tuo turno giri due carte. Tutti le vedono.',
              'Se sono uguali prendi la coppia e giochi ancora; se sono diverse si ricoprono e tocca al prossimo.',
              'Vince chi ha più coppie quando il tavolo è vuoto.',
              'I bot ricordano più o meno: Zio Lag si scorda quasi tutto, il Professore non dimentica niente.',
            ]}
          />
        }
      />
    </Section>
  )
}

function IntesaRules() {
  return (
    <Section title="Come si gioca">
      <img src={`${import.meta.env.BASE_URL}art/covers/intesa.webp`} alt="" className="mb-4 w-full max-w-md rounded-2xl" />
      <List
        items={[
          'Da 2 a 6 giocatori. In 2 o 3 giocate insieme; da 4 in su due squadre (posti pari contro posti dispari).',
          'Sul tavolo: un telefono solo, lo tengono i suggeritori. In voce: ognuno col suo telefono, vicini o in chiamata.',
          'A ogni manche uno della squadra indovina e gli altri suggeriscono: una parola a testa, a turno, per arrivare alla parola segreta.',
          'Una manche dura 60 secondi. L’indovino preme Prenoto per rispondere: il tempo si ferma e i suggeritori dicono se è giusta (dopo 5 secondi vale come giusta).',
          'Giusta +1, sbagliata −1. Hai 3 Passo a manche (0 punti, 2 secondi di pausa).',
          'Raddoppio: 2 a partita per squadra, la parola dopo vale doppio (anche in negativo).',
          'Indizio irregolare (la parola stessa, un pezzo di lei, gesti): gli avversari premono Irregolare e la squadra perde 1 punto.',
          'Tre manche per squadra, a turno indovinano tutti. In caso di parità c’è lo spareggio: una parola, 15 secondi, vince chi la prende prima.',
          'Scritta (online, senza chiamata): i suggeritori scrivono un indizio a testa, a turno, entro 10 secondi; il gioco blocca la parola segreta e i suoi pezzi. L’indovino scrive la risposta: quando inizia a scrivere il tempo si ferma e ha 10 secondi. Manche da 90 secondi, spareggio da 20.',
          'Allenamento: da solo, 60 secondi. Due bot ti danno gli indizi una parola alla volta e tu scrivi la risposta. Ogni tanto è la Sfida del giorno, con le stesse parole per tutti.',
        ]}
      />
    </Section>
  )
}
