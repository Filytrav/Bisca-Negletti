// L'unica cosa che il gioco può chiedere all'app: scrivere lo stato su Discord.
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('bisca', { stato: (client, scheda) => ipcRenderer.send('stato-discord', client, scheda) })
