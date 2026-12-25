import { expect, it } from 'vitest'
import { gait, type Pose } from './gait'
import { breath } from './vapor'

const idle: Pose = {
  uClock: 0, uFlow: 0, uOpen: 0, uWake: 0, uWave: 0,
  uPressure: 0, uFlutter: 0, uStrokes: new Float32Array(4).fill(2),
}
const landed = { ...idle, uOpen: 1, uWake: 1 }

it('lifts the hoof before impact, then holds ground contact while the shoulder moves', () => {
  const up = gait({ ...idle, uOpen: .5, uWake: .23 },1)
  const standing = gait(idle,1)
  const down = gait(landed,1)
  const load = gait({ ...landed, uClock: 1.3, uPressure: .86 },1)
  expect(up.hoof.y).toBeGreaterThan(standing.hoof.y+28)
  expect(down.hoof.y).toBeLessThan(standing.hoof.y-30)
  expect(down.muzzle.y).toBeLessThan(standing.muzzle.y-42)
  expect(load.muzzle.x).not.toBeCloseTo(down.muzzle.x)
  expect(load.hoof.x).toBeCloseTo(down.hoof.x)
  expect(load.hoof.y).toBeCloseTo(down.hoof.y)
})

it('retains earlier emission positions while a new puff leaves the lowered muzzle', () => {
  const { emit, puffs } = breath(false)
  emit(idle,gait(idle,1))
  const origin = puffs.getAttribute('aOrigin')
  const y = origin.getY(0)
  const next = gait(landed,1)
  emit({ ...landed, uClock: .05 },next)
  expect(origin.getY(0)).toBe(y)
  expect(origin.getY(1)).toBeCloseTo(next.muzzle.y)
  puffs.dispose()
})
