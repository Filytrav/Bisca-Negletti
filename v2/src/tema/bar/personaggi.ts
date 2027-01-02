import { CALMO, CHIUSI, DELUSO, DISPERATO, ESULTA, FELICE, PUGNO, SOSPETTOSO, type Finale, type Indole, type Modo, type Tic, type Vivo } from '../tipi'

/**
 * Chi c'è nel locale. I disegni stanno in public/v2/personaggi e public/avatars, coi nomi usati qui;
 * per farne uno nuovo: strumenti/personaggi.py (tre fogli) o strumenti/foglio16.py (uno solo da 16 pose), poi una voce in ognuno di questi elenchi.
 */
export const VIVI: Record<string, Vivo> = {
  'bot-facile': {
    rotella: [[0.499, 0.834], [0.524, 0.834]],
    viso: [[0.499, 0.62, 0.17, 0.22], [0.52, 0.62, 0.17, 0.22]],
    occhi: [[0.446, 0.553, 0.609, 0.026], [0.509, 0.6, 0.624, 0.02]],
  },
  'bot-medio': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.43, 0.566, 0.583, 0.027], [0.508, 0.628, 0.6, 0.023]],
  },
  'bot-bugiardo': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.55, 0.61, 0.17, 0.22]],
    occhi: [[0.447, 0.556, 0.613, 0.024], [0.52, 0.613, 0.6455, 0.022]],
  },
  'don-fiches': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.545, 0.61, 0.17, 0.22]],
    occhi: [[0.451, 0.549, 0.634, 0.022], [0.5105, 0.599, 0.6295, 0.021]],
  },
  'bot-prudente': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.55, 0.61, 0.17, 0.22]],
    occhi: [[0.433, 0.561, 0.611, 0.024], [0.519, 0.626, 0.624, 0.022]],
  },
  'bot-spericolato': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.56, 0.61, 0.17, 0.22]],
    occhi: [[0.44, 0.558, 0.582, 0.027], [0.5265, 0.63, 0.607, 0.024]],
  },
  'bot-difficile': {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.45, 0.555, 0.6145, 0.022], [0.506, 0.601, 0.642, 0.02]],
  },
  a1: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.445, 0.56, 0.609, 0.026], [0.509, 0.615, 0.6105, 0.024]],
    // il suo foglio di tre quarti tiene le mani più al centro
    lato: { mani: [[0.455, 0.155], [0.645, 0.155]], dita: [0.565, 0.195, -0.05] },
  },
  a2: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.444, 0.563, 0.6275, 0.027], [0.505, 0.613, 0.6075, 0.026]],
  },
  a4: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.443, 0.563, 0.613, 0.024], [0.5105, 0.612, 0.632, 0.024]],
  },
  a6: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    // la benda sta ferma: il secondo occhio è fuori dal viso
    occhi: [[0.4505, 0.85, 0.6095, 0.02], [0.503, 0.85, 0.6345, 0.019]],
  },
  a5: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4395, 0.5625, 0.6275, 0.027], [0.5095, 0.6135, 0.6415, 0.026]],
  },
  a7: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.443, 0.564, 0.6255, 0.025], [0.532, 0.6305, 0.636, 0.023]],
  },
  a8: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4475, 0.5585, 0.5935, 0.024], [0.523, 0.6235, 0.6135, 0.022]],
  },
  a9: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.55, 0.61, 0.17, 0.22]],
    occhi: [[0.441, 0.562, 0.629, 0.025], [0.523, 0.6195, 0.637, 0.023]],
  },
  a10: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4395, 0.5605, 0.63, 0.026], [0.5155, 0.629, 0.625, 0.024]],
  },
  a11: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4395, 0.563, 0.6115, 0.026], [0.5005, 0.611, 0.624, 0.025]],
  },
  a12: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    // occhiali a specchio: niente pupille da muovere
    occhi: [[0.44, 0.56, 0.625, 0.001], [0.505, 0.6, 0.655, 0.001]],
  },
  // La signora coi capelli grigi
  a13: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.44, 0.565, 0.6245, 0.024], [0.5115, 0.6165, 0.643, 0.022]],
  },
  // L’uomo coi baffi
  a14: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.446, 0.561, 0.6285, 0.024], [0.5285, 0.624, 0.639, 0.022]],
  },
  // La donna coi ricci
  a15: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4415, 0.5635, 0.613, 0.025], [0.506, 0.6085, 0.64, 0.023]],
  },
  // L’uomo con la camicia a quadri
  a16: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.45, 0.5635, 0.643, 0.024], [0.5245, 0.618, 0.657, 0.022]],
  },
  a3: {
    viso: [[0.5, 0.61, 0.17, 0.22], [0.54, 0.61, 0.17, 0.22]],
    occhi: [[0.4425, 0.559, 0.6, 0.024], [0.52, 0.621, 0.625, 0.022]],
  },
}

