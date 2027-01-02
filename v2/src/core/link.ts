import { inDiscord } from '../discord/dove'
import { BRAND } from './brand'
import { SOLO } from '../online/config'

/** Un indirizzo del gioco da mandare agli amici. Dall'app Windows e da Discord l'indirizzo della pagina non si apre altrove: lì vale quello del sito, o della pagina di prova finché entrano solo gli invitati. */
export const linkA = (percorso: string, dove: Pick<Location, 'protocol' | 'origin' | 'pathname'> = location, esterno: boolean = inDiscord) =>
  `${esterno || !dove.protocol.startsWith('http') ? `${BRAND.sito}${SOLO ? 'prova/' : ''}` : `${dove.origin}${dove.pathname}`}#/${percorso}`
/** manda un testo col suo link: sul telefono apre le app (WhatsApp…), altrimenti lo copia */
export async function mandaLink(text: string, url: string): Promise<'mandato' | 'copiato'> {
  if (navigator.share) {
    await navigator.share({ title: BRAND.siteName, text, url }).catch(() => {})
    return 'mandato'
  }
  await navigator.clipboard.writeText(`${text}\n${url}`)
  return 'copiato'
}
