import { describe, expect, it } from 'vitest'
import { classifyParry, overdriveMultiplier, parryImpactTime, parryMultiplier, seededRandom, segmentHit } from './rules'

describe('competitive rules', () => {
  it('generates repeatable challenges from a fixed seed', () => {
    const first = seededRandom(90271)
    const replay = seededRandom(90271)
    const other = seededRandom(90313)
    const samples = Array.from({ length: 80 }, first)
    expect(samples).toEqual(Array.from({ length: 80 }, replay))
    expect(samples).not.toEqual(Array.from({ length: 80 }, other))
    expect(samples.every(sample => sample >= 0 && sample < 1)).toBe(true)
  })

  it('increments multipliers at the intended combo thresholds', () => {
    expect([0, 1, 3, 4, 7, 10].map(overdriveMultiplier)).toEqual([1, 1, 1, 1.5, 2, 2.5])
    expect([0, 5, 6, 11, 90].map(parryMultiplier)).toEqual([1, 1, 1.25, 1.5, 4])
  })

  it('grades equally early and late inputs and rejects inputs outside the window', () => {
    for (const sign of [-1, 1]) {
      expect(classifyParry(.02 * sign, .2)).toBe('PERFECT')
      expect(classifyParry(.1 * sign, .2)).toBe('GREAT')
      expect(classifyParry(.2 * sign, .2)).toBe('GOOD')
      expect(classifyParry(.201 * sign, .2)).toBe('MISS')
    }
    expect(classifyParry(.17, .145)).toBe('MISS')
  })

  it('separates attack windows by at least the full recovery period', () => {
    const next = parryImpactTime(7.7, .18, .14, 7.8, .19, .28)
    expect(next - .14).toBeGreaterThan(7.8 + .19 + .28)
    expect(parryImpactTime(10, 1.2, .14, 7.8, .19, .28)).toBe(11.2)
  })

  it('detects fast shots crossing a target between simulation updates', () => {
    expect(segmentHit(10, 10, 100, 10, 52, 13, 4)).toBe(true)
    expect(segmentHit(10, 10, 100, 10, 52, 15, 4)).toBe(false)
    expect(segmentHit(10, 10, 100, 10, 115, 10, 4)).toBe(false)
    expect(segmentHit(10, 10, 10, 10, 10, 10, 4)).toBe(true)
  })
})
