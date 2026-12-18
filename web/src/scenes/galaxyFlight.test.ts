import { expect, test } from 'vitest'
import { galaxyFlight } from './galaxyFlight'

test('compression, early bass launch, refractory window and glide on the music clock', () => {
  const advance = galaxyFlight()
  const tick = (bass = 0, build = 0, drop = 0) => advance(.05, 150, bass, 0, 0, build, drop, 1)
  const idle = tick().speed
  expect(tick(.09, .4).speed).toBeLessThan(idle)
  expect(tick(.88).trigger).toBe('bass return')
  for (let i = 0; i < 4; ++i) tick()
  expect(tick(0, 0, 1)).toMatchObject({ trigger: '', surge: 1 })
  expect(tick().speed).toBeGreaterThan(4 * idle)
  for (let i = 0; i < 80; ++i) tick()
  expect(tick().speed).toBe(idle)
  expect(tick(0, 0, 1).trigger).toBe('drop')
  for (let i = 0; i < 80; ++i) expect(tick(0, 0, 1).trigger).toBe('')
})

test('glide survives clock jumps and missing BPM with steering off', () => {
  const step = galaxyFlight()
  const tick = (dt: number) => step(dt, 0, 0, 0, 0, 0, 0, 0)
  const first = tick(.04).travel
  expect(first).toBeGreaterThan(0)
  expect(tick(-5).travel).toBe(first)
  const pose = tick(30)
  expect(pose.travel).toBeCloseTo(first * 3)
  expect(pose).toMatchObject({ x: 0, y: 0, aimX: 0, roll: 0 })
})
