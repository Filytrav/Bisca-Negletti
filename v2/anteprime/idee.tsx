import type { ReactNode } from 'react'
import { Asta, BandeNere, Buio, Catena, Clessidra, Contatore, Coppia, Figure, InGroppa, Lampada, Lazo, Martelletto, Mezzogiorno, Rastrello, Scoppia, Scuoti, Svuota } from './giochi'
import { Apertura, Bancone, Battute, Chiacchiere, Conto, ContoTesti, Finestra, Gatto, Interruttori, Moviola, MoviolaSopra, Muro, Onde, Orologio, Ricercato, Silenzio, Tic, TicTesti, Vizi } from './locale'
import { Scritta } from './attrezzi'
import { Brindisi, Gettoni, Lavagna, Porte, Pugno, Scopa, Spizzica, Tappi, Taglio } from './scene'

export interface Dito { tira: number | null; premi: boolean | null; seme: number }
export interface Idea {
  nome: string
  gruppo: 'Durante le partite' | 'I personaggi' | 'Il locale' | 'Schermate e funzioni'
  quando: string
  idea: string
  dura: number
  nodo: (x: Dito) => ReactNode
  /** scritte sopra alla scena */
  sopra?: () => ReactNode
  /** si comanda col dito */
  dito?: 'tira' | 'premi'
  semi?: boolean
}
const P = 'Durante le partite', G = 'I personaggi', L = 'Il locale', F = 'Schermate e funzioni'
export const IDEE: Idea[] = [
  { gruppo: P, nome: 'La scopa vera', quando: 'Scopa, quando svuoti il tavolo', idea: 'Una scopa di saggina dà due colpetti e spazza le carte nel tuo mazzetto.', dura: 5200, nodo: () => <Scopa />, sopra: () => <Scritta testo="SCOPA!" dopo={2500} /> },
  { gruppo: P, nome: 'La spizzicata', quando: 'Sette e mezzo e Blackjack, carta decisiva', idea: 'La carta la scopri tu, piano piano, trascinando in su col dito. Prova!', dura: 7600, dito: 'tira', nodo: ({ tira }) => <Spizzica tira={tira} /> },
  { gruppo: P, nome: 'Il brindisi', quando: 'Quando finisce in pareggio', idea: 'Due boccali si scontrano davanti al tavolo e la schiuma schizza.', dura: 4800, nodo: () => <Brindisi />, sopra: () => <Scritta testo="CIN CIN!" dopo={1600} /> },
  { gruppo: P, nome: 'La lavagna', quando: 'Fine smazzata, al posto del riquadro', idea: 'Dal soffitto scende la lavagna del bar e i punti si scrivono col gesso.', dura: 7600, nodo: () => <Lavagna /> },
  { gruppo: P, nome: 'Il taglio di briscola', quando: 'Briscola, quando prendi un carico tagliando', idea: 'Ogni seme colpisce a modo suo.', dura: 4300, semi: true, nodo: ({ seme }) => <Taglio seme={seme} /> },
  { gruppo: P, nome: 'Il pugno sul tavolo', quando: 'Quando un avversario perde una presa grossa', idea: 'Batte il pugno, le carte saltano davvero e lui mette il muso.', dura: 5000, nodo: () => <Pugno /> },
  { gruppo: F, nome: 'Le porte del locale', quando: 'Quando entri in una partita', idea: 'Spingi le porte e ti trovi davanti al tavolo.', dura: 4600, nodo: () => <Porte /> },
  { gruppo: P, nome: 'Tappi, non coriandoli', quando: 'A fine partita, quando vinci', idea: 'Piovono tappi di bottiglia che rimbalzano sul tavolo.', dura: 5200, nodo: () => <Tappi /> },
  { gruppo: P, nome: 'Gettoni da bar', quando: 'Forza 4 e Dama, nel tema Sera da bar', idea: 'A sinistra quelli di adesso, a destra avorio e rosso. Cambierebbero anche i nomi Ciano e Magenta.', dura: 9000, nodo: () => <Gettoni /> },
  { gruppo: P, nome: 'Mezzogiorno di fuoco', quando: 'Tressette e Briscola, se l’ultima presa decide tutto', idea: 'Bande nere, campana, occhi contro occhi. Poi la carta. Prenderebbe il posto del testa a testa di oggi.', dura: 6300, nodo: () => <Mezzogiorno />, sopra: () => <BandeNere /> },
  { gruppo: P, nome: 'Le figure si alzano', quando: 'Giochi di carte, sui re e sulle carte più forti', idea: 'Cali il re e il disegno si alza in piedi dalla carta, come in un libro che si apre.', dura: 5600, nodo: () => <Figure /> },
  { gruppo: P, nome: 'Il lazo', quando: 'Rubamazzo, quando rubi il mazzo', idea: 'Un lazo gira in aria, prende il mazzo dell’altro e te lo trascina a casa.', dura: 5000, nodo: () => <Lazo /> },
  { gruppo: P, nome: 'Il rastrello del banco', quando: 'Blackjack, quando vinci una mano grossa', idea: 'Don Fiches ti spinge le pile di fiches col rastrello, come al casinò.', dura: 5000, nodo: () => <Rastrello /> },
  { gruppo: P, nome: 'Il bicchiere lo scuoti tu', quando: 'Dadi, a ogni lancio', idea: 'Tieni il dito premuto per scuotere e alzalo per sbattere il bicchiere. Prova!', dura: 6000, dito: 'premi', nodo: ({ premi }) => <Scuoti premi={premi} /> },
  { gruppo: P, nome: 'In groppa al siluro', quando: 'Navale, sul colpo che affonda una nave', idea: 'La camera corre dietro al siluro a pelo d’acqua, fino al botto.', dura: 6200, nodo: () => <InGroppa /> },
  { gruppo: P, nome: 'La coppia che si ritrova', quando: 'Memory, quando trovi una coppia', idea: 'Le due carte si corrono incontro, si danno una spallata e vanno nel tuo mazzo.', dura: 4800, nodo: () => <Coppia /> },
  { gruppo: P, nome: 'Sotto la lampada', quando: 'Carte bugiarde e Dadi, quando qualcuno dubita', idea: 'Un interrogatorio: buio, lampada in faccia, sudore. Poi si gira la carta.', dura: 6200, nodo: () => <Lampada />, sopra: () => <Buio /> },
  { gruppo: P, nome: 'La mangiata a catena', quando: 'Dama, quando mangi più pedine di fila', idea: 'Ogni pedina colpisce più forte e suona più alta. Le mangiate volano via dalla damiera.', dura: 5400, nodo: () => <Catena />, sopra: () => <Contatore /> },
  { gruppo: P, nome: 'Si svuota la griglia', quando: 'Forza 4, a fine partita', idea: 'Si apre la barra sotto e i gettoni cascano tutti sul tavolo, come nel gioco vero.', dura: 5200, nodo: () => <Svuota /> },
  { gruppo: P, nome: 'La clessidra', quando: 'Intesa, al posto dell’anello del tempo', idea: 'La sabbia scende davvero. Negli ultimi secondi trema, poi suona il campanello.', dura: 7600, nodo: () => <Clessidra /> },
  { gruppo: P, nome: 'Aggiudicato!', quando: 'Briscola chiamata, quando finisce l’asta', idea: 'Tre colpi di martelletto e la chiamata è di chi ha offerto di più.', dura: 6200, nodo: () => <Martelletto />, sopra: () => <Asta /> },
  { gruppo: P, nome: 'Scoppia la gabbia', quando: 'Tombola, quando qualcuno fa tombola', idea: 'La gabbia trema, scoppia e le palline invadono il tavolo.', dura: 5400, nodo: () => <Scoppia />, sopra: () => <Scritta testo="TOMBOLA!" dopo={1700} /> },
  { gruppo: G, nome: 'Ognuno col suo vizio', quando: 'Mentre aspettano il loro turno', idea: 'Zio Lag beve la birra, Nonna Ping fa la sciarpa, Prof. Glitch sorseggia il caffè.', dura: 7600, nodo: () => <Vizi /> },
  { gruppo: G, nome: 'Si parlano tra loro', quando: 'Nelle partite in tre o più, ogni tanto', idea: 'Non parlano solo con te: si punzecchiano, si rispondono e fanno le facce.', dura: 9200, nodo: () => <Chiacchiere />, sopra: () => <Battute /> },
  { gruppo: G, nome: 'Il tic che tradisce', quando: 'Carte bugiarde e Dadi', idea: 'Ogni bot ha un vizio quando bluffa. Se lo scopri, lo batti. Rende i bot un po’ più facili da leggere.', dura: 7000, nodo: () => <Tic />, sopra: () => <TicTesti /> },
  { gruppo: G, nome: 'Il conto in sospeso', quando: 'Quando ritrovi un bot già battuto', idea: 'I bot si ricordano di te: tengono il conto delle partite e te lo rinfacciano.', dura: 6200, nodo: () => <Conto />, sopra: () => <ContoTesti /> },
  { gruppo: L, nome: 'Il bancone è vivo', quando: 'Dietro al tavolo e nella Home', idea: 'Un barista pulisce e fa scivolare i boccali. Qui fa la parte Don Fiches: il barista vero lo disegni con Gemini.', dura: 5400, nodo: () => <Bancone /> },
  { gruppo: L, nome: 'Il gatto del bar', quando: 'Di rado, tra una mano e l’altra', idea: 'Passeggia sul tavolo e dà una zampata a una carta già giocata. Non cambia la partita. È una bozza, si ridisegna.', dura: 6400, nodo: () => <Gatto /> },
  { gruppo: L, nome: 'Fuori dalla finestra', quando: 'Sempre, seguendo l’ora vera', idea: 'Se da te è sera, fuori è sera. Ogni tanto piove o nevica, e si sente.', dura: 7200, nodo: () => <Finestra />, sopra: () => <Orologio /> },
  { gruppo: L, nome: 'Il bar si zittisce', quando: 'Sulla carta che decide la partita', idea: 'Sotto c’è il brusio del locale. Al momento giusto tacciono tutti. Ascoltala col volume alto.', dura: 6600, nodo: () => <Silenzio />, sopra: () => <Onde /> },
  { gruppo: F, nome: 'Ricercato', quando: 'Tornei, prima di ogni sfida', idea: 'L’avversario arriva su un manifesto da western, con la sua colpa e la taglia.', dura: 5000, nodo: () => <Ricercato /> },
  { gruppo: F, nome: 'Il muro dei ricordi', quando: 'Nel Profilo', idea: 'Una bacheca del bar con le foto dei tuoi momenti migliori, la coppa e le medaglie.', dura: 6400, nodo: () => <Muro /> },
  { gruppo: F, nome: 'La moviola', quando: 'A fine partita', idea: 'Rivedi il colpo più bello al rallentatore, da un’altra angolazione.', dura: 6800, nodo: () => <Moviola />, sopra: () => <MoviolaSopra /> },
  { gruppo: F, nome: 'Si accendono le luci', quando: 'Quando apri il gioco', idea: 'Il bar è buio. Scattano gli interruttori uno alla volta e la compagnia è già al tavolo.', dura: 6000, nodo: () => <Apertura />, sopra: () => <Interruttori /> },
]
export const GRUPPI = [P, G, L, F] as const
