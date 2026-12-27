import { describe, expect, it } from 'vitest'
import { GAME_IDS, type Engine, type GameId } from '../core/engine'
import { createRng } from '../core/rng'
import { briscolaBot } from '../games/briscola/bot'
import { scopaBot } from '../games/scopa/bot'
import { tressetteBot } from '../games/tressette/bot'
import { setteMezzoBot } from '../games/settemezzo/bot'
import { blackjackBot } from '../games/blackjack/bot'
import { tombolaBot } from '../games/tombola/bot'
import { damaBot } from '../games/dama/bot'
import { forza4Bot } from '../games/forza4/bot'
import { dadiBot } from '../games/dadi/bot'
import { bugieBot } from '../games/bugie/bot'
import { rubamazzoBot } from '../games/rubamazzo/bot'
import { chiamataBot } from '../games/chiamata/bot'
import { navaleBot } from '../games/navale/bot'
import { memoryBot } from '../games/memory/bot'
import { guidedMatch } from './guide'
import { consiglio, haLezioni, lezione } from './lezioni'
import { ENGINES } from './useMatch'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const BOT: Record<string, any> = { briscola: briscolaBot, scopa: scopaBot, tressette: tressetteBot, settemezzo: setteMezzoBot, blackjack: blackjackBot, tombola: tombolaBot, dama: damaBot, forza4: forza4Bot, dadi: dadiBot, bugie: bugieBot, rubamazzo: rubamazzoBot, chiamata: chiamataBot, navale: navaleBot, memory: memoryBot }
const GIOCHI = GAME_IDS.filter((g) => g !== 'intesa')
const ROTTO = /undefined|NaN|null|\[object/

/** gioca partite intere come farebbe chi impara e raccoglie quello che legge */
function impara(game: GameId, partite = 3) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const E = ENGINES[game] as Engine<any, any>, testi = new Map<string, string>(), consigli: string[] = []
  let primi = 0
  for (let k = 0; k < partite; k++) {
    const cfg = guidedMatch(game), rand = createRng(k * 97 + 5), viste = new Set<string>(), nomi = cfg.seats.map((x) => x.name)
    let s = E.create(k * 31 + 7, cfg.seats.length, cfg.opts), turni = 0
    for (let i = 0; i < 2000 && !E.isOver(s); i++) {
      const p = E.current(s), m = BOT[game](s, 'facile', rand)
      if (p === 0) {
        const l = lezione(game, s, 0, nomi, viste)
        if (l) {
          viste.add(l[0])
          testi.set(l[0], l[1])
          if (turni === 0) primi++
        }
        turni++
        const c = consiglio(game, s, m)
        if (c) consigli.push(c.testo)
      }
      s = E.apply(s, m)
    }
  }
  return { testi, consigli, primi }
}

describe('partita guidata', () => {
  it('ha le lezioni per tutti i giochi tranne Intesa, che ha l’Allenamento', () => {
    expect(GAME_IDS.filter((g) => !haLezioni(g))).toEqual(['intesa'])
  })
  it.each(GIOCHI)('%s: si comincia spiegando, le frasi sono corte e intere', (game) => {
    const cfg = guidedMatch(game)
    expect(cfg.opts?.guida).toBe(true)
    expect(cfg.seats.slice(1).every((x) => x.kind === 'bot' && x.level === 'facile')).toBe(true)
    const { testi, consigli, primi } = impara(game, game === 'dama' ? 1 : 3)
    expect(primi).toBe(game === 'dama' ? 1 : 3)
    expect(testi.size).toBeGreaterThanOrEqual(game === 'tombola' ? 1 : 3)
    for (const t of testi.values()) {
      expect(t).not.toMatch(ROTTO)
      expect(t.length, t).toBeLessThanOrEqual(175)
    }
    if (game !== 'tombola') expect(consigli.length).toBeGreaterThan(2)
    for (const c of consigli) expect(c).not.toMatch(ROTTO)
  })
  it('una lezione non torna due volte', () => {
    const s = ENGINES.briscola.create(3, 2, { first: 0 })
    const prima = lezione('briscola', s, 0, ['Tu', 'Bot'], new Set())
    expect(prima?.[0]).toBe('via')
    expect(lezione('briscola', s, 0, ['Tu', 'Bot'], new Set(['via']))?.[0]).not.toBe('via')
  })
})
