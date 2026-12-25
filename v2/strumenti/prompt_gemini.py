#!/usr/bin/env python3
"""Pagina coi prompt per rifare le immagini con Gemini: python3 strumenti/prompt_gemini.py <cartella di uscita>

Ogni prompt è già completo (stile compreso): si copia, si allega l'immagine indicata, si manda. Per un altro tema si cambiano STILE e le scene.
"""
import html, json, os, sys
from PIL import Image
QUI = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(QUI, '../public/art')
OUT = sys.argv[1]
os.makedirs(OUT + '/img', exist_ok=True)

STILE = ("Stile: illustrazione da videogioco, fumetto moderno, contorni neri spessi e puliti, ombre nette, colori pieni e caldi. "
         "Ambiente: bar italiano anni '70 con un tocco di saloon e di casinò: legno di noce, ottone, panno verde, mattoni scuri, lampade ambra. "
         "Colori: verde bottiglia, rosso mattone, oro ottone, crema, marrone. "
         "Niente neon, niente luci colorate, niente blu elettrico, viola o rosa. Nessuna scritta, nessun logo, nessuna firma.")
DUE = ("Usa l'immagine allegata come riferimento per i personaggi: stesse facce e stessi vestiti (ragazzo con felpa rossa e cappellino nero al contrario; ragazzo coi capelli neri, cuffie e giacca di pelle nera). "
       "Occhi disegnati bene, con iride castana o verde e pupilla, non bianchi e non strabici. Mani con cinque dita.")
FORMATO = "Immagine orizzontale 4:3, figure grandi e leggibili anche in piccolo, niente di importante vicino ai bordi."
FONDO = "Sfondo piatto, tutto magenta puro #FF00FF, senza ombre e senza sfumature sul fondo. Niente magenta dentro agli oggetti."
MEDAGLIA = ("Foglio quadrato con 9 medaglie rotonde in griglia 3x3, tutte grandi uguali, ben separate tra loro, viste di fronte. "
            "Ogni medaglia: bordo spesso d'ottone lucidato con quattro viti, fondo di smalto opaco, al centro un solo soggetto semplice in rilievo, che si riconosce anche a 40 pixel. ")

