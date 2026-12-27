import './resetEpoch'
import '@fontsource/lilita-one'
import '@fontsource-variable/rubik'
// le cifre sulle carte dei Negletti restano come sono nate
import '@fontsource/russo-one'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { initSounds } from './core/fx'
import { initMusic } from './core/music'
import { initBrusio } from './core/brusio'
import './index.css'
import './v2.css'
import { avviaDiscord } from './discord/attivita'
import { tornaDaDiscord } from './discord/accesso'
import { inDiscord } from './discord/dove'
import { portePronte, useApertura } from './tre/apertura'
import { salaPronta } from './tre/risorse'
import { startUpdateWatch } from './core/appVersion'
import { ascoltaInstalla } from './core/installa'

// Dopo un aggiornamento del sito una pagina aperta da prima cerca pezzi di codice che non esistono più
// (es. "Failed to fetch dynamically imported module" quando crei una stanza): si ricarica da sola una volta.
const reloadOnce = () => {
  if (sessionStorage.getItem('bisca:reloaded')) return false
  sessionStorage.setItem('bisca:reloaded', '1')
  location.reload()
  return true
}
// Solo i pezzi di codice mancanti: Vite segnala con lo stesso evento anche gli errori di ciò che si fa
// dopo l'import (es. Firebase senza rete), e ricaricare lì mandava la partita in un giro infinito di caricamenti.
const STALE = /dynamically imported module|Importing a module script failed|error loading dynamically|Unable to preload CSS/i
const isStale = (err: unknown) => STALE.test(String((err as { message?: string })?.message ?? err))
window.addEventListener('vite:preloadError', (e) => {
  if (isStale((e as Event & { payload?: unknown }).payload) && reloadOnce()) e.preventDefault()
})
window.addEventListener('unhandledrejection', (e) => {
  if (isStale(e.reason)) reloadOnce()
})
setTimeout(() => sessionStorage.removeItem('bisca:reloaded'), 10_000)

// registro errori su Firebase (si carica solo quando serve): non i pezzi mancanti, né i soliti rumori del browser
const NOISE = /ResizeObserver|Script error|Failed to fetch|NetworkError|Load failed|offline|AbortError/i
const report = (err: unknown) => {
  if (!err || isStale(err) || NOISE.test(String((err as { message?: string })?.message ?? err))) return
  import('./online/errorLog').then((m) => m.reportError(err)).catch(() => {})
}
window.addEventListener('error', (e) => report(e.error ?? e.message))
window.addEventListener('unhandledrejection', (e) => report(e.reason))
;(window as unknown as { __biscaReport?: typeof report }).__biscaReport = report


ascoltaInstalla()

// si torna dalla pagina di Discord: prima che il gioco legga l'indirizzo
tornaDaDiscord()

// HashRouter: GitHub Pages non gestisce le route lato server (/#/classifiche funziona sempre)
const parti = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>,
  )
// dentro Discord prima si aspetta il suo via (al massimo 6 secondi), altrove si parte subito
if (inDiscord) Promise.race([avviaDiscord().catch(() => {}), new Promise((r) => setTimeout(r, 6000))]).then(parti)
else parti()

initSounds()
initMusic()
initBrusio()

// versione nuova pubblicata: la Home ricarica la pagina da sola (mai durante una partita)
startUpdateWatch()

// PWA: installabile e utilizzabile anche offline contro i bot
if ('serviceWorker' in navigator && import.meta.env.PROD && !inDiscord && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    try { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}) } catch { /* riquadro protetto: niente pagina senza rete */ }
  })
}

// schermata di caricamento, una sola: il cartello CHIUSO resta finché la sala non è pronta. Con l'apertura diventa quello appeso sopra alle porte (tre/apertura), se no si gira su APERTO e se ne va
const splash = document.getElementById('splash')
if (splash) {
  const almeno = new Promise((r) => setTimeout(r, Math.max(0, 1100 - performance.now())))
  Promise.all([salaPronta(6000), almeno, portePronte]).then(() => {
    const porte = useApertura.getState().in
    if (!porte) splash.classList.add('aperto')
    setTimeout(() => {
      splash.classList.add('out')
      if (porte) useApertura.setState({ via: true })
    }, porte ? 0 : 950)
    setTimeout(() => splash.remove(), porte ? 450 : 1350)
  })
}
