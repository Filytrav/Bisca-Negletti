// Lo stato su Discord dall'app per computer: si parla col programma di Discord aperto sullo stesso PC, senza password né permessi.
// Messaggi: 4 byte tipo, 4 byte lunghezza, poi JSON. Se Discord è chiuso non succede niente, e si riprova ogni tanto.
const net = require('node:net')
const path = require('node:path')

const SALUTO = 0, MESSAGGIO = 1, CHIUDI = 2, PING = 3, PONG = 4
const RIPROVA = 30_000

const posto = (i) => (process.platform === 'win32' ? `\\\\?\\pipe\\discord-ipc-${i}` : path.join(process.env.XDG_RUNTIME_DIR ?? process.env.TMPDIR ?? '/tmp', `discord-ipc-${i}`))

function pacco(tipo, dati) {
  const corpo = Buffer.from(JSON.stringify(dati))
  const testa = Buffer.alloc(8)
  testa.writeUInt32LE(tipo, 0)
  testa.writeUInt32LE(corpo.length, 4)
  return Buffer.concat([testa, corpo])
}

let presa = null, pronto = false, client = null, scheda = null, timer = null, numero = 0, provo = false

function manda() {
  if (presa && pronto) presa.write(pacco(MESSAGGIO, { cmd: 'SET_ACTIVITY', nonce: String(++numero), args: { pid: process.pid, activity: scheda } }))
}

function collega(i = 0) {
  if (i > 9) {
    provo = false
    return
  }
  provo = true
  const s = net.connect(posto(i))
  let resto = Buffer.alloc(0)
  let aperta = false
  s.on('connect', () => {
    aperta = true
    provo = false
    presa = s
    s.write(pacco(SALUTO, { v: 1, client_id: client }))
  })
  s.on('data', (d) => {
    resto = Buffer.concat([resto, d])
    while (resto.length >= 8) {
      const tipo = resto.readUInt32LE(0), lungo = resto.readUInt32LE(4)
      if (resto.length < 8 + lungo) break
      const corpo = resto.subarray(8, 8 + lungo)
      resto = resto.subarray(8 + lungo)
      if (tipo === PING) s.write(pacco(PONG, JSON.parse(corpo.toString() || '{}')))
      else if (tipo === CHIUDI) s.end()
      else if (!pronto && JSON.parse(corpo.toString()).evt === 'READY') {
        pronto = true
        manda()
      }
    }
  })
  s.on('error', () => {})
  s.on('close', () => {
    if (!aperta) return collega(i + 1)
    presa = null
    pronto = false
  })
}

/** scheda = null: si toglie lo stato */
function stato(id, nuova) {
  if (!/^\d{15,25}$/.test(String(id))) return
  client = String(id)
  scheda = nuova
  if (presa) manda()
  else if (!provo) collega()
  timer ??= setInterval(() => !presa && !provo && scheda && collega(), RIPROVA)
  timer.unref?.()
}
function chiudi() {
  clearInterval(timer)
  presa?.destroy()
}

module.exports = { stato, chiudi, pacco }