/**
 * Dov'è la testa nel ritratto tondo (public/avatars), in frazioni del lato: metà e cima della testa, poi metà e altezza degli occhi.
 * Ci si appoggiano cappelli e occhiali (ui/Avatar.tsx): ogni ritratto è girato a modo suo.
 */
export const TESTE: Record<string, [number, number, number, number]> = {
  a1: [0.55, 0.14, 0.585, 0.485], a2: [0.5, 0.15, 0.5, 0.44], a3: [0.53, 0.15, 0.55, 0.46], a4: [0.5, 0.06, 0.5, 0.47],
  a5: [0.52, 0.09, 0.56, 0.41], a6: [0.51, 0.07, 0.52, 0.41], a7: [0.48, 0.05, 0.47, 0.39], a8: [0.56, 0.15, 0.59, 0.48],
  a9: [0.56, 0.1, 0.6, 0.41], a10: [0.51, 0.08, 0.505, 0.375], a11: [0.53, 0.12, 0.575, 0.48], a12: [0.55, 0.09, 0.59, 0.44],
  a13: [0.5, 0.09, 0.5, 0.415], a14: [0.5, 0.11, 0.5, 0.38], a15: [0.5, 0.11, 0.495, 0.41], a16: [0.495, 0.09, 0.495, 0.375],
  'bot-facile': [0.5, 0.21, 0.5, 0.45], 'bot-medio': [0.5, 0.18, 0.48, 0.42], 'bot-difficile': [0.5, 0.13, 0.5, 0.4],
  'bot-prudente': [0.5, 0.11, 0.45, 0.37], 'bot-spericolato': [0.49, 0.05, 0.49, 0.36], 'bot-bugiardo': [0.5, 0.08, 0.49, 0.36],
}

/** testa dei busti senza fogli (persone e bot non ancora ridisegnati): centro e mezzi lati (u, v) */
export const VISO: [number, number, number, number] = [0.52, 0.62, 0.22, 0.26]
export const VISI: Record<string, [number, number, number, number]> = {
  a11: [0.52, 0.62, 0.26, 0.3], a2: [0.52, 0.62, 0.25, 0.26], a3: [0.52, 0.64, 0.22, 0.28], a5: [0.52, 0.66, 0.26, 0.27], a6: [0.52, 0.59, 0.23, 0.27], a7: [0.48, 0.61, 0.25, 0.29], a8: [0.5, 0.59, 0.23, 0.26],
  'bot-bugiardo': [0.54, 0.63, 0.2, 0.25], 'bot-difficile': [0.5, 0.55, 0.19, 0.21], 'bot-facile': [0.5, 0.55, 0.19, 0.21], 'bot-medio': [0.5, 0.56, 0.19, 0.22], 'bot-spericolato': [0.54, 0.62, 0.21, 0.25], 'don-fiches': [0.5, 0.57, 0.15, 0.22],
}

