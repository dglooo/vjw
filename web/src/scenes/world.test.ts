import * as T from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { ZERO_SYNC } from '../audio/sync'
import type { FrameInput } from '../frame'
import type { worldStage } from '../three/world'
import * as assets from '../three/worldAsset'
import type { WorldInstance, WorldSpec } from '../world/spec'
import { createWorld } from './world'

vi.mock('../gl/engine', () => ({ fullscreenProgram: () => () => {}, gl: {} }))
afterEach(() => { vi.restoreAllMocks() })

const bytes = new ArrayBuffer(1)
const view = { target: [0, 0, 0] as [number, number, number], yaw: 20, pitch: 0, radius: 99, fov: 45 }
const initial: WorldSpec = {
  v: 1, assets: [], instances: [], shots: [view, view], trigger: 'manual',
  lights: { fill: { color: '#fffaaa', intensity: 1 }, key: { color: '#eeeeee', intensity: 1, direction: [1, 1, 1] } },
}
function item(id: string, hash = 'a'): WorldInstance {
  return { id, digest: hash.repeat(64), visible: true, translation: [0, 0, 0], rotation: [0, 0, 0], scale: 1, clip: 0 }
}

function fixture() {
  const bitmap = { close: vi.fn() }
  const map = new T.Texture(bitmap)
  const copy = map.clone()
  const geometry = new T.BoxGeometry(2, 4, 6)
  const material = new T.MeshStandardMaterial({ map, roughnessMap: copy })
  const scene = new T.Mesh(geometry, material)
  const skeleton = { dispose: vi.fn() }
  scene.skeleton = skeleton
  const unused = new T.Mesh(geometry, [material, material])
  unused.skeleton = skeleton
  const detached = new T.Mesh()
  unused.add(detached)
  const disposals = [map, copy, geometry, material, detached.material, detached.geometry]
    .map(resource => vi.spyOn(resource, 'dispose'))
  const track = new T.NumberKeyframeTrack('.position[x]', [0, 1], [0, 1])
  const rig = {
    scene, scenes: [scene, unused], animations: [new T.AnimationClip('walk', 1, [track])], cost: { nodes: 3 },
  }
  function released(n: number) {
    for (const spy of [...disposals, bitmap.close, skeleton.dispose]) expect(spy).toHaveBeenCalledTimes(n)
  }
  return { rig, released }
}

function harness(spec = initial) {
  const scene = new T.Scene()
  const draw = vi.fn(() => ({}))
  const dispose = vi.fn()
  const guard = vi.fn((_name: string, fn: () => void) => fn())
  const gl = { bindTexture: vi.fn(), isContextLost: vi.fn(() => false) }
  const world = createWorld({ gl, scene, draw, guard, dispose } as unknown as ReturnType<typeof worldStage>, spec)
  const parse = vi.spyOn(assets, 'parse')
  const tick = () => world.draw({ width: 640, height: 400, dt: .1, time: 0, sync: ZERO_SYNC } as FrameInput, {})
  async function add(instance: WorldInstance) {
    const { rig, released } = fixture()
    parse.mockResolvedValueOnce(rig)
    const result = world.load(instance, bytes)
    await Promise.resolve()
    tick()
    expect(await result).toBe(true)
    return { rig, released }
  }
  return { world, scene, draw, parse, tick, add, dispose, guard, gl }
}

