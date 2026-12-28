# Giro sugli schermi

Gioca un po' una partita contro i bot, poi la guarda ferma su 11 schermi (telefoni in piedi e di traverso, iPad, PC).
Per ognuno salva una foto e scrive cosa non va.

    sh strumenti/schermi/costruisci.sh
    node strumenti/schermi/giro.mjs scopa 4 10
    node strumenti/schermi/giro.mjs dadi 6 60 "Prossimo giro"      # si ferma quando compare quel tasto
    OPTS='{"poteri":true}' node strumenti/schermi/giro.mjs navale 2 6
    V='[["mio",393,723]]' node strumenti/schermi/giro.mjs dama 2 8   # uno schermo solo
    SET='{"table":"rodeo","cardBack":"lazo"}' node strumenti/schermi/giro.mjs scopa 2 10   # con altre impostazioni (vale anche per pagine.mjs)

Foto ed `esito.txt` finiscono in `/tmp/schermi/foto`. Voci: FUORI e TASTO FUORI (esce dallo schermo), TAGLIATA, PICCOLA
(sotto 10,5 px), SOPRA (due scritte una sull'altra), COPRE (scritta sopra a una carta o a un dado, con la percentuale coperta).
Le carte coperte che i bot tengono in mano dietro alla loro targhetta non sono un errore.

Regole per le scritte nuove: quello che si dice o si vince sta accanto al proprio nome (`ConVoce` in src/tre/palco.tsx), le
etichette dei pezzi usano `<Ancora verso="su|giu">` così crescono lontano dal pezzo, i fumetti escono sopra la testa.

Per lavagna e finestre di fine partita: `node strumenti/schermi/finali.mjs briscola 2`, oppure
`node strumenti/schermi/finali.mjs tressette 2 '{}' '^Avanti'` per fermarsi alla prima smazzata.

Per menu e pagine: `node strumenti/schermi/pagine.mjs "#/" "#/profilo" "#/impostazioni"`, esito in `pagine.txt`.
`"#/armadio@Cornici"` apre la pagina e tocca quel tasto, più tasti si separano con `>`. Non rifare la copia di prova mentre
le foto sono in corso: verrebbero vuote.

Per le stanze online, solo con dati finti: da `firebase` avviare `npx firebase-tools@14 emulators:start --project demo-bisca`,
compilare in un'altra cartella con `VITE_EMULATORI=127.0.0.1` e chiavi inventate (`VITE_FIREBASE_API_KEY=finta`,
`VITE_FIREBASE_PROJECT_ID=demo-bisca`, `VITE_FIREBASE_DATABASE_URL=https://demo-bisca-default-rtdb.firebaseio.com`), servirla
sulla porta 5184 e lanciare `node strumenti/schermi/online.mjs`.

Per gli avvisi "gira il telefono" e "schermo piccolino": `node strumenti/schermi/avvisi.mjs`. Quando escono lo decide
`staStretto` in src/core/schermo.ts: le misure vengono da queste foto, quindi se un gioco si sistema o peggiora vanno riviste.
