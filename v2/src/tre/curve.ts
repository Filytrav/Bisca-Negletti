/** da 0 a 1, piano all'inizio e alla fine */
export const liscia = (k: number) => {
  const x = Math.max(0, Math.min(1, k))
  return x * x * (3 - 2 * x)
}
/** parte svelta e rallenta */
export const smorza = (x: number) => 1 - (1 - x) ** 3
