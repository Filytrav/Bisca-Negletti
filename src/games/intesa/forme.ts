/**
 * Controllo delle risposte dell'Intesa: si tolgono maiuscole, accenti, apostrofi, spazi in più e articoli,
 * poi si confronta con la parola e le sue forme (plurale, femminile).
 */
const ARTICOLI = /^(il|lo|la|i|gli|le|l|un|uno|una|del|della|dei|degli|delle)\s+/

export function normalizza(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9 -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(ARTICOLI, '')
}

/** plurale e femminile delle parole singole (le regole comuni: basta per giudicare una risposta) */
function varianti(w: string): string[] {
  if (w.includes(' ')) return []
  const stem = w.slice(0, -1)
  const end = w.slice(-1)
  const out: string[] = []
  if (end === 'o') {
    out.push(`${stem}i`, `${stem}a`, `${stem}e`)
    if (/[cg]o$/.test(w)) out.push(`${stem}hi`)
    if (/io$/.test(w)) out.push(stem)
  } else if (end === 'a') {
    out.push(`${stem}e`, `${stem}i`, `${stem}o`)
    if (/[cg]a$/.test(w)) out.push(`${stem}he`, `${stem}hi`)
    if (/[cg]ia$/.test(w)) out.push(`${w.slice(0, -2)}e`)
  } else if (end === 'e') {
    out.push(`${stem}i`, `${stem}a`)
  }
  return out
}

export function formeAccettate(parola: string): Set<string> {
  const base = normalizza(parola)
  return new Set([base, ...varianti(base)])
}

export const rispostaGiusta = (parola: string, risposta: string) => formeAccettate(parola).has(normalizza(risposta))

/** radice vietata negli indizi (per la modalità scritta): le prime lettere della parola, almeno 4 */
export function radice(parola: string) {
  const w = normalizza(parola).split(' ')[0]
  return w.length <= 4 ? w : w.slice(0, Math.max(4, w.length - 2))
}
