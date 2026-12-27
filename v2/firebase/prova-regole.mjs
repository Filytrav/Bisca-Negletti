// Prova le regole nuove sugli emulatori: quello che si deve poter fare riesce, il resto viene rifiutato.
//   npx firebase-tools emulators:start --project demo-bisca   (da v2/firebase)
//   node firebase/prova-regole.mjs                             (da v2)
import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth'
import { connectDatabaseEmulator, get, getDatabase, push, ref, remove, runTransaction, serverTimestamp, set, update } from 'firebase/database'
import { collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, getDoc, getDocs, getFirestore, query, setDoc, setLogLevel, updateDoc, where } from 'firebase/firestore'

setLogLevel('silent')
console.warn = () => {}
const apps = []
async function persona(nome) {
  const app = initializeApp({ apiKey: 'finta', projectId: 'demo-bisca', databaseURL: 'http://127.0.0.1:9000/?ns=demo-bisca-default-rtdb' }, nome)
  apps.push(app)
  const auth = getAuth(app), db = getDatabase(app), fs = getFirestore(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectDatabaseEmulator(db, '127.0.0.1', 9000)
  connectFirestoreEmulator(fs, '127.0.0.1', 8085)
  const uid = (await signInAnonymously(auth)).user.uid
  return { nome, uid, r: (p) => ref(db, p), d: (...p) => doc(fs, ...p), c: (p) => collection(fs, p), posto: { kind: 'human', name: nome, uid, avatar: 'a1' } }
}
let rotti = 0
const esito = (ok, testo) => {
  if (!ok) rotti++
  console.log(`${ok ? ' ok ' : 'ROTTO'} ${testo}`)
}
const si = (testo, p) => p.then(() => esito(true, testo), (e) => esito(false, `${testo}: ${e.message}`))
const no = (testo, p) => p.then(() => esito(false, `${testo}: doveva essere rifiutato`), (e) => esito(/permission|PERMISSION/i.test(e.message + e.code), `rifiutato: ${testo}`))

const [ada, bea, ciro] = await Promise.all(['Ada', 'Bea', 'Ciro'].map(persona))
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

console.log(rotti ? `\n${rotti} da sistemare` : '\nTutto a posto')
await Promise.all(apps.map(deleteApp))
process.exit(rotti ? 1 : 0)
