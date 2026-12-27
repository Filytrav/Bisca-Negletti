import { describe, expect, it } from 'vitest'
import { shakeFrames } from './shake'

describe('tavolo che trema', () => {
  it('torna sempre al centro e i colpi piccoli si sentono poco', () => {
    const big = shakeFrames(0.8)
    const small = shakeFrames(0.35)
    expect(big.x.at(-1)).toBe(0)
    expect(big.rotate.at(-1)).toBe(0)
    const peak = (f: number[]) => Math.max(...f.map(Math.abs))
    expect(peak(small.x)).toBeLessThan(peak(big.x) / 3)
    expect(peak(big.x)).toBeLessThanOrEqual(14)
  })
})
