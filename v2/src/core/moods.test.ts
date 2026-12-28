import { describe, expect, it } from 'vitest'
import { blackjackBot } from '../games/blackjack/bot'
import { briscolaBot } from '../games/briscola/bot'
import { bugieBot } from '../games/bugie/bot'
import { dadiBot } from '../games/dadi/bot'
import { setteMezzoBot } from '../games/settemezzo/bot'
import { chiamataBot } from '../games/chiamata/bot'
import { damaBot } from '../games/dama/bot'
import { forza4Bot } from '../games/forza4/bot'
import { memoryBot } from '../games/memory/bot'
import { navaleBot } from '../games/navale/bot'
import { rubamazzoBot } from '../games/rubamazzo/bot'
import { scopaBot } from '../games/scopa/bot'
import { tressetteBot } from '../games/tressette/bot'
import { POWER_GAMES } from './powers'
import { ENGINES } from '../play/useMatch'
import type { BotLevel } from './brand'
import type { GameId } from './engine'
import { chiDa, compagnia, siedono, GAME_MOODS, MOODS, moodName, moodOf, talkAt, type BotMood, type MoodChoice, type TalkKind } from './moods'
import { chiSiede } from './conti'
import { createRng } from './rng'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const BOT: Partial<Record<GameId, (s: any, level: BotLevel, rand: () => number, mood?: BotMood) => unknown>> = { dadi: dadiBot, bugie: bugieBot, settemezzo: setteMezzoBot, blackjack: blackjackBot, briscola: briscolaBot, scopa: scopaBot, tressette: tressetteBot, chiamata: chiamataBot, rubamazzo: rubamazzoBot, dama: damaBot, forza4: forza4Bot, navale: navaleBot, memory: memoryBot }
/** quanti si siedono al tavolo */
const SIZES: Partial<Record<GameId, number[]>> = { chiamata: [5], dama: [2], forza4: [2], navale: [2] }

/** qui il medio cerca a fondo: una partita basta */
const SLOW: GameId[] = ['dama', 'forza4']

