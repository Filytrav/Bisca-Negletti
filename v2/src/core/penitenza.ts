import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { teamOfIn, type GameId, type GameResult } from './engine'
import type { Accessory } from './themed'

/**
 * La penitenza: nelle partite con gli amici chi perde si ritrova un cappello da burla finché non ne vince una.
 * Viaggia con l'avatar come quarto pezzo ("a3~dama~corona~giornale"): copre il proprio accessorio senza toglierlo.
 * I disegni stanno con gli altri accessori, in public/art/accessori: un cappello si usa solo se è in PRONTI.
 */
export const PENE: Record<string, Accessory> = Object.fromEntries(
  ([
    { id: 'giornale', name: 'Cappello di giornale', emoji: '🤡', art: true, place: { top: -0.16, left: 0.18, size: 0.64 } },
    { id: 'scolapasta', name: 'Scolapasta', emoji: '🤡', art: true, place: { top: -0.14, left: 0.18, size: 0.64 } },
    { id: 'asino', name: 'Cono d’asino', emoji: '🤡', art: true, place: { top: -0.38, left: 0.15, size: 0.7 } },
  ] satisfies Accessory[]).map((a) => [a.id, a]),
)
/** quelli già disegnati: finché è vuoto la penitenza è spenta */
export const PRONTI: string[] = ['giornale', 'scolapasta', 'asino']

export const penaDi = (avatar?: string) => avatar?.split('~')[3] || null
export function conPena(avatar: string, pena: string | null): string {
  const [a, cornice = '', hat = ''] = avatar.split('~')
  return pena ? `${a}~${cornice}~${hat}~${pena}` : hat ? `${a}~${cornice}~${hat}` : cornice ? `${a}~${cornice}` : a
}

/**
 * Chi si mette il cappello e chi se lo toglie, per posto al tavolo. Solo persone, e solo se ce ne sono almeno due:
 * a coppie tutta la squadra che perde, ognuno per sé l'ultimo in classifica. Col pareggio non cambia niente.
 */
export function penitenze(game: GameId, result: GameResult, persone: boolean[]): { dentro: number[]; fuori: number[] } {
  const n = persone.length, niente = { dentro: [], fuori: [] }
  const squadra = (i: number) => teamOfIn(game, i, n)
  if (persone.filter(Boolean).length < 2 || !result.winners.length || new Set(persone.map((_, i) => squadra(i))).size < 2) return niente
  const posti = persone.flatMap((si, i) => (si ? [i] : []))
  const perse = persone.flatMap((_, i) => (result.winners.includes(squadra(i)) ? [] : [result.teamScores[squadra(i)] ?? 0]))
  const ultimo = Math.min(...perse)
  return {
    fuori: posti.filter((i) => result.winners.includes(squadra(i))),
    dentro: posti.filter((i) => !result.winners.includes(squadra(i)) && (result.teamScores[squadra(i)] ?? 0) === ultimo),
  }
}
/** quale cappello: a sorpresa, ma uguale per tutti quelli che guardano la stessa partita */
export const qualePena = (seed: number, posto: number) => PRONTI[(Math.abs(seed) + posto) % PRONTI.length]

/** il cappello che porto io: resta anche cambiando stanza */
export const useMiaPena = create<{ pena: string | null }>()(persist(() => ({ pena: null as string | null }), { name: 'bisca-negletti:penitenza', version: 1 }))
/** il mio avatar per sedersi a un tavolo con gli amici */
export function avatarAlTavolo(avatar?: string) {
  const { pena } = useMiaPena.getState()
  return avatar && pena && PRONTI.includes(pena) ? conPena(avatar, pena) : avatar
}
