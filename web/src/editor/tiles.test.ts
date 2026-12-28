// 2b S3.3: the bake's pure scheduler (design S6): K per tile, the per-rAF slice, a re-queue. S3.4: the hovered tile, on
// a fake GL whose readbacks never land. GPU3D S4.4 (N7): a tile whose native is hidden waits for its warm().
import { expect, test, vi } from 'vitest'
import type { Sources } from '../bind'
import type { NodeDoc, SceneDoc } from '../doc'
import type { FrameInput } from '../frame'
import { catalog } from '../fx/catalog'
import type { EffectDef, ShaderDef } from '../fx/types'
import { tile, type Live } from '../gl/live'
import type { NativeDef } from '../gl/scene'
import { bakeFrames, nextSlice, requeue, SLICE, tiles, visible, type Job } from './tiles'

const gl = vi.hoisted(() => ({
  PIXEL_PACK_BUFFER: 0, STREAM_READ: 0, RGBA: 0, UNSIGNED_BYTE: 0, SYNC_GPU_COMMANDS_COMPLETE: 0, TIMEOUT_EXPIRED: 1,
  createBuffer: () => ({}), bindBuffer() {}, bufferData() {}, readPixels: vi.fn(), fenceSync: () => ({}), clientWaitSync: () => 1,
}))
// The real engine takes the page's canvas + WebGL at import; the catalog's natives reach for WebGL and Butterchurn.
vi.mock('../gl/engine', () => ({ gl, renderTarget: () => ({ fit() {} }) }))
const hidden = vi.hoisted(() => new Set<string>()) // the docs (by id) whose tile instance reads hidden (N7)
vi.mock('../gl/live', () => ({ gpu: { run: (_id: string, work: () => unknown) => work(), ended: () => false }, tile: vi.fn((doc: SceneDoc) => ({ doc, render: vi.fn(), dispose: vi.fn(), loadingWorld: () => false, hidden: () => hidden.has(doc.id) })) }))
vi.mock('../fx/catalog', () => ({ catalog: new Map() }))
vi.mock('twgl.js', () => ({ bindFramebufferInfo() {} }))

const shader = (id: string, persistent = false): ShaderDef =>
  ({ id, name: id, kind: 'filter', credit: '', inputs: [], glsl: 300, vs: '', fs: '', passes: [{ persistent, float: false }] })
const CATALOG = new Map<string, EffectDef>([
  shader('isf/plain'),
  shader('own/trail', true),
  { ...shader('native/tunnel'), create: () => ({ draw() {} }) } as EffectDef,
].map((d) => [d.id, d] as const))
const scene = (...refs: string[]): SceneDoc =>
  ({ v: 1, id: 's', name: 's', star: false, layers: [{ gen: { ref: refs[0] }, fx: refs.slice(1).map((ref): NodeDoc => ({ ref })), blend: 'normal', opacity: 1, speed: 1, res: 1 }] })
const job = (id: string, left: number, over: Partial<Job> = {}): Job => ({ id, doc: scene('isf/plain'), left, ready: true, milk: false, ...over })
const frames = (s: [Job, number][]) => s.map(([j, n]) => `${j.id}:${n}`)

test('bakeFrames: 1 for plain shaders and toys, 90 once a node is a native or has a persistent pass', () => {
  expect(bakeFrames(scene('isf/plain', 'isf/plain'), CATALOG)).toBe(1)
  expect(bakeFrames(scene('toy/x'), CATALOG)).toBe(1) // a toy is not in the catalog: one plain pass
  expect(bakeFrames(scene('isf/plain', 'own/trail'), CATALOG)).toBe(90)
  expect(bakeFrames(scene('native/tunnel', 'isf/plain'), CATALOG)).toBe(90) // an effect's tile runs over tunnel
})

