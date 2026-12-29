import { expect, test } from 'vitest'
import { skate } from './motion'

const hit = { kick: 1, sub: 1, snare: 1, hats: 1, reese: 1, mid: 1, density: 1, reset: false }

test('a sustained kick launches once, lands and rearms only after release', () => {
  const step = skate()
  let peak = 0
  for (let i = 0; i < 60; i++) {
    const { hop, spin } = step(hit, 1 / 60, 2.5, 1.5)
    peak = Math.max(peak, hop)
    if (i >= 15) expect(hop).toBe(0)
    expect(spin).toBeLessThanOrEqual(.35 * (i + 1) / 60 + 1e-8)
  }
  expect(peak).toBeCloseTo(.103, 2)
  step({ ...hit, kick: 0 }, .02, 1, 1)
  expect(step(hit, .02, 1, 1).hop).toBeGreaterThan(0)
  expect(step({ ...hit, kick: 0, reset: true }, .02, 1, 1).hop).toBe(0)
})
