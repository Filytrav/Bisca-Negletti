// Scrive database.rules.json. Le regole dei posti si ripetono per ogni sedia: a mano si sbaglierebbe.
// In firestore.rules mette solo l'account del capo, preso da src/online/capo.ts.
//   node firebase/genera.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const CAPO = /CAPO: string = '(\w{20,})'/.exec(readFileSync(new URL('../src/online/capo.ts', import.meta.url), 'utf8'))[1]
/** chi sta dietro al bancone: può leggere le stanze e buttare quelle ferme, mai scriverci dentro */
const capo = `(auth != null && auth.uid === '${CAPO}')`
const butta = `(${capo} && !newData.exists())`

const SEDIE = [0, 1, 2, 3, 4, 5]
const io = 'auth.uid'
/** seduto a questo tavolo (visto da un ramo figlio della stanza) */
const seduto = (stanza) => `(${SEDIE.map((i) => `${stanza}.child('seats/${i}/uid').val() === ${io}`).join(' || ')})`

/** una sedia resta com'era: stesse cose scritte sopra */
const ferma = (i) => ['kind', 'uid', 'name', 'was', 'level', 'avatar'].map((c) => `newData.child('${i}/${c}').val() === data.child('${i}/${c}').val()`).join(' && ')
/** la prendo se è libera, e se è mia la cambio o la lascio */
const mia = (i) => `((!data.child('${i}').exists() || data.child('${i}/uid').val() === ${io}) && (!newData.child('${i}').exists() || newData.child('${i}/uid').val() === ${io}))`
const posti = `auth != null && data.parent().child('status').val() === 'lobby' && newData.exists() && !newData.child('6').exists() && ${SEDIE.map((i) => `(${mia(i)} || (${ferma(i)}))`).join(' && ')}`

const S = 'data.parent()'
const voce = `auth != null && (!data.exists() || data.child('host').val() === ${io}) && (!newData.exists() || newData.child('host').val() === ${io})`

/** testo di lunghezza giusta */
const testo = (max) => `newData.isString() && newData.val().length > 0 && newData.val().length <= ${max}`
const giorno = 'newData.isString() && newData.val().matches(/^20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]$/)'
const niente = { '.validate': false }

const rules = {
  rooms: {
    '.read': capo,
    $code: {
      '.read': 'auth != null',
      // a bar chiuso non si aprono stanze nuove; quelle aperte vanno avanti
      '.write': `(auth != null && (data.exists() ? data.child('host').val() === ${io} : (!root.child('bar/stato/chiuso').exists() || ${capo}))) || ${butta}`,
      // in sala d'attesa ognuno tocca solo la sua sedia; chi ospita può tutto (regola qui sopra)
      seats: { '.write': posti },
      // le mosse le scrive solo chi è seduto: chi guarda, guarda
      moves: { $n: { '.write': `auth != null && !data.exists() && newData.child('by').val() === ${io} && data.parent().parent().child('status').val() === 'playing' && ${seduto('data.parent().parent()')}` } },
      presence: { $uid: { '.write': `auth != null && ${io} === $uid` } },
      rematchVotes: { $uid: { '.write': `auth != null && ${io} === $uid` } },
      reactions: { $r: { '.write': `auth != null && !data.exists() && newData.child('uid').val() === ${io} && newData.child('emoji').isString() && newData.child('emoji').val().length <= 120` } },
      // "Un attimo": una pausa a testa per partita, chi l'ha chiesta la può solo chiudere
      pause: {
        $uid: {
          '.write': `auth != null && ${io} === $uid && ${seduto('data.parent().parent()')} && data.parent().parent().child('status').val() === 'playing' && ((!data.exists() && newData.child('da').val() === now && !newData.child('a').exists()) || (data.exists() && !data.child('a').exists() && newData.child('da').val() === data.child('da').val() && newData.child('a').val() === now))`,
        },
      },
      // il posto di chi ospita lo prende chi è seduto e collegato, ma solo se lui non c'è, se la partita è finita o se si gioca con calma.
      // Le stanze senza `guardia` le ha fatte una versione di prima: lì resta come prima
      host: { '.write': `auth != null && newData.val() === ${io} && ${S}.child('presence').child(${io}).exists() && ${seduto(S)} && (!${S}.child('guardia').exists() || !data.exists() || !${S}.child('presence').child(data.val()).exists() || ${S}.child('finita').val() === ${S}.child('seed').val() || ${S}.child('tempo').val() >= 86400)` },
    },
  },
  publicRooms: { '.read': 'auth != null', $code: { '.write': `(${voce}) || ${butta}` } },
  // le stanze "solo amici": una copia nella casella di ogni amico, che è l'unico a poterla leggere
  stanzeAmici: { '.read': capo, $uid: { '.read': `auth != null && ${io} === $uid`, $code: { '.write': `(${voce}) || ${butta}` } } },
  online: { '.read': 'auth != null', $uid: { '.write': `auth != null && ${io} === $uid` } },
  invites: {
    $uid: {
      '.read': `auth != null && ${io} === $uid`,
      $id: { '.write': `auth != null && ((!data.exists() && newData.child('from').val() === ${io}) || (${io} === $uid && !newData.exists()))` },
    },
  },
  bar: {
    // avviso, bar chiuso e date degli eventi: li legge chiunque apre il gioco, li scrive solo il capo
    stato: {
      '.read': true,
      '.write': capo,
      avviso: { '.validate': "newData.hasChildren(['id', 'testo', 'fino'])", id: { '.validate': testo(40) }, testo: { '.validate': testo(120) }, fino: { '.validate': 'newData.isNumber()' }, aperto: { '.validate': 'newData.isBoolean()' }, $altro: niente },
      chiuso: { '.validate': 'newData.isNumber()' },
      eventi: { $id: { da: { '.validate': giorno }, a: { '.validate': giorno }, spento: { '.validate': 'newData.isBoolean()' }, $altro: niente } },
      $altro: niente,
    },
    // chi può entrare nella pagina di prova: ognuno può chiedere di un nome solo, l'elenco lo vede il capo
    invitati: { '.read': capo, $chi: { '.read': true, '.write': capo, nome: { '.validate': testo(40) }, at: { '.validate': 'newData.isNumber()' }, $altro: niente } },
  },
  // segnalazioni ed errori già risolti
  banco: { '.read': capo, '.write': capo },
  // partite finite, giorno per giorno e gioco per gioco: ognuno può solo aggiungerne una. Non c'è scritto chi
  conti: {
    '.read': capo,
    $giorno: { $gioco: { $come: {
      '.write': "auth != null && $giorno.matches(/^20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]$/) && $gioco.matches(/^[a-z0-9]+$/) && $gioco.length <= 12 && ($come === 'online' || $come === 'qui') && newData.isNumber() && newData.val() === (data.exists() ? data.val() : 0) + 1",
    } } },
  },
}
writeFileSync(new URL('./database.rules.json', import.meta.url), JSON.stringify({ rules }, null, 2) + '\n')

const fs = new URL('./firestore.rules', import.meta.url)
writeFileSync(fs, readFileSync(fs, 'utf8').replace(/(function capo\(\) \{ return dentro\(\) && io\(\) == ')\w+/, `$1${CAPO}`))
