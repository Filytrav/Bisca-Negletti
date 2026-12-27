/** Dove sta la versione 1 nascosta: solo sul sito, quando lo costruisce strumenti/sito.mjs. Nell'app e dentro Discord non c'è. */
export const PRIMA_BISCA = import.meta.env.VITE_UNO && typeof location !== 'undefined' && location.protocol.startsWith('http') ? `${import.meta.env.BASE_URL}uno/` : null
