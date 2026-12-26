import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

it('nei negozi Blackjack e Sette e mezzo non compaiono da nessuna parte, ma i loro progressi non si perdono', async () => {
  vi.stubEnv('VITE_NEGOZIO', '1')
  vi.resetModules()
  const { GAME_IDS, TUTTI_I_GIOCHI } = await import('./engine')
  const { ACHIEVEMENTS, mergeSnapshots } = await import('./stats')
  const { weekChallenges } = await import('./weekly')
  const { THEMED_EVENTS } = await import('./themed')
  const { TOUR_GAMES } = await import('./tournament')
  const via = ['blackjack', 'settemezzo']
  expect(GAME_IDS).toHaveLength(TUTTI_I_GIOCHI.length - 2)
  for (const elenco of [GAME_IDS, TOUR_GAMES, ACHIEVEMENTS.map((a) => a.game), THEMED_EVENTS.flatMap((e) => e.challenges.map((c) => c.game))]) for (const g of via) expect(elenco).not.toContain(g)
  expect(ACHIEVEMENTS.some((a) => /blackjack|sette e mezzo/i.test(a.title + a.text))).toBe(false)
  for (let i = 0; i < 60; i++) {
    const sfide = weekChallenges(`2027-${i}`)
    expect(sfide).toHaveLength(3)
    for (const c of sfide) expect(via).not.toContain(c.game)
  }
  const di = (n: number) => ({ games: { blackjack: { played: n, won: 1, streak: 0, bestStreak: 1 } } }) as never
  expect(mergeSnapshots([di(2), di(3)]).games.blackjack.played).toBe(5)
})