describe('caratteri dei bot', () => {
  for (const [game, moods] of Object.entries(GAME_MOODS) as [GameId, BotMood[]][])
    it(`${game}: con ogni carattere le partite finiscono, con mosse valide`, () => {
      const E = ENGINES[game]
      const bot = BOT[game]!
      for (const mood of moods)
        for (const level of ['facile', 'medio'] as BotLevel[])
          for (const [n, poteri] of [...(SIZES[game] ?? [2, 4]).map((x) => [x, false]), ...(POWER_GAMES.includes(game) ? [[2, true]] : [])] as [number, boolean][])
            for (let seed = 1; seed <= (SLOW.includes(game) && level === 'medio' ? 1 : 6); seed++) {
              const rand = createRng(seed)
              let s = E.create(seed, n, poteri ? { poteri: true } : {})
              let moves = 0
              while (!E.isOver(s)) {
                s = E.apply(s, bot(s, level, rand, mood)) // apply lancia un errore se la mossa non vale
                if (++moves > 5000) throw new Error(`${game} ${mood} non finisce`)
              }
            }
      expect(true).toBe(true)
    }, 30000)

  it('A sorpresa: si siede un personaggio vero, uguale per tutti nella stessa partita e diverso tra una e l’altra', () => {
    type P = { kind: string; name: string; avatar: string; mood?: MoodChoice }
    const io: P = { kind: 'human', name: 'Io', avatar: 'a1' }, lui: P = { kind: 'bot', name: 'Nonna Ping', avatar: 'bot-medio', mood: 'sorpresa' }
    const chi = (game: 'dadi' | 'blackjack' | 'tombola', seed: number) => siedono([io, lui], seed, game)[1]
    expect(chi('dadi', 42)).toEqual(chi('dadi', 42))
    expect(siedono([io, chi('dadi', 1)], 42, 'dadi')[1]).toEqual(chi('dadi', 42)) // alla rivincita si pesca di nuovo
    expect(new Set(Array.from({ length: 60 }, (_, i) => chi('dadi', i * 977).name))).toEqual(new Set(['Zia Cautela', 'Cugino All-In', 'Don Frottola']))
    expect(Array.from({ length: 60 }, (_, i) => chi('blackjack', i * 977).mood)).not.toContain('bugiardo')
    for (let i = 0; i < 40; i++) {
      const tavolo = siedono([io, lui, { ...lui, avatar: 'bot-prudente', mood: 'prudente' as const }, lui, lui, lui], i, 'dadi')
      expect(new Set(tavolo.map((x) => x.avatar)).size).toBe(6)
      // la faccia dice il vero sul carattere, e chi è stato scelto non si muove
      for (const x of tavolo.slice(1)) expect(chiDa(x.avatar)).toBe(x.mood ?? chiDa(x.avatar))
      expect(tavolo[2].avatar).toBe('bot-prudente')
      expect(tavolo.map((x) => x.name).join()).not.toContain('?')
    }
    const fermi = [io, { ...lui, mood: undefined }]
    expect(siedono(fermi, 3, 'dadi')).toBe(fermi)
  })

  it('senza carattere, o in un gioco che non li ha, il bot è quello di sempre', () => {
    expect(moodOf('dadi', undefined)).toBeUndefined()
    expect(moodOf('tombola', 'prudente')).toBeUndefined()
    expect(moodOf('blackjack', 'bugiardo')).toBeUndefined()
    expect(moodName('Lag', undefined, 2)).toBe('Lag 2')
    expect(moodName('Lag', 'bugiardo', 2)).toBe('Frottola 2')
  })

  it('le frasi escono ogni tanto, e sempre a inizio e fine', () => {
    const kinds = Object.keys(MOODS.prudente.lines) as TalkKind[]
    for (const k of kinds) {
      const said = Array.from({ length: 400 }, (_, i) => talkAt('bugiardo', k, 7, i)).filter(Boolean).length
      if (k === 'inizio' || k === 'vince' || k === 'perde') expect(said).toBe(400)
      else {
        expect(said).toBeGreaterThan(20)
        expect(said).toBeLessThan(280)
      }
    }
  })
})

describe('contro più bot', () => {
  it('facce e nomi tutti diversi, prima quella scelta, e cambiano da una partita all’altra', () => {
    for (let seed = 1; seed <= 40; seed++)
      for (const n of [2, 3, 5]) {
        const c = compagnia('medio', undefined, n, seed)
        expect(c[0]).toEqual({ name: 'Nonna Ping', avatar: 'bot-medio' })
        expect(new Set(c.map((x) => x.avatar)).size).toBe(n)
        expect(new Set(c.map((x) => x.name)).size).toBe(n)
      }
    expect(new Set(Array.from({ length: 20 }, (_, i) => compagnia('medio', undefined, 2, i)[1].avatar)).size).toBeGreaterThan(2)
    expect(compagnia('facile', 'bugiardo', 3, 7)[0]).toEqual({ name: 'Don Frottola', avatar: 'bot-bugiardo' })
  })
  it('uno contro uno resta com’era', () => {
    expect(compagnia('difficile', undefined, 1, 3)).toEqual([{ name: 'Il Professore Glitch', avatar: 'bot-difficile' }])
  })
  it('in stanza non si siede due volte la stessa faccia', () => {
    const presi: (string | undefined)[] = ['a1', undefined]
    for (let i = 0; i < 5; i++) presi.push(compagnia('medio', undefined, 1, 9 + i, presi)[0].avatar)
    expect(new Set(presi).size).toBe(7)
  })
  it('chi è lo dice la faccia, non il livello', () => {
    expect(chiDa('a3')).toBeUndefined()
    expect(chiSiede('scopa', { kind: 'bot', level: 'facile', avatar: 'bot-difficile' })).toBe('difficile')
    expect(chiSiede('scopa', { kind: 'bot', level: 'facile', mood: 'prudente', avatar: 'bot-medio' })).toBe('medio')
    expect(chiSiede('scopa', { kind: 'bot', level: 'facile' })).toBe('facile')
  })
})
