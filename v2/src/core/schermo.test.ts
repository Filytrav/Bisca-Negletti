// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import type { GameId } from './engine'
import { avvisoSchermo, giaDetto, segnaDetto } from './schermo'

const TUTTI: GameId[] = ['briscola', 'scopa', 'tressette', 'settemezzo', 'blackjack', 'tombola', 'dama', 'forza4', 'dadi', 'bugie', 'rubamazzo', 'chiamata', 'navale', 'memory', 'intesa']

describe('avvisi per gli schermi stretti', () => {
  beforeEach(() => localStorage.clear())

  it('sui telefoni normali non dice niente, in piedi e di lato', () => {
    for (const g of TUTTI) for (const [w, h] of [[393, 723], [393, 660], [360, 640], [852, 393], [820, 1100]]) expect(avvisoSchermo(w, h, true, g, 6)).toBeNull()
  })
  it('iPhone SE in piedi: di lato solo coi tavoli pieni', () => {
    expect(avvisoSchermo(375, 553, true, 'blackjack', 6)).toBe('di-lato')
    expect(avvisoSchermo(375, 553, true, 'dadi', 6)).toBe('di-lato')
    expect(avvisoSchermo(375, 553, true, 'blackjack', 5)).toBeNull()
    expect(avvisoSchermo(375, 553, true, 'scopa', 4)).toBeNull()
  })
  it('una volta girato, l’avviso sparisce', () => {
    expect(avvisoSchermo(667, 320, true, 'blackjack', 6)).toBeNull()
  })
  it('Android piccolo: chi gira il telefono come detto non trova un secondo avviso', () => {
    for (const g of ['blackjack', 'dadi'] as const) {
      expect(avvisoSchermo(360, 560, true, g, 6)).toBe('di-lato')
      expect(avvisoSchermo(640, 280, true, g, 6)).toBeNull()
      expect(avvisoSchermo(600, 262, true, g, 6)).not.toBeNull()
    }
  })
  it('di lato con poca altezza: meglio in piedi', () => {
    expect(avvisoSchermo(640, 280, true, 'dama', 2)).toBe('in-piedi')
  })
  it('se stringe da tutte e due le parti non fa girare il telefono per niente', () => {
    expect(avvisoSchermo(320, 454, true, 'briscola', 2)).toBe('piccolo')
    expect(avvisoSchermo(568, 232, true, 'briscola', 2)).toBe('piccolo')
  })
  it('al computer si parla di finestra, non di telefono', () => {
    expect(avvisoSchermo(900, 280, false, 'scopa', 2)).toBe('finestra')
    expect(avvisoSchermo(1366, 680, false, 'blackjack', 6)).toBeNull()
  })
  it('chi ha risposto non se lo sente ripetere, ma solo per quel gioco', () => {
    segnaDetto('di-lato', 'dadi')
    expect(giaDetto('di-lato', 'dadi')).toBe(true)
    expect(giaDetto('di-lato', 'blackjack')).toBe(false)
    expect(giaDetto('piccolo', 'dadi')).toBe(false)
  })
})
