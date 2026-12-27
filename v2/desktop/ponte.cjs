// Quello che il gioco può chiedere all'app: scrivere lo stato su Discord, sapere se c'è una versione nuova già scaricata, riavviarsi con quella.
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('bisca', {
  stato: (client, scheda) => ipcRenderer.send('stato-discord', client, scheda),
  aggiornamento: (avvisa) => {
    ipcRenderer.on('aggiornamento', (_e, v) => avvisa(v))
    ipcRenderer.invoke('aggiornamento').then((v) => v && avvisa(v))
  },
  riavvia: () => ipcRenderer.send('riavvia'),
})
