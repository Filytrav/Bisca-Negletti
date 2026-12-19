import type { GameId } from './engine'

/** giochi che hanno la versione con i poteri (Sala dei poteri) */
export const POWER_GAMES: GameId[] = ['navale', 'forza4', 'dama', 'briscola']

/** come funzionano i poteri di ogni gioco (schermata di scelta e prima partita) */
export const POWER_RULES: Record<string, [string, string][]> = {
  navale: [
    ['Radar ⚡3', 'Ti dice quante caselle di nave ci sono in un quadrato 3×3. Non perdi il turno.'],
    ['Scudo ⚡3', 'Protegge una tua nave: il prossimo colpo che la prende rimbalza. Non perdi il turno.'],
    ['Bomba ⚡4', 'Colpisce 5 caselle a croce.'],
    ['Siluro ⚡4', 'Lo lanci lungo una riga (parte da sinistra) o lungo una colonna (parte dall’alto): si ferma sulla prima nave che trova.'],
  ],
  forza4: [
    ['Blocco ⚡3', 'L’avversario non può usare una colonna nel suo prossimo turno. Non perdi il turno.'],
    ['Bomba ⚡4', 'Fa saltare un gettone avversario: quelli sopra cadono giù (e possono fare quaterna!).'],
    ['Jolly ⚡5', 'Un gettone che vale per tutti e due: chi chiude la quaterna con il jolly vince.'],
  ],
  briscola: [
    ['Sbircia ⚡3', 'Vedi una carta a caso della mano avversaria (resta scoperta solo per te).'],
    ['Cambio ⚡6', 'Prendi la briscola scoperta in fondo al mazzo e ci metti una tua carta. Il seme di briscola non cambia.'],
    ['Raddoppio ⚡5', 'Se vinci la presa in corso, i suoi punti contano doppio.'],
  ],
  dama: [
    ['Corazza ⚡3', 'Un tuo pezzo non si può mangiare per due turni dell’avversario. Non perdi il turno.'],
    ['Scambio ⚡4', 'Due tuoi pezzi diversi (una pedina e una dama) si scambiano di casa. Vale come mossa.'],
    ['Doppio passo ⚡5', 'Dopo la prossima mossa giochi ancora una volta.'],
  ],
}
export const POWER_CHARGE: Record<string, string> = {
  navale: '+1 ogni due colpi a segno di fila',
  forza4: '+1 quando fai un tris o chiudi una quaterna all’avversario',
  dama: '+1 ogni volta che mangi',
  briscola: '+1 quando prendi una mano da 10 punti o più',
}
