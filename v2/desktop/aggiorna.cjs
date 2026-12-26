// L'app si aggiorna da sola: scarica la versione nuova dalle uscite su GitHub mentre si gioca e la monta quando si chiude,
// o subito se dal menu si tocca "Riavvia". Mai durante una partita. L'app del Microsoft Store la aggiorna lo Store,
// quella in un file solo (portable) non può aggiornarsi.
const { app } = require('electron')

const OGNI = 60 * 60_000
let nuova = null
let motore = null

function avvia(avvisa) {
  if (!app.isPackaged || process.platform !== 'win32' || process.windowsStore || process.env.PORTABLE_EXECUTABLE_FILE) return
  motore = require('electron-updater').autoUpdater
  motore.autoDownload = true
  motore.autoInstallOnAppQuit = true
  motore.on('update-downloaded', ({ version }) => {
    nuova = version
    avvisa(version)
  })
  // senza rete, o senza uscite, si gioca lo stesso e si riprova più tardi
  motore.on('error', (e) => console.error('aggiornamento:', e?.message ?? e))
  const guarda = () => nuova || motore.checkForUpdates().catch(() => {})
  guarda()
  setInterval(guarda, OGNI).unref?.()
}

/** la versione già scaricata che aspetta solo il riavvio, se c'è */
const pronto = () => nuova
/** monta la versione nuova senza finestre e riapre il gioco */
const riavvia = () => nuova && motore.quitAndInstall(true, true)

module.exports = { avvia, pronto, riavvia }
