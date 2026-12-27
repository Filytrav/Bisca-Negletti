// Scrive database.rules.json. Le regole dei posti si ripetono per ogni sedia: a mano si sbaglierebbe.
//   node firebase/genera.mjs
import { writeFileSync } from 'node:fs'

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

const rules = {
  rooms: {
    $code: {
      '.read': 'auth != null',
      '.write': `auth != null && (!data.exists() || data.child('host').val() === ${io})`,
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
  publicRooms: { '.read': 'auth != null', $code: { '.write': voce } },
  // le stanze "solo amici": una copia nella casella di ogni amico, che è l'unico a poterla leggere
  stanzeAmici: { $uid: { '.read': `auth != null && ${io} === $uid`, $code: { '.write': voce } } },
  online: { '.read': 'auth != null', $uid: { '.write': `auth != null && ${io} === $uid` } },
  invites: {
    $uid: {
      '.read': `auth != null && ${io} === $uid`,
      $id: { '.write': `auth != null && ((!data.exists() && newData.child('from').val() === ${io}) || (${io} === $uid && !newData.exists()))` },
    },
  },
}
writeFileSync(new URL('./database.rules.json', import.meta.url), JSON.stringify({ rules }, null, 2) + '\n')
