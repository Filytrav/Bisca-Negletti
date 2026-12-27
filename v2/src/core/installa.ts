import { create } from 'zustand'
import { inDiscord } from '../discord/dove'
import { nellApp } from './aggiornaApp'

/** Da cosa si sta giocando, per dire a ognuno il modo giusto di mettere il gioco sulla Home (o sul computer). */
export type Dispositivo =
  | 'iphone-safari' // Condividi è nella barra
  | 'iphone-safari-26' // Condividi sta dietro ai tre puntini
  | 'iphone-altro' // Chrome, Firefox, Edge su iPhone
  | 'iphone-dentro' // pagina aperta dentro un'altra app (Instagram…): da lì non si può
  | 'android-chrome'
  | 'android-samsung'
  | 'android-firefox'
  | 'android-altro'
  | 'android-dentro'
  | 'pc-chrome'
  | 'pc-edge'
  | 'mac-safari'
  | 'pc-altro'

/** le app che aprono i link in una finestrella loro */
const DENTRO = /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat|; wv\)/

export function riconosci(ua: string, dita = 0): Dispositivo {
  // l'iPad si presenta come un Mac, ma ha lo schermo da toccare
  if (/iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && dita > 1)) {
    if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\//.test(ua)) return 'iphone-altro'
    if (DENTRO.test(ua) || !/Safari\//.test(ua)) return 'iphone-dentro'
    return Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0) >= 26 && !/iPad|Macintosh/.test(ua) ? 'iphone-safari-26' : 'iphone-safari'
  }
  if (/Android/.test(ua)) {
    if (DENTRO.test(ua)) return 'android-dentro'
    if (/SamsungBrowser/.test(ua)) return 'android-samsung'
    if (/Firefox/.test(ua)) return 'android-firefox'
    return /Chrome\//.test(ua) && !/OPR\/|EdgA\/|YaBrowser|DuckDuckGo/.test(ua) ? 'android-chrome' : 'android-altro'
  }
  if (/Edg\//.test(ua)) return 'pc-edge'
  if (/Chrome\//.test(ua) && !/OPR\/|YaBrowser|Vivaldi/.test(ua)) return 'pc-chrome'
  if (/Macintosh/.test(ua) && /Version\/\d+.*Safari\//.test(ua)) return 'mac-safari'
  return 'pc-altro'
}
export const dispositivo = (): Dispositivo => riconosci(navigator.userAgent, navigator.maxTouchPoints)
export const suTelefono = (d: Dispositivo) => /^(iphone|android)/.test(d)

/** aperto dalla sua icona: non c'è più niente da spiegare */
const daIcona = () => typeof window !== 'undefined' && (!!window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)

interface Invito extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
/** invito = il browser sa installare da solo, basta un tasto; fatta = installato adesso */
export const useInstalla = create<{ invito: Invito | null; fatta: boolean }>(() => ({ invito: null, fatta: false }))

/** da chiamare all'avvio: il browser lo dice una volta sola, appena apre la pagina */
export function ascoltaInstalla() {
  window.addEventListener('beforeinstallprompt', (e) => {
    // il riquadro del browser non esce da solo: si usa il tasto nostro
    e.preventDefault()
    useInstalla.setState({ invito: e as Invito })
  })
  window.addEventListener('appinstalled', () => useInstalla.setState({ invito: null, fatta: true }))
}

export async function installa() {
  const { invito } = useInstalla.getState()
  if (!invito) return
  await invito.prompt()
  await invito.userChoice.catch(() => {})
  // vale una volta sola: se si cambia idea restano i passi a mano
  useInstalla.setState({ invito: null })
}

/** niente nell'app per Windows, dentro Discord, e se è già sulla Home */
export const siInstalla = () => !nellApp && !inDiscord && location.protocol.startsWith('http') && !daIcona()

const VISTA = 'bisca-negletti:guida-installa'
export const guidaVista = () => {
  try {
    return localStorage.getItem(VISTA) === '1'
  } catch {
    return true
  }
}
export function segnaGuidaVista() {
  try {
    localStorage.setItem(VISTA, '1')
  } catch {
    /* pazienza */
  }
}
