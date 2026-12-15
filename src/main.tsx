import './resetEpoch'
import '@fontsource/russo-one'
import '@fontsource/orbitron/600.css'
import '@fontsource/orbitron/800.css'
import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { initMusic } from './core/music'
import './index.css'

// HashRouter: GitHub Pages non gestisce le route lato server (/#/classifiche funziona sempre)
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)

initMusic()

// PWA: installabile e utilizzabile anche offline contro i bot
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}))
}

// schermata di caricamento: resta almeno un attimo, poi sfuma
const splash = document.getElementById('splash')
if (splash) {
  const wait = Math.max(0, 1500 - performance.now())
  setTimeout(() => {
    splash.classList.add('out')
    setTimeout(() => splash.remove(), 500)
  }, wait)
}