COPERTINE = [
    ('briscola', 'Briscola', "I due ragazzi seduti a un tavolino tondo di legno. Quello in rosso sbatte una carta italiana sul tavolo e ride da furbo, l'altro resta a bocca aperta con le carte in mano. Sul tavolo una tazzina di caffè, un bicchiere d'acqua e il mazzo. Dietro il bancone con le bottiglie."),
    ('scopa', 'Scopa', "Il ragazzo in rosso spazza via tutte le carte dal tavolo con un gesto largo del braccio: carte italiane che volano ovunque (denari, spade, coppe, bastoni). Il ragazzo in nero si ripara con le mani. Una tazzina traballa sul tavolo."),
    ('tressette', 'Tressette', "Vista dall'alto, quasi a piombo: quattro ragazzi a un tavolo quadrato col panno verde, due contro due, tutti col ventaglio di carte italiane in mano. Una lampada bassa con paralume d'ottone fa un cerchio di luce sul panno. Due dei quattro sono quelli dell'immagine allegata."),
    ('settemezzo', 'Sette e mezzo', "Il ragazzo in rosso guarda di nascosto la sua carta coperta, indeciso, con una pila di fiches davanti. Il ragazzo in nero fa il banco e gli porge un'altra carta con un sorriso di sfida. Panno verde, carte italiane, fiches rosse, verdi e crema."),
    ('blackjack', 'Blackjack', "Tavolo da blackjack a mezzaluna, panno verde. Al centro il croupier: signore con baffi grigi arricciati, cilindro nero, gilet rosso e papillon d'oro. A sinistra il ragazzo in rosso scopre asso e re e ride, a destra il ragazzo in nero allarga le braccia. Dietro, vecchie slot meccaniche di legno e ottone, spente."),
    ('tombola', 'Tombola', "Sera di festa al bar: il signore coi baffi e il cilindro alza una pallina d'oro numerata appena pescata dal sacchetto rosso. Davanti i due ragazzi con le cartelle, fagioli come segnaposto, tazze e biscotti. Dietro il tabellone di legno coi numeri e un filo di lucine calde."),
    ('dama', 'Dama', "I due ragazzi uno di fronte all'altro, piegati sulla scacchiera di legno, concentratissimi. Quello in rosso sta per muovere una pedina. Pedine di legno crema e rosso mattone, una con la corona. Luce di una sola lampada, il resto del bar in penombra."),
    ('forza4', 'Forza 4', "In mezzo al tavolo una griglia verticale di legno con gettoni rossi e color ottone. Un gettone sta cadendo nella colonna giusta. Il ragazzo in nero sorride, quello in rosso ha appena capito di aver perso."),
    ('dadi', 'Dadi bugiardi', "Bicchieri di cuoio capovolti sul panno verde. Il ragazzo in nero alza il suo e scopre i dadi indicando l'altro col dito, come per dire bugiardo. Il ragazzo in rosso fa la faccia di chi non c'entra niente. Pile di fiches ai lati."),
    ('bugie', 'Carte bugiarde', "Il ragazzo in nero punta il dito e gira una carta coperta: è quella sbagliata. Il ragazzo in rosso, scoperto, si nasconde dietro il suo ventaglio con una goccia di sudore. Carte coperte in fila sul panno."),
    ('rubamazzo', 'Rubamazzo', "Il ragazzo in rosso allunga il braccio e porta via tutto il mazzetto dell'altro, con un ghigno da ladro. Il ragazzo in nero ha le mani aperte e la bocca spalancata. Carte italiane scoperte in tavola."),
    ('chiamata', 'Briscola chiamata', "Cinque amici intorno a un tavolo tondo, ognuno guarda gli altri con sospetto. Quello in rosso ha una coroncina di carta in testa e indica. Uno dei cinque, visto di spalle, tiene nascosta una carta dietro la schiena: è il socio segreto."),
    ('navale', 'Battaglia navale', "I due ragazzi dietro a due valigette di legno aperte con dentro la griglia. In mezzo al tavolo un modellino di nave esplode davvero, con schizzi d'acqua sul panno. Quello in rosso alza i pugni, l'altro si mette le mani nei capelli."),
    ('memory', 'Memory', "Il tavolo pieno di carte coperte in ordine. Il ragazzo in rosso mostra due carte uguali appena trovate, tutto contento. L'altro si gratta la testa cercando di ricordare dove aveva visto la sua."),
    ('intesa', 'Intesa', "Vecchio studio di un quiz alla televisione anni '70, legno e tende di velluto rosso, un faro caldo. Al centro uno seduto col dito su un grosso pulsante rosso, ai lati il ragazzo in rosso e una ragazza con gli occhiali che si sbracciano per suggerire una parola. In alto un cronometro a palette spento."),
]
FOGLI = [
    ('Medaglie 1', MEDAGLIA + "Soggetti, da sinistra a destra e dall'alto in basso: 1 un coltellino piantato in un tavolo; 2 una scopa di saggina; 3 cinque fiammelle in fila; 4 una locomotiva a vapore; 5 un paio di occhiali da professore con la lente crepata; 6 due boccali che si toccano; 7 una coppa con la corona; 8 un bersaglio con una freccetta al centro; 9 un calendario a foglietti con la corona.", ['first-win', 'scopa-1', 'streak-5', 'streak-10', 'prof', 'online', 'torneo', 'sfida-1', 'sfida-7']),
    ('Medaglie 2', MEDAGLIA + "Soggetti: 1 un fulmine d'ottone dentro una bottiglia; 2 tre spunte incise su una lavagnetta; 3 quattro foglie di calendario a ventaglio; 4 un sipario rosso che si apre con un fulmine; 5 un cappotto appeso a un gancio; 6 una bilancia da negozio con le monete; 7 tre scope incrociate; 8 una moneta d'oro con sette raggi; 9 un nove di denari a ventaglio con altre due carte.", ['poteri-10', 'settimana-1', 'settimana-4', 'poteri-finale', 'cappotto', 'centoventi', 'scopa-3', 'settebello', 'napoli']),
    ('Medaglie 3', MEDAGLIA + "Soggetti: 1 una bacchetta su un libro aperto; 2 due carte da gioco con una corona sopra; 3 due pile di fiches, la seconda alta il doppio; 4 una cartella della tombola tutta piena di fagioli; 5 una mano aperta con cinque fagioli d'oro; 6 un asso e un re incrociati; 7 una cassaforte di legno spaccata con le fiches che escono; 8 tre pedine infilzate da una forchetta; 9 cinque coroncine in fila.", ['tressette-lezione', 'reale', 'settemezzo-raddoppio', 'tombola-tombola', 'tombola-cinquina', 'blackjack-21', 'blackjack-banco', 'presa-3', 'dama-5']),
    ('Medaglie 4', MEDAGLIA + "Soggetti: 1 un gettone con la scia di un razzo; 2 quattro gettoni in diagonale; 3 la testa di un falco; 4 un solo dado sotto un bicchiere di cuoio; 5 una maschera di bronzo impassibile; 6 un cuore d'ottone lucido senza graffi; 7 una mascherina da ladro sopra un mazzo di carte; 8 un mazzo di carte altissimo che pende; 9 un martelletto da asta.", ['forza4-lampo', 'forza4-diagonale', 'occhio-falco', 'dadi-ultimo', 'faccia-bronzo', 'bugie-intatto', 'rubamazzo-ladro', 'rubamazzo-gigante', 'chiamata-chiamante']),
    ('Medaglie 5', MEDAGLIA + "Soggetti: 1 due mani che si stringono sotto il tavolo; 2 quattro coppie di carte in fila; 3 un elefante con un fiocco sulla proboscide; 4 due teste di profilo unite da un filo; 5 un grosso pulsante rosso; 6 tre navicelle dietro uno scudo; 7 un mirino d'ottone con una nave dentro; 8 un professore stilizzato con la toga; 9 una stella con cinque tacche.", ['chiamata-socio', 'memory-filotto', 'memory-elefante', 'intesa-telepatia', 'intesa-dieci', 'navale-intatta', 'navale-cecchino', 'comune-prof', 'comune-serie']),
    ('Medaglie 6', MEDAGLIA.replace('9 medaglie rotonde in griglia 3x3', '4 medaglie rotonde in griglia 2x2') + "Soggetti: 1 un cappello da cowboy consumato, da veterano; 2 un albero di Natale con le palline; 3 una corona con un rametto di agrifoglio; 4 un pacco regalo rosso col fiocco d'oro.", ['comune-veterano', 'natale-albero', 'natale-re', 'natale-2026']),
    ('Coppe dei giochi 1', "Foglio quadrato con 9 coppe trofeo in griglia 3x3, tutte grandi uguali, viste di fronte, ben separate. Stessa forma per tutte: coppa d'ottone lucidato con due manici, piede di legno di noce con una targhetta liscia. Cambia solo il simbolo in rilievo sulla coppa: 1 due carte italiane; 2 una scopa; 3 tre carte a ventaglio; 4 sette monete e mezza; 5 un asso di picche; 6 una damiera con corona; 7 quattro gettoni in fila; 8 un dado; 9 una maschera da bugiardo.", ['briscola', 'scopa', 'tressette', 'settemezzo', 'blackjack', 'dama', 'forza4', 'dadi', 'bugie']),
    ('Coppe dei giochi 2', "Foglio con 5 coppe trofeo, tre sopra e due sotto, tutte grandi uguali, viste di fronte, ben separate. Stessa forma per tutte: coppa d'ottone lucidato con due manici, piede di legno di noce con una targhetta liscia. Cambia solo il simbolo in rilievo sulla coppa: 1 un mazzetto di carte legato con lo spago; 2 un martelletto da asta; 3 un'ancora; 4 due carte uguali; 5 un grosso pulsante. Allega le coppe di prima per farle identiche.", ['rubamazzo', 'chiamata', 'navale', 'memory', 'intesa']),
    ('Cornici degli avatar 1', "Foglio quadrato con 9 cornici rotonde in griglia 3x3, tutte grandi uguali, viste di fronte, ben separate. Il centro di ogni cornice è vuoto e dello stesso magenta del fondo; il buco è il 70% del diametro. Anello di legno di noce e ottone lucidato, decorato in basso e ai lati con il tema: 1 carte italiane; 2 scope di saggina incrociate; 3 foglie d'alloro; 4 monete; 5 semi francesi; 6 scacchi bianchi e neri con coroncina in alto; 7 gettoni rossi e gialli; 8 dadi; 9 maschere da teatro.", ['frame-briscola', 'frame-scopa', 'frame-tressette', 'frame-settemezzo', 'frame-blackjack', 'frame-dama', 'frame-forza4', 'frame-dadi', 'frame-bugie']),
    ('Cornici degli avatar 2', "Foglio quadrato con 8 cornici rotonde in griglia 3x3 (l'ultimo posto resta vuoto), tutte grandi uguali, viste di fronte, ben separate. Il centro di ogni cornice è vuoto e dello stesso magenta del fondo; il buco è il 70% del diametro. Anello di legno di noce e ottone lucidato: 1 corda e mazzetti di carte; 2 martelletti da asta e punti interrogativi; 3 corda da marinaio e ancora; 4 carte coperte a coppie; 5 lampadine da camerino spente; 6 nastro da premiazione; 7 ghirlanda di Natale con agrifoglio; 8 corona d'oro con agrifoglio.", ['frame-rubamazzo', 'frame-chiamata', 'frame-navale', 'frame-memory', 'frame-intesa', 'frame-evento', 'frame-natale-ghirlanda', 'frame-natale-re']),
    ('Adesivi', "Foglio quadrato con 9 adesivi in griglia 3x3, ben separati, ognuno con un bordo crema spesso intorno alla figura. " + DUE + " Soggetti, mezzo busto: 1 quello in rosso ride tenendosi la pancia; 2 quello in nero piange a fontana; 3 quello in rosso arrabbiato, col fumo dalle orecchie; 4 quello in nero scioccato con le mani sulle guance; 5 quello in rosso fa l'occhiolino con una carta in mano; 6 quello in nero sbadiglia appoggiato al tavolo; 7 quello in rosso alza una scopa come un trofeo; 8 stretta di mano tra i due; 9 una renna con le corna piene di lucine calde.", ['ride', 'piange', 'rabbia', 'shock', 'occhiolino', 'sbadiglio', 'scopa', 'gg', 'natale-renna']),
]
CARTELLA = {'Medaglie': 'medals', 'Coppe': 'platinum', 'Cornici': 'frames', 'Adesivi': 'stickers'}


