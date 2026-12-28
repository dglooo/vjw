import { expect, test } from 'vitest'
import { counterflowMotion } from './counterflowMotion'

const rest = { kick: 0, snare: 0, hats: 0, sub: 0, reese: 0, mid: 0, density: 0, reset: false }
const frame = (change: Partial<typeof rest> = {}) => counterflowMotion()({ ...rest, ...change }, 1 / 60, 1, 1)

test('each current flows at rest and pushes the other back on its own band', () => {
  const idle = frame(), low = frame({ sub: 1 }), mid = frame({ mid: 1 })
  expect(idle.uUp * idle.uDown).toBeGreaterThan(0)
  expect(low.uUp).toBeGreaterThan(mid.uUp)
  expect(mid.uDown).toBeGreaterThan(low.uDown)
  expect(low.uPlane).toBeGreaterThan(idle.uPlane)
  expect(mid.uPlane).toBeLessThan(idle.uPlane)
  expect(frame({ density: .6 }).uPressure).toBeGreaterThan(3 * frame({ density: .3 }).uPressure)
})

test('snare and hat grains leave the moving contact plane and clear on seek', () => {
  const move = counterflowMotion()
  const hit = move({ ...rest, snare: 1, hats: .7 }, .02, 1, 1)
  const kicked = move({ ...rest, kick: 1 }, .02, 1, 1)
  expect(kicked.uPlane).toBeGreaterThan(hit.uPlane)
  expect(kicked.uShots[2]).toBeCloseTo(hit.uPlane)
  expect(kicked.uShots[1]).toBe(1)
  expect(kicked.uShots[17]).toBeCloseTo(.7)
  expect(kicked.uShots[16]).toBeGreaterThan(kicked.uShots[0])
  expect(move({ ...rest, reset: true }, .02, 1, 1)).toEqual(counterflowMotion()(rest, .02, 1, 1))
})
