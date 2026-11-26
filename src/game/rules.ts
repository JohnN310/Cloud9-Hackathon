export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export const overdriveMultiplier = (combo: number) => 1 + Math.floor(Math.max(0, combo - 1) / 3) * 0.5
export const parryMultiplier = (combo: number) => 1 + Math.min(3, Math.floor(Math.max(0, combo - 1) / 5) * 0.25)

export type Timing = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS'
export function classifyParry(delta: number, window: number): Timing {
  const difference = Math.abs(delta)
  if (difference <= window * 0.27) return 'PERFECT'
  if (difference <= window * 0.6) return 'GREAT'
  return difference <= window ? 'GOOD' : 'MISS'
}

export function parryImpactTime(now: number, travel: number, reactionWindow: number, previousImpact: number, previousWindow: number, recovery: number) {
  return Math.max(now + travel, previousImpact + previousWindow + recovery + reactionWindow + 0.05)
}

export function segmentHit(x1: number, y1: number, x2: number, y2: number, x: number, y: number, radius: number) {
  const dx = x2 - x1
  const dy = y2 - y1
  const span = dx * dx + dy * dy
  const t = span ? clamp(((x - x1) * dx + (y - y1) * dy) / span, 0, 1) : 0
  return Math.hypot(x1 + dx * t - x, y1 + dy * t - y) <= radius
}
