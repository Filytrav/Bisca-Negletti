import type { BotLevel, BotMood, Caratteri, Chi, Conto, Dialogo, Voce } from '../tipi'

/** Come parlano i personaggi della Sera da bar. Poche frasi corte, mai consigli e mai indizi sulle carte che hanno. */
export const VOCI: Record<BotLevel, Voce> = {
  facile: {
    inizio: ['Mi sentite? Mi vedete?', 'Un attimo, sto caricando.', 'Oggi la linea va benissimo.'],
    gioca: ['Aspetta… ecco.', 'Scusate il ritardo.', 'Ecco, è partita.', 'L’avevo giocata un minuto fa.'],
    bene: ['Visto? Zero ritardo!', 'Arrivata in tempo!', 'Con la linea buona non mi ferma nessuno!'],
    male: ['Colpa del router!', 'Mi è saltata la linea!', 'No, avevo schiacciato l’altra!'],
  },
  medio: {
    inizio: ['Vi ho portato i biscotti.', 'Fate i bravi, che vi vedo.', 'Chi vuole il caffè?'],
    gioca: ['Questa te la regala la nonna.', 'Hai mangiato, oggi?', 'Senza occhiali, eh.', 'Tieni, tesoro.'],
    bene: ['Eh, l’esperienza…', 'Grazie, tesoro.', 'La nonna ne sa una più di voi.'],
    male: ['Alla nonna, poi!', 'Ma guarda che educazione!', 'E io che ti facevo le lasagne.'],
  },
  difficile: {
    inizio: ['Cominciamo la lezione.', 'Prendete appunti.', 'Ho già fatto i conti.'],
    gioca: ['Come volevasi dimostrare.', 'Procediamo.', 'Statisticamente corretto.', 'Segue dal teorema.'],
    bene: ['Era nei calcoli.', 'Elementare.', 'Voto: dieci.'],
    male: ['Anomalia statistica.', 'Devo rivedere il modello.', 'Impossibile. Ricalcolo.'],
  },
}
/** chi ha un carattere commenta a modo suo le prese grosse (le altre frasi sono in moods.ts) */
export const VOCI_CARATTERE: Record<BotMood, Pick<Voce, 'bene' | 'male'>> = {
  prudente: { bene: ['Piano piano si arriva.', 'Che bellezza, senza correre.'], male: ['Ahia, lo sapevo.', 'Dovevo starmene buona.'] },
  spericolato: { bene: ['Boom, tutto mio!', 'Ancora, ancora!'], male: ['La prossima la raddoppio!', 'Mi sto solo scaldando.'] },
  bugiardo: { bene: ['Fortuna, giuro.', 'Non guardatemi così.'], male: ['Era tutto previsto.', 'Ve l’ho lasciata io.'] },
}

