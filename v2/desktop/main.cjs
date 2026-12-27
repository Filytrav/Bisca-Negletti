// La Bisca come app per computer: una finestra sola, senza barre del browser.
const { app, BrowserWindow, ipcMain, Menu, net, protocol, shell } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const discord = require('./discord.cjs')
const aggiorna = require('./aggiorna.cjs')

const GIOCO = path.join(__dirname, 'gioco')
// nome e colore li decide il tema del gioco (vite.config.ts scrive il manifest)
const MARCA = JSON.parse(fs.readFileSync(path.join(GIOCO, 'manifest.webmanifest'), 'utf8'))

// Un indirizzo proprio (bisca://gioco) al posto di file://, così salvataggi e moduli funzionano come sul sito.
protocol.registerSchemesAsPrivileged([{ scheme: 'bisca', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])

if (!app.requestSingleInstanceLock()) app.quit()

let finestra = null

function apri() {
  finestra = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    minHeight: 560,
    backgroundColor: MARCA.background_color,
    icon: path.join(__dirname, 'icona.png'),
    title: MARCA.name,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'ponte.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  })
  finestra.maximize()
  finestra.loadURL('bisca://gioco/index.html')

  // i collegamenti esterni si aprono nel browser, mai dentro il gioco
  finestra.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  finestra.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('bisca://')) e.preventDefault()
    if (url.startsWith('mailto:')) shell.openExternal(url)
  })
  // F11 o Alt+Invio: schermo intero
  finestra.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) {
      finestra.setFullScreen(!finestra.isFullScreen())
      e.preventDefault()
    }
  })
}

const dalGioco = (e) => !!e.senderFrame?.url.startsWith('bisca://')
ipcMain.on('stato-discord', (e, client, scheda) => dalGioco(e) && discord.stato(client, scheda))
ipcMain.handle('aggiornamento', (e) => (dalGioco(e) ? aggiorna.pronto() : null))
ipcMain.on('riavvia', (e) => dalGioco(e) && aggiorna.riavvia())

app.on('second-instance', () => {
  if (!finestra) return
  if (finestra.isMinimized()) finestra.restore()
  finestra.focus()
})

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  protocol.handle('bisca', (req) => {
    const nome = decodeURIComponent(new URL(req.url).pathname)
    const file = path.normalize(path.join(GIOCO, nome))
    if (!file.startsWith(GIOCO + path.sep)) return new Response('', { status: 403 })
    return net.fetch(pathToFileURL(file).toString())
  })
  apri()
  aggiorna.avvia((v) => finestra?.webContents.send('aggiornamento', v))
})

app.on('window-all-closed', () => {
  discord.chiudi()
  app.quit()
})
