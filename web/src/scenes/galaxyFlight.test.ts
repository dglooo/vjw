import { expect, test } from 'vitest'
import type { ManualDrop } from '../frame'
import { galaxyFlight } from './galaxyFlight'

function manualFlight(fps: number) {
  const step = galaxyFlight()
  let owned = false
  return (action?: ManualDrop['action'], kick = 0, drop = +(action === 'start'), build = 0, elapsed = 1 / fps, bass = build ? .1 : .9, reset = false) => {
    const hand = { action, owned, reset, reversible: false, active: false, busy: false }
    const pose = step(1 / fps, 120, bass, kick, 0, build, drop, 1, elapsed, hand)
    owned = hand.active
    return { ...pose, owned, reversible: hand.reversible, busy: hand.busy }
  }
}

test.each([30, 60])('D6 release during attack and restart glide from the displayed surge at %i fps', fps => {
  const tick = manualFlight(fps)
  expect(tick('start')).toMatchObject({ trigger: 'drop', owned: true, reversible: true })
  for (let i = 1; i < fps / 10; ++i) tick()
  const top = tick().surge
  expect(top).toBeGreaterThan(.3)
  expect(top).toBeLessThan(.6)
  const release = tick('release')
  expect(release.owned).toBe(false)
  expect(release.surge).toBeCloseTo(top, 2)
  for (let i = 1; i < fps / 2; ++i) tick()
  const glide = tick()
  expect(glide.surge).toBeLessThan(top)
  expect(glide.surge).toBeGreaterThan(.8 * top)
  expect(tick('start')).toMatchObject({ trigger: 'drop', owned: true, surge: glide.surge })
  expect(tick().surge).toBeGreaterThan(glide.surge)
})

test.each([30, 60])('O3 D cannot confirm, restart or extend an automatic flight at %i fps', fps => {
  for (const origin of ['bass return', 'drop']) {
    const tick = manualFlight(fps), control = manualFlight(fps)
    for (const draw of [tick, control]) {
      if (origin === 'bass return') draw(undefined, 0, 0, .4)
      expect(draw(undefined, 0, +(origin === 'drop'))).toMatchObject({ trigger: origin, owned: false, busy: true })
    }
    for (let i = 1; i <= 5 * fps; ++i) {
      const kick = +(origin === 'bass return' && i % (fps / 2) === 1)
      const press = i === 1 || i === 3 * fps || i === 4.5 * fps
      const pose = tick(press ? 'start' : undefined, kick)
      expect(pose).toEqual(control(undefined, kick))
      expect(pose.busy).toBe(pose.surge > 0)
    }
    expect(tick('start')).toMatchObject({ trigger: 'drop', owned: true })
  }
})

test.each([30, 60])('O3 hold through silence, frozen clock, bass return and detector edges at %i fps', fps => {
  const tick = manualFlight(fps)
  tick('start')
  const quiet = () => tick(undefined, 0, 0, 0, 1 / fps, 0)
  for (let i = 0; i < 11 * fps; ++i) quiet()
  const still = quiet()
  expect(still).toMatchObject({ owned: true, busy: true, surge: 1 })
  for (let i = 0; i < fps; ++i) tick(undefined, 0, 0, 0, 0, 0)
  tick(undefined, 0, 0, .4)
  expect(tick()).toMatchObject({ trigger: '', owned: true, surge: 1 })
  const crest = tick(undefined, 1, 1)
  expect(crest).toMatchObject({ trigger: '', owned: true, surge: 1 })
  expect(crest.travel).not.toBe(still.travel)
  expect(crest.wave).toBeGreaterThan(still.wave)
  expect(crest.pressure).toBeGreaterThan(still.pressure)
  expect(crest.roll).not.toBe(still.roll)
  expect(crest.speed).toBeGreaterThan(still.speed)
  let prev = tick('release', 1, 1)
  expect(prev).toMatchObject({ owned: false, busy: true })
  expect(prev.surge).toBeCloseTo(crest.surge, 2)
  for (let i = 1; i < 3.6 * fps; ++i) {
    const beat = +(i % (fps / 2) === 0)
    const pose = tick(undefined, i < fps ? 1 : beat, beat, i === fps + 1 || i > 3 * fps ? .4 : 0)
    expect(pose.trigger).toBe('')
    expect(pose.busy).toBe(pose.surge > 0)
    expect(pose.surge).toBeLessThanOrEqual(prev.surge)
    expect(pose.travel).not.toBe(prev.travel)
    if (i === 1.8 * fps) expect(pose.surge).toBeCloseTo(.5, 1)
    prev = pose
  }
  expect(tick()).toMatchObject({ trigger: '', surge: 0, busy: false })
  tick(undefined, 0, 0, .4)
  expect(tick().trigger).toBe('bass return')
})

test.each([30, 60])('O3 weak input cannot claim a flight and clock or visit reset cancels at %i fps', fps => {
  const tick = manualFlight(fps)
  expect(tick('start', 0, .25)).toMatchObject({ trigger: '', owned: false, busy: false, reversible: true })
  for (const elapsed of [-1, 1, 1 / fps]) {
    expect(tick('start').owned).toBe(true)
    tick()
    expect(tick(undefined, 0, 0, 0, elapsed, 0, elapsed === 1 / fps)).toMatchObject({ surge: 0, owned: false, busy: false })
  }
})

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