/** i caratteri che si possono dare a un bot, coi loro nomi */
export const MOODS: Caratteri ={
  prudente: {
    label: 'Prudente',
    emoji: '🛡️',
    name: 'Zia Cautela',
    short: 'Cautela',
    text: 'Rischia poco e aspetta il tuo errore.',
    quote: 'Chi va piano arriva a riscuotere.',
    lines: {
      inizio: ['Con calma, eh.', 'Io non ho fretta.', 'Prima guardo, poi gioco.'],
      gioca: ['Pianino pianino…', 'Meglio non strafare.', 'Vado sul sicuro.'],
      punta: ['Poco, ma buono.', 'Non mi allargo.', 'Il minimo indispensabile.'],
      accusa: ['Questa non mi torna.', 'Fammi controllare…', 'Mi sa che esageri.'],
      carta: ['Solo una, piccola.', 'Oddio, va bene, una.'],
      sto: ['Mi accontento.', 'Per me va bene così.', 'Non si sa mai.'],
      vince: ['La pazienza paga.', 'Visto? Senza correre.'],
      perde: ['Lo sapevo, ho rischiato troppo.', 'La prossima volta resto a casa.'],
    },
  },
  spericolato: {
    label: 'Spericolato',
    emoji: '🔥',
    name: 'Cugino All-In',
    short: 'All-In',
    text: 'Attacca sempre e rischia volentieri.',
    quote: 'Se non rischi, che sei venuto a fare?',
    lines: {
      inizio: ['Si va a tutta!', 'Oggi sbanco.', 'Tenetevi forte!'],
      gioca: ['Boom!', 'E andiamo!', 'Tutto dentro!'],
      punta: ['Alzo!', 'Troppo poco per me.', 'Chi mi ferma?'],
      accusa: ['Ma quando mai!', 'Scopri, scopri!', 'Non ci casco!'],
      carta: ['Ancora! Ancora!', 'Un’altra, dai!'],
      sto: ['Mi fermo, ma mi costa.', 'Ok, adesso tocca a voi.'],
      vince: ['Ve l’avevo detto!', 'Chi non risica non rosica!'],
      perde: ['Rifacciamo, doppio o niente!', 'È stato bellissimo lo stesso.'],
    },
  },
  bugiardo: {
    label: 'Bugiardo',
    emoji: '🎭',
    name: 'Don Frottola',
    short: 'Frottola',
    text: 'Bluffa spesso e cerca di confonderti.',
    quote: 'Io? Mai detta una bugia in vita mia.',
    lines: {
      inizio: ['Giuro che gioco pulito.', 'Fidati di me.', 'Oggi solo verità.'],
      gioca: ['Guarda che faccia onesta.', 'Tutto regolare.', 'Parola mia.'],
      punta: ['Giuro su mia nonna.', 'Mai stato così sincero.', 'Fidati, dai.'],
      accusa: ['Tra bugiardi ci si riconosce.', 'A me non la racconti.'],
      carta: ['Una carta, per amicizia.', 'Mi serve proprio questa… forse.'],
      sto: ['Ho un punto che non ti dico.', 'Vai pure tu. Pensaci bene.'],
      vince: ['Non ho barato. Quasi.', 'La verità vince sempre, no?'],
      perde: ['Vi ho fatto vincere io.', 'Tutto calcolato.'],
    },
  },
}

