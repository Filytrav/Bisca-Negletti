import { describe, expect, it } from 'vitest'
import { championOf, key, makeBracket, myMatch, placeOf, report, roundName, sizeFor } from './bracket'

const play = (uids: string[], seed = 7) => {
  const size = sizeFor(uids.length)
  let b = makeBracket(uids, seed)
  // il giocatore con il nome "più piccolo" vince sempre
  for (let guard = 0; guard < 50 && championOf(b, size) === null; guard++) {
    for (const u of uids) {
      const m = myMatch(b, size, u)
      if (m) b = report(b, size, m.key, [u, m.opp].sort()[0])
    }
  }
  return { b, size }
}

describe('tabellone eventi', () => {
  it('in due è una finale secca', () => {
    const { b, size } = play(['bea', 'ale'])
    expect(size).toBe(2)
    expect(championOf(b, size)).toBe('ale')
    expect(placeOf(b, size, 'bea')).toBe(2)
  })

  it('con 5 iscritti usa 8 posti e 3 turni liberi, mai due turni liberi insieme', () => {
    const b = makeBracket(['a', 'b', 'c', 'd', 'e'], 3)
    const first = [0, 1, 2, 3].map((i) => b[key(0, i)])
    expect(first.filter((m) => m.b === null || m.a === null).length).toBe(3)
    expect(first.every((m) => m.a !== null || m.b !== null)).toBe(true)
    // chi ha il turno libero è già passato
    first.filter((m) => m.b === null).forEach((m) => expect(m.winner).toBe(m.a))
  })

  it.each([3, 4, 6, 8])('con %i giocatori arriva un campione e i piazzamenti tornano', (n) => {
    const uids = Array.from({ length: n }, (_, i) => `p${i}`)
    const { b, size } = play(uids)
    expect(championOf(b, size)).toBe('p0')
    const places = uids.map((u) => placeOf(b, size, u))
    expect(places.filter((p) => p === 1).length).toBe(1)
    expect(places.every((p) => p !== null)).toBe(true)
  })

  it('nomi dei turni', () => {
    expect(roundName(0, 1)).toBe('Finale')
    expect(roundName(0, 3)).toBe('Quarti')
    expect(roundName(1, 3)).toBe('Semifinale')
  })
})
