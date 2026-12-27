// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest'
import type { MatchConfig } from '../play/useMatch'
import { clearSaved, partitaAlPosto, partitaColSeme, partiteSospese, saveGame, saveSeries, sfidaSospesa } from './savedGame'
import { sceltePer, segnaScelte } from './scelte'

const cfg = (seed: number, x: Partial<MatchConfig> = {}): MatchConfig => ({ game: 'briscola', mode: 'bot', seed, seats: [], ...x })
beforeEach(() => localStorage.clear())

it('iniziare un altro gioco non cancella quello in sospeso, né la sfida del giorno', () => {
  saveGame({ cfg: cfg(1, { opts: { daily: '2026-12-27' } }), moves: ['1'] })
  saveGame({ cfg: cfg(2), moves: ['1'] })
  saveGame({ cfg: cfg(3, { game: 'scopa' }), moves: ['1'] })
  saveGame({ cfg: cfg(4, { opts: { poteri: true, costi: 1 } }), moves: ['1'] })
  expect(partiteSospese().map((s) => s.cfg.seed).sort()).toEqual([1, 2, 3, 4])
  expect(sfidaSospesa('2026-12-27')?.cfg.seed).toBe(1)
  expect(sfidaSospesa('2026-12-28')).toBeNull()
  clearSaved(3)
  expect(partiteSospese().map((s) => s.cfg.seed).sort()).toEqual([1, 2, 4])
})

it('una partita nuova dello stesso gioco prende il posto di quella vecchia', () => {
  saveGame({ cfg: cfg(1), moves: ['1'] })
  saveGame({ cfg: cfg(2), moves: ['1'] })
  expect(partiteSospese().map((s) => s.cfg.seed)).toEqual([2])
  // finita la vecchia non si butta la nuova
  clearSaved(1)
  expect(partitaAlPosto(cfg(9))?.cfg.seed).toBe(2)
})

it('la partita di un torneo non si mischia con le altre', () => {
  saveGame({ cfg: cfg(1, { torneo: true }), moves: ['1'] })
  expect(partiteSospese()).toEqual([])
  expect(partitaColSeme(1)?.moves).toEqual(['1'])
})

it('al meglio di 3: il conto arriva prima della prima mossa e resta', () => {
  saveSeries(7, { wins: [1, 0], game: 2 })
  saveGame({ cfg: cfg(7, { opts: { bestOf: 3 } }), moves: ['1'] })
  saveGame({ cfg: cfg(7, { opts: { bestOf: 3 } }), moves: ['1', '2'] })
  expect(partitaColSeme(7)?.series).toEqual({ wins: [1, 0], game: 2 })
})

it('chi aveva una partita salvata dalla versione di prima la ritrova', () => {
  localStorage.setItem('bisca-negletti:partita', JSON.stringify({ cfg: cfg(5), moves: ['1'], t: Date.now(), rules: 6 }))
  expect(partiteSospese().map((s) => s.cfg.seed)).toEqual([5])
  saveGame({ cfg: cfg(6, { game: 'dama' }), moves: ['1'] })
  expect(partiteSospese().map((s) => s.cfg.seed).sort()).toEqual([5, 6])
  clearSaved(5)
  expect(partiteSospese().map((s) => s.cfg.seed)).toEqual([6])
})

it('dopo 7 giorni non si propone più', () => {
  localStorage.setItem('bisca-negletti:partite', JSON.stringify({ x: { cfg: cfg(5), moves: ['1'], t: Date.now() - 8 * 86_400_000 } }))
  expect(partiteSospese()).toEqual([])
})

it('le scelte di un gioco si ricordano, e quelle che non esistono più si ignorano', () => {
  segnaScelte('scopa', { level: 'difficile', target: 99 })
  const prima = sceltePer('scopa')
  expect(prima('level', 'medio', ['facile', 'medio', 'difficile'])).toBe('difficile')
  expect(prima('target', 11, [11, 21])).toBe(11)
  expect(sceltePer('dama')('level', 'medio', ['facile', 'medio', 'difficile'])).toBe('medio')
})
