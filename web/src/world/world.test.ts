import { nightMotion } from './night'
import { flashGate } from '../gl/post'
import { describe, expect, it, vi } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import { duplicateInstance, parseWorld, type WorldSpec } from './spec'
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
  it('duplicates a hidden runner as a visible independent model with the same digest and clip', () => {
    const world = makeWorld()
    const item = world.instances[1]
    const copy = duplicateInstance(item)
    expect(copy.id).not.toBe(item.id)
    expect(copy.role).toBeUndefined()
    expect(copy).toMatchObject({ visible: true, digest, clip: 1, translation: [0, 0, 0] })
    expect(item.translation).toEqual([-2, 0, 0])
    expect(parseWorld({ ...world, instances: [item, copy] }).assets).toEqual([digest])
  })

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

describe('Night Shift', () => {
  it('T1/T2 holds a shared lens for the reversal, preserves edits and returns to A in silence', () => {
    const world = makeWorld()
    world.shots[0].target[0] = 3
    const travel = createTravel(), motion = nightMotion()
    const tick = (time: number, manual = false) => motion(travel(world, time, ZERO_SYNC, manual), 1 / 60, 0, 0)
    expect(tick(0, true).shot).toEqual(world.shots[0])
    const back = tick(.175 + 5.575 * .407)
    const front = tick(.175 + 5.575 * .655, true)
    expect(back.shot).toEqual(front.shot)
    expect(back.shot.yaw).toBe(0)
    expect(back.at.z).toBeLessThan(-1.5)
    expect(front.at.z).toBeGreaterThan(1.5)
    expect(Math.sin(back.facing)).toBeGreaterThan(.9)
    expect(Math.sin(front.facing)).toBeLessThan(-.9)
    expect(tick(6).shot).toEqual(world.shots[1])
    expect(tick(7, true).shot).toEqual(world.shots[1])
    expect(Math.sin(tick(7 + .175 + 5.575 * .345).facing)).toBeGreaterThan(.9)
    expect(tick(13).shot).toEqual(world.shots[0])
  })

  it('T2/T3 latches tempo, eases one drop forward and limits bass to gait without changing light', () => {
    const world = makeWorld()
    const lights = structuredClone(world.lights)
    const travel = createTravel(), dry = nightMotion(), wet = nightMotion()
    travel(world, -1 / 60, sync(7.99))
    let previous = 0, ahead = 0
    for (let i = 0; i <= 480; i++) {
      const step = travel(world, i / 60, i === 0 ? sync(8) : ZERO_SYNC, i === 60)
      const a = dry(step, 1 / 60, 0, 0)
      const b = wet(step, 1 / 60, 1, i >= 70 && i <= 90 ? 1 : 0)
      ahead = Math.max(ahead, b.t - a.t)
      expect(b.t).toBeGreaterThanOrEqual(previous)
      expect(b.t - a.t).toBeLessThanOrEqual(.06 * (1 - a.t))
      if (i >= 110) expect(b.t).toBe(a.t)
      if (i === 480) {
        expect(b.t).toBe(1)
        expect(b.gait - a.gait).toBeGreaterThan(.7)
        expect(b.gait - a.gait).toBeLessThanOrEqual(.72)
      }
      previous = b.t
    }
    expect(ahead).toBeGreaterThan(.01)
    expect(world.lights).toEqual(lights)
  })

  it('T3 caps a bound flash tail at three rises in every closed second', () => {
    const state = { prev: 0, blocked: false }, budget: number[] = [], rises: number[] = []
    for (let f = 0; f < 180; f++) {
      if (flashGate(Number(f % 6 === 0), state, budget, f / 60)) rises.push(f)
    }
    expect(rises.length).toBe(9)
    expect(rises.every((f, i) => i < 3 || f - rises[i - 3] > 60)).toBe(true)
  })
})

// T13. Keep the real panel, edit revision, undo stack and save code. The renderer has no work in this test.
vi.mock('twgl.js', () => ({ createTexture: vi.fn() }))
vi.mock('../gl/engine', () => ({
  gl: { isContextLost: () => false, getParameter: vi.fn(), getExtension: vi.fn() },
  audioTex: {}, temps: [], renderTarget: vi.fn(), fullscreenProgram: vi.fn(),
}))
vi.mock('../gl/caps', () => ({ caps: { pointSize: [1, 64], half: true } }))
vi.mock('../gl/finish', () => ({ finish: { id: 'native/finish', inputs: [], create: () => ({}) } }))
vi.mock('../audio/input', () => ({ ctx: { sampleRate: 48000 } }))
vi.mock('../camera/camera', () => ({ cam: {} }))
vi.mock('../editor/tiles', () => ({ tiles: { invalidate: vi.fn() } }))
vi.mock('../fx/catalog', () => ({ catalog: new Map([
  ['native/flat', { id: 'native/flat', inputs: [], create: () => ({}) }],
  ['native/world', { id: 'native/world', inputs: [], create: () => ({ world: { edit: vi.fn() } }) }],
]) }))
vi.mock('../store', () => ({ store: { getSnapshot: vi.fn(), patch: vi.fn() } }))
vi.mock('../library', () => ({ sceneDb: { lease: async () => () => {} }, library: { put: vi.fn(), get: vi.fn() } }))

