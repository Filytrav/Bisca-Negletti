import { Link, useLocation } from 'react-router-dom'
import { AUTORE, BRAND, CONTATTO } from '../tema'
import { Panel, Screen } from '../ui/Screen'

/** quando è cambiato il testo l'ultima volta: va aggiornato insieme al testo */
const AGGIORNATA = '28 dicembre 2026'

/** dati che mette Filippo in tema/bar/crediti.ts: finché mancano si vede, così non si esce senza */
export const Manca = ({ cosa }: { cosa: string }) => <b className="text-suo">[{cosa}: da scrivere prima dell’uscita]</b>

function Pezzo({ titolo, children }: { titolo: string; children: React.ReactNode }) {
  return (
    <Panel className="mb-5 break-inside-avoid">
      <h2 className="mb-2 font-display text-xl">{titolo}</h2>
      <div className="space-y-2 text-sm leading-relaxed [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>
    </Panel>
  )
}

/** Cosa salva il gioco, dove e per quanto. Se cambia quello che si salva (src/online), va cambiato anche qui. */
export default function Privacy() {
  const da = (useLocation().state as { da?: string } | null)?.da ?? '/impostazioni'
  const contatto = CONTATTO ? <a href={`mailto:${CONTATTO}`} className="inline-block max-w-full text-mio underline [overflow-wrap:anywhere]">{CONTATTO}</a> : <Manca cosa="email" />
  return (
    <Screen title="Privacy" back={da}>
      <p className="mb-4 text-sm text-muted">In breve: niente pubblicità, niente strumenti che ti seguono, niente dati venduti. Si salva quello che serve per giocare e ritrovare i tuoi progressi, e puoi cancellarlo da solo.</p>
      <div className="gap-5 md:columns-2">
        <Pezzo titolo="Chi tiene i dati">
          <p>{BRAND.siteName} è un gioco gratuito fatto da {AUTORE ? <b>{AUTORE}</b> : <Manca cosa="nome e cognome" />}, che è il titolare del trattamento.</p>
          <p>Per domande e richieste: {contatto}.</p>
        </Pezzo>

        <Pezzo titolo="Cosa si salva online">
          <ul>
            <li><b>Account</b>: nick e password. L’email non serve. Se cambi nick si salvano anche quello con cui ti sei iscritto e il giorno del cambio. La password la custodisce Google in forma protetta, e nessuno la può leggere. Se crei un codice di recupero, se ne salva anche una copia che si apre solo con quel codice.</li>
            <li><b>Se entri con Google</b>: Google ci passa nome, email e foto del tuo account. Servono solo per farti entrare: gli altri giocatori non li vedono.</li>
            <li><b>Se entri con Discord</b>: Discord ci dice il tuo nome, il tuo numero e se sei nel nostro server. Se colleghi l’account, si salva una copia di nick e password che si apre solo entrando con quel Discord.</li>
            <li><b>Profilo e progressi</b>: nick, avatar, impostazioni, amici, statistiche, medaglie, coppe, punteggi, risultati contro gli altri, le ultime 12 persone con cui hai giocato online e l’elenco delle ultime 60 partite, che vedi solo tu. Si salvano anche se giochi solo col nick, sotto un numero a caso.</li>
            <li><b>Partite online</b>: posti, mosse, chat e reazioni della stanza, inviti, tornei a cui ti iscrivi, e se in quel momento sei collegato.</li>
            <li><b>Errori e segnalazioni</b>: quando il gioco si rompe, o tocchi “Segnala un problema”, si salvano versione, tipo di dispositivo e browser, misure dello schermo, scritte che si vedevano, partita aperta e quello che scrivi tu. Niente foto.</li>
            <li><b>Conteggi</b>: quante partite si fanno ogni giorno e a che gioco, senza dire chi le ha fatte.</li>
            <li><b>Medaglie date o tolte a mano</b>: quale, a chi e quando. Il nick non si scrive, solo il numero del profilo.</li>
            <li><b>Chi aiuta a gestire il gioco</b>: nick, numero del profilo e da quando.</li>
          </ul>
        </Pezzo>

        <Pezzo titolo="Chi li vede">
          <ul>
            <li><b>Chi gioca online</b> vede il tuo nick, l’avatar, le statistiche e se sei collegato. Il profilo salvato, con dentro anche impostazioni, lista degli amici e con chi hai giocato di recente, può essere letto da chi usa il gioco: non usare un nick che dica chi sei, se non vuoi.</li>
            <li><b>Chi è nella tua stanza</b>, anche solo a guardare, legge la chat.</li>
            <li><b>Chi fa il gioco</b> legge errori e segnalazioni, per sistemarli. Vede anche i profili, le stanze aperte con chi c’è seduto e quanta gente è collegata, può chiudere una stanza bloccata e correggere le medaglie. L’elenco delle tue partite non lo apre. Può dare questi permessi ad altri account, per farsi aiutare.</li>
          </ul>
          <p>Non li diamo a nessun altro, tranne ai servizi che fanno funzionare il gioco, qui sotto.</p>
        </Pezzo>

        <Pezzo titolo="Dove stanno">
          <ul>
            <li><b>Google Firebase</b> tiene account, profili e partite. Gli accessi passano da server negli Stati Uniti, le stanze stanno in Europa. Per sicurezza Google conserva gli indirizzi IP da qualche giorno a qualche settimana.</li>
            <li><b>GitHub Pages</b> ospita il sito e, come ogni sito, riceve l’indirizzo IP di chi lo apre.</li>
            <li><b>Discord</b>, solo se apri il gioco da lì o entri con Discord. Sul tuo stato si può vedere a cosa giochi: si spegne nelle Impostazioni. Se chi ospita lo lascia acceso, nel nostro canale Discord vanno nomi e punti delle partite finite. Ci vanno anche le foto che mandi tu.</li>
            <li><b>Cloudflare</b> fa da ponte con Discord: riceve la richiesta di accesso, i risultati e le foto, e non ne tiene copia.</li>
          </ul>
          <p>Google e GitHub possono trattare dati negli Stati Uniti, con le garanzie previste dalle regole europee: <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noreferrer" className="text-mio underline">privacy di Firebase</a>, <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noreferrer" className="text-mio underline">privacy di GitHub</a>.</p>
        </Pezzo>

        <Pezzo titolo="Sul tuo dispositivo">
          <p>Il gioco tiene in memoria impostazioni, progressi, partita in sospeso e accesso. Servono a farlo funzionare: non ci sono cookie di pubblicità né strumenti che ti seguono, quindi non c’è niente da accettare.</p>
          <p>Contro i bot si può giocare anche senza rete.</p>
        </Pezzo>

        <Pezzo titolo="Per quanto tempo">
          <ul>
            <li><b>Account, profilo e progressi</b>: finché non li cancelli. Se giochi da ospite e poi entri in un account che avevi già, il profilo da ospite si cancella.</li>
            <li><b>Stanze e chat</b>: di solito spariscono quando esce l’ultimo o quando chi ospita ne apre un’altra. Se una partita si interrompe possono restare più a lungo. Quelle con calma restano finché si giocano, poi una settimana.</li>
            <li><b>Errori e segnalazioni</b>: si tengono solo gli ultimi 10 errori e le ultime 6 segnalazioni.</li>
            <li><b>Copie di sicurezza</b>: ogni tanto si salva una copia privata di profili e tornei, per rimediare a un guasto. Le password non ci sono.</li>
          </ul>
        </Pezzo>

        <Pezzo titolo="Cancellare tutto">
          <p>Vai in <Link to="/impostazioni?scheda=account" className="text-mio underline">Impostazioni, Account</Link> e tocca “Cancella tutto”: spariscono account, profilo, progressi e segnalazioni. Google toglie i dati dell’account anche dalle sue copie entro 180 giorni.</p>
          <p>Restano il tuo posto senza nome nei tornei già giocati e il tuo nick nei risultati di chi ha giocato contro di te e, se ti è stata data o tolta una medaglia a mano, il numero del tuo vecchio profilo in quel registro. Per toglierlo anche da lì, o dalle nostre copie di sicurezza, scrivi a {contatto}.</p>
        </Pezzo>

        <Pezzo titolo="I tuoi diritti">
          <p>Puoi chiedere di vedere i tuoi dati, averne una copia, correggerli, cancellarli, limitarne l’uso o opporti. Se pensi che qualcosa non vada puoi rivolgerti al <a href="https://www.garanteprivacy.it" target="_blank" rel="noreferrer" className="text-mio underline">Garante per la protezione dei dati personali</a>.</p>
          <p>I dati di gioco si usano per darti il servizio che chiedi. Errori e protezione dagli abusi si basano sul legittimo interesse a tenere il gioco funzionante. Non si prendono decisioni automatiche su di te.</p>
          <p><b>Età</b>: per creare un account servono almeno 14 anni. Se ne hai meno, fallo fare a un genitore.</p>
        </Pezzo>
      </div>
      <p className="text-center text-xs text-muted">Aggiornata il {AGGIORNATA}. Se cambia qualcosa di importante lo scriviamo nelle Novità.</p>
    </Screen>
  )
}
