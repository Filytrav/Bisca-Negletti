import { prossimo } from './calendario'
import { BRAND } from './brand'
import { dateDi, useBar } from './bar'
import { todayKey } from './daily'
import { siVede } from './engine'
import type { MatchSummary, StatsSnapshot } from './stats'
import { acceso, siGioca } from './vetrina'
import { WEEKLY_POOL, type WeeklyChallenge } from './weekly'

/**
 * Eventi a tema durante l'anno (Carnevale, Pasqua, estate, Halloween): 5 sfide, con 4 si vince un accessorio
 * per l'avatar che resta per sempre. Come l'Albero: i progressi stanno in StatsSnapshot.themed
 * ("evento:sfida" → data in ms) e si sommano tra i dispositivi.
 * Ogni accessorio ha un'immagine (public/art/accessori/<id>.webp); finché non c'è si vede l'emoji.
 */
export interface Accessory {
  id: string
  name: string
  emoji: string
  /** c'è il disegno in public/art/accessori */
  art?: boolean
  /** occhiali e maschere seguono gli occhi del ritratto; gli altri la cima della testa */
  suOcchi?: boolean
  /** dove sta sull'avatar, in frazioni della misura dell'avatar, su una testa dritta in mezzo (ogni ritratto poi ha la sua: TESTE nel tema) */
  place: { top: number; left: number; size: number; rotate?: number }
}

export interface ThemedEvent {
  id: string
  name: string
  icon: string
  from: string
  to: string
  /** striscione in public/art/eventi, col buio a sinistra per il testo */
  striscia?: string
  /** sfide da vincere per l'accessorio */
  need: number
  accessory: Accessory
  challenges: WeeklyChallenge[]
  /** si ripete ogni settimana in quel giorno (0 = domenica): `from` e `to` sono la prima volta e l'ultima possibile, le sfide fatte restano */
  ogni?: number
}

const flag = (m: MatchSummary, f: string) => !!m.flags?.includes(f)
const PRIZE_FLAGS = ['ambo', 'terno', 'quaterna', 'cinquina', 'tombola']
/** sfida della Tombola (non sta nell'elenco della settimana) */
const tomb = (id: string, icon: string, title: string, text: string, test: (m: MatchSummary) => boolean): WeeklyChallenge => ({ id, icon, title, text, game: 'tombola', to: '/gioco/tombola', test: (m) => m.game === 'tombola' && test(m) })
/** La Tombola si gioca solo a Natale, ma torna da sola ogni anno: dal 16 dicembre al 6 gennaio, ora di Roma. */
export const tombolaOpen = (d = new Date()) => {
  const giorno = todayKey(d).slice(5)
  return giorno >= '12-16' || giorno <= '01-06'
}

/** prende una sfida dall'elenco della settimana e le dà il nome del tema */
const as = (id: string, icon: string, title: string): WeeklyChallenge => ({ ...WEEKLY_POOL.find((c) => c.id === id)!, icon, title })

export const THEMED_EVENTS: ThemedEvent[] = [
  {
    id: 'tombola26', name: 'Tombolata delle feste', icon: '🎄', from: '2026-12-20', to: '2027-01-06', need: 4,
    accessory: { id: 'cilindro26', name: 'Cilindro di Don Fiches', emoji: '🎩', art: true, place: { top: -0.5, left: 0.1, size: 0.8, rotate: -6 } },
    challenges: [
      tomb('tombola-ambo', '🎄', 'Primo ambo', 'Fai un ambo in una tombolata', (m) => flag(m, 'ambo')),
      tomb('tombola-cinquina', '✋', 'Cinquina!', 'Fai una cinquina', (m) => flag(m, 'cinquina')),
      tomb('tombola-fatta', '🎉', 'Tombola!', 'Fai tombola', (m) => flag(m, 'tombola')),
      tomb('tombola-vinci', '💰', 'Piatto ricco', 'Vinci una tombolata (più fiches di tutti)', (m) => m.outcome === 'win'),
      tomb('tombola-una', '🍀', 'Cartella fortunata', 'Vinci un premio giocando con una cartella sola', (m) => flag(m, 'una-cartella') && PRIZE_FLAGS.some((f) => flag(m, f))),
    ],
  },
  {
    id: 'carnevale27', striscia: 'carnevale', name: `Carnevale ${BRAND.dei}`, icon: '🎭', from: '2027-02-01', to: '2027-02-14', need: 4,
    accessory: { id: 'maschera27', name: 'Maschera di Carnevale', emoji: '🎭', art: true, suOcchi: true, place: { top: 0.2, left: 0.15, size: 0.7 } },
    challenges: [as('scopa-2', '🎊', 'Coriandoli'), as('bugie-2', '🎭', 'Ogni scherzo vale'), as('dama-2', '🤡', 'Arlecchino goloso'), as('forza4-12', '🎉', 'Carro veloce'), as('memory-3', '🪅', 'Maschere a coppie')],
  },
  {
    id: 'pasqua27', striscia: 'pasqua', name: `Pasqua ${BRAND.dei}`, icon: '🐣', from: '2027-03-22', to: '2027-04-05', need: 4,
    accessory: { id: 'orecchie27', name: 'Orecchie da coniglio', emoji: '🐰', art: true, place: { top: -0.5, left: 0.15, size: 0.7 } },
    challenges: [as('briscola-70', '🥚', 'Uovo pieno'), as('scopa-bello', '🐣', 'Sorpresa nell’uovo'), as('rubamazzo-win', '🐰', 'Coniglio lesto'), as('dadi-2', '🔍', 'Caccia alle uova'), as('tressette-6', '🌷', 'Colomba al bacio')],
  },
  {
    id: 'estate27', striscia: 'estate', name: `Estate ${BRAND.dei}`, icon: '☀️', from: '2027-07-01', to: '2027-07-31', need: 4,
    accessory: { id: 'occhiali27', name: 'Occhiali da sole', emoji: '🕶️', art: true, suOcchi: true, place: { top: 0.3, left: 0.17, size: 0.66 } },
    challenges: [as('navale-win', '🏖️', 'Bagnino'), siVede('settemezzo') ? as('settemezzo-win', '🍉', 'Anguria al banco') : as('rubamazzo-win', '🍉', 'Anguria rubata'), as('chiamata-win', '🍦', 'Gelato in compagnia'), as('forza4-medio', '🌊', 'Onda lunga'), as('memory-win', '🐚', 'Conchiglie a coppie')],
  },
  {
    id: 'halloween27', striscia: 'halloween', name: `Halloween ${BRAND.dei}`, icon: '🎃', from: '2027-10-24', to: '2027-11-02', need: 4,
    accessory: { id: 'strega27', name: 'Cappello da strega', emoji: '🧙', art: true, place: { top: -0.45, left: 0.05, size: 0.9, rotate: 8 } },
    challenges: [as('bugie-win', '👻', 'Fantasma bugiardo'), as('dadi-win', '🎲', 'Dadi stregati'), as('dama-re', '🧛', 'Il conte della Dama'), as('briscola-medio', '🕷️', 'Ragnatela'), as('navale-poteri', '🦇', 'Pipistrelli in mare')],
  },
]