test('nextSlice: ≤ SLICE tile-frames, finishing a job before the next one starts', () => {
  const s = nextSlice([job('a', 1), job('b', 1), job('c', 90), job('d', 1)], 1 / 60, new Set())
  expect(frames(s)).toEqual(['a:1', 'b:1', 'c:4'])
  expect(s.reduce((n, [, k]) => n + k, 0)).toBe(SLICE)
  expect(frames(nextSlice([job('a', 2)], 1 / 60, new Set()))).toEqual(['a:2']) // less work than the slice: just that
})

test('nextSlice: nothing on the rAF after a late frame (dt > 20 ms)', () => {
  expect(nextSlice([job('a', 1)], 0.021, new Set())).toEqual([])
  expect(nextSlice([job('a', 1)], 0.02, new Set())).toHaveLength(1)
})

test('nextSlice: the started job first, then the visible ones, then the rest; compiling ones wait', () => {
  const q = [job('a', 90), job('b', 1, { ready: false }), job('c', 1), job('d', 90, { live: {} as Live }), job('e', 1)]
  expect(frames(nextSlice(q, 1 / 60, new Set(['b', 'e'])))).toEqual(['d:6'])
  q[3].left = 2
  expect(frames(nextSlice(q, 1 / 60, new Set(['b', 'e'])))).toEqual(['d:2', 'e:1', 'a:3'])
})

test('requeue (invalidate): once, however often; again behind a started bake of the same tile', async () => {
  const q: Job[] = []
  const compile = vi.fn(() => Promise.resolve())
  requeue(q, 'a', scene('isf/plain'), CATALOG, compile)
  requeue(q, 'a', scene('isf/plain'), CATALOG, compile)
  expect(q.map((j) => j.id)).toEqual(['a'])
  expect(compile).toHaveBeenCalledTimes(1)
  await Promise.resolve()
  expect(q[0].ready).toBe(true) // compiled: bakeable from the next frame
  q[0].live = {} as Live // its bake started: an edit since needs one more
  requeue(q, 'a', scene('native/tunnel'), CATALOG, compile)
  requeue(q, 'a', scene('native/tunnel'), CATALOG, compile)
  expect(q.map((j) => [j.id, j.left])).toEqual([['a', 1], ['a', 90]])
})

test('requeue: a tile whose shaders fail to compile leaves the queue (no still)', async () => {
  const q: Job[] = []
  requeue(q, 'a', scene('isf/plain'), CATALOG, () => Promise.reject(new Error('compile')))
  expect(q).toHaveLength(1)
  await new Promise((r) => setTimeout(r))
  expect(q).toHaveLength(0)
})

const at = (time: number) => ({ time, dt: 1 / 60 }) as FrameInput // 1 s apart: every frame reads as late, so the bake idles
const S = {} as Sources

test('hover: one live tile, drawn every frame; a swap or a leave lets the old one go', () => {
  const a = scene('isf/plain')
  const b = scene('own/trail')
  tiles.want([{ id: 'a', scene: a }, { id: 'b', scene: b }])
  tiles.hover('a')
  tiles.frame(at(1), S)
  tiles.hover('a') // the same tile: it runs on
  tiles.frame(at(2), S)
  tiles.hover('b')
  tiles.frame(at(3), S)
  expect(vi.mocked(tile).mock.calls.map(([d]) => d)).toEqual([a, b])
  const [la, lb] = vi.mocked(tile).mock.results.map((r) => r.value as Live)
  expect(la.render).toHaveBeenCalledTimes(2)
  expect(la.dispose).toHaveBeenCalledOnce()
  tiles.hover(null)
  expect(lb.dispose).toHaveBeenCalledOnce()
  tiles.frame(at(4), S)
  expect(lb.render).toHaveBeenCalledOnce() // left: nothing draws
})

test('hover: read back on every 3rd frame (20 fps), from its first', () => {
  tiles.hover('a')
  const n = gl.readPixels.mock.calls.length
  for (let i = 0; i < 7; i++) tiles.frame(at(10 + i), S)
  expect(gl.readPixels.mock.calls.length - n).toBe(3) // its frames 0, 3, 6
  tiles.hover(null)
})

