/** Illustrazioni del gioco (cartella public/art). */
const base = `${import.meta.env.BASE_URL}art/`

export const coverUrl = (game: string) => `${base}covers/${game}.webp`
export const medalUrl = (id: string) => `${base}medals/${id}.webp`
export const endUrl = (come: 'win' | 'lose' | 'draw') => `${base}end/${come === 'draw' ? 'pari' : come}.webp`

/** medaglie disegnate (gli obiettivi senza immagine mostrano l'icona) */
export const MEDALS = new Set(['first-win', 'cappotto', 'centoventi', 'scopa-1', 'scopa-3', 'settebello', 'presa-3', 'dama-5', 'streak-5', 'streak-10', 'prof', 'online', 'reale', 'napoli', 'torneo', 'forza4-lampo', 'occhio-falco', 'faccia-bronzo', 'dadi-ultimo', 'forza4-diagonale', 'tressette-lezione', 'settemezzo-raddoppio', 'navale-cecchino', 'bugie-intatto', 'rubamazzo-ladro', 'rubamazzo-gigante', 'chiamata-chiamante', 'chiamata-socio', 'navale-intatta', 'memory-filotto', 'memory-elefante', 'sfida-1', 'sfida-7', 'settimana-1', 'settimana-4', 'poteri-10', 'poteri-finale', 'natale-albero', 'natale-re', 'natale-2026', 'intesa-dieci', 'intesa-telepatia', 'blackjack-21', 'blackjack-banco', 'tombola-tombola', 'tombola-cinquina', 'dalla-uno', 'imp-cappotto', 'imp-scopa', 'imp-reali', 'imp-blackjack', 'imp-rubamazzo', 'imp-dadi', 'imp-memory', 'imp-navale', 'imp-dama', 'imp-bugie', 'imp-giro', 'imp-platini'])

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
  applauso: 'Applauso',
  bugiardo: 'Bugiardo!',
  orologio: 'Sbrigati',
  brindisi: 'Salute!',
}
export const stickerUrl = (id: string) => `${base}stickers/${id}.webp`

/** cornici dell'avatar illustrate (sblocco col platino); quelle che mancano le disegna il codice */
/** gioco → raggio del buco centrale diviso il raggio dell'immagine (per far combaciare la cornice con l'avatar) */
export const FRAMES: Record<string, number> = { briscola: 0.54, scopa: 0.61, tressette: 0.609, settemezzo: 0.608, dama: 0.57, forza4: 0.613, dadi: 0.613, rubamazzo: 0.63, bugie: 0.561, chiamata: 0.601, navale: 0.61, memory: 0.617, intesa: 0.645, blackjack: 0.608, tombola: 0.617, 'natale-ghirlanda': 0.593, 'natale-re': 0.647, evento: 0.545, 'dalla-uno': 0.721 }
/** trofei di platino illustrati */
export const PLATINUM_ART = new Set<string>(['briscola', 'scopa', 'tressette', 'settemezzo', 'dama', 'forza4', 'navale', 'dadi', 'bugie', 'rubamazzo', 'chiamata', 'memory', 'intesa', 'blackjack', 'tombola'])
/** medaglie comuni a tutti i giochi (veterano, serie, prof): uguali per tutti, con la copertina del gioco in un tondino */
export const COMMON_MEDALS = { veterano: 'comune-veterano', serie: 'comune-serie', prof: 'comune-prof' } as const
export const platinumUrl = (g: string) => `${base}platinum/${g}.webp`
export const frameUrl = (g: string) => `${base}frames/frame-${g}.webp`

/** i tappeti in largo: quelli che nel nome non hanno già la versione giusta */
export const TABLES_LARGHE: Record<string, string> = { velluto: 'velluto', banco: 'banco', rodeo: 'rodeo', salone: 'salone', salaoro: 'salaoro', saloon: 'saloon', baita: 'baita-wide' }