it.each(['save', 'saveAs'] as const)('T13 %s preserves an edit during commit and coalesced undo history', async kind => {
  const { panel, prepare } = await import('../gl/live')
  const { newScene, dirty, docs, rev } = await import('../edit')
  const { library } = await import('../library')
  const { store } = await import('../store')
  const { edits } = await import('../undo')
  const doc = newScene({ ref: 'native/world' })
  vi.mocked(store.getSnapshot).mockReturnValue({ edited: doc.id } as ReturnType<typeof store.getSnapshot>)
  let commit!: () => void
  vi.mocked(library.put).mockImplementationOnce(() => new Promise<void>(resolve => { commit = resolve }))
  const lens = () => doc.layers[0].world!.shots[0].fov
  const initial = lens()
  const revision = rev()
  const saving = kind === 'save' ? panel.save() : panel.saveAs('copy')
  await vi.waitFor(() => expect(commit).toBeDefined())
  for (const fov of [42, 43]) {
    const next = structuredClone(doc.layers[0].world!)
    next.shots[0].fov = fov
    panel.setWorld(0, next, 'lens')
  }
  commit()
  const result = await saving
  if (kind === 'saveAs') expect(result).toMatch(/Newer edits/)
  else expect(result).toBeNull()
  expect(dirty.has(doc.id)).toBe(true)
  expect(docs.get(doc.id)).toBe(doc)
  expect(edits.undo()).toBe(true)
  expect(lens()).toBe(initial)
  expect(edits.undo()).toBe(false)
  expect(edits.redo()).toBe(true)
  expect(lens()).toBe(43)
  expect(rev()).toBe(revision + 4)
  edits.clear()
  prepare([])
  dirty.delete(doc.id)
  docs.delete(doc.id)
})

it('T3 keeps rapid successive gestures separate and restores omitted look fields on undo', async () => {
  const { panel, prepare } = await import('../gl/live')
  const { newScene, dirty, docs } = await import('../edit')
  const { store } = await import('../store')
  const { edits } = await import('../undo')
  const { trackDraft } = await import('./session')
  const doc = newScene({ ref: 'native/world' })
  vi.mocked(store.getSnapshot).mockReturnValue({ edited: doc.id } as ReturnType<typeof store.getSnapshot>)
  const world = () => doc.layers[0].world!
  const original = parseWorld(makeWorld())
  panel.setWorld(0, original)
  edits.clear()
  const look = structuredClone(original)
  look.instances[1].finish = { kind: 'copper', roughness: .3, strength: .64 }
  look.ground = { mode: 'wet', roughness: .23, strength: .87 }
  panel.setWorld(0, look)
  const first = Symbol(), second = Symbol()
  for (const gesture of [first, second]) {
    for (const strength of [.28, gesture === first ? .66 : .94]) {
      panel.setWorld(0, { ...look, ground: { ...look.ground, strength } }, gesture)
    }
  }
  edits.undo()
  expect(world().ground?.strength).toBe(.66)
  edits.undo()
  expect(world()).toStrictEqual(look)
  edits.undo()
  expect(world()).toStrictEqual(original)
  edits.redo()
  expect(world()).toStrictEqual(look)
  edits.clear()
  prepare([])
  trackDraft(doc.id)
  dirty.delete(doc.id)
  docs.delete(doc.id)
})

it('adds the Night Shift finish with its layer as one undo step only on an ungraded scene', async () => {
  const { panel, prepare } = await import('../gl/live')
  const { newScene, dirty, docs } = await import('../edit')
  const { store } = await import('../store')
  const { edits } = await import('../undo')
  const doc = newScene({ ref: 'native/flat' })
  vi.mocked(store.getSnapshot).mockReturnValue({ edited: doc.id } as ReturnType<typeof store.getSnapshot>)
  const night = { ...makeWorld(), instances: [], assets: [] }
  const finish = { ref: 'native/finish', values: { bloom: .18, vignette: .43, saturation: 1.08, contrast: 1.07 } }
  expect(panel.addWorld(night)).toBe(true)
  expect(doc.post).toEqual(finish)
  edits.undo()
  expect(doc.layers).toHaveLength(1)
  expect(doc.post).toBeUndefined()
  edits.redo()
  expect(doc.layers).toHaveLength(2)
  expect(doc.post).toEqual(finish)
  edits.undo()
  expect(panel.addWorld()).toBe(true)
  expect(panel.addWorld(night)).toBe(false)
  expect(doc.post).toBeUndefined()
  edits.undo()
  panel.setPost(true)
  const authored = doc.post
  expect(panel.addWorld(night)).toBe(true)
  expect(doc.post).toBe(authored)
  edits.undo()
  expect(doc.post).toBe(authored)
  edits.clear()
  prepare([])
  dirty.delete(doc.id)
  docs.delete(doc.id)
})
