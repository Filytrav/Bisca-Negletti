/**
 * Archivio delle parole dell'Intesa dei Negletti (prima versione, da rivedere con Filippo).
 * Una riga per categoria: "categoria: parola, parola, ...". Niente nomi propri né marche.
 * Plurali, femminili e accenti li calcola il gioco (forme.ts); le eccezioni stanno in FORME_EXTRA.
 */
export type Difficolta = 'facile' | 'media' | 'difficile'

const FACILI = `
cibo: pane, pasta, pizza, latte, caffè, gelato, torta, mela, banana, arancia, limone, fragola, uovo, formaggio, burro, zucchero, sale, pepe, olio, riso, carne, pesce, pollo, insalata, pomodoro, patata, carota, cipolla, aglio, biscotto, cioccolato, miele, marmellata, panino, minestra, vino, birra, acqua, tè, succo
casa: casa, porta, finestra, letto, tavolo, sedia, divano, cucina, bagno, scala, tetto, muro, chiave, lampada, specchio, cuscino, coperta, armadio, frigorifero, forno, doccia, giardino, balcone, cantina, camino, tenda, tappeto, quadro, orologio, campanello
animali: cane, gatto, cavallo, mucca, maiale, pecora, gallina, coniglio, topo, leone, tigre, elefante, giraffa, scimmia, orso, lupo, volpe, serpente, pesce, squalo, delfino, balena, farfalla, ape, formica, ragno, uccello, aquila, pinguino, tartaruga, rana, zanzara, mosca, pappagallo, gufo
natura: sole, luna, stella, cielo, nuvola, pioggia, neve, vento, mare, fiume, lago, montagna, collina, bosco, albero, fiore, erba, foglia, sasso, sabbia, spiaggia, isola, fuoco, ghiaccio, arcobaleno, tramonto, alba, terremoto, vulcano, onda
corpo: testa, occhio, naso, bocca, orecchio, mano, piede, gamba, braccio, dito, dente, capelli, cuore, pancia, schiena, collo, ginocchio, lingua, unghia, barba
vestiti: maglia, pantaloni, gonna, scarpa, calza, cappello, giacca, cappotto, sciarpa, guanto, cintura, cravatta, pigiama, costume, ombrello, occhiali, borsa, zaino, orecchino, anello
oggetti: telefono, televisione, computer, libro, penna, matita, quaderno, forbici, colla, carta, busta, francobollo, moneta, portafoglio, candela, palla, bambola, chitarra, pianoforte, tamburo, martello, chiodo, scopa, secchio, sapone, asciugamano, spazzolino, pettine, bicchiere, piatto, forchetta, coltello, cucchiaio, pentola, tazza, bottiglia, scatola, sacco, corda, catena
luoghi: scuola, ospedale, chiesa, banca, negozio, mercato, piazza, strada, ponte, stazione, aeroporto, porto, parco, cinema, teatro, museo, biblioteca, ristorante, pizzeria, bar, albergo, ufficio, fabbrica, prigione, castello, città, paese, campagna, deserto, giungla
mezzi: auto, bicicletta, moto, treno, aereo, nave, barca, autobus, camion, taxi, elicottero, razzo, metropolitana, monopattino, trattore
sport: calcio, tennis, nuoto, corsa, gol, porta, arbitro, squadra, partita, pallone, rigore, gara, medaglia, coppa, palestra
persone: mamma, papà, nonno, nonna, fratello, sorella, bambino, amico, maestro, dottore, poliziotto, pompiere, cuoco, pilota, contadino, re, regina, principe, pirata, fantasma
tempo: giorno, notte, mattina, sera, settimana, mese, anno, estate, inverno, primavera, autunno, compleanno, vacanza, festa, domenica
natale: albero di natale, regalo, panettone, renna, slitta, presepe, pallina, babbo natale, calza della befana, pandoro
`
const MEDIE = `
cibo: lasagna, risotto, polenta, tiramisù, cornetto, mozzarella, prosciutto, salame, olive, carciofo, melanzana, zucchina, peperone, funghi, castagna, noce, ciliegia, anguria, melone, pesca, uva, ananas, cocco, spezzatino, frittata, cannolo, gnocchi, ravioli, focaccia, grissino, aceto, ketchup, maionese, panna, yogurt
casa: lavatrice, lavastoviglie, aspirapolvere, ferro da stiro, termosifone, rubinetto, lavandino, cassetto, mensola, soffitto, pavimento, corridoio, soffitta, garage, cancello, citofono, zerbino, attaccapanni, comodino, sveglia
animali: coccodrillo, ippopotamo, rinoceronte, zebra, cammello, canguro, koala, panda, scoiattolo, riccio, talpa, pipistrello, civetta, gabbiano, cigno, fenicottero, polpo, medusa, granchio, aragosta, lumaca, verme, cavalletta, coccinella, struzzo
natura: cascata, grotta, scogliera, ghiacciaio, valle, prato, palude, foresta, oceano, marea, fulmine, tuono, nebbia, grandine, rugiada, uragano, cometa, pianeta, eclissi, stagione
lavoro: ufficio, capo, stipendio, colloquio, riunione, scrivania, pensione, sciopero, contratto, fattura, cliente, segretaria, avvocato, giudice, ingegnere, architetto, idraulico, elettricista, meccanico, parrucchiere, barista, cameriere, postino, giornalista, fotografo
oggetti: calcolatrice, microfono, cuffie, telecomando, caricabatterie, batteria, lampadina, chiavetta, stampante, tastiera, schermo, fotocamera, binocolo, bussola, mappa, valigia, lucchetto, salvadanaio, clessidra, termometro, siringa, cerotto, pallottoliere, fischietto, trombetta
luoghi: autostrada, galleria, rotonda, semaforo, marciapiede, parcheggio, benzinaio, farmacia, edicola, panetteria, macelleria, cimitero, municipio, caserma, faro, rifugio, stadio, piscina, discoteca, luna park
sport: pallavolo, pallacanestro, ciclismo, sci, pugilato, scherma, golf, rugby, maratona, olimpiadi, allenatore, tifoso, fuorigioco, traguardo, podio, canestro, racchetta, rete, schiacciata, campionato
tecnologia: internet, password, videogioco, applicazione, messaggio, chiamata, videochiamata, tastiera, mouse, robot, satellite, antenna, wifi, scaricare, aggiornamento
scuola: compito, interrogazione, pagella, lavagna, gesso, zaino, diario, astuccio, gomma, righello, compasso, vocabolario, ricreazione, gita, esame, laurea, professore, bidello, banco, campanella
emozioni: paura, gioia, rabbia, tristezza, noia, vergogna, gelosia, sorpresa, amore, nostalgia, fame, sete, sonno, stanchezza, fortuna
musica: canzone, concerto, orchestra, cantante, batteria, violino, tromba, flauto, microfono, ritornello, disco, karaoke, ballo, palco, applauso
natale: vischio, agrifoglio, campana, cometa, zampogna, tombola, cenone, capodanno, spumante, fuochi d'artificio
`
const DIFFICILI = `
astratte: libertà, giustizia, verità, bugia, coraggio, pazienza, saggezza, invidia, orgoglio, speranza, destino, ricordo, sogno, segreto, silenzio, equilibrio, abitudine, promessa, scusa, vendetta
società: democrazia, elezioni, parlamento, tasse, pensione, burocrazia, inflazione, mutuo, affitto, condominio, assicurazione, multa, processo, testimone, alibi, ricatto, cauzione, eredità, testamento, matrimonio
scienza: gravità, energia, atomo, molecola, cellula, virus, vaccino, ossigeno, magnete, elettricità, evoluzione, dinosauro, fossile, microscopio, telescopio, laboratorio, esperimento, formula, ipotesi, galassia
oggetti: ventaglio, cavatappi, imbuto, mattarello, colino, grattugia, apribottiglie, spillatrice, temperino, metronomo, sestante, cannocchiale, caleidoscopio, boomerang, aquilone, trottola, altalena, scivolo, amaca, fionda
modi di dire: acqua in bocca, in bocca al lupo, colpo di fulmine, mosca bianca, pecora nera, gatta da pelare, braccio di ferro, testa a testa, punto e a capo, tutto fumo e niente arrosto
mestieri: astronauta, archeologo, veterinario, chirurgo, farmacista, sommelier, pasticcere, falegname, sarto, orologiaio, spazzacamino, giardiniere, bagnino, buttafuori, influencer
varie: sudoku, cruciverba, scacchi, dama, briscola, scopa, tombola, lotteria, oroscopo, superstizione, quadrifoglio, ferro di cavallo, gatto nero, specchio rotto, scaramanzia, selfie, meme, spoiler, abbronzatura, sbadiglio
`

export interface Parola {
  parola: string
  cat: string
  diff: Difficolta
}

const parse = (txt: string, diff: Difficolta): Parola[] =>
  txt
    .trim()
    .split('\n')
    .flatMap((line) => {
      const [cat, list] = line.split(':')
      return (list ?? '').split(',').map((p) => ({ parola: p.trim(), cat: cat.trim(), diff }))
    })
    .filter((p) => p.parola)

/** tutte le parole, senza doppioni (vale la prima volta che compare) */
export const PAROLE: Parola[] = (() => {
  const seen = new Set<string>()
  return [...parse(FACILI, 'facile'), ...parse(MEDIE, 'media'), ...parse(DIFFICILI, 'difficile')].filter((p) => !seen.has(p.parola) && !!seen.add(p.parola))
})()
