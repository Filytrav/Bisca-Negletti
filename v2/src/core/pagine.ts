import type { Blocco } from './testi'

/**
 * I testi di Crediti e Privacy, a blocchi, com'escono col gioco. Dal bancone (scheda Testi) si cambiano, si aggiungono e si tolgono
 * senza pubblicare: lì restano solo i blocchi toccati, quindi cambiando questo file gli altri si aggiornano da soli.
 * Come si scrive: righe che cominciano con "- " per gli elenchi, una riga vuota tra due paragrafi, **grassetto**, [scritta](indirizzo).
 * {gioco}, {autore}, {contatto} e {gruppo} diventano quelli veri.
 */

/** quando è cambiata la Privacy l'ultima volta qui: va aggiornata insieme al testo */
export const AGGIORNATA = '2 gennaio 2027'

export const CREDITI: Blocco[] = [
  {
    id: 'disegni',
    titolo: 'Disegni e codice',
    testo: `Personaggi, carte e copertine sono immagini generate con l’IA (Gemini di Google) e poi ritoccate. Il codice è scritto con Claude di Anthropic, e la sala è costruita con Blender.

I personaggi sono inventati: se somigliano a qualcuno, offre lui.`,
  },
  {
    id: 'suoni',
    titolo: 'Suoni e musica',
    licenza: ['crediti-audio.txt', 'Licenze dei suoni'],
    testo: `- Carte, fiches e nocche sul tavolo: doc_dos, dal gioco PokerTH
- Strumenti musicali: FluidR3 GM, di Frank Wen e Toby Smithe
- Brusio del bar: Joseph Sardin, BigSoundBank (CC0)
- Alcuni effetti: SFX Kit di Wyzowl (CC0)`,
  },
  {
    id: 'caratteri',
    titolo: 'Caratteri',
    licenza: ['licenza-caratteri.txt', 'Licenza dei caratteri (OFL)'],
    testo: `- Lilita One, di Juan Montoreano
- Russo One, di Jovanny Lemonad
- Rubik, di Hubert & Fischer e altri
- Gochi Hand, di Huerta Tipográfica`,
  },
  {
    id: 'programmi',
    titolo: 'Programmi liberi',
    licenza: ['licenze.md', 'Tutte le licenze'],
    testo: 'Il gioco sta in piedi grazie a React, Three.js, React Three Fiber, Motion, Zustand, Firebase, Lucide e altri progetti aperti.',
  },
]

export const PRIVACY_IN_BREVE = 'In breve: niente pubblicità, niente strumenti che ti seguono, niente dati venduti. Si salva quello che serve per giocare e ritrovare i tuoi progressi, e puoi cancellarlo da solo.'

