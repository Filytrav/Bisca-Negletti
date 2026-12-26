/** I fogli con tutte le carte (public/v2/carte): 8 per riga, cinque righe le italiane e sette le francesi. */
const FR = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const SEMI_FR = ['h', 'd', 'c', 's']
const SEMI_IT = 'CDSB'
export const COLONNE = 8
export const righe = (fr: boolean) => (fr ? 7 : 5)

/** posto della faccia nel suo foglio. Facce: "C1" (italiane), "K-h" o "jolly" (francesi) */
export function cella(f: string): { fr: boolean; i: number } {
  if (f === 'jolly') return { fr: true, i: 52 }
  if (f.includes('-')) {
    const [r, s] = f.split('-')
    return { fr: true, i: SEMI_FR.indexOf(s) * 13 + FR.indexOf(r) }
  }
  return { fr: false, i: SEMI_IT.indexOf(f[0]) * 10 + Number(f.slice(1)) - 1 }
}

/** i due fogli da usare col mazzo e lo stile scelti */
export const fogliDi = (s: { deckId: string; cardStyle: string; artLayout: string }) => {
  const bar = s.deckId === 'bar'
  return { bar, it: `v2/carte/${bar ? 'bar' : `${s.cardStyle}-${s.artLayout}`}.webp`, fr: `v2/carte/francese${bar ? '-bar' : ''}.webp` }
}
