import type { GameId } from './engine'

/** giochi che hanno la versione con i poteri (Sala dei poteri) */
export const POWER_GAMES: GameId[] = ['navale', 'forza4', 'dama', 'briscola', 'scopa', 'dadi', 'memory']

/** poteri di ogni gioco: codice nel motore, nome, costo e cosa fa */
export const POWER_INFO: Record<string, { id: string; name: string; cost: number; text: string }[]> = {
  navale: [
    { id: 'radar', name: 'Radar', cost: 3, text: 'Ti dice quante caselle di nave ci sono in un quadrato 3×3. Non perdi il turno.' },
    { id: 'shield', name: 'Scudo', cost: 3, text: 'Protegge una tua nave: il prossimo colpo che la prende rimbalza. Massimo 3 a partita. Non perdi il turno.' },
    { id: 'bomb', name: 'Bomba', cost: 4, text: 'Colpisce 5 caselle a croce. Massimo 3 a partita.' },
    { id: 'torpedo', name: 'Siluro', cost: 6, text: 'Uno solo a partita. Lo lanci lungo una riga (parte da sinistra) o lungo una colonna (parte dall’alto): si ferma sulla prima nave che trova.' },
    { id: 'move', name: 'Manovra', cost: 5, text: 'Sposti una tua nave mai colpita dove l’avversario non ha ancora sparato. Non perdi il turno.' },
  ],
  forza4: [
    { id: 'block', name: 'Blocco', cost: 3, text: 'L’avversario non può usare una colonna nel suo prossimo turno (se è l’unica libera, il blocco non vale). Non perdi il turno.' },
    { id: 'bomb', name: 'Bomba', cost: 4, text: 'Fa saltare un gettone avversario: quelli sopra cadono giù (e possono fare quaterna!).' },
    { id: 'jolly', name: 'Jolly', cost: 5, text: 'Un gettone che vale per tutti e due: chi chiude la quaterna con il jolly vince.' },
    { id: 'wall', name: 'Muro', cost: 3, text: 'Un gettone grigio che non vale per nessuno. Vale come mossa.' },
    { id: 'under', name: 'Dal basso', cost: 4, text: 'Infili il tuo gettone da sotto e tutta la colonna sale. Vale come mossa.' },
  ],
  briscola: [
    { id: 'peek', name: 'Sbircia', cost: 3, text: 'Vedi una carta a caso della mano avversaria (resta scoperta solo per te).' },
    { id: 'swap', name: 'Cambio', cost: 6, text: 'Prendi la briscola scoperta in fondo al mazzo e ci metti una tua carta. Il seme di briscola non cambia.' },
    { id: 'double', name: 'Raddoppio', cost: 5, text: 'Se vinci la presa in corso, i suoi punti contano doppio.' },
    { id: 'redraw', name: 'Scarto', cost: 4, text: 'Rimetti una tua carta nel mazzo e ne peschi un’altra. Poi giochi.' },
    { id: 'insure', name: 'Assicurazione', cost: 6, text: 'Una sola a partita. Se perdi la presa in corso, i punti della tua carta restano a te. Si attiva prima di giocarla.' },
  ],
  dama: [
    { id: 'armor', name: 'Corazza', cost: 3, text: 'Un tuo pezzo non si può mangiare per due turni dell’avversario. Non perdi il turno.' },
    { id: 'swap', name: 'Scambio', cost: 4, text: 'Due tuoi pezzi diversi (una pedina e una dama) si scambiano di casa. Vale come mossa.' },
    { id: 'double', name: 'Doppio passo', cost: 6, text: 'Dopo la prossima mossa giochi ancora una volta.' },
    { id: 'freeze', name: 'Gelo', cost: 4, text: 'Un pezzo avversario non si muove nel suo prossimo turno (se è l’unico che può muoversi, il gelo non vale). Non perdi il turno.' },
    { id: 'retreat', name: 'Ritirata', cost: 4, text: 'Una tua pedina torna indietro di una casa. Vale come mossa.' },
  ],
  scopa: [
    { id: 'peek', name: 'Sbircia', cost: 3, text: 'Vedi una carta a caso della mano avversaria (resta scoperta solo per te). Poi giochi.' },
    { id: 'magnet', name: 'Calamita', cost: 5, text: 'Scambi una tua carta con una del tavolo, poi giochi. In quel turno non puoi fare scopa.' },
    { id: 'gold', name: 'Scopa d’oro', cost: 6, text: 'La tua prossima scopa vale 2 punti. Resta pronta finché non la fai.' },
    { id: 'redraw', name: 'Scarto', cost: 4, text: 'Rimetti una tua carta nel mazzo e ne peschi un’altra. Poi giochi.' },
    { id: 'lock', name: 'Lucchetto', cost: 4, text: 'Blocchi una carta del tavolo: chi gioca dopo di te non può prenderla in quel turno.' },
  ],
  dadi: [
    { id: 'peek', name: 'Occhiata', cost: 3, text: 'Vedi un dado di chi ha puntato prima di te. Se apri tu, un dado a caso di un avversario.' },
    { id: 'reroll', name: 'Nuovi dadi', cost: 5, text: 'Ritiri tutti i tuoi dadi. Poi punti o dai del bugiardo.' },
    { id: 'chute', name: 'Paracadute', cost: 6, text: 'Se perdi questo giro non perdi il dado. Vale solo per il giro in corso.' },
    { id: 'nojoker', name: 'Niente jolly', cost: 5, text: 'Uno solo a partita. In questo giro gli 1 non valgono come jolly, per nessuno. Vale anche per la puntata già fatta.' },
    { id: 'extra', name: 'Dado in più', cost: 5, text: 'Tiri un dado in più, solo per questo giro.' },
  ],
  memory: [
    { id: 'peek', name: 'Lampo', cost: 3, text: 'Guardi una carta coperta da solo. Gli altri vedono quale, ma non cosa c’è.' },
    { id: 'swap', name: 'Mescola', cost: 4, text: 'Scambi di posto due carte coperte, prima di girare la prima. Gli altri sanno che l’hai fatto, ma non quali.' },
    { id: 'bis', name: 'Bis', cost: 5, text: 'Uno solo a partita. Se in questo turno sbagli coppia, giochi ancora.' },
    { id: 'lock', name: 'Lucchetto', cost: 4, text: 'Blocchi una carta coperta: chi gioca dopo di te non può girarla in quel turno.' },
    { id: 'third', name: 'Terza carta', cost: 5, text: 'Se le prime due carte sono diverse ne giri una terza: vale la coppia con una delle due.' },
  ],
}
/** [nome e costo, spiegazione]: per il Regolamento */
export const POWER_RULES: Record<string, [string, string][]> = Object.fromEntries(Object.entries(POWER_INFO).map(([g, l]) => [g, l.map((p) => [`${p.name} ⚡${p.cost}`, p.text])]))
export const POWER_CHARGE: Record<string, string> = {
  navale: '+1 ogni due colpi a segno di fila',
  forza4: '+1 quando fai un tris o chiudi una quaterna all’avversario',
  dama: '+1 ogni volta che mangi',
  briscola: '+1 quando prendi una mano da 10 punti o più',
  scopa: '+1 per ogni scopa',
  dadi: '+1 se smascheri un bugiardo',
  memory: '+1 se sbagli coppia',
}
/** ogni quanto si guadagna 1 energia */
export const powerEvery = (g: GameId) => (g === 'briscola' ? 'a ogni mano' : g === 'scopa' ? 'ogni due carte che giochi' : g === 'memory' ? 'a ogni tentativo' : 'a ogni tuo turno')
