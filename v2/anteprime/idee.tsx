import type { ReactNode } from 'react'
import { CartaChePesa, CartaTesti, Figura, FiguraTesti, Finestra, ORE, Penombra, Pugno, PugnoTesti, Ricercato, RicercatoTesti, Silenzio, Tic, TicTesti } from './scene'

export interface Idea {
  nome: string
  /** com'era andata la prima volta */
  prima: string
  quando: string
  serve: string
  cambia: string
  dura: number
  nodo: (scelta: number) => ReactNode
  /** scritte sopra alla scena */
  sopra?: () => ReactNode
  /** versioni da guardare una per una */
  scelte?: string[]
}
/** Le 7 idee rimaste fuori il 25/12, ripensate. L'ordine non si cambia: i voti sono legati al numero. */
export const IDEE: Idea[] = [
  { nome: 'La carta che pesa', prima: 'Era la spizzicata. Avevi detto No.', quando: 'Sette e mezzo e Blackjack, solo se la carta può farti sballare', serve: 'Dà un secondo di tensione quando ti giochi tutto su una carta.', cambia: 'Non devi più trascinare col dito: l’angolo si alza da solo, poi la carta si gira. Dura 3 secondi e capita di rado.', dura: 7600, nodo: () => <CartaChePesa />, sopra: () => <CartaTesti /> },
  { nome: 'Il pugno vero', prima: 'Avevi detto Forse: “metterei un vero pugno”.', quando: 'Quando un avversario perde una presa grossa, una volta a partita', serve: 'Fa vedere che l’avversario ci tiene: perdere una mano grossa gli brucia.', cambia: 'La camera scende sul tavolo e arriva un pugno intero, con la sua manica. Saltano carte e boccale.', dura: 5200, nodo: () => <Pugno />, sopra: () => <PugnoTesti /> },
  { nome: 'La figura di carta', prima: 'Erano le figure che si alzano. Avevi detto Forse: “eccessiva a ogni carta”.', quando: 'Solo se chiudi la partita con un Fante, un Cavallo o un Re', serve: 'Dà un premio a chi chiude con una figura, e fa vedere i disegni del mazzo.', cambia: 'Al massimo una volta a partita. Niente fascio di luce: salta fuori come nei libri di carta, fa l’inchino e si richiude.', dura: 6400, nodo: () => <Figura />, sopra: () => <FiguraTesti /> },
  { nome: 'Il tic che non dice niente', prima: 'Avevi detto Forse: “trovi il pattern e vinci sempre”.', quando: 'Dadi bugiardi e Carte bugiarde', serve: 'Rende gli avversari più umani e ti fa venire il dubbio.', cambia: 'Il gesto arriva a caso, che dica il vero o no: non c’è uno schema da imparare. Ognuno ha il suo, Zio Lag guarda di lato.', dura: 8900, nodo: () => <Tic />, sopra: () => <TicTesti /> },
  { nome: 'La finestra', prima: 'Avevi detto Forse, senza una nota.', quando: 'Sempre, in fondo alla sala', serve: 'Il locale cambia con l’ora vera del tuo telefono: se giochi di sera, fuori è sera.', cambia: 'Più piccola, con la tendina da bar e gente che passa. La sua luce arriva sul tavolo. Neve solo d’inverno.', dura: 6500, scelte: ORE, nodo: (k) => <Finestra ora={k} /> },
  { nome: 'Il bar zitto', prima: 'Avevi detto Forse: “si crea troppo casino”.', quando: 'Solo sull’ultima carta che decide la partita', serve: 'Il silenzio improvviso ti dice che quella carta conta più delle altre.', cambia: 'Tolti battiti, scritte e rallentatore. Resta una cosa sola: il brusio si ferma e la sala va in penombra per 2 secondi.', dura: 5600, nodo: () => <Silenzio />, sopra: () => <Penombra /> },
  { nome: 'Ricercato', prima: 'Avevi detto Forse: “non ho capito”.', quando: 'Quando lo stesso avversario ti batte 3 volte di fila', serve: 'È una rivincita: ti ricorda chi ti batte sempre e ti fa venire voglia di riprovarci.', cambia: 'Ora si vede tutta la storia: esce il manifesto, lo batti, arriva il timbro. Resta appeso nel tuo Profilo finché non lo prendi.', dura: 8200, nodo: () => <Ricercato />, sopra: () => <RicercatoTesti /> },
]
