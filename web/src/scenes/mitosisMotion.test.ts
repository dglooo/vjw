import { expect, test } from 'vitest'
import { mitosisMotion } from './mitosisMotion'

const rest = { kick: 0, snare: 0, hats: 0, sub: 0, mid: 0, reese: 0, density: 0, reset: false }

test.each([30, 60])('a single snare splits the lobes and the neck heals at %i Hz', fps => {
  const move = mitosisMotion()
  const frame = (snare = 0) => move({ ...rest, snare }, 1 / fps, 1, 1)
  const initial = frame()
  expect(initial.uGap).toBeLessThan(0)
  frame(.8)
  for (let i = 0; i < fps / 8; i++) frame()
  const open = frame()
  expect(open.uGap).toBeGreaterThan(16)
  expect(open.uCores[0]).toBeLessThan(initial.uCores[0])
  expect(open.uCores[1]).toBeGreaterThan(initial.uCores[1])
  for (let i = 0; i < 1.25 * fps; i++) frame()
  expect(frame().uGap).toBeCloseTo(initial.uGap, 1)
  frame(1)
  expect(move({ ...rest, reset: true }, 1 / fps, 1, 1)).toEqual(initial)
})
