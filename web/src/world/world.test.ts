import { describe, expect, it } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import { parseWorld, type WorldSpec } from './spec'
import { createTravel, fitShot, shotClipping, shotPosition } from './travel'

const digest = '1'.repeat(64)
const makeWorld = (): WorldSpec => ({
  v: 1,
  stage: 'night-shift',
  assets: [digest],
  instances: [
    { id: 'lead', digest, translation: [2, 0, 0], rotation: [0, 20, 0], scale: 1, visible: true, role: 'lead' },
    { id: 'runner', digest, translation: [-2, 0, 0], rotation: [0, -20, 0], scale: 0.75, visible: false, clip: 1, role: 'runner' },
  ],
  shots: [
    { target: [0, 1, 0], yaw: 170, pitch: 20, radius: 7, fov: 48 },
    { target: [2, 1, 0], yaw: -170, pitch: -10, radius: 3, fov: 30 },
  ],
  trigger: 'phrase',
  lights: { fill: { color: '#687688', intensity: 0.9 }, key: { color: '#FFB56D', intensity: 8.5, direction: [-4, 3, 1] } },
})

describe('T1 persisted World data', () => {
  it('round-trips the ordered cast, transforms, visibility, clip and Night Shift role', () => {
    const world = makeWorld()
    const persisted = JSON.parse(JSON.stringify(world))
    const parsed = parseWorld(persisted)
    expect(parsed).toEqual(world)
    parsed.instances[1].translation[0] = 4
    expect(persisted.instances[1].translation[0]).toBe(-2)
    expect(parseWorld({ ...world, instances: [], assets: [] })).toMatchObject({ stage: 'night-shift', instances: [] })
  })

  it.each([
    ['version', { v: 2 }],
    ['unknown stage', { stage: 'unknown' }],
    ['Night Shift roles without the Night Shift stage', { stage: undefined }],
    ['invalid digest', { assets: ['bad'] }],
    ['duplicate digest', { assets: [digest, digest] }],
    ['too many instances', { instances: Array(3).fill(makeWorld().instances[0]) }],
    ['one shot', { shots: [makeWorld().shots[0]] }],
    ['invalid lens', { shots: [{ ...makeWorld().shots[0], fov: 180 }, makeWorld().shots[1]] }],
    ['invalid radius', { shots: [{ ...makeWorld().shots[0], radius: 0 }, makeWorld().shots[1]] }],
    ['invalid trigger', { trigger: 'unknown' }],
    ['invalid light', { lights: { ...makeWorld().lights, fill: { color: '#bad', intensity: Infinity } } }],
    ['invalid intensity', { lights: { ...makeWorld().lights, fill: { color: '#687688', intensity: Infinity } } }],
    ['zero key direction', { lights: { ...makeWorld().lights, key: { ...makeWorld().lights.key, direction: [0, 0, 0] } } }],
  ])('rejects %s before replacement', (_, overrides) => {
    let committed = parseWorld(makeWorld())
    const previous = committed
    expect(() => { committed = parseWorld({ ...makeWorld(), ...overrides }) }).toThrow(/world\./)
    expect(committed).toBe(previous)
  })

  it.each([
    ['duplicate ID', { id: 'lead' }],
    ['empty ID', { id: '' }],
    ['missing digest', { digest: '2'.repeat(64) }],
    ['non-finite translation', { translation: [Infinity, 0, 0] }],
    ['unbounded rotation', { rotation: [0, 0, 361] }],
    ['non-positive scale', { scale: 0 }],
    ['non-boolean visibility', { visible: 1 }],
    ['invalid clip', { clip: 0.5 }],
    ['duplicate role', { role: 'lead' }],
  ])('rejects an instance with %s', (_, overrides) => {
    const world = makeWorld()
    expect(() => parseWorld({
      ...world, instances: [world.instances[0], { ...world.instances[1], ...overrides }],
    })).toThrow(/world\.instances\[1\]/)
  })
})

const sync = (bar: number, bpm = 120, confidence = 0.8) => ({ bar, beat: bar * 4, bpm, confidence })

