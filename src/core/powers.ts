import type { GameId } from './engine'

/** giochi che hanno la versione con i poteri (Sala dei poteri) */
export const POWER_GAMES: GameId[] = ['navale', 'forza4', 'dama', 'briscola']

/** come funzionano i poteri di ogni gioco (schermata di scelta e prima partita) */
export const POWER_RULES: Record<string, [string, string][]> = {
  navale: [
    ['Radar ⚡2', 'Ti dice quante caselle di nave ci sono in un quadrato 3×3. Non perdi il turno.'],
    ['Scudo ⚡2', 'Protegge una tua nave: il prossimo colpo che la prende rimbalza. Non perdi il turno.'],
    ['Bomba ⚡3', 'Colpisce 5 caselle a croce.'],
    ['Siluro ⚡4', 'Parte da sinistra lungo una riga e si ferma sulla prima nave che trova.'],
  ],
  forza4: [
    ['Blocco ⚡2', 'L’avversario non può usare una colonna nel suo prossimo turno. Non perdi il turno.'],
    ['Bomba ⚡3', 'Fa saltare un gettone avversario: quelli sopra cadono giù (e possono fare quaterna!).'],
    ['Jolly ⚡4', 'Un gettone che vale per tutti e due: chi chiude la quaterna con il jolly vince.'],
  ],
  briscola: [
    ['Sbircia ⚡2', 'Vedi una carta a caso della mano avversaria (resta scoperta solo per te).'],
    ['Cambio ⚡3', 'Prendi la briscola scoperta in fondo al mazzo e ci metti una tua carta. Il seme di briscola non cambia.'],
    ['Raddoppio ⚡4', 'Se vinci la presa in corso, i suoi punti contano doppio.'],
  ],
  dama: [
    ['Corazza ⚡2', 'Un tuo pezzo non si può mangiare per due turni dell’avversario. Non perdi il turno.'],
    ['Scambio ⚡3', 'Due tuoi pezzi diversi (una pedina e una dama) si scambiano di casa. Vale come mossa.'],
    ['Doppio passo ⚡4', 'Dopo la prossima mossa giochi ancora una volta.'],
  ],
}
export const POWER_CHARGE: Record<string, string> = {
  navale: '+1 ogni due colpi a segno di fila',
  forza4: '+1 quando fai un tris o chiudi una quaterna all’avversario',
  dama: '+1 ogni volta che mangi',
  briscola: '+1 quando prendi una mano da 10 punti o più',
}