export const accessoryUrl = (id: string) => `${import.meta.env.BASE_URL}art/accessori/${id}.webp`

/** gli striscioni disegnati, da riusare negli eventi fatti dal bancone */
export const STRISCE = ['carnevale', 'pasqua', 'estate', 'halloween']
/** gli eventi fatti da dietro al bancone: sfide della settimana e un accessorio che il gioco ha già */
export const eventiNuovi = (nuovi = useBar.getState().nuovi) =>
  Object.entries(nuovi).flatMap(([id, e]): ThemedEvent[] => {
    const accessory = THEMED_EVENTS.find((x) => x.accessory.id === e.premio)?.accessory
    const challenges = e.sfide.flatMap((s) => WEEKLY_POOL.find((c) => c.id === s) ?? []).filter((c) => siVede(c.game!))
    if (!accessory || !challenges.length) return []
    return [{ id, name: e.nome, icon: e.icona, from: e.da, to: e.a, need: Math.min(e.need, challenges.length), accessory, challenges, ...(e.striscia && STRISCE.includes(e.striscia) ? { striscia: e.striscia } : {}), ...(e.ogni === undefined ? {} : { ogni: e.ogni }) }]
  })
/** tutti gli eventi, anche passati e spenti: qui si contano i premi vinti */
export const tuttiEventi = () => [...THEMED_EVENTS, ...eventiNuovi()]
/** quelle che si possono fare adesso, coi giochi che ci sono: per scegliere le sfide di un evento nuovo */
export const sfidePossibili = () => WEEKLY_POOL.filter((c) => siGioca(c.game!) && (acceso('poteri') || !c.to.startsWith('/poteri')))

/** gli eventi con le date di adesso: quelle scritte qui sopra, o quelle cambiate da dietro al bancone */
export const eventi = (d = new Date()) => tuttiEventi().map((e): ThemedEvent => {
  const x = { ...e, ...dateDi(e.id, e.from, e.to) }
  if (e.ogni === undefined || x.from > x.to) return x
  // quello che si ripete dura un giorno solo: oggi, o la prossima volta
  const oggi = todayKey(d), g = prossimo(e.ogni, x.from > oggi ? x.from : oggi)
  return { ...x, from: g, to: g }
})
/** l'evento in corso, se c'è */
export const liveEvent = (d = new Date()) => {
  const k = todayKey(d)
  return eventi(d).find((e) => k >= e.from && k <= e.to) ?? null
}
export const eventDaysLeft = (e: ThemedEvent, d = new Date()) => Math.max(0, Math.round((Date.parse(e.to) - Date.parse(todayKey(d))) / 86_400_000) + 1)

type Snap = (Pick<StatsSnapshot, 'themed'> & Partial<Pick<StatsSnapshot, 'games'>>) | null | undefined
/**
 * Fino alla v103 "Piatto ricco" si segnava vincendo a qualunque gioco: vale solo se si è vinta davvero una tombolata.
 * I progressi salvati non si toccano, così alla prima tombolata vinta la spunta torna da sola.
 */
const wrongRich = (t: Snap, id: string) => id === 'tombola-vinci' && !t?.games?.tombola?.won
export const themedDone = (t: Snap, e: ThemedEvent, id: string) => !!t?.themed?.[`${e.id}:${id}`] && !wrongRich(t, id)
export const themedCount = (t: Snap, e: ThemedEvent) => e.challenges.filter((c) => themedDone(t, e, c.id)).length
/** accessori vinti (restano anche a evento finito) */
export const ownedAccessories = (t: Snap) => [...new Map(tuttiEventi().filter((e) => themedCount(t, e) >= e.need).map((e) => [e.accessory.id, e.accessory])).values()]
/** le sfide dell'evento in corso che la partita completa (id da salvare) */
export const themedHits = (m: MatchSummary, d = new Date()) => {
  const e = liveEvent(d)
  return e ? e.challenges.filter((c) => c.test(m)).map((c) => `${e.id}:${c.id}`) : []
}
