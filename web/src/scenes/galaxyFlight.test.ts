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

test.each([30, 60, 120])('a guarded drop sustains one flight through a 64-beat groove at %i fps', fps => {
  const step = galaxyFlight()
  const tick = (bass: number, kick = 0, drop = 0, build = 0) => step(1 / fps, 120, bass, kick, 0, build, drop, 1)
  tick(.1, 0, 0, .4)
  const launches = []
  let minimum = 1
  for (let i = 0; i < 32 * fps; ++i) {
    const beat = 2 * i / fps
    const fill = beat >= 30 && beat < 32
    const kick = Math.exp(-(beat % 2) / .44)
    const pose = tick(fill ? .1 : .9, fill ? 0 : kick, beat === 2 || beat === 48 ? .7 : 0, fill ? .3 : 0)
    if (pose.trigger) launches.push(pose.trigger)
    if (beat >= 2) minimum = Math.min(minimum, pose.surge)
  }
  expect(launches).toEqual(['bass return'])
  expect(minimum).toBeGreaterThan(.8)

  let previous = tick(0).surge
  for (let i = 0; i < 6 * fps; ++i) {
    const { surge } = tick(0)
    expect(surge).toBeLessThanOrEqual(previous)
    expect(previous - surge).toBeLessThan(.04)
    previous = surge
  }
  expect(previous).toBe(0)
  expect(tick(.9, .9, .7).trigger).toBe('drop')
})

test('a tease, a stuck or muted kick, or fading low end cannot keep warp alive', () => {
  for (const loss of ['tease', 'stuck', 'mute', 'bass']) {
    const step = galaxyFlight()
    step(1 / 60, 120, .1, 0, 0, .4, 0, 1)
    let surge = 0
    for (let i = 0; i < 900; ++i) {
      const kick = i < 360 || loss === 'bass' || loss === 'tease' ? +(i % 30 === 0) : +(loss === 'stuck')
      const bass = loss === 'bass' && i >= 360 ? .1 : .9
      const pose = step(1 / 60, 120, bass, kick, 0, 0, +(loss !== 'tease'), 1)
      if (i === 359 && loss !== 'tease') expect(pose.surge).toBeGreaterThan(.8)
      surge = pose.surge
    }
    expect(surge).toBe(0)
  }
})

test.each([-1, 30])('a %i s clock jump clears warp without moving the camera across the scene', dt => {
  const step = galaxyFlight()
  for (let i = 0; i < 180; ++i) step(1 / 60, 120, .9, +(i % 30 === 0), 0, 0, 1, 1)
  const travel = step(1 / 60, 120, .9, 0, 0, 0, 1, 1).travel
  const pose = step(dt, 120, 0, 0, 0, 0, 0, 1)
  expect(pose.surge).toBe(0)
  expect(pose.travel - travel).toBeCloseTo(dt < 0 ? 0 : .08 * .83)
})

test('LC-T2 Galaxy changes travel speed without retiming the recurring kick guard', () => {
  const a = galaxyFlight(), b = galaxyFlight()
  for (let i = 0; i < 180; i++) {
    const drop = +(i % 65 === 0), kick = +(i % 40 === 0)
    const normal = a(.025, 120, .9, kick, 0, 0, drop, 1)
    const fast = b(.05, 120, .9, kick, 0, 0, drop, 1, .025)
    expect(fast.clock).toBe(normal.clock * 2)
    expect(fast.surge).toBe(normal.surge)
    expect(fast.trigger).toBe(normal.trigger)
  }
})
