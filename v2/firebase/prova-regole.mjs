// Prova le regole nuove sugli emulatori: quello che si deve poter fare riesce, il resto viene rifiutato.
//   npx firebase-tools emulators:start --project demo-bisca   (da v2/firebase)
//   node firebase/prova-regole.mjs                             (da v2)
import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signInAnonymously, signInWithEmailAndPassword } from 'firebase/auth'
import { connectDatabaseEmulator, get, getDatabase, increment, push, ref, remove, runTransaction, serverTimestamp, set, update } from 'firebase/database'
import { readFileSync } from 'node:fs'
import { collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, getDoc, getDocs, getFirestore, query, setDoc, setLogLevel, updateDoc, where, writeBatch } from 'firebase/firestore'

setLogLevel('silent')
console.warn = () => {}
const apps = []
/** l'uid di chi sta dietro al bancone: sugli emulatori si crea un account finto con quel numero */
const CAPO = readFileSync(new URL('../src/online/capo.ts', import.meta.url), 'utf8').match(/'(\w+)'/)[1]
async function persona(nome, uidFisso) {
  const app = initializeApp({ apiKey: 'finta', projectId: 'demo-bisca', databaseURL: 'http://127.0.0.1:9000/?ns=demo-bisca-default-rtdb' }, nome)
  apps.push(app)
  const auth = getAuth(app), db = getDatabase(app), fs = getFirestore(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectDatabaseEmulator(db, '127.0.0.1', 9000)
  connectFirestoreEmulator(fs, '127.0.0.1', 8085)
  if (uidFisso) await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-bisca/accounts', { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: uidFisso, email: 'capo@prova.it', password: 'finta123' }) })
  const uid = (uidFisso ? await signInWithEmailAndPassword(auth, 'capo@prova.it', 'finta123') : await signInAnonymously(auth)).user.uid
  return { nome, uid, r: (p) => ref(db, p), d: (...p) => doc(fs, ...p), c: (p) => collection(fs, p), posto: { kind: 'human', name: nome, uid, avatar: 'a1' } }
}
let rotti = 0
const esito = (ok, testo) => {
  if (!ok) rotti++
  console.log(`${ok ? ' ok ' : 'ROTTO'} ${testo}`)
}
const si = (testo, p) => p.then(() => esito(true, testo), (e) => esito(false, `${testo}: ${e.message}`))
const no = (testo, p) => p.then(() => esito(false, `${testo}: doveva essere rifiutato`), (e) => esito(/permission|PERMISSION/i.test(e.message + e.code), `rifiutato: ${testo}`))

const [ada, bea, ciro] = await Promise.all(['Ada', 'Bea', 'Ciro'].map((n) => persona(n)))
const S = `rooms/T${Date.now().toString(36).toUpperCase()}`

/* ---- sala d'attesa ---- */
await si('Ada crea la stanza', set(ada.r(S), { game: 'scopa', n: 4, host: ada.uid, status: 'lobby', seed: 1, seats: { 0: ada.posto }, opts: {} }))
await si('Ada mette un bot', set(ada.r(`${S}/seats/1`), { kind: 'bot', name: 'Zio Lag', level: 'facile', avatar: 'bot-facile' }))
const siedi = (p, i) => runTransaction(p.r(`${S}/seats`), (cur) => ({ ...cur, [i]: p.posto }))
await get(bea.r(S))
await si('Bea si siede (tutti i posti in una volta, come fa la 1)', siedi(bea, 2))
await si('Bea cambia i suoi poteri', set(bea.r(`${S}/seats/2/picks/scopa`), ['a', 'b', 'c']))
await no('Bea toglie Ada', remove(bea.r(`${S}/seats/0`)))
await no('Bea toglie il bot', remove(bea.r(`${S}/seats/1`)))
await no('Bea cambia nome al bot', set(bea.r(`${S}/seats/1/name`), 'Scemo'))
await no('Bea svuota tutti i posti', remove(bea.r(`${S}/seats`)))
await no('Bea mette un altro al suo posto', set(bea.r(`${S}/seats/3`), { ...bea.posto, uid: 'qualcuno' }))
await no('Ciro prende il posto di Bea', set(ciro.r(`${S}/seats/2`), ciro.posto))
await no('Ciro aggiunge una sedia', set(ciro.r(`${S}/seats/6`), ciro.posto))
await no('Bea cambia gioco senza ospitare', set(bea.r(`${S}/game`), 'dama'))
await si('Bea si alza', remove(bea.r(`${S}/seats/2`)))
await si('Bea si risiede', set(bea.r(`${S}/seats/2`), bea.posto))
await si('Ada libera e rimette un posto altrui', set(ada.r(`${S}/seats/2`), bea.posto))
await no('Bea chiede una pausa prima di giocare', set(bea.r(`${S}/pause/${bea.uid}`), { da: serverTimestamp() }))

/* ---- chi ospita (stanze con la guardia) ---- */
{
  const G = `${S}G`
  await si('Ada crea una stanza con la guardia', set(ada.r(G), { game: 'dama', n: 2, host: ada.uid, guardia: true, tempo: 120, status: 'playing', seed: 7, seats: { 0: ada.posto, 1: bea.posto } }))
  for (const p of [ada, bea, ciro]) await set(p.r(`${G}/presence/${p.uid}`), 200)
  const ospita = (p) => set(p.r(`${G}/host`), p.uid)
  await no('Bea ospita mentre Ada c’è', ospita(bea))
  await no('Bea dice che la partita è finita', set(bea.r(`${G}/finita`), 7))
  await no('Bea si dà la calma', set(bea.r(`${G}/tempo`), 86400))
  await si('Ada segna la fine', update(ada.r(G), { finita: 7 }))
  await no('Ciro, che guarda, ospita', ospita(ciro))
  await si('Partita finita: Bea fa la rivincita', ospita(bea).then(() => update(bea.r(G), { seed: 8, moves: null })))
  await no('Ada se lo riprende a partita iniziata', ospita(ada))
  await remove(bea.r(`${G}/presence/${bea.uid}`))
  await si('Bea sparisce: Ada ospita', ospita(ada))
  await set(bea.r(`${G}/presence/${bea.uid}`), 200)
  await si('Con calma Ada resta collegata e Bea ospita', update(ada.r(G), { tempo: 86400 }).then(() => ospita(bea)))
  await remove(bea.r(G))
}

/* ---- partita ---- */
await si('Ada fa partire', update(ada.r(S), { status: 'playing', startedAt: serverTimestamp() }))
const mossa = (p, i, by = p.uid) => set(p.r(`${S}/moves/${i}`), { m: '1', by, t: serverTimestamp() })
await si('Ada muove', mossa(ada, 0))
await si('Bea muove', mossa(bea, 1))
await no('Ciro, che guarda, muove', mossa(ciro, 2))
await no('Bea muove a nome di Ada', mossa(bea, 2, ada.uid))
await no('Bea riscrive una mossa', mossa(bea, 0))
await no('Bea tocca i posti a partita iniziata', remove(bea.r(`${S}/seats/2`)))
await si('Ciro guarda (presenza)', set(ciro.r(`${S}/presence/${ciro.uid}`), 200))
await no('Ciro si prende la stanza', set(ciro.r(`${S}/host`), ciro.uid))
await si('Ciro manda una faccina', push(ciro.r(`${S}/reactions`), { uid: ciro.uid, emoji: 's:ciao', t: 1 }))
await no('Ciro manda un papiro', push(ciro.r(`${S}/reactions`), { uid: ciro.uid, emoji: 't:' + 'x'.repeat(500), t: 1 }))
await no('Ciro ferma la partita', set(ciro.r(`${S}/pause/${ciro.uid}`), { da: serverTimestamp() }))
await no('Bea si inventa l’ora della pausa', set(bea.r(`${S}/pause/${bea.uid}`), { da: Date.now() + 9e6 }))
await si('Bea chiede un attimo', set(bea.r(`${S}/pause/${bea.uid}`), { da: serverTimestamp() }))
await no('Bea ne chiede un altro', set(bea.r(`${S}/pause/${bea.uid}`), { da: serverTimestamp() }))
await si('Bea riprende', update(bea.r(`${S}/pause/${bea.uid}`), { a: serverTimestamp() }))
await no('Bea riapre la stessa pausa', update(bea.r(`${S}/pause/${bea.uid}`), { a: serverTimestamp() }))
await si('Bea è collegata', set(bea.r(`${S}/presence/${bea.uid}`), 200))
await si('Ada è sparita, Bea ospita', set(bea.r(`${S}/host`), bea.uid))
await si('Bea fa ripartire e azzera le pause', update(bea.r(S), { moves: null, pause: null, seed: 2, 'seats/0': { kind: 'bot', name: 'Ada (bot)', was: ada.uid } }))
await no('Ciro cancella la stanza', remove(ciro.r(S)))

/* ---- elenchi e inviti ---- */
const P = S.slice(6)
const v = { game: 'scopa', n: 4, players: 1, host: ada.uid, hostName: 'Ada', t: 1 }
await si('Ada mostra la stanza a tutti', set(ada.r(`publicRooms/${P}`), v))
await no('Bea la riscrive', set(bea.r(`publicRooms/${P}`), { ...v, host: bea.uid }))
await si('Ada la mostra solo a Bea', update(ada.r(), { [`stanzeAmici/${bea.uid}/${P}`]: v, [`publicRooms/${P}`]: null }))
await si('Bea la legge', get(bea.r(`stanzeAmici/${bea.uid}`)))
await no('Ciro sbircia le stanze di Bea', get(ciro.r(`stanzeAmici/${bea.uid}`)))
await no('Ciro si finge Ada nella casella di Bea', set(ciro.r(`stanzeAmici/${bea.uid}/${P}2`), v))
await si('Ada la toglie', remove(ada.r(`stanzeAmici/${bea.uid}/${P}`)))
await si('Ada invita Bea', push(ada.r(`invites/${bea.uid}`), { from: ada.uid, code: 'X' }))
await no('Ciro legge gli inviti di Bea', get(ciro.r(`invites/${bea.uid}`)))

/* ---- profili, segnalazioni, codici ---- */
await si('Ada scrive il profilo', setDoc(ada.d('users', ada.uid), { name: 'Ada' }))
await si('Bea lo legge (classifiche)', getDoc(bea.d('users', ada.uid)))
await no('Bea lo cambia', setDoc(bea.d('users', ada.uid), { name: 'Scema' }))
await si('Ada segnala', setDoc(ada.d('users', ada.uid, 'privato', 'diario'), { reports: [1] }))
await no('Bea legge le segnalazioni di Ada', getDoc(bea.d('users', ada.uid, 'privato', 'diario')))
const pacco = { uid: ada.uid, iv: 'aa', dati: 'bb', at: 1 }
await si('Ada deposita il codice', setDoc(ada.d('recuperi', 'segreto-' + ada.uid), pacco))
await no('Bea lo deposita a nome di Ada', setDoc(bea.d('recuperi', 'altro'), pacco))
await no('Bea lo sostituisce', setDoc(bea.d('recuperi', 'segreto-' + ada.uid), { ...pacco, uid: bea.uid }))
await no('Bea lo cancella', deleteDoc(bea.d('recuperi', 'segreto-' + ada.uid)))
await no('Bea sfoglia i codici', getDocs(bea.c('recuperi')))
await si('Ada trova i suoi', getDocs(query(ada.c('recuperi'), where('uid', '==', ada.uid))))
await si('Ada lo toglie', deleteDoc(ada.d('recuperi', 'segreto-' + ada.uid)))

/* ---- tornei in programma ---- */
const E = 'ev' + Date.now()
const ev = (startAt) => ({ name: 'Coppa', createdBy: ada.uid, createdByName: 'Ada', startAt, maxPlayers: 8, seq: [], prize: {}, participants: { [ada.uid]: { name: 'Ada', at: 1 } }, status: 'open' })
await si('Ada crea il torneo di domani', setDoc(ada.d('events', E), ev(Date.now() + 864e5)))
await si('Bea si iscrive', updateDoc(bea.d('events', E), { [`participants.${bea.uid}`]: { name: 'Bea', at: 2 } }))
await no('Bea toglie Ada', updateDoc(bea.d('events', E), { [`participants.${ada.uid}`]: deleteField() }))
await no('Bea cambia l’ora', updateDoc(bea.d('events', E), { startAt: 1 }))
await no('Bea fa partire prima dell’ora', updateDoc(bea.d('events', E), { status: 'running', bracket: {} }))
await si('Bea si ritira', updateDoc(bea.d('events', E), { [`participants.${bea.uid}`]: deleteField() }))
await no('Bea cancella il torneo', deleteDoc(bea.d('events', E)))
const E2 = E + 'b'
await si('Ada ne crea uno che inizia ora', setDoc(ada.d('events', E2), ev(Date.now() - 1000)))
await si('Bea si iscrive all’ultimo', updateDoc(bea.d('events', E2), { [`participants.${bea.uid}`]: { name: 'Bea', at: 2 } }))
await no('Ciro, non iscritto, fa il tabellone', updateDoc(ciro.d('events', E2), { status: 'running', bracket: {} }))
await si('Bea fa il tabellone', updateDoc(bea.d('events', E2), { status: 'running', size: 2, bracket: { r0m0: { a: ada.uid, b: bea.uid } }, champion: null }))
await si('Bea lega la stanza', updateDoc(bea.d('events', E2), { 'bracket.r0m0.room': 'ABC' }))
await no('Ciro scrive il risultato', updateDoc(ciro.d('events', E2), { status: 'done', champion: ciro.uid }))
await no('Bea sparisce a torneo iniziato', updateDoc(bea.d('events', E2), { [`participants.${bea.uid}`]: deleteField() }))
await si('Bea diventa senza nome', updateDoc(bea.d('events', E2), { [`participants.${bea.uid}`]: { name: 'Uno di passaggio', at: 2 } }))
await si('Bea scrive il risultato', updateDoc(bea.d('events', E2), { status: 'done', champion: bea.uid }))
await no('Ada cambia il vincitore a cose fatte', updateDoc(ada.d('events', E2), { champion: ada.uid }))
await si('Ada cancella i tornei', Promise.all([deleteDoc(ada.d('events', E)), deleteDoc(ada.d('events', E2))]))

/* ---- dietro al bancone ---- */
{
  const capo = await persona('Capo', CAPO)
  esito(capo.uid === CAPO, 'il capo è lui')
  const oggi = '2026-12-27', C = `conti/${oggi}/scopa/qui`, avviso = { id: 'a1', testo: 'Torneo alle 21', fino: Date.now() + 1e6, aperto: true }
  const stanza = (p) => ({ game: 'scopa', n: 2, host: p.uid, status: 'lobby', seed: 1, seats: { 0: p.posto } })

  await si('Il capo scrive un avviso', set(capo.r('bar/stato/avviso'), avviso))
  await si('Ada legge lo stato del bar', get(ada.r('bar/stato')))
  await no('Ada scrive un avviso', set(ada.r('bar/stato/avviso'), avviso))
  await no('Avviso troppo lungo', set(capo.r('bar/stato/avviso'), { ...avviso, testo: 'x'.repeat(121) }))
  await no('Ada chiude il bar', set(ada.r('bar/stato/chiuso'), 1))
  await no('Ada sposta il Carnevale', set(ada.r('bar/stato/eventi/carnevale27'), { spento: true }))
  await si('Il capo sposta il Carnevale', set(capo.r('bar/stato/eventi/carnevale27'), { da: '2027-02-05', a: '2027-02-20' }))
  await no('Data scritta male', set(capo.r('bar/stato/eventi/carnevale27'), { da: 'domani', a: '2027-02-20' }))
  await si('Il capo rimette le date', set(capo.r('bar/stato/eventi/carnevale27'), null))
  await si('Il capo toglie l’avviso', remove(capo.r('bar/stato/avviso')))

  await si('Ada apre una stanza prima della chiusura', set(ada.r(`${S}Q`), stanza(ada)))
  await si('Il capo chiude il bar', set(capo.r('bar/stato/chiuso'), Date.now()))
  await no('A bar chiuso Bea apre una stanza', set(bea.r(`${S}R`), stanza(bea)))
  await si('A bar chiuso Bea si siede da Ada', set(bea.r(`${S}Q/seats/1`), bea.posto))
  await si('A bar chiuso Ada continua', update(ada.r(`${S}Q`), { status: 'playing' }))
  await si('A bar chiuso Ada muove', set(ada.r(`${S}Q/moves/0`), { m: '1', by: ada.uid, t: serverTimestamp() }))
  await si('A bar chiuso il capo apre una stanza', set(capo.r(`${S}K`), stanza(capo)))
  await si('Il capo riapre', remove(capo.r('bar/stato/chiuso')))
  await si('Bea apre una stanza', set(bea.r(`${S}R`), stanza(bea)))

  await si('Il capo vede tutte le stanze', get(capo.r('rooms')))
  await no('Ada vede tutte le stanze', get(ada.r('rooms')))
  await si('Bea la mostra ad Ada', set(bea.r(`stanzeAmici/${ada.uid}/${P}R`), { ...v, host: bea.uid }))
  await si('Il capo legge le caselle', get(capo.r('stanzeAmici')))
  await no('Ada legge tutte le caselle', get(ada.r('stanzeAmici')))
  await si('Il capo chiude le stanze ferme', update(capo.r(), { [`${S}Q`]: null, [`${S}K`]: null, [`${S}R`]: null, [`publicRooms/${P}R`]: null, [`stanzeAmici/${ada.uid}/${P}R`]: null }))

  await si('Il capo invita Bea', set(capo.r('bar/invitati/bea'), { nome: 'Bea', at: 1 }))
  await si('Bea chiede se è invitata', get(bea.r('bar/invitati/bea')))
  await no('Bea legge tutto l’elenco', get(bea.r('bar/invitati')))
  await no('Ciro si invita da solo', set(ciro.r('bar/invitati/ciro'), { nome: 'Ciro', at: 1 }))
  await si('Il capo legge l’elenco', get(capo.r('bar/invitati')))
  await si('Il capo toglie Bea', remove(capo.r('bar/invitati/bea')))

  await remove(capo.r('conti')).catch(() => {})
  await si('Ada conta una partita', set(ada.r(C), increment(1)))
  await si('Bea ne conta un’altra', update(bea.r(`conti/${oggi}/scopa`), { qui: increment(1) }))
  await no('Bea ne conta cento', set(bea.r(C), increment(100)))
  await no('Bea azzera i conti', remove(bea.r(C)))
  await no('Bea legge i conti', get(bea.r('conti')))
  await no('Un conto inventato', set(bea.r(`conti/${oggi}/scopa/altro`), 1))
  await si('Il capo legge i conti', get(capo.r('conti')))
  await no('Ada legge le segnalazioni risolte', get(ada.r('banco')))
  await si('Il capo segna una risolta', set(capo.r(`banco/risolte/${ada.uid}-1`), 1))
  await si('Il capo la rimette', remove(capo.r(`banco/risolte/${ada.uid}-1`)))

  await si('Il capo legge le segnalazioni di Ada', getDoc(capo.d('users', ada.uid, 'privato', 'diario')))
  await si('Ada salva la cronologia', setDoc(ada.d('users', ada.uid, 'privato', 'cronologia'), { x: 1 }))
  await no('Il capo legge la cronologia di Ada', getDoc(capo.d('users', ada.uid, 'privato', 'cronologia')))
  await no('Il capo scrive nel diario di Ada', setDoc(capo.d('users', ada.uid, 'privato', 'diario'), { reports: [] }))
  const banco = { 'progress.devices.zbanco': { unlocked: { cappotto: 1 }, tolte: {} } }
  await si('Il capo dà una medaglia a chi non ha progressi', updateDoc(capo.d('users', ada.uid), banco))
  await si('Ada salva i suoi progressi', updateDoc(ada.d('users', ada.uid), { 'progress.devices.tel': { streak: 1 } }))
  await si('Il capo ne dà un’altra', updateDoc(capo.d('users', ada.uid), { 'progress.devices.zbanco.unlocked.prof': 2 }))
  await no('Il capo tocca i progressi di Ada', updateDoc(capo.d('users', ada.uid), { 'progress.devices.tel.streak': 9 }))
  await no('Il capo cambia nome ad Ada', updateDoc(capo.d('users', ada.uid), { name: 'X', ...banco }))
  await no('Bea cancella Ada', deleteDoc(bea.d('users', ada.uid)))
  await no('Bea cancella la cronologia di Ada', deleteDoc(bea.d('users', ada.uid, 'privato', 'cronologia')))
  await setDoc(capo.d('users', CAPO), { name: 'Capo' })
  {
    const prova = await persona('Prova')
    await setDoc(prova.d('users', prova.uid), { name: 'Prova' })
    await setDoc(prova.d('users', prova.uid, 'privato', 'cronologia'), { x: 1 })
    const via = writeBatch(capo.d('users', CAPO).firestore)
    for (const d of [['privato', 'diario'], ['privato', 'cronologia'], []]) via.delete(capo.d('users', prova.uid, ...d))
    await si('Il capo cancella un profilo intero, anche senza diario', via.commit())
    await si('Non c’è più', getDoc(ada.d('users', prova.uid)).then((d) => { if (d.exists()) throw new Error('c’è ancora') }))
  }
  await no('Bea dà una medaglia ad Ada', updateDoc(bea.d('users', ada.uid), banco))
  const riga = { at: Date.now(), uid: ada.uid, medaglia: 'cappotto', che: 'data' }, R = 'r' + Date.now()
  await si('Il capo scrive nel registro', setDoc(capo.d('registro', R), riga))
  await no('Il capo corregge il registro', updateDoc(capo.d('registro', R), { che: 'tolta' }))
  await no('Il capo cancella dal registro', deleteDoc(capo.d('registro', R)))
  await no('Ada scrive nel registro', setDoc(ada.d('registro', R + 'b'), riga))
  await no('Ada legge il registro', getDocs(ada.c('registro')))
  await si('Il capo legge il registro', getDocs(capo.c('registro')))
}

/* ---- vetrina, chiavi e nick ---- */
{
  const capo = await persona('Capo2', CAPO), T = Date.now().toString(36)
  await si('Il capo toglie un gioco', set(capo.r('bar/stato/via/giochi/dama'), true))
  await no('Ada toglie un gioco', set(ada.r('bar/stato/via/giochi/scopa'), true))
  await no('Una cosa tolta a metà', set(capo.r('bar/stato/via/giochi/dama'), 'forse'))
  await si('Il capo toglie una frase con segni strani', set(capo.r('bar/stato/via/reazioni/t:Non ci credo… 😤'), true))
  await si('Un mazzo per tutti', set(capo.r('bar/stato/mazzi/bar'), 'tutti'))
  await no('Un mazzo per qualcuno', set(capo.r('bar/stato/mazzi/bar'), 'alcuni'))
  await si('I giochi per cominciare', set(capo.r('bar/stato/inizio'), 'scopa,dama'))
  await no('Nick ogni meno due giorni', set(capo.r('bar/stato/nickOgni'), -2))
  await si('Il capo rimette tutto', update(capo.r('bar/stato'), { via: null, mazzi: null, inizio: null }))

  await no('Bea si dà le chiavi', set(bea.r(`capi/${bea.uid}`), { nome: 'Bea', da: 1 }))
  await no('Bea se le dà nell’altro database', setDoc(bea.d('capi', bea.uid), { da: 1 }))
  await no('Bea legge chi ha le chiavi', get(bea.r('capi')))
  await si('Il primo dà le chiavi a Bea', setDoc(capo.d('capi', bea.uid), { da: 1 }).then(() => set(capo.r(`capi/${bea.uid}`), { nome: 'Bea', da: 1 })))
  await si('Bea vede di averle', Promise.all([get(bea.r(`capi/${bea.uid}`)), getDoc(bea.d('capi', bea.uid))]))
  await si('Bea scrive un avviso', set(bea.r('bar/stato/avviso'), { id: 'b', testo: 'Ciao', fino: 1 }).then(() => remove(bea.r('bar/stato/avviso'))))
  await si('Bea legge le segnalazioni di Ada', getDoc(bea.d('users', ada.uid, 'privato', 'diario')))
  await si('Bea legge il registro', getDocs(bea.c('registro')))
  await si('Bea dà una medaglia', updateDoc(bea.d('users', ada.uid), { 'progress.devices.zbanco.unlocked.prof': 3 }))
  await no('Il primo cancella chi ha le chiavi', deleteDoc(capo.d('users', bea.uid)))
  await no('Chi ha le chiavi cancella il primo', deleteDoc(bea.d('users', CAPO)))
  {
    const prova = await persona('Prova2')
    await setDoc(prova.d('users', prova.uid), { name: 'Prova2' })
    await si('Chi ha le chiavi cancella un profilo', deleteDoc(bea.d('users', prova.uid)))
  }
  await no('Bea dà le chiavi a Ciro', set(bea.r(`capi/${ciro.uid}`), { nome: 'Ciro', da: 1 }))
  await no('Bea dà le chiavi a Ciro nell’altro', setDoc(bea.d('capi', ciro.uid), { da: 1 }))
  await no('Bea toglie il primo', set(bea.r(`capi/${CAPO}`), { spento: true }))
  await si('Il primo spegne il bancone sul suo account', set(capo.r(`capi/${CAPO}`), { spento: true }))
  await si('Spento, può sempre riaccenderlo', remove(capo.r(`capi/${CAPO}`)))
  await si('Il primo toglie le chiavi a Bea', remove(capo.r(`capi/${bea.uid}`)).then(() => deleteDoc(capo.d('capi', bea.uid))))
  await no('Senza chiavi niente avvisi', set(bea.r('bar/stato/avviso'), { id: 'b', testo: 'Ciao', fino: 1 }))
  await no('Senza chiavi niente registro', getDocs(bea.c('registro')))

  const K = `ada${T}`, K2 = `adina${T}`
  const cambia = (p, k, vecchio, uid = p.uid, at = serverTimestamp()) => update(p.r(), { [`nomi/${k}`]: { uid, entra: 'ada', nome: 'Adina' }, [`nick/${uid}`]: { nome: 'Adina', at, chiave: k }, ...(vecchio ? { [`nomi/${vecchio}`]: null } : {}) })
  await no('Ada prende un nome senza segnare quando', set(ada.r(`nomi/${K}`), { uid: ada.uid, entra: 'ada', nome: 'Adina' }))
  await no('Ada segna senza prendere il nome', set(ada.r(`nick/${ada.uid}`), { nome: 'Adina', at: serverTimestamp(), chiave: K }))
  await no('Ada si inventa la data', cambia(ada, K, null, ada.uid, 5))
  await si('Ada cambia nick', cambia(ada, K))
  await no('Ada lo ricambia subito', cambia(ada, K2, K))
  await no('Bea prende il nick di Ada', cambia(bea, K))
  await no('Bea cambia il nick ad Ada', cambia(bea, K2, null, ada.uid))
  await no('Bea guarda quando l’ha cambiato Ada', get(bea.r(`nick/${ada.uid}`)))
  await si('Chiunque chiede di un nome', get(ciro.r(`nomi/${K}/entra`)))
  await no('Nessuno sfoglia i nomi', get(ciro.r('nomi')))
  await no('Ada si toglie l’attesa', set(ada.r(`nick/${ada.uid}/at`), 0))
  await no('Il capo le cambia nome', set(capo.r(`nick/${ada.uid}/nome`), 'Scema'))
  await si('Il capo le toglie l’attesa', set(capo.r(`nick/${ada.uid}/at`), 0))
  await si('Ada lo ricambia, e il nome di mezzo torna libero', cambia(ada, K2, K).then(async () => { if ((await get(ada.r(`nomi/${K}`))).exists()) throw new Error('è rimasto') }))
  await si('Bea prende quello lasciato', cambia(bea, K))
  await si('Il capo dice: zero giorni', set(capo.r('bar/stato/nickOgni'), 0))
  await si('Bea ricambia subito', cambia(bea, `bea${T}`, K))
  await si('Il capo rimette i giorni di prima', remove(capo.r('bar/stato/nickOgni')))
  await si('Chi cancella tutto libera il nome', update(ada.r(), { [`nomi/${K2}`]: null, [`nick/${ada.uid}`]: null }))
}

/* ---- registro, vetrina a tempo, eventi nuovi, testi, blocco e nick imposto ---- */
{
  const capo = await persona('Capo3', CAPO), T = Date.now().toString(36), M = `banco/modifiche/m${T}`
  const riga = (p, altro = {}) => ({ chi: p.uid, nome: p.nome, at: serverTimestamp(), cosa: 'Prova', ...altro })
  await si('Il capo cambia e lo segna insieme', update(capo.r(), { 'bar/stato/via/giochi/dama': '2027-01-10|', [M]: riga(capo, { dove: 'bar/stato/via/giochi/dama', prima: 'null', dopo: '"2027-01-10|"' }) }))
  await no('Il capo corregge una riga', update(capo.r(M), { cosa: 'Niente' }))
  await no('Il capo butta una riga nuova', remove(capo.r(M)))
  await no('Il capo firma per un altro', set(capo.r(`${M}b`), riga(ada)))
  await no('Il capo si inventa la data', set(capo.r(`${M}b`), riga(capo, { at: 5 })))
  await no('Ada scrive nel registro delle modifiche', set(ada.r(`${M}c`), riga(ada)))
  await no('Ada lo legge', get(ada.r('banco/modifiche')))
  await si('Il capo lo legge', get(capo.r('banco/modifiche')))
  await no('Una data scritta male nella vetrina', set(capo.r('bar/stato/via/giochi/dama'), 'domani|'))
  await no('Date vuote nella vetrina', set(capo.r('bar/stato/via/giochi/dama'), '|'))
  await si('Il capo rimette la Dama', remove(capo.r('bar/stato/via/giochi/dama')))

  await si('Una partenza', set(capo.r('bar/stato/partenze/scopa/target'), 21))
  await no('Una partenza lunghissima', set(capo.r('bar/stato/partenze/scopa/target'), 'x'.repeat(21)))
  await no('Ada cambia una partenza', set(ada.r('bar/stato/partenze/scopa/target'), 11))
  await si('Il capo la toglie', remove(capo.r('bar/stato/partenze')))
  const evento = { nome: 'Festa', icona: '🎉', da: '2027-05-01', a: '2027-05-08', premio: 'cilindro26', need: 3, sfide: 'scopa-2,dama-2,dadi-2' }
  await si('Un evento nuovo', set(capo.r(`bar/stato/nuovi/mio${T}`), evento))
  await no('Un evento senza premio', set(capo.r(`bar/stato/nuovi/mio${T}b`), { ...evento, premio: null }))
  await no('Ada fa un evento', set(ada.r(`bar/stato/nuovi/mio${T}b`), evento))
  await si('Il capo lo butta', remove(capo.r(`bar/stato/nuovi/mio${T}`)))

  await si('Il capo cambia i crediti', set(capo.r('bar/testi/crediti'), '{"autore":"Io"}'))
  await si('Tutti li leggono', get(ciro.r('bar/testi/crediti')))
  await no('Ada cambia la privacy', set(ada.r('bar/testi/privacy'), '{}'))
  await no('Un testo che non c’è', set(capo.r('bar/testi/altro'), '{}'))
  await no('Un testo troppo lungo', set(capo.r('bar/testi/crediti'), 'x'.repeat(30001)))
  await si('Il capo rimette i crediti', remove(capo.r('bar/testi/crediti')))

  const R = `rooms/B${T.toUpperCase()}`
  await si('Ada apre una stanza', set(ada.r(R), { game: 'scopa', n: 2, host: ada.uid, status: 'lobby', seed: 1, seats: { 0: ada.posto } }))
  await no('Ada blocca Bea', set(ada.r(`bar/bloccati/${bea.uid}`), { nome: 'Bea', at: 1 }))
  await no('Ada la blocca nell’altro database', setDoc(ada.d('bloccati', bea.uid), { at: 1 }))
  await si('Il capo blocca Bea', setDoc(capo.d('bloccati', bea.uid), { at: 1 }).then(() => set(capo.r(`bar/bloccati/${bea.uid}`), { nome: 'Bea', at: 1 })))
  await si('Bea vede di essere bloccata', get(bea.r(`bar/bloccati/${bea.uid}`)))
  await no('Bea si sblocca', remove(bea.r(`bar/bloccati/${bea.uid}`)))
  await no('Bea si siede', set(bea.r(`${R}/seats/1`), bea.posto))
  await no('Bea apre una stanza', set(bea.r(`${R}X`), { game: 'scopa', n: 2, host: bea.uid, status: 'lobby', seed: 1, seats: { 0: bea.posto } }))
  await no('Bea manda una reazione', set(bea.r(`${R}/reactions/a`), { uid: bea.uid, emoji: 'r:ciao' }))
  await no('Bea invita Ada', set(bea.r(`invites/${ada.uid}/b${T}`), { from: bea.uid }))
  const torneo = (p, ch) => ({ name: 'T', createdBy: p.uid, createdByName: p.nome, createdAt: 1, startAt: Date.now() + 1e6, maxPlayers: 4, seq: [], prize: {}, participants: { [ch.uid]: { name: ch.nome, at: 1 } }, status: 'open' })
  await no('Bea fa un torneo', setDoc(bea.d('events', `b${T}`), torneo(bea, bea)))
  await si('Ada fa un torneo', setDoc(ada.d('events', `a${T}`), torneo(ada, ada)))
  await no('Bea si iscrive', updateDoc(bea.d('events', `a${T}`), { [`participants.${bea.uid}`]: { name: 'Bea', at: 1 } }))
  await si('Ciro si iscrive', updateDoc(ciro.d('events', `a${T}`), { [`participants.${ciro.uid}`]: { name: 'Ciro', at: 1 } }))
  await si('Bea salva i suoi progressi lo stesso', setDoc(bea.d('users', bea.uid), { name: 'Bea' }, { merge: true }))
  await si('Il capo sblocca Bea', deleteDoc(capo.d('bloccati', bea.uid)).then(() => remove(capo.r(`bar/bloccati/${bea.uid}`))))
  await si('Bea si siede', set(bea.r(`${R}/seats/1`), bea.posto))
  await no('Il capo blocca il primo', set(capo.r(`bar/bloccati/${CAPO}`), { nome: 'Capo', at: 1 }))
  await no('Il capo blocca il primo nell’altro', setDoc(capo.d('bloccati', CAPO), { at: 1 }))
  await si('Bea ha le chiavi, solo per il bancone', setDoc(capo.d('capi', bea.uid), { da: 1 }).then(() => set(capo.r(`capi/${bea.uid}`), { nome: 'Bea', da: 1, solo: true })))
  await no('Chi ha le chiavi non si blocca', set(capo.r(`bar/bloccati/${bea.uid}`), { nome: 'Bea', at: 1 }))
  await no('Nemmeno nell’altro', setDoc(capo.d('bloccati', bea.uid), { at: 1 }))
  await si('Bea scrive nel registro a nome suo', set(bea.r(`${M}d`), riga(bea)))
  await si('Bea legge tutto per la copia', Promise.all(['bar/stato', 'bar/testi', 'bar/invitati', 'bar/bloccati', 'bar/imposti', 'nomi', 'nick', 'capi', 'conti', 'banco'].map((x) => get(bea.r(x)))))
  await si('Il primo toglie le chiavi a Bea', remove(capo.r(`capi/${bea.uid}`)).then(() => deleteDoc(capo.d('capi', bea.uid))))

  const B = `bar/imposti/${ada.uid}`
  await si('Il capo cambia un nick brutto', set(capo.r(B), { nome: 'Adina', at: 1 }).then(() => updateDoc(capo.d('users', ada.uid), { name: 'Adina' })))
  await no('Un nome troppo lungo', updateDoc(capo.d('users', ada.uid), { name: 'x'.repeat(17) }))
  await no('Il nome e altro insieme', updateDoc(capo.d('users', ada.uid), { name: 'Adina', avatar: 'a2' }))
  await no('Bea cambia nome ad Ada', updateDoc(bea.d('users', ada.uid), { name: 'Brutta' }))
  await no('Ada se lo impone da sola', set(ada.r(B), { nome: 'Regina', at: 1 }))
  await si('Ada legge il biglietto e lo butta', get(ada.r(B)).then(() => remove(ada.r(B))))
}

console.log(rotti ? `\n${rotti} da sistemare` : '\nTutto a posto')
await Promise.all(apps.map(deleteApp))
process.exit(rotti ? 1 : 0)
