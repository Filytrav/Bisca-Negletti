/** Aiuti per dare un carattere ai bot (vedi core/moods.ts). */

/** livello facile: due mosse a caso, resta quella che piace di più al carattere. Cambia lo stile, non la bravura. */
export function pickByStyle<M>(pool: M[], style: (m: M) => number, rand: () => number): M {
  const a = pool[Math.floor(rand() * pool.length)]
  const b = pool[Math.floor(rand() * pool.length)]
  return style(b) > style(a) ? b : a
}

/** tra le mosse quasi buone quanto la migliore (entro `tol`) sceglie quella che piace di più al carattere */
export function closeByStyle<M>(moves: M[], score: (m: M) => number, style: (m: M) => number, tol: number): M {
  const best = Math.max(...moves.map(score))
  const good = moves.filter((m) => score(m) >= best - tol)
  return good.reduce((a, b) => (style(b) > style(a) || (style(b) === style(a) && score(b) > score(a)) ? b : a))
}
