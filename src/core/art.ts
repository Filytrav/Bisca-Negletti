/** Illustrazioni del gioco (cartella public/art). */
const base = `${import.meta.env.BASE_URL}art/`

export const coverUrl = (game: string) => `${base}covers/${game}.webp`
export const medalUrl = (id: string) => `${base}medals/${id}.webp`
export const endUrl = (win: boolean) => `${base}end/${win ? 'win' : 'lose'}.webp`

/** medaglie disegnate (gli obiettivi senza immagine mostrano l'icona) */
export const MEDALS = new Set(['first-win', 'cappotto', 'centoventi', 'scopa-1', 'scopa-3', 'settebello', 'presa-3', 'dama-5', 'streak-5', 'streak-10', 'prof', 'online', 'reale', 'napoli', 'torneo', 'forza4-lampo', 'occhio-falco', 'faccia-bronzo'])

/** adesivi per le reazioni in partita: id → testo alternativo */
export const STICKERS: Record<string, string> = {
  ride: 'Ride',
  piange: 'Piange',
  rabbia: 'Arrabbiato',
  gg: 'GG',
  sbadiglio: 'Che noia',
  shock: 'Shock',
  occhiolino: 'Occhiolino',
  scopa: 'Scopa!',
}
export const stickerUrl = (id: string) => `${base}stickers/${id}.webp`

/** cornici dell'avatar illustrate (sblocco col platino); quelle che mancano le disegna il codice */
export const FRAMES = new Set<string>([])
export const frameUrl = (g: string) => `${base}frames/frame-${g}.webp`
