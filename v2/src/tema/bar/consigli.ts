import type { GameId } from '../../core/engine'

/**
 * I "Consigli da bar": si leggono tutti nelle Regole, e uno a caso sulle porte mentre si entra ("Lo sapevi?").
 * Le porte durano meno di due secondi: lì escono solo quelli corti (CORTO), gli altri restano nelle Regole.
 */
export const CORTO = 60
export const CONSIGLI: Record<GameId, string[]> = {
  briscola: ['I “carichi” sono Assi e Tre: non buttarli a caso.', 'I lisci servono a non regalare niente.', 'Tieni una briscola per i carichi dell’altro.', 'I punti sono 120: con 61 hai già vinto.'],
  scopa: ['Il settebello aiuta in tutto: carte, denari e primiera.', 'Nella primiera il 7 vale più di tutti, poi il 6.', 'Con 21 carte prese il punto delle carte è tuo.', 'L’ultima carta della smazzata non fa mai scopa.'],
  tressette: ['Il Tre è la più forte: usalo per prendere gli Assi.', 'L’ultima mano vale un punto in più.', 'Non hai il seme? Butta una carta che non vale niente.', 'In due, guarda cosa pesca l’altro: lo vedi.', 'Esci con una carta che vince di sicuro solo se nel seme c’è ancora un Asso da prendere.'],
  chiamata: ['Chi regala punti al chiamante forse è il compagno.', 'Al chiamante e al compagno servono 61 punti.', 'Più scendi con la chiamata, più devi essere sicuro della tua mano.', 'Se sei il compagno segreto, aiuta il chiamante senza farti scoprire troppo presto.'],
  rubamazzo: ['Occhio alla carta in cima al tuo mazzetto: la vedono tutti.', 'Se gli altri tre 7 sono usciti, il tuo 7 è al sicuro.'],
  settemezzo: ['Con 5 in mano, metà delle carte ti fa sballare.', 'Il pari va al banco.', 'Coperta un 7 o una figura? Punta forte.'],
  blackjack: ['Il banco non sceglie: tira finché non arriva a 17.', 'Due assi? Dividili sempre.'],
  dadi: ['Gli 1 valgono tutto: un dado su tre è quello giusto.', 'Chi cambia valore di solito ne ha qualcuno sotto il bicchiere.', 'Con pochi dadi in gioco, le puntate alte sono quasi sempre bugie.', 'I gesti dei bot arrivano a caso: chi guarda di lato può mentire come dire il vero.'],
  bugie: ['Il Jolly è sempre vero.', 'Basta una carta sbagliata e la bugia è scoperta.'],
  dama: ['La pedina non può mangiare la dama.', 'Tieni ferma l’ultima riga: lì nascono le dame dell’altro.'],
  forza4: ['La colonna in mezzo vale oro.', 'Due minacce insieme: l’altro ne ferma una sola.'],
  navale: ['Spara a scacchiera: nessuna nave ci sta in mezzo.', 'Colpito? Prova le caselle accanto.'],
  memory: ['Gira prima la carta che non conosci.'],
  intesa: ['Il Passo non toglie punti: ne hai tre a manche.'],
  tombola: ['La tombola vale il 30% del piatto.'],
}
