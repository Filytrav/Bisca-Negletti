import { useMemo } from 'react'
import { useBar, type StatoBar } from './bar'
import { todayKey } from './daily'
import { GAME_IDS, siVede, type GameId } from './engine'

/**
 * La vetrina: quello che si vede nel gioco e quello che chi sta dietro al bancone ha tolto (screens/BanconeVetrina.tsx).
 * Vale per tutti e subito, senza pubblicare una versione nuova. Togliere non cancella niente: progressi, medaglie e
 * premi vinti restano, e quando una cosa torna si ritrova com'era. Una stanza o una partita già aperta va avanti.
 */
export type Scaffale = 'giochi' | 'dorsi' | 'tavoli' | 'set' | 'accessori' | 'personaggi' | 'reazioni' | 'funzioni'

export const FUNZIONI = {
  poteri: ['Poteri', 'I sette giochi coi poteri, dappertutto'],
  giorno: ['Sfida del giorno', 'Una partita uguale per tutti, con la classifica'],
  settimana: ['Sfide della settimana', 'Le tre sfide da fare entro domenica'],
  serata: ['Serata', 'Più giochi di fila nella stessa stanza'],
  torneo: ['Torneo', 'Uno contro uno, col tabellone'],
  programma: ['Tornei in programma', 'Quelli con giorno, ora e iscrizioni'],
  aperte: ['Stanze aperte', 'L’elenco delle stanze in cui si può entrare'],
  chat: ['Messaggi scritti a mano', 'Senza, in chat restano frasi pronte e reazioni'],
  allenatore: ['Allenatore', 'Rivede la partita e dice dove potevi fare meglio'],
  nuovi: ['Account nuovi', 'Senza, entra solo chi un account ce l’ha già'],
  prima: ['La porta sul retro', 'La versione 1 nascosta, coi cinque tocchi su “v2”'],
} as const
export type Funzione = keyof typeof FUNZIONI

/** i giochi per chi comincia: scelti da Filippo, si imparano subito. Dal bancone si cambiano */
export const PER_COMINCIARE: GameId[] = ['briscola', 'scopa', 'forza4', 'dama', 'bugie']
/** sotto a questo numero il menu non sta più in piedi */
export const GIOCHI_MINIMI = 3
/** ogni quanti giorni si può cambiare nick, se dal bancone non si dice altro */
export const NICK_OGNI = 30

/** nelle chiavi del database certi segni non si possono usare */
export const chiaveVia = (id: string) => id.replace(/[.#$/[\]]/g, '_')
type Via = StatoBar['via']
/** tolto oggi? Con le date, solo nei giorni scritti (compresi) */
export function toltoIl(regola: true | string | undefined, oggi = todayKey()) {
  if (typeof regola !== 'string') return !!regola
  const [da, a] = regola.split('|')
  return (!da || da <= oggi) && (!a || oggi <= a)
}
const via = (v: Via, dove: Scaffale, id: string) => toltoIl(v[`${dove}/${chiaveVia(id)}`])
/** la regola scritta dal bancone per una cosa, anche se oggi non vale */
export const regolaDi = (v: Via, dove: Scaffale, id: string): true | string | undefined => v[`${dove}/${chiaveVia(id)}`]
/** è stato tolto dal bancone? */
export const tolto = (dove: Scaffale, id: string) => via(useBar.getState().via, dove, id)
export const acceso = (f: Funzione) => !tolto('funzioni', f)

/** si può cominciare una partita a questo gioco? (`siVede` dice invece se il gioco c'è in questa versione) */
export const siGioca = (g: GameId) => siVede(g) && !tolto('giochi', g)
export const giochiAperti = () => GAME_IDS.filter(siGioca)
export const perCominciare = () => {
  const scelti = (useBar.getState().inizio ?? PER_COMINCIARE).filter((g) => GAME_IDS.includes(g) && siGioca(g))
  return scelti.length ? scelti : giochiAperti().filter((g) => g !== 'tombola').slice(0, 5)
}

/** per le schermate: si ridisegnano quando dal bancone cambia qualcosa */
export function useVetrina() {
  const v = useBar((s) => s.via)
  const inizio = useBar((s) => s.inizio)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `inizio` lo legge perCominciare
  return useMemo(() => ({ tolto: (dove: Scaffale, id: string) => via(v, dove, id), acceso: (f: Funzione) => !via(v, 'funzioni', f), giochi: giochiAperti(), inizio: perCominciare() }), [v, inizio])
}
