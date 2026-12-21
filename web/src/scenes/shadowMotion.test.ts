import { expect, test } from 'vitest'
import type { MaskStats } from '../camera/smooth'
import { shadowTrace } from './shadowMotion'

const person: MaskStats = { area: .2, box: [.1, .2, .5, .9], cx: .3, cy: .55 }

test('Shadow delays both the pose and its mirrored crop, never the live feet', () => {
  const step = shadowTrace()
  const first = step(0, person, -2, 7, .2)!
  expect(first.xf).toEqual([-.35, -.7, .3, .9])
  expect(step(.05, person, -2, 7, .2)!.write).toBeUndefined()
  const pose = step(.18, { ...person, cx: .66, box: [.2, .1, .7, .7] }, -2, 7, .2)!
  expect(pose.xf[2]).toBeGreaterThan(first.xf[2])
  expect(pose.xf[3]).toBe(.7)
  expect(pose.echo).toEqual(first.echo)
})

test('Shadow bounds the GPU slots and clears old subjects on loss, source switch and rewind', () => {
  const step = shadowTrace()
  for (let i = 0; i < 120; i++) {
    const frame = step(i / 60, { ...person }, 2, 7, .4)!
    expect(frame.write ?? 0).toBeLessThan(14)
    expect(frame.echo.time).toBeCloseTo(Math.max(0, i / 60 - .4), 1)
  }
  expect(step(2, person, 2, 8, .4)!.echo.time).toBe(2)
  expect(step(1, person, 2, 8, .4)!.echo.time).toBe(1)
  expect(step(1.1, { ...person, area: .9 }, 2, 8, .4)).toBeNull()
  expect(step(1.15, person, 2, 8, .4)!.echo.time).toBe(1.15)
  expect(step(1.2, person, 0, 8, .4)).toBeNull()
})
