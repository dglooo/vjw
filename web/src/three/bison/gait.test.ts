import { expect, it } from 'vitest'
import { gait, type Pose } from './gait'
import { breath } from './vapor'

const idle: Pose = {
  uClock: 0, uFlow: 0, uOpen: 0, uWake: 0, uWave: 0,
  uPressure: 0, uFlutter: 0, uStrokes: new Float32Array(4).fill(2),
}
const standing = { ...idle, uOpen: 1, uWake: 1 }

it('lifts the sleeping head before the mass of the wooded back', () => {
  const asleep = gait(idle,1)
  const alert = gait({ ...idle, uOpen: .78, uWake: .23 },1)
  const up = gait(standing,1)
  expect(asleep.muzzle.y).toBeLessThan(-255)
  expect(alert.muzzle.y).toBeGreaterThan(asleep.muzzle.y+54)
  expect(alert.body.elements[13]-asleep.body.elements[13]).toBeLessThan(29)
  expect(up.body.elements[13]-asleep.body.elements[13]).toBeGreaterThan(185)
  expect(up.muzzle.y).toBeGreaterThan(asleep.muzzle.y+225)
})

it('unfolds the foreleg, plants it before rising and carries the music on the shoulder', () => {
  const curled = gait(idle,1)
  const brace = gait({ ...standing, uWake: .42 },1)
  const up = gait(standing,1)
  const load = gait({ ...standing, uClock: 1.3, uPressure: .86 },1)
  expect(brace.hoof.x-curled.hoof.x).toBeGreaterThan(204)
  expect(brace.rise).toBeLessThan(.4)
  expect(load.muzzle.x).not.toBeCloseTo(up.muzzle.x)
  for (const { hoof } of [brace,load]) {
    expect(hoof.x).toBeCloseTo(up.hoof.x)
    expect(hoof.y).toBeCloseTo(up.hoof.y)
  }
})

it('retains earlier emission positions while a new puff leaves the rising muzzle', () => {
  const { emit, puffs } = breath(false)
  emit(idle,gait(idle,1))
  const origin = puffs.getAttribute('aOrigin')
  const y = origin.getY(0)
  const next = gait(standing,1)
  emit({ ...standing, uClock: .05 },next)
  expect(origin.getY(0)).toBe(y)
  expect(origin.getY(1)).toBeCloseTo(next.muzzle.y)
  puffs.dispose()
})
