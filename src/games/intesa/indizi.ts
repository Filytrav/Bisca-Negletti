/**
 * Frasi dei bot suggeritori per l'Allenamento e la Sfida del giorno dell'Intesa.
 * Una riga per parola: "parola: frase / frase". I bot le dicono una parola alla volta, a turno.
 * Nessuna frase contiene la parola o un pezzo di lei (lo controlla un test).
 */
const RIGHE = `
pane: forno caldo mattina / si taglia a fette / crosta e mollica
pasta: spaghetti al sugo / si cuoce in acqua bollente / primo piatto italiano
pizza: margherita napoletana / forno a legna mozzarella / tonda con pomodoro
latte: bianco dalla mucca / colazione con biscotti / cappuccino schiuma
caffè: tazzina nera espresso / moka sul fuoco / bar mattina sveglia
gelato: cono freddo estate / cioccolato e fragola coppetta / si scioglie al sole
torta: candeline di compleanno / dolce con crema / fetta alla festa
mela: frutto rosso / Biancaneve avvelenata / torsolo e buccia
banana: frutto giallo lungo / scimmia mangia / buccia scivolosa
arancia: spremuta di vitamina / frutto tondo succoso / spicchi colore
limone: giallo acido aspro / spremuto sul pesce / granita gialla
fragola: rossa coi semini / frutto di primavera / panna e piccola
uovo: gallina lo fa / tuorlo e albume / sodo o fritto
formaggio: topo ama / parmigiano grattugiato / mozzarella pecorino
burro: giallo si spalma / panna sbattuta grasso / pane e marmellata colazione
zucchero: dolce bianco / cucchiaino nel caffè / zollette granelli
sale: bianco salato / acqua della pasta / mare evaporato cristalli
olio: oliva extravergine / condisce insalata / friggere giallo
riso: chicchi bianchi / paella sushi / cinesi bacchette
carne: bistecca rossa / macellaio vende / arrosto ai ferri
pesce: nuota nel mare / canna amo / spine squame
pollo: arrosto con patate / cosce e ali / fritto bianco
insalata: verde con aceto / lattuga e pomodori / contorno leggero
pomodoro: rosso sugo / ketchup salsa / orto pianta rossa
patata: fritte e chips / purè giallo / sotto terra tubero
carota: arancione coniglio / lunga sotto terra / vista buona
cipolla: fa piangere tagliando / strati bianchi / soffritto odore
aglio: vampiri scappano / spicchio odore forte / bruschetta olio
biscotto: inzuppato nel latte / secco dolce colazione / frollino croccante
cioccolato: fondente al latte / tavoletta marrone / cacao dolce
miele: api producono / dolce giallo appiccicoso / orso Winnie
marmellata: confettura di frutta / spalmata sulla fetta / vasetto dolce
panino: imbottito di prosciutto / pranzo veloce / due fette ripieno
minestra: brodo caldo / verdure cucchiaio / zuppa nonna
vino: rosso bianco calice / uva vendemmia / bottiglia cantina
birra: bionda schiuma / boccale pub / luppolo fresca
acqua: bevi trasparente / naturale o frizzante / rubinetto bottiglia
porta: entri apri / maniglia legno / chiusa a chiave
finestra: vetro guardi fuori / davanzale persiane / apri aria
letto: dormi notte / materasso lenzuola / cuscino coperta
tavolo: mangi sopra / quattro gambe legno / sedie intorno tovaglia
sedia: siedi sopra / quattro gambe schienale / tavolo cucina
divano: sofà salotto / sdraiato televisione / cuscini comodo
cucina: fornelli pentole / cuoco prepara / stanza mangiare
bagno: doccia lavandino / water stanza / vasca piastrelle
scala: gradini salire / piani palazzo / pioli scendere
tetto: sopra casa tegole / comignolo antenna / pioggia sopra soffitto
muro: mattoni parete / cemento alto / Berlino caduto
chiave: apre serratura / mazzo portachiavi / porta chiusa girare
lampada: luce accesa / comodino / abat-jour paralume
specchio: riflette faccia / vanitoso guarda / strega Biancaneve parla
cuscino: testa dormire / letto morbido / piume federa
coperta: calda letto / plaid inverno / copre lana
armadio: vestiti appesi / ante grucce / guardaroba camera
frigorifero: freddo cucina / conserva cibo / freezer ghiaccio
forno: cuoce caldo / pizza dentro / gradi teglia
doccia: acqua calda / bagno lavarsi / box getto
giardino: fiori prato / erba casa fuori / rose verde
balcone: terrazzino affaccio / ringhiera piante / Giulietta Romeo
cantina: sotto casa / vino buio / scantinato sotterraneo
camino: fuoco legna / Babbo Natale scende / caldo inverno fumo
orologio: segna ore / lancette polso / tic tac
campanello: suona porta / din don / qualcuno arriva
cane: abbaia bau / amico uomo fedele / cuccia osso
gatto: miagola miao / baffi fusa / topo caccia
cavallo: galoppo nitrisce / sella fantino / criniera zoccoli
mucca: latte muuu / pascolo macchie / stalla corna
maiale: rosa grasso / prosciutto salame / fango grugnisce
pecora: lana bianca / pastore gregge / bee belare
gallina: uova pollaio / coccodè becco / gallo femmina
coniglio: orecchie lunghe / carota salta / Pasqua pasquale
topo: formaggio piccolo / squittisce trappola / gatto insegue
leone: re savana / criniera ruggisce / giungla felino
tigre: strisce arancioni / felino feroce / India grande gatto
elefante: proboscide grande / zanne avorio / orecchie enormi grigio
giraffa: collo lungo / macchie alta / savana foglie
scimmia: banana albero / rami salta / primate gorilla
orso: miele letargo / bruno polare / grosso peloso
lupo: ulula luna / cappuccetto rosso / branco bosco
volpe: furba coda rossa / gatto Pinocchio / pollaio ruba
serpente: striscia veleno / sibila sss / cobra vipera
squalo: denti mare / pinna pericoloso / pesce feroce
delfino: intelligente mare / salta fischia / acquario mammifero
balena: enorme mare / mammifero gigante / Pinocchio inghiottito
farfalla: ali colorate / bruco diventa / vola fiori
ape: miele punge / alveare regina / ronza fiori
formica: piccola lavora / cicala favola / zuccheriera fila
ragno: tela otto zampe / tarantola paura / Spiderman
uccello: vola ali / nido piume / canta becco
aquila: rapace vola / reale artigli / cielo ali grandi
pinguino: bianco nero / Antartide ghiaccio / cammina buffo
tartaruga: lenta guscio / casa addosso / Achille corsa
rana: verde salta / stagno gracida / principe bacio
zanzara: punge notte / prurito estate / ronza orecchio
mosca: vola fastidiosa / ronza cibo / insetto nero
pappagallo: ripete parole / piume colorate / pirata spalla
gufo: notte occhi grandi / civetta saggio / uh uh
sole: caldo giallo / estate splende / giorno luce
luna: notte piena / lupo ulula / falce satellite
stella: brilla cielo / cadente desiderio / notte punto luce
cielo: azzurro sopra / nuvole aerei / blu infinito
nuvola: bianca cielo / pioggia grigia / batuffolo vapore
pioggia: ombrello gocce / bagnato cade / temporale acqua
neve: bianca fredda / pupazzo fiocchi / inverno sciare
vento: soffia aria / mulino tempesta / bora tramontana
mare: onde blu / spiaggia sale / Adriatico Tirreno
fiume: scorre acqua / Po Tevere / ponte sponde
lago: acqua dolce / Garda Como / barca calmo
montagna: alta cima / neve sciare / Alpi vetta
collina: piccola altura / vigneti dolce / Toscana verde
bosco: alberi foresta / funghi sentiero / cappuccetto lupo
albero: tronco rami / foglie radici / Natale abete
fiore: petali profumo / rosa margherita / giardino colori
erba: verde prato / tagliare giardino / mucche mangiano
foglia: verde albero / autunno cade / ramo gialla
sasso: pietra dura / lanci acqua / roccia piccola
sabbia: spiaggia castelli / granelli deserto / clessidra mare
spiaggia: mare ombrellone / sabbia asciugamano / estate lettino
isola: mare intorno / Sicilia Sardegna / naufrago tesoro
fuoco: brucia caldo / fiamme legna / pompieri spegnere
ghiaccio: freddo cubetti / acqua congelata / pattinaggio scivola
arcobaleno: sette colori / dopo pioggia / cielo pentola oro
tramonto: sole cala / sera rosso / orizzonte arancione
vulcano: lava erutta / Etna Vesuvio / cratere fumo
onda: mare surf / acqua alta / spiaggia schiuma
testa: capelli cervello / sopra collo / pensare cappello
occhio: vedere blu / ciglia palpebre / vista sguardo
naso: odori annusare / Pinocchio lungo / raffreddore fazzoletto
bocca: labbra denti / mangiare parlare / bacio sorriso
mano: cinque dita / stringere saluto / palmo
piede: scarpa cinque dita / cammina calcio / tallone
gamba: ginocchio cammina / coscia lunga / sotto corsa
braccio: gomito spalla / muscoli forza / abbraccio
dente: bocca morde / carie cavare / fatina
capelli: testa parrucchiere / biondi castani / pettine spazzola
cuore: batte petto / amore rosso / san Valentino
pancia: stomaco fame / ombelico ciccia / mal di
schiena: dietro spalle / colonna vertebrale / mal lombare
collo: testa spalle / giraffa lungo / sciarpa cravatta
lingua: bocca assaggia / leccare gusto / parlare straniera
barba: viso uomo / rasoio peli / Babbo Natale bianca
pantaloni: gambe jeans / vestiti cintura / tasche lunghi
gonna: ragazza vestito / corta lunga / minigonna
scarpa: piede lacci / tacco suola / ginnastica numero
calza: piede lana / Befana appesa / gambaletto
cappello: testa coprire / berretto visiera / mago coniglio
giacca: vestito sopra / elegante maniche / bottoni abito
cappotto: inverno freddo / pesante lungo / sopra lana
sciarpa: collo freddo / lana inverno / tifosi stadio
guanto: mano dita / freddo inverno / lattice portiere
cintura: pantaloni vita / fibbia cuoio / sicurezza auto
cravatta: collo nodo / elegante camicia / ufficio uomo
pigiama: dormire notte / letto vestito / pantofole sera
ombrello: pioggia aprire / riparo gocce / apri chiudi
occhiali: vista lenti / sole naso / miope leggere
borsa: donna porta / pelle spesa / tracolla
zaino: spalle scuola / montagna sacco / libri portare
anello: dito matrimonio / oro fede / sposi diamante
telefono: chiama squilla / cellulare pronto / numero smartphone
televisione: canali telecomando / guarda divano / programmi schermo
libro: pagine leggere / romanzo autore / copertina biblioteca
penna: scrivere inchiostro / biro blu / foglio firma
matita: grafite gomma / disegno temperino / legno scrivere
quaderno: righe quadretti / scuola pagine / compiti scrivere
forbici: tagliare carta / lame parrucchiere / due buchi
colla: attaccare stick / vinilica appiccica / incollare
moneta: euro spiccioli / testa croce / salvadanaio
portafoglio: soldi tasca / carte banconote / pelle
candela: cera fiamma / compleanno soffi / luce stoppino
palla: rotonda calcio / gioco rimbalza / sfera rimbalzo
bambola: gioco bambina / Barbie capelli / pupazzo giocattolo
chitarra: corde suona / rock acustica / sei accordi
pianoforte: tasti bianchi neri / Mozart pedali / coda strumento
tamburo: batteria percussione / bacchette rullo / colpi suono
martello: chiodo battere / attrezzo Thor / falegname picchiare
chiodo: martello punta / legno ferro / ruggine
scopa: pulire pavimento / strega vola / paletta manico
sapone: lavare mani / schiuma bolle / profumato
pettine: capelli denti / spazzola sistemare / pidocchi
bicchiere: bere vetro / acqua vino / brindisi
piatto: mangiare tavola / fondo piano / lavastoviglie
forchetta: posata rebbi / spaghetti girare / coltello cucchiaio
coltello: tagliare lama / posata affilato / bistecca
cucchiaio: minestra posata / brodo zuppa / tondo
pentola: cucina acqua bolle / coperchio pasta / fornelli
tazza: tè caffè / manico colazione / latte
bottiglia: vetro tappo / acqua vino / plastica
scatola: cartone pacco / contiene chiusa / regalo
corda: legare nodo / saltare tirare / fune
scuola: maestra banco / lezione studenti / zaino compiti
ospedale: malati medici / infermiere ricovero / ambulanza
chiesa: messa prete / campane croce / pregare
banca: soldi conto / sportello / prestito
negozio: comprare vendere / vetrina commesso / saldi
mercato: bancarelle frutta / comprare piazza / verdura sabato
piazza: centro paese / fontana / San Marco
strada: auto asfalto / via marciapiede / percorso
ponte: attraversa fiume / Rialto Golden Gate / arcate
stazione: treni binari / biglietto partenze / ferroviaria
aeroporto: aerei volo / check-in gate / pista decollo
parco: alberi giochi / panchine verde / passeggiare cane
cinema: film schermo / popcorn biglietto / sala buio
teatro: palco attori / sipario spettacolo / applausi
museo: quadri arte / mostra statue / visitare antico
ristorante: cenare menu / cameriere conto / chef tavolo
bar: caffè cornetto / bancone / aperitivo
albergo: hotel camera / vacanza notte / reception
ufficio: lavoro scrivania / impiegato computer / capo
fabbrica: operai produce / catena montaggio / industria
prigione: carcere sbarre / detenuto cella / evasione
castello: re torri / principessa fossato / medievale
città: palazzi traffico / Roma Milano / metropoli
deserto: sabbia caldo / cammello Sahara / dune
giungla: foresta tropicale / Tarzan liane / tigri
bicicletta: pedali ruote / due ruote catena / ciclista
moto: casco due ruote / centauro rombo / sella
treno: binari vagoni / stazione locomotiva / ciuf ciuf
aereo: vola pilota / ali aeroporto / decollo
nave: mare crociera / capitano porto / Titanic
barca: vela remi / mare lago / pescatore
autobus: fermata biglietto / pullman passeggeri / linea
camion: grande trasporta / tir merci / autista
taxi: giallo tassista / tassametro corsa / chiamare
elicottero: pale vola / rotore elisoccorso / atterra
razzo: spazio luna / lancio astronauta / missile
trattore: campagna contadino / campi arare / ruote grandi
calcio: pallone gol / stadio squadra / Serie A
tennis: racchetta rete / pallina set / Wimbledon
nuoto: piscina bracciate / acqua stile / cuffia
arbitro: fischietto cartellino / giallo rosso / fallo
pallone: calcio rotondo / gonfio palla / gol
rigore: dischetto portiere / penalty undici metri / fallo area
medaglia: oro argento / bronzo podio / Olimpiadi
palestra: pesi esercizi / muscoli allenamento / tapis roulant
mamma: madre figli / festa maggio / genitore donna
nonno: anziano nipoti / pensione vecchio / genitore papà
nonna: anziana cucina / nipoti biscotti / genitore mamma
fratello: maschio famiglia / stessi genitori / gemello
sorella: femmina famiglia / stessi genitori / gemella
bambino: piccolo giochi / figlio asilo / neonato
amico: compagno fiducia / sempre insieme / migliore
maestro: insegna scuola / lavagna classe / professore
dottore: medico malato / visita ricetta / camice
pompiere: fuoco spegne / camion scala / vigile idrante
cuoco: cucina chef / ricetta cappello / ristorante
pilota: aereo guida / Formula Uno / volante cabina
re: corona trono / sovrano monarca / castello
regina: corona re / Inghilterra trono / reale
pirata: nave tesoro / benda uncino / pappagallo
fantasma: lenzuolo bianco / castello spaventa / spettro
giorno: sole luce / ventiquattro ore / mattina sera
notte: buio luna / stelle dormire / sera tardi
estate: caldo mare / vacanze agosto / sole spiaggia
inverno: freddo neve / Natale gennaio / cappotto
primavera: fiori marzo / rondini sbocciano / stagione verde
autunno: foglie cadono / ottobre castagne / stagione
compleanno: torta candeline / auguri regali / festa anni
vacanza: ferie viaggio / mare montagna / riposo
festa: musica ballare / invitati party / celebrare
domenica: settimana riposo / pranzo famiglia / messa
`

export const INDIZI: Record<string, string[][]> = Object.fromEntries(
  RIGHE.trim()
    .split('\n')
    .map((r) => {
      const i = r.indexOf(':')
      return [r.slice(0, i).trim(), r.slice(i + 1).split('/').map((f) => f.trim().split(/\s+/).filter(Boolean))]
    }),
)

/** parole che i bot sanno suggerire */
export const PAROLE_BOT = Object.keys(INDIZI)

/** gli indizi per una parola, nell'ordine in cui i due bot li dicono (una parola a testa, frase dopo frase) */
export const indiziDi = (parola: string) => (INDIZI[parola] ?? []).flat()