let now = 100
/** `k` rAFs 1/60 s apart (none late), on from the last one. */
const run = (k: number) => {
  for (let i = 0; i < k; i++) tiles.frame(at((now += 1 / 60)), S)
}
const flush = () => new Promise((r) => setTimeout(r))
const reads = () => gl.readPixels.mock.calls.length
/** Block `id`: one native/<id> layer (in the catalog, so K = 90) whose instances read hidden until `hidden` loses `id`,
 *  and whose warm() is one memoised load (as native/model's), resolved by done(). lives(): its tile instances so far. */
function hiddenNative(id: string) {
  let done = () => {}
  const load = new Promise<void>((r) => (done = r))
  const def: NativeDef = { id: `native/${id}`, name: id, kind: 'generator', credit: '', inputs: [], create: () => ({ draw() {} }), warm: () => load }
  catalog.set(def.id, def)
  const doc = { ...scene(`native/${id}`), id }
  hidden.add(id)
  tiles.want([{ id, scene: doc }])
  return { done: () => done(), lives: () => vi.mocked(tile).mock.results.map((r) => r.value as Live).filter((l) => l.doc === doc) }
}

test('M-U5 a tile whose native is hidden (loading): 0 stills while hidden, then exactly 1 once warm() resolves (N7)', async () => {
  run(2) // the tiles queued above bake out first
  const n0 = reads()
  const m = hiddenNative('m')
  await flush() // no shaders to compile: ready
  run(30) // twice the 15 rAFs a 90-frame bake takes
  expect(reads() - n0, 'bakes while hidden').toBe(0)
  const [parked] = m.lives()
  expect(m.lives()).toHaveLength(1)
  expect(parked.render, 'a disposed native is not baked').not.toHaveBeenCalled()
  expect(parked.dispose).toHaveBeenCalledOnce()
  tiles.hover('m') // the hovered tile draws, but reads nothing back while hidden
  run(6)
  tiles.hover(null)
  expect(reads() - n0, 'hover read-backs while hidden').toBe(0)
  hidden.delete('m')
  m.done() // Ready
  await flush()
  run(30)
  expect(reads() - n0, 'bakes after ready').toBe(1)
  const lives = m.lives()
  expect(lives).toHaveLength(3) // the parked one, the hovered one, the bake
  expect(lives[2].render).toHaveBeenCalledTimes(90)
  expect(parked.render).not.toHaveBeenCalled()
})

test('N7: still hidden after warm() resolved (a failed load): the job leaves the queue, no still, no third instance', async () => {
  const n0 = reads()
  const f = hiddenNative('f')
  await flush()
  run(2) // the first look: hidden, so it waits for warm()
  f.done() // resolved, still hidden
  await flush()
  for (let i = 0; i < 6; i++) {
    run(1)
    await flush() // a rAF is its own task: a re-arm would land before the next one
  }
  expect(reads() - n0).toBe(0)
  expect(f.lives()).toHaveLength(2)
  for (const l of f.lives()) {
    expect(l.render).not.toHaveBeenCalled()
    expect(l.dispose).toHaveBeenCalledOnce()
  }
})

test('flight (C16, backlog L69): the scene of a live tile instance, the hovered one first, else the started bake', async () => {
  run(60) // the bakes queued above finish
  expect(tiles.flight()).toBeUndefined()
  catalog.set('native/slow', { id: 'native/slow', name: 'slow', kind: 'generator', credit: '', inputs: [], create: () => ({ draw() {} }) } as NativeDef)
  tiles.want([{ id: 'u-bake', scene: { ...scene('native/slow'), id: 'u-bake' } }])
  await flush()
  run(1) // a 90-frame bake started: its instance lives
  expect(tiles.flight()).toBe('u-bake')
  tiles.want([{ id: 'u-bake', scene: { ...scene('native/slow'), id: 'u-bake' } }, { id: 'u-hot', scene: { ...scene('isf/plain'), id: 'u-hot' } }])
  tiles.hover('u-hot')
  run(1)
  expect(tiles.flight()).toBe('u-hot')
  tiles.hover(null)
  run(30) // the bake done: its instance let go
  expect(tiles.flight()).toBeUndefined()
})

