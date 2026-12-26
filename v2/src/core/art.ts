/** Illustrazioni del gioco (cartella public/art). */
const base = `${import.meta.env.BASE_URL}art/`

export const coverUrl = (game: string) => `${base}covers/${game}.webp`
export const medalUrl = (id: string) => `${base}medals/${id}.webp`
export const endUrl = (win: boolean) => `${base}end/${win ? 'win' : 'lose'}.webp`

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
}
export const stickerUrl = (id: string) => `${base}stickers/${id}.webp`

/** cornici dell'avatar illustrate (sblocco col platino); quelle che mancano le disegna il codice */
/** gioco → raggio del buco centrale diviso il raggio dell'immagine (per far combaciare la cornice con l'avatar) */
export const FRAMES: Record<string, number> = { briscola: 0.538, scopa: 0.659, tressette: 0.526, settemezzo: 0.592, dama: 0.539, forza4: 0.67, dadi: 0.563, rubamazzo: 0.575, bugie: 0.648, chiamata: 0.638, navale: 0.605, memory: 0.633, intesa: 0.69, blackjack: 0.49, 'natale-ghirlanda': 0.72, 'natale-re': 0.7, 'dalla-uno': 0.656 }
/** trofei di platino illustrati */
export const PLATINUM_ART = new Set<string>(['briscola', 'scopa', 'tressette', 'settemezzo', 'dama', 'forza4', 'navale', 'dadi', 'bugie', 'rubamazzo', 'chiamata', 'memory', 'intesa', 'blackjack'])
/** medaglie comuni a tutti i giochi (veterano, serie, prof): anello illustrato con la copertina del gioco nel buco */
export const COMMON_MEDALS = { veterano: 'comune-veterano', serie: 'comune-serie', prof: 'comune-prof' } as const
/** raggio del buco delle medaglie comuni diviso il raggio dell'immagine */
export const COMMON_HOLE = 0.72
export const platinumUrl = (g: string) => `${base}platinum/${g}.webp`
export const frameUrl = (g: string) => `${base}frames/frame-${g}.webp`

/** i tappeti in largo: quelli che nel nome non hanno già la versione giusta */
export const TABLES_LARGHE: Record<string, string> = { velluto: 'velluto', salaoro: 'salaoro', pixel: 'pixel', spazio: 'spazio', baita: 'baita-wide' }