def rid(da, a, w):
    im = Image.open(da)
    im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(f'{OUT}/img/{a}', quality=86)
    return 'img/' + a


voci = []
for k, nome, scena in COPERTINE:
    voci.append(dict(id=k, gruppo='Copertine', nome=nome, foto=[rid(f'{ART}/covers/{k}.webp', f'c-{k}.webp', 880)], largo=1,
                     allega='Allega la copertina di adesso (toccala per aprirla e salvarla): così le facce restano quelle.', testo=f'{scena}\n\n{DUE}\n\n{FORMATO} {STILE}'))
for nome, testo, chi in FOGLI:
    d = next(v for q, v in CARTELLA.items() if nome.startswith(q))
    voci.append(dict(id=nome.lower().replace(' ', '-'), gruppo='Fogli', nome=nome, foto=[rid(f'{ART}/{d}/{c}.webp', f'{d}-{c}.webp', 128) for c in chi], largo=0,
                     allega='Allega una copertina, per le facce.' if nome == 'Adesivi' else 'Non serve allegare niente.', testo=f'{testo}\n\n{FONDO}\n\n{STILE}'))
for v in voci:
    assert v['foto']
pagina = open(os.path.join(QUI, 'prompt_gemini.html')).read().replace('/*VOCI*/[]', json.dumps(voci, ensure_ascii=False).replace('<', '\\u003c'))
open(OUT + '/index.html', 'w').write(pagina)
print(len(voci), 'prompt')