test('T6 excluded previews cannot queue, re-bake or start on hover', async () => {
  const id = 'suspect'
  const doc = { ...scene('native/slow'), id }
  const allow = tiles.allow
  try {
    tiles.allow = candidate => candidate !== id
    tiles.want([{ id, scene: doc }])
    tiles.invalidate(id, doc)
    tiles.hover(id)
    await flush()
    run(2)
    expect(vi.mocked(tile).mock.calls.some(([d]) => d.id === id)).toBe(false)
  } finally { tiles.allow = allow }
})

test('ROT T1/T10 hiding a scene drops queued and hovered work, including stale Studio selections', async () => {
  const id = 'builtin:slit-vision-ii'
  const doc = { ...scene('native/slow'), id }
  const allow = tiles.allow
  try {
    tiles.want([{ id, scene: doc }])
    tiles.hover(id)
    await flush()
    run(1)
    expect(tiles.flight()).toBe(id)
    const count = vi.mocked(tile).mock.calls.length
    tiles.allow = candidate => candidate !== id
    tiles.prune()
    expect(tiles.flight()).toBeUndefined()
    tiles.hover(id)
    run(1)
    const lookup = vi.fn(() => doc)
    tiles.studio(lookup)
    tiles.selected = id
    run(1)
    expect(lookup).not.toHaveBeenCalled()
    expect(vi.mocked(tile).mock.calls).toHaveLength(count)
  } finally {
    tiles.studio(null)
    tiles.allow = allow
  }
})

test('Studio T15 disposes started and hovered MilkDrop jobs and leaves them for the editor', async () => {
  const milk = (id: string) => ({ ...scene('milk/one', 'native/slow'), id })
  const docs = [milk('milk-a'), milk('milk-b')]
  tiles.want(docs.map(scene => ({ id: scene.id, scene })))
  await flush()
  tiles.hover('milk-a')
  run(1)
  const started = vi.mocked(tile).mock.results.slice(-2).map(r => r.value)
  const count = vi.mocked(tile).mock.calls.length
  tiles.studio(milk)
  try {
    started.forEach(l => expect(l.dispose).toHaveBeenCalledOnce())
    tiles.selected = 'milk-new'
    visible.add('milk-a')
    visible.add('milk-b')
    run(50)
    expect(tile).toHaveBeenCalledTimes(count)
  } finally { tiles.studio(null) }
  run(40)
  expect(vi.mocked(tile).mock.calls.slice(count).map(([d]) => d.id)).toEqual(['milk-a', 'milk-b'])
})

test.each([false, true])('Studio T16 selected then visible, no blocked admission or draws, half=%s', async half => {
  const get = vi.fn((id: string) => ({ ...scene('native/slow'), id }))
  const first = 'selected-' + half
  const second = 'visible-' + half
  const frame = (dt = (half ? 2 : 1) / 60, blocked = false) => tiles.frame(at(now += dt), S, dt, half, blocked)
  tiles.studio(get)
  try {
    visible.add(second)
    tiles.selected = first
    frame(undefined, true)
    frame(half ? 0.041 : 0.021)
    expect(get).not.toHaveBeenCalled()
    frame()
    expect(get.mock.calls).toEqual([[first]])
    await flush()
    frame()
    expect(get.mock.calls).toEqual([[first], [second]])
    expect(tiles.flight()).toBe(first)
    const draw = vi.mocked(tile).mock.results.at(-1)!.value.render
    const calls = draw.mock.calls.length
    frame(undefined, true)
    frame(0.05)
    expect(draw).toHaveBeenCalledTimes(calls)
    visible.clear()
    await flush()
    const before = reads()
    for (let i = 0; i < 90; i++) frame()
    expect(reads() - before).toBe(1)
    expect(tiles.flight()).toBeUndefined()
  } finally { tiles.studio(null) }
  run(40)
})