it('T1/T3 frames only the first add, preserves edits and the other mixer across reorder and replacement', async () => {
  const { world, add, parse, tick, scene, dispose } = harness()
  const a = await add(item('a'))
  const camera = world.spec.shots
  expect(camera[0].target).toEqual([0, 2, 0])
  expect(camera[0].radius).toBeLessThan(view.radius)
  const b = await add(item('b'))
  expect(parse).toHaveBeenLastCalledWith(bytes, 'model.glb', a.rig.cost)
  expect(a.rig.scene.position.x).toBeCloseTo(.1)
  expect(b.rig.scene.position.x).toBe(0)
  const next = fixture()
  parse.mockResolvedValueOnce(next.rig)
  const patch = scene.children[0].children[1]
  const patchDisposals = [vi.spyOn(patch.material, 'dispose'), vi.spyOn(patch.geometry, 'dispose')]
  const replacing = world.load(item('a', 'b'), bytes)
  const edited = structuredClone(world.spec)
  edited.instances.reverse()
  edited.instances[1].translation[0] = 5
  world.edit(edited)
  await Promise.resolve()
  a.released(0)
  tick()
  expect(await replacing).toBe(true)
  expect(world.spec.instances.map(i => i.id)).toEqual(['b', 'a'])
  expect(scene.children[1].position.x).toBe(5)
  expect(world.spec.shots).toEqual(camera)
  expect(b.rig.scene.position.x).toBeCloseTo(.1)
  expect(parse).toHaveBeenCalledTimes(3)
  for (const spy of patchDisposals) expect(spy).toHaveBeenCalledOnce()
  world.edit({ ...world.spec, instances: [world.spec.instances[0]] })
  next.released(1)
  b.released(0)
  world.dispose()
  world.dispose()
  expect(dispose).toHaveBeenCalledOnce()
  expect(scene.children).toHaveLength(0)
  for (const rig of [a, b, next]) rig.released(1)
})

it('T4/T6 rolls back a failed candidate draw, invalid clip and invalid bounds without ticking the old mixer twice', async () => {
  const { world, add, parse, tick, scene, draw } = harness()
  const a = await add(item('a'))
  const live = scene.children[0]
  const spec = structuredClone(world.spec)
  const broken = fixture()
  parse.mockResolvedValueOnce(broken.rig)
  const rejected = expect(world.load(item('a', 'b'), bytes, 'bad.glb')).rejects.toThrow(/bad.glb.*injected/)
  await Promise.resolve()
  draw.mockImplementationOnce(() => {
    expect(scene.children[0]).not.toBe(live)
    a.released(0)
    throw Error('injected')
  })
  tick()
  await rejected
  expect(draw).toHaveBeenCalledTimes(3)
  expect(scene.children).toEqual([live])
  expect(a.rig.scene.position.x).toBeCloseTo(.1)
  broken.released(1)
  const missing = fixture()
  parse.mockResolvedValueOnce(missing.rig)
  const invalid = expect(world.load({ ...item('a'), clip: 4 }, bytes)).rejects.toThrow(/Unknown animation/)
  await Promise.resolve()
  tick()
  await invalid
  missing.released(1)
  const empty = fixture()
  empty.rig.scene.scale.setScalar(0)
  parse.mockResolvedValueOnce(empty.rig)
  await expect(world.load(item('a'), bytes)).rejects.toThrow(/bounds/)
  empty.released(1)
  expect(world.spec).toEqual(spec)
  a.released(0)
  world.dispose()
})

it('T12 cancels an interrupted upload without releasing GL resources, redrawing or committing the replacement', async () => {
  const { world, add, parse, tick, draw, guard, gl, dispose, scene } = harness()
  const previous = await add(item('a'))
  const live = scene.children[0]
  const candidate = fixture()
  parse.mockResolvedValueOnce(candidate.rig)
  const replacing = expect(world.load(item('a', 'b'), bytes)).resolves.toBe(false)
  await Promise.resolve()
  gl.bindTexture.mockClear()
  draw.mockImplementationOnce(() => {
    gl.isContextLost.mockReturnValue(true)
    throw Error('World upload failed.')
  })
  tick()
  await replacing
  expect(world.spec.instances).toEqual([item('a')])
  expect(scene.children).toEqual([live])
  expect(draw).toHaveBeenCalledTimes(2)
  expect(gl.bindTexture).not.toHaveBeenCalled()
  expect(guard).not.toHaveBeenCalled()
  world.dispose(true)
  expect(dispose).toHaveBeenCalledWith(true)
  previous.released(0)
  candidate.released(0)
})

it('T12 stops playback on loss and propagates draw failures on a healthy context', () => {
  const { tick, draw, gl } = harness()
  draw.mockImplementation(() => { throw Error('draw failed') })
  expect(tick).toThrow('draw failed')
  gl.isContextLost.mockReturnValue(true)
  expect(tick).not.toThrow()
  expect(gl.bindTexture).not.toHaveBeenCalled()
})

