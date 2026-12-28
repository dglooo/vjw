import { expect, test } from 'vitest'
import { copierMotion } from './copierMotion'

const rest = { kick: 0, snare: 0, hats: 0, sub: 0, mid: 0, reese: 0, density: 0, reset: false }

test('a sparse kick moves the plate, composite hits leave separate spray origins and a seek clears them', () => {
  const move = copierMotion()
  const draw = (change: Partial<typeof rest> = {}) => move({ ...rest, ...change }, 1 / 60, 1, 1)
  const kick = draw({ kick: 1, density: .2 })
  expect(kick.uRoll[0]).toBeGreaterThan(25)
  expect(kick.uShots[1]).toBe(0)
  const hit = { snare: 1, hats: 1, density: .7 }
  const first = draw(hit).uShots.slice(1, 4)
  expect(first[0]).toBeGreaterThan(.7)
  for (let i = 0; i < 12; i++) draw()
  const next = draw(hit)
  expect(next.uShots[0]).toBeGreaterThan(.25)
  expect(next.uShots.slice(1, 4)).toEqual(first)
  expect(next.uShots[4]).toBe(0)
  expect(next.uShots[5]).toBeCloseTo(first[0])
  const seek = draw({ reset: true })
  expect(seek.uShots[1] + seek.uShots[5] + seek.uFan).toBe(0)
})