/** Cosa salva il gioco, dove e per quanto. Se cambia quello che si salva (src/online), va cambiato anche qui. */
export const PRIVACY: Blocco[] = [
  {
    id: 'chi',
    titolo: 'Chi tiene i dati',
    testo: `{gioco} è un gioco gratuito fatto da **{autore}**, che è il titolare del trattamento.

Per domande e richieste: {contatto}.`,
  },
  {
    id: 'cosa',
    titolo: 'Cosa si salva online',
    testo: `- **Account**: nick e password. L’email non serve. Se cambi nick si salvano anche quello con cui ti sei iscritto e il giorno del cambio. La password la custodisce Google in forma protetta, e nessuno la può leggere. Se crei un codice di recupero, se ne salva anche una copia che si apre solo con quel codice.
- **Se entri con Google**: Google ci passa nome, email e foto del tuo account. Servono solo per farti entrare: gli altri giocatori non li vedono.
- **Se entri con Discord**: Discord ci dice il tuo nome, il tuo numero e se sei nel nostro server. Se colleghi l’account, si salva una copia di nick e password che si apre solo entrando con quel Discord.
- **Profilo e progressi**: nick, avatar, impostazioni, amici, statistiche, i conti degli ultimi tre mesi, medaglie, coppe, punteggi, risultati contro gli altri, le ultime 12 persone con cui hai giocato online e l’elenco delle ultime 60 partite, che vedi solo tu. Si salvano anche se giochi solo col nick, sotto un numero a caso.
- **Partite online**: posti, mosse, chat, reazioni e voti della stanza, inviti, tornei a cui ti iscrivi, e se in quel momento sei collegato.
- **Errori e segnalazioni**: quando il gioco si rompe, o tocchi “Segnala un problema”, si salvano versione, tipo di dispositivo e browser, misure dello schermo, scritte che si vedevano, partita aperta e quello che scrivi tu. Niente foto.
- **Conteggi**: quante partite si fanno ogni giorno e a che gioco, senza dire chi le ha fatte.
- **Medaglie date o tolte a mano**: quale, a chi e quando. Il nick non si scrive, solo il numero del profilo.
- **Nick cambiati da noi e account bloccati**: nick, numero del profilo e quando.
- **Chi aiuta a gestire il gioco**: nick, numero del profilo, da quando, e le modifiche che fa.`,
  },
  {
    id: 'vede',
    titolo: 'Chi li vede',
    testo: `- **Chi gioca online** vede il tuo nick, l’avatar, le statistiche e se sei collegato. Il profilo salvato, con dentro anche impostazioni, lista degli amici e con chi hai giocato di recente, può essere letto da chi usa il gioco: non usare un nick che dica chi sei, se non vuoi.
- **Chi è nella tua stanza**, anche solo a guardare, legge la chat.
- **Chi fa il gioco** legge errori e segnalazioni, per sistemarli. Vede anche i profili, le stanze aperte con chi c’è seduto e quanta gente è collegata. Può chiudere una stanza bloccata, correggere le medaglie, cambiare un nick offensivo e togliere dalle partite online chi le rovina agli altri. L’elenco delle tue partite non lo apre. Può dare questi permessi ad altri account, per farsi aiutare.

Non li diamo a nessun altro, tranne ai servizi che fanno funzionare il gioco, qui sotto.`,
  },
  {
    id: 'dove',
    titolo: 'Dove stanno',
    testo: `- **Google Firebase** tiene account, profili e partite. Gli accessi passano da server negli Stati Uniti, le stanze stanno in Europa. Per sicurezza Google conserva gli indirizzi IP da qualche giorno a qualche settimana.
- **GitHub Pages** ospita il sito e, come ogni sito, riceve l’indirizzo IP di chi lo apre.
- **Discord**, solo se apri il gioco da lì o entri con Discord. Sul tuo stato si può vedere a cosa giochi: si spegne nelle Impostazioni. Se chi ospita lo lascia acceso, nel nostro canale Discord vanno nomi e punti delle partite finite. Ci vanno anche le foto che mandi tu.
- **Cloudflare** fa da ponte con Discord: riceve la richiesta di accesso, i risultati e le foto, e non ne tiene copia.

Google e GitHub possono trattare dati negli Stati Uniti, con le garanzie previste dalle regole europee: [privacy di Firebase](https://firebase.google.com/support/privacy), [privacy di GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).`,
  },
  {
    id: 'dispositivo',
    titolo: 'Sul tuo dispositivo',
    testo: `Il gioco tiene in memoria impostazioni, progressi, partita in sospeso e accesso. Servono a farlo funzionare: non ci sono cookie di pubblicità né strumenti che ti seguono, quindi non c’è niente da accettare.

Contro i bot si può giocare anche senza rete.`,
  },
  {
    id: 'quanto',
    titolo: 'Per quanto tempo',
    testo: `- **Account, profilo e progressi**: finché non li cancelli. Se giochi da ospite e poi entri in un account che avevi già, il profilo da ospite si cancella.
- **Stanze e chat**: di solito spariscono quando esce l’ultimo o quando chi ospita ne apre un’altra. Se una partita si interrompe possono restare più a lungo. Quelle con calma restano finché si giocano, poi una settimana.
- **Errori e segnalazioni**: si tengono solo gli ultimi 10 errori e le ultime 6 segnalazioni.
- **Modifiche di chi gestisce il gioco**: circa tre mesi.
- **Copie di sicurezza**: ogni tanto si salva una copia privata di profili e tornei, per rimediare a un guasto. Le password non ci sono.`,
  },
  {
    id: 'cancellare',
    titolo: 'Cancellare tutto',
    testo: `Vai in [Impostazioni, Account](/impostazioni?scheda=account) e tocca “Cancella tutto”: spariscono account, profilo, progressi e segnalazioni. Google toglie i dati dell’account anche dalle sue copie entro 180 giorni.

Restano il tuo posto senza nome nei tornei già giocati e il tuo nick nei risultati di chi ha giocato contro di te. Se ti è stata data o tolta una medaglia a mano, o ti è stato cambiato il nick o bloccato l’account, resta anche quella riga nei nostri registri. Per toglierti anche da lì, o dalle nostre copie di sicurezza, scrivi a {contatto}.`,
  },
  {
    id: 'diritti',
    titolo: 'I tuoi diritti',
    testo: `Puoi chiedere di vedere i tuoi dati, averne una copia, correggerli, cancellarli, limitarne l’uso o opporti. Se pensi che qualcosa non vada puoi rivolgerti al [Garante per la protezione dei dati personali](https://www.garanteprivacy.it).

I dati di gioco si usano per darti il servizio che chiedi. Errori e protezione dagli abusi si basano sul legittimo interesse a tenere il gioco funzionante. Non si prendono decisioni automatiche su di te.

**Età**: per creare un account servono almeno 14 anni. Se ne hai meno, fallo fare a un genitore.`,
  },
]