/** si parlano tra loro, come al bar */
export const DIALOGHI: Dialogo[] = [
  // Zio Lag e Nonna Ping
  { tra: ['facile', 'medio'], b: ['Nonna, ti è caduta una carta.', 'Dove, tesoro?', 'Niente, volevo vedere le tue.', 'Lag, arrivi tardi pure a guardare.'], fine: 'offeso' },
  { tra: ['medio', 'facile'], b: ['Lag, tocca a te da un’ora.', 'A me risulta un secondo.', 'Risulta male, tesoro.'], fine: 'offeso' },
  { tra: ['medio', 'facile'], b: ['Hai mangiato?', 'Sta caricando il panino.', 'Povero figlio.'] },
  // Zio Lag e Prof. Glitch
  { tra: ['facile', 'difficile'], b: ['Prof, chi vince stasera?', 'Io, al 97 per cento.', 'E il 3 che avanza?', 'Cortesia.'], fine: 'offeso' },
  { tra: ['difficile', 'facile'], b: ['Hai otto secondi di ritardo.', 'Nel 2009 ne avevo dodici.', 'Un progresso notevole.'], fine: 'ride' },
  // Nonna Ping e Prof. Glitch
  { tra: ['difficile', 'medio'], b: ['Nonna, il metodo vuole rigore.', 'Io uso il mattarello.', 'Metodo valido.'], fine: 'ride' },
  { tra: ['medio', 'difficile'], b: ['Prof, copriti che è freddo.', 'Il camice è termico.', 'È un lenzuolo, tesoro.'], fine: 'offeso' },
  // Zia Cautela
  { tra: ['prudente', 'medio'], b: ['Ping, chiudi la porta che fa corrente.', 'È già chiusa.', 'Allora chiudila meglio.'] },
  { tra: ['prudente', 'facile'], b: ['Lag, vai piano.', 'Più piano di così mi scollego.', 'Ecco, bravo.'], fine: 'ride' },
  { tra: ['difficile', 'prudente'], b: ['La fortuna non esiste.', 'Io intanto tocco ferro.', 'Statisticamente non serve.', 'E io tocco lo stesso.'] },
  // Cugino All-In
  { tra: ['spericolato', 'prudente'], b: ['Zia, mi presti venti euro?', 'Ti ho prestato la macchina.', 'Appunto, servono per la macchina.'], fine: 'offeso' },
  { tra: ['prudente', 'spericolato'], b: ['Metti giù quei gomiti.', 'Zia, è la mia mossa speciale.', 'È maleducazione.'], fine: 'offeso' },
  { tra: ['spericolato', 'medio'], b: ['Nonna, punto tutto!', 'Non si punta niente, qui.', 'Allora punto il doppio!'], fine: 'offeso' },
  { tra: ['difficile', 'spericolato'], b: ['Hai mai letto le regole?', 'Aspetto che esca il film.', 'Ne soffro.'], fine: 'ride' },
  { tra: ['spericolato', 'facile'], b: ['Zio, sei un fulmine!', 'Grazie!', 'Era ironico.', 'Arrivato adesso.'], fine: 'ride' },
  // Don Frottola
  { tra: ['bugiardo', 'medio'], b: ['Da giovane ho battuto un campione.', 'Sì, a rubamazzo, e aveva sei anni.', 'Era molto alto.'], fine: 'ride' },
  { tra: ['bugiardo', 'prudente'], b: ['Signora, di me si può fidare.', 'L’ultima volta mi è sparito l’ombrello.', 'Lo sto custodendo.'], fine: 'offeso' },
  { tra: ['difficile', 'bugiardo'], b: ['Lei mente nel 100% dei casi.', 'Non è vero.', 'Ecco, 101.'], fine: 'offeso' },
  { tra: ['bugiardo', 'spericolato'], b: ['Ti vendo il segreto per vincere.', 'Quanto vuoi?', 'Un caffè.', 'Due! Rilancio!'], fine: 'ride' },
  { tra: ['bugiardo', 'facile'], b: ['Zio, la tua linea va benissimo.', 'Davvero?', 'No.'], fine: 'offeso' },
  // stesso personaggio, due sedie
  { tra: ['facile', 'facile'], b: ['Ma tu chi sei?', 'Sono te, con un po’ di ritardo.', 'Ah, ecco perché.'], fine: 'ride' },
  { tra: ['medio', 'medio'], b: ['Bella quella maglia.', 'L’ho fatta io.', 'Anch’io.'], fine: 'ride' },
  { tra: ['difficile', 'difficile'], b: ['Lei è in errore, collega.', 'No, lei è in errore.', 'Finalmente una discussione seria.'] },
  { tra: ['prudente', 'prudente'], b: ['Prego, prima lei.', 'No no, si figuri.', 'Ci faranno chiudere il bar.'] },
  { tra: ['spericolato', 'spericolato'], b: ['Tutto!', 'Il doppio di tutto!', 'Mi piaci, cugino.'], fine: 'ride' },
  { tra: ['bugiardo', 'bugiardo'], b: ['Io dico sempre la verità.', 'Io pure.', 'Che bella serata tra gente onesta.'], fine: 'ride' },
]

/** come ti accoglie chi se lo ricorda: {io} sono le sue vittorie, {tu} le tue */
export const CONTO: Record<Chi, Conto> = {
  facile: { sopra: ['Siamo {io} a {tu} per me. Appena si aggiorna.'], sotto: ['{tu} a {io} per te. Era la linea.', 'Ancora tu? {tu} a {io}, me lo ricordo.'], pari: ['{tu} pari. Connessi alla pari.'] },
  medio: { sopra: ['{io} a {tu} per la nonna, tesoro.', 'Sei qui per la rivincita? Siamo {io} a {tu}.'], sotto: ['{tu} a {io}. Stasera niente biscotti.', 'Ti ho lasciato vincere: {tu} a {io}.'], pari: ['{tu} pari. Vediamo chi sparecchia.'] },
  difficile: { sopra: ['{io} a {tu}. I dati parlano chiaro.'], sotto: ['{tu} a {io}. Campione non significativo.', '{tu} a {io}: anomalia da correggere.'], pari: ['{tu} pari. Equilibrio instabile.'] },
  prudente: { sopra: ['{io} a {tu} per me. Non mi monto la testa.'], sotto: ['{tu} a {io}. Io intanto lo segno.'], pari: ['{tu} pari. Lasciamo tutto così?'] },
  spericolato: { sopra: ['{io} a {tu}! Raddoppiamo?'], sotto: ['{tu} a {io}? Stasera ribalto tutto!'], pari: ['{tu} pari! Chi perde paga da bere!'] },
  bugiardo: { sopra: ['Siamo {io} a {tu}, e stavolta è vero.'], sotto: ['Siamo dieci a zero per me. Come {tu} a {io}?'], pari: ['{tu} pari, ma io ero distratto.'] },
}

