import { expect, test } from 'vitest'
import { euro } from './euro'

test('one euro: holds a constant, lags a step, and β cuts the lag', () => {
  const step = (beta: number) => {
    const f = euro(1, beta)
    f(0, 1 / 30)
    return f(100, 1 / 30) // one 30 fps run after a 100 px jump
  }
  const still = euro(1, 0)
  expect([5, 5, 5].map((v) => still(v, 1 / 30))).toEqual([5, 5, 5])
  expect(step(0)).toBeGreaterThan(0)
  expect(step(0)).toBeLessThan(30) // fc 1 Hz at 30 fps: α ≈ .17
  expect(step(1)).toBeGreaterThan(step(0) + 30) // the speed term opens the cutoff
})