it('T6 invalidates queued and decoding replacements on supersession, removal and exit', async () => {
  const { world, parse, add, tick, scene, guard } = harness()
  const a = await add(item('a'))
  const uncache = vi.spyOn(T.AnimationMixer.prototype, 'uncacheRoot')
  const queued = fixture()
  parse.mockResolvedValueOnce(queued.rig)
  const first = world.load(item('a', 'b'), bytes)
  await Promise.resolve()
  const late = fixture()
  let finish!: (rig: typeof late.rig) => void
  parse.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const second = world.load(item('a', 'c'), bytes)
  expect(await first).toBe(false)
  queued.released(1)
  world.edit(initial)
  a.released(1)
  const live = await add(item('a'))
  finish(late.rig)
  expect(await second).toBe(false)
  late.released(1)
  tick()
  expect(world.spec.instances).toEqual([item('a')])
  expect(scene.children).toHaveLength(1)
  const afterExit = fixture()
  parse.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const last = world.load(item('a', 'd'), bytes)
  world.dispose()
  finish(afterExit.rig)
  expect(await last).toBe(false)
  expect(guard).toHaveBeenLastCalledWith('world-stale', expect.any(Function))
  expect(uncache).toHaveBeenCalledTimes(3)
  for (const rig of [queued, a, late, live, afterExit]) rig.released(1)
})

it('T1/T6 restores saved framing even if one file is missing and retains the last drawable rig on parse failure', async () => {
  const { world, parse, add, tick } = harness({ ...initial, instances: [item('a'), item('b')], assets: ['a'.repeat(64)] })
  const b = await add(item('b'))
  expect(world.spec.shots).toEqual(initial.shots)
  parse.mockRejectedValueOnce(Error('bad.glb: invalid'))
  await expect(world.load(item('b', 'b'), bytes)).rejects.toThrow(/invalid/)
  tick()
  expect(world.spec.instances).toEqual([item('a'), item('b')])
  expect(b.rig.scene.position.x).toBeCloseTo(.1)
  world.dispose()
  b.released(1)
})

it('T4/T6 keeps the original if a replacement cannot fit a persistable camera', async () => {
  const { world, add, parse, tick } = harness()
  const live = await add(item('a'))
  const huge = fixture()
  huge.rig.scene.scale.setScalar(1e8)
  parse.mockResolvedValueOnce(huge.rig)
  const invalid = expect(world.load(item('a', 'b'), bytes)).rejects.toThrow(/shots/)
  await Promise.resolve()
  tick()
  await invalid
  huge.released(1)
  live.released(0)
  expect(world.spec.instances[0].digest).toBe(item('a').digest)
  world.dispose()
})

it('T1 preserves Night Shift edits and removes runner motion on replacement', async () => {
  const runner = { ...item('r'), role: 'runner' as const }
  const { world, add } = harness({
    ...initial, stage: 'night-shift', instances: [runner], assets: [runner.digest],
  })
  await add(runner)
  const edit = structuredClone(world.spec)
  edit.instances[0].translation[0] = 3
  world.edit(edit)
  expect(world.spec.instances[0]).toEqual(edit.instances[0])
  await add(item('r', 'b'))
  expect(world.spec.instances[0].role).toBeUndefined()
  expect(world.spec.instances[0].translation[0]).toBe(3)
})

it('T13 restores a replacement from history while the other actor keeps playing', async () => {
  const { world, add, tick, parse } = harness()
  const before = await add(item('lead'))
  const runner = await add(item('runner'))
  const previous = structuredClone(world.spec)
  const after = await add(item('lead', 'b'))
  before.released(1)
  const clips = world.clips('runner')
  world.edit(previous, true)
  after.released(1)
  expect(world.clips('lead')).toBeUndefined()
  await add(item('lead'))
  const { spec } = world
  world.edit({ ...spec, shots: [{ ...spec.shots[0], fov: 55 }, spec.shots[1]] })
  tick()
  expect(world.view.fov).toBe(55)
  expect(parse).toHaveBeenCalledTimes(4)
  expect(world.clips('runner')).toBe(clips)
  expect(runner.rig.scene.position.x).toBeCloseTo(.3)
  world.dispose()
})