describe('T2 fit and travel', () => {
  it('fits the full bounds at wide and portrait aspects with both clipping planes outside the subject', () => {
    const bounds = { min: [-2, 0, -1], max: [3, 2, 4] } satisfies Parameters<typeof fitShot>[0]
    const view = makeWorld().shots[0]
    const wide = fitShot(bounds, 16 / 9, view)
    const portrait = fitShot(bounds, 9 / 16, view)
    expect(wide.target).toEqual([0.5, 1, 1.5])
    expect(portrait.radius).toBeGreaterThan(wide.radius)
    for (const [shot, aspect] of [[wide, 16 / 9], [portrait, 9 / 16]] as const) {
      const [x, y, z] = shotPosition(shot)
      expect(Math.hypot(x - 0.5, y - 1, z - 1.5)).toBeCloseTo(shot.radius)
      const radius = Math.hypot(2.5, 1, 2.5)
      const { near, far } = shotClipping(shot, bounds)
      const slope = Math.tan(shot.fov * Math.PI / 360) * Math.min(1, aspect)
      expect(Math.asin(radius / shot.radius)).toBeLessThan(Math.atan(slope))
      expect(near).toBeGreaterThan(0)
      expect(near).toBeLessThan(shot.radius - radius)
      expect(far).toBeGreaterThan(shot.radius + radius)
    }
  })

  it('starts at A and follows the shortest eased arc in silence, then reverses on manual press', () => {
    const world = makeWorld()
    const tick = createTravel()
    expect(tick(world, 0, ZERO_SYNC).shot).toEqual(world.shots[0])
    expect(tick(world, 3, ZERO_SYNC).duration).toBe(0)
    expect(tick(world, 4, ZERO_SYNC, true)).toMatchObject({ shot: world.shots[0], progress: 0, duration: 6 })
    let lastYaw = 170
    let lastFov = 48
    for (let frame = 1; frame <= 360; frame++) {
      const { shot } = tick(world, 4 + frame / 60, ZERO_SYNC, frame === 180)
      const delta = (shot.yaw - lastYaw + 540) % 360 - 180
      expect(delta).toBeGreaterThanOrEqual(0)
      expect(delta).toBeLessThan(0.09)
      expect(shot.fov).toBeLessThanOrEqual(lastFov)
      expect(shot.radius).toBeGreaterThan(0)
      if (frame === 180) {
        expect(shot.fov).toBe(39)
        expect(shot.target).toEqual([1, 1, 0])
      }
      lastYaw = shot.yaw
      lastFov = shot.fov
    }
    expect(tick(world, 11, ZERO_SYNC).shot).toEqual(world.shots[1])
    expect(tick(world, 12, ZERO_SYNC, true)).toMatchObject({ to: 0, progress: 0 })
    expect(tick(world, 18, ZERO_SYNC).shot).toEqual(world.shots[0])
  })

  it('latches four bars and drops conflicting, stale and unlocked boundaries', () => {
    const world = makeWorld()
    const tick = createTravel()
    expect(tick(world, 0, sync(7.99)).to).toBe(0)
    expect(tick(world, 0.05, sync(8.01))).toMatchObject({ to: 1, progress: 0, duration: 8 })
    expect(tick(world, 1, sync(15.99, 160), true).duration).toBe(8)
    expect(tick(world, 1.05, sync(16.01)).to).toBe(1)
    expect(tick(world, 2, sync(16.2, 160, 0.1)).duration).toBe(8)
    expect(tick(world, 8.05, sync(24, 160, 0.1)).shot).toEqual(world.shots[1])
    expect(tick(world, 8.1, sync(24.01, 160)).duration).toBe(0)
    expect(tick(world, 9, sync(32.01, 160)).duration).toBe(0)
    expect(tick(world, 9.1, sync(31.99, 160)).duration).toBe(0)
    expect(tick(world, 9.2, sync(32.01, 160)).duration).toBe(0)
    expect(tick(world, 10, sync(39.99, 160)).duration).toBe(0)
    expect(tick(world, 10.05, sync(40.01, 160))).toMatchObject({ to: 0, progress: 0, duration: 6 })
  })

  it('uses a manual trigger at locked tempo and rearms a restarted music clock', () => {
    const world = makeWorld()
    const tick = createTravel()
    world.trigger = 'manual'
    tick(world, 0, sync(47.99))
    expect(tick(world, 0.05, sync(48.01)).duration).toBe(0)
    expect(tick(world, 1, sync(48.5, 160), true).duration).toBe(6)
    expect(tick(world, 7, ZERO_SYNC).shot).toEqual(world.shots[1])
    world.trigger = 'phrase'
    expect(tick(world, 8, sync(7.99)).duration).toBe(0)
    expect(tick(world, 8.05, sync(8.01))).toMatchObject({ to: 0, progress: 0, duration: 8 })
  })
})