/** come vince e come perde ognuno */
export const FINALI: Record<string, Finale> = {
  // Zio Lag se ne accorge in ritardo
  'bot-facile': {
    vince: [[CALMO, 0.9, 'fermo'], [ESULTA, 1.7, 'salta'], [FELICE, 1.6, 'balla'], [CHIUSI, 0.7, 'fermo']],
    perde: [[FELICE, 0.9, 'balla'], [CALMO, 0.8, 'fermo'], [DISPERATO, 1.7, 'crolla'], [DELUSO, 2, 'crolla']],
  },
  // Nonna Ping: due pugni sul tavolo e un balletto; se perde vi guarda male
  'bot-medio': {
    vince: [[PUGNO, 0.45, 'batte'], [ESULTA, 1.5, 'balla'], [FELICE, 1.5, 'inchino'], [FELICE, 1.4, 'balla']],
    perde: [[SOSPETTOSO, 1.7, 'offeso'], [PUGNO, 0.45, 'batte'], [DELUSO, 1.5, 'crolla'], [SOSPETTOSO, 1.4, 'guarda']],
  },
  'bot-difficile': {
    vince: [[SOSPETTOSO, 0.8, 'fermo'], [PUGNO, 0.45, 'batte'], [ESULTA, 1.6, 'fermo'], [FELICE, 2, 'inchino']],
    perde: [[CALMO, 0.6, 'fermo'], [DISPERATO, 1.6, 'trema'], [CHIUSI, 0.6, 'trema'], [SOSPETTOSO, 1.8, 'guarda']],
  },
  // Zia Cautela: "chi, io?"
  'bot-prudente': {
    vince: [[CALMO, 0.7, 'guarda'], [CHIUSI, 0.3, 'fermo'], [FELICE, 1.2, 'inchino'], [ESULTA, 1.3, 'salta'], [FELICE, 1.6, 'balla']],
    perde: [[CHIUSI, 0.9, 'crolla'], [DELUSO, 1.1, 'crolla'], [DELUSO, 0.9, 'sprofonda'], [CALMO, 1.7, 'sbircia'], [DELUSO, 1.2, 'crolla']],
  },
  // Don Frottola fa il signore, poi fa l'offeso
  'bot-bugiardo': {
    vince: [[FELICE, 1.5, 'inchino'], [SOSPETTOSO, 1, 'guarda'], [ESULTA, 1.3, 'balla'], [FELICE, 1.5, 'inchino']],
    perde: [[SOSPETTOSO, 1.6, 'offeso'], [PUGNO, 0.45, 'batte'], [DELUSO, 1.4, 'offeso'], [FELICE, 1.2, 'guarda']],
  },
  // Cugino All-In: tutto troppo
  'bot-spericolato': {
    vince: [[ESULTA, 1.5, 'salta'], [PUGNO, 0.4, 'batte'], [ESULTA, 1.5, 'balla'], [FELICE, 1, 'salta']],
    perde: [[PUGNO, 0.4, 'batte'], [DISPERATO, 1.5, 'trema'], [PUGNO, 0.4, 'batte'], [DISPERATO, 1.1, 'crolla'], [DELUSO, 1.3, 'crolla']],
  },
  'don-fiches': {
    vince: [[FELICE, 1.6, 'inchino'], [ESULTA, 1.2, 'fermo'], [FELICE, 1.8, 'inchino']],
    perde: [[CHIUSI, 0.8, 'crolla'], [DELUSO, 1.8, 'crolla'], [FELICE, 1.4, 'inchino']],
  },
}
/** gli avatar delle persone si dividono questi */
export const VARI: Finale[] = [
  {
    vince: [[ESULTA, 1.6, 'salta'], [FELICE, 1.3, 'balla'], [PUGNO, 0.45, 'batte'], [ESULTA, 1.2, 'balla'], [FELICE, 1.3, 'inchino']],
    perde: [[DISPERATO, 1.6, 'crolla'], [DELUSO, 1.4, 'crolla'], [SOSPETTOSO, 1.3, 'offeso']],
  },
  {
    vince: [[PUGNO, 0.45, 'batte'], [ESULTA, 1.6, 'salta'], [FELICE, 1.8, 'balla'], [SOSPETTOSO, 0.9, 'guarda']],
    perde: [[CALMO, 0.7, 'fermo'], [DELUSO, 0.8, 'sprofonda'], [SOSPETTOSO, 1.6, 'sbircia'], [DISPERATO, 1.3, 'trema'], [DELUSO, 1.4, 'crolla']],
  },
  {
    vince: [[FELICE, 0.8, 'inchino'], [ESULTA, 1.8, 'balla'], [FELICE, 1.4, 'salta']],
    perde: [[PUGNO, 0.45, 'batte'], [DISPERATO, 1.5, 'trema'], [DELUSO, 1.7, 'offeso']],
  },
]

/** come si muove quando non sta giocando */
export const INDOLE: Record<string, Indole> = {
  'bot-facile': { calma: 1.5, ama: 'riposo', vezzo: 'lag' },
  'bot-medio': { calma: 0.85, ama: 'te' },
  'bot-difficile': { calma: 0.95, ama: 'carte', vezzo: 'glitch' },
  'bot-prudente': { calma: 1.35, ama: 'carte' },
  'bot-bugiardo': { calma: 1.05, ama: 'giocatore' },
  'bot-spericolato': { calma: 0.55, ama: 'tavolo', sporge: 0.12 },
  'don-fiches': { calma: 1.4, ama: 'te' },
}

/** a Dadi e Carte bugiarde, dopo una dichiarazione, a ognuno ogni tanto scappa il suo gesto */
export const TIC: Record<string, Tic> = {
  // Zio Lag guarda di lato, Nonna Ping si sporge e ti fissa, al Prof salta l'immagine
  'bot-facile': 'sguardo',
  'bot-medio': 'fissa',
  'bot-difficile': 'glitch',
  // Zia Cautela si stringe nelle spalle, Don Frottola fa il sorrisetto, All-In non sta fermo
  'bot-prudente': 'stringe',
  'bot-bugiardo': 'sorride',
  'bot-spericolato': 'dondola',
}

/** come cala la carta ognuno: la connessione a scatti, la nonna che la posa, chi la sbatte sul tavolo */
export const MODO_DI: Record<string, Modo> = {
  'bot-facile': 'scatti', 'bot-medio': 'piano', 'bot-difficile': 'gira', 'bot-bugiardo': 'sbatte', 'bot-prudente': 'esita', 'bot-spericolato': 'lancia',
  a1: 'lancia', a2: 'rimbalza', a3: 'sbatte', a4: 'gira', a5: 'scatti', a6: 'sbatte', a7: 'lancia', a8: 'piano',
  a9: 'gira', a10: 'rimbalza', a11: 'esita', a12: 'lancia', a13: 'piano', a14: 'esita', a15: 'rimbalza', a16: 'sbatte',
}
