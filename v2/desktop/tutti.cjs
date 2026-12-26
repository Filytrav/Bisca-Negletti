// L'app della versione per tutti: stesse finestre della nostra, nome, icona e identità suoi.
//   npm run tutti     il file da aprire, col giro di giochi intero
//   npm run negozio   il pacchetto per il Microsoft Store, senza Blackjack e Sette e mezzo
// Nome e identità sono provvisori: si cambiano qui e in src/tutti/tema/bar/nomi.ts.
const { build } = require('./package.json')

const NOME = 'Il Bar Senza Nome'
const FILE = NOME.replaceAll(' ', '-')

module.exports = {
  ...build,
  appId: 'app.senzanome.bar',
  productName: NOME,
  extraMetadata: { name: 'il-bar-senza-nome', productName: NOME, description: NOME, author: NOME, version: '1.0.0' },
  directories: { ...build.directories, buildResources: 'tutti' },
  files: [...build.files.filter((f) => f !== 'icona.png'), { from: 'tutti', to: '.', filter: ['icona.png'] }],
  win: { ...build.win, icon: 'tutti/icona.ico' },
  portable: { artifactName: `${FILE}-\${version}.exe` },
  nsis: { ...build.nsis, shortcutName: NOME, artifactName: `${FILE}-Installa.exe` },
  // identityName, publisher e publisherDisplayName si copiano dal Partner Center
  appx: { ...build.appx, identityName: 'SenzaNome.Bar', applicationId: 'Bar', publisherDisplayName: 'Senza Nome', artifactName: `${FILE}-\${version}.appx` },
  // non si aggiorna dalle uscite della nostra: le sue si decidono col nome (lo Store la aggiorna da sé)
  publish: null,
}