/** i manifesti: chi ti batte tre volte di fila è ricercato, e ognuno per i fatti suoi */
export const RICERCATI: Record<Chi, string> = {
  facile: 'Vince anche quando è scollegato',
  medio: 'Spenna i nipoti col sorriso',
  difficile: 'Conta le carte e se ne vanta',
  prudente: 'Vince senza mai rischiare',
  spericolato: 'Punta tutto e gli va pure bene',
  bugiardo: 'Giura che non è stato lui',
}
/** quanto si riscuote */
export const TAGLIA = '3 birre'

/** fine partita: nel locale chi perde paga il giro. `tu` = ha perso chi guarda */
export const PAGA = { tu: 'Paghi tu da bere', uno: (n: string) => `${n} paga da bere`, tanti: 'Gli altri pagano da bere' }

/** cosa risponde chi si prende qualcosa addosso (play/Throws.tsx) */
export const RISPOSTE: Record<Chi, Record<'pomodoro' | 'ciabatta' | 'rosa', string[]>> = {
  facile: { pomodoro: ['Ma sei serio? Ero in lag!', 'Lo schivo… ah, è già arrivato.'], ciabatta: ['Ahia! L’ho sentita adesso.', 'Questa mi ha scollegato.'], rosa: ['Per me? Sta ancora caricando.', 'Bella. Arriva anche il vaso?'] },
  medio: { pomodoro: ['Quello era per il sugo!', 'Adesso pulisci tu, tesoro.'], ciabatta: ['Quella ciabatta la conosco. È mia.', 'Te la riporto io. Di corsa.'], rosa: ['Che caro. Ma hai mangiato?', 'La metto vicino ai centrini.'] },
  difficile: { pomodoro: ['Traiettoria pessima. Voto: quattro.', 'Il camice era pulito.'], ciabatta: ['Numero di piede: 43. Ti ho scoperto.', 'Questo non è un metodo scientifico.'], rosa: ['Corruzione del docente. Accettata.', 'Grazie. Il voto non cambia.'] },
  prudente: { pomodoro: ['Lo sapevo che dovevo portare l’ombrello.', 'E se era acerbo? Mi facevi male!'], ciabatta: ['Piano! Qui qualcuno si fa male.', 'E adesso cammini scalzo? Ti raffreddi.'], rosa: ['Ha le spine? Meglio i guanti.', 'Che pensiero. Dov’è la fregatura?'] },
  spericolato: { pomodoro: ['Ancora! Tirane due!', 'Mancato! Cioè, quasi.'], ciabatta: ['Tienila, io punto l’altra!', 'Bel tiro. Doppio o niente?'], rosa: ['Una sola? Io ne volevo cento.', 'La punto tutta!'] },
  bugiardo: { pomodoro: ['Non mi hai preso. Giuro.', 'È il mio colore, grazie.'], ciabatta: ['Stavo giusto cercando la seconda.', 'Non ho sentito niente. Ahi.'], rosa: ['Per me? Che gentile. Non cambia niente.', 'Me ne regalano tutti i giorni.'] },
}

/** cosa dice chi esce con la bottiglia (play/Bottiglia.tsx) */
export const COMINCIO: Record<Chi, string> = {
  facile: 'Tocca a me? Da quanto?',
  medio: 'Comincia la nonna, zitti tutti.',
  difficile: 'Lo avevo previsto.',
  prudente: 'Proprio io? Oddio.',
  spericolato: 'Si parte fortissimo!',
  bugiardo: 'Giuro che non l’ho spinta.',
}
