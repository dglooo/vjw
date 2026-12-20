// P-CL1 (tracking coverage G6 + G7): the caller side of the points claim, on a real live scene (create()'s bindInto,
// bindAll, dispose) over a stub WebGL2: the claim is the OR of an owner's bindings' families, a rebind claims the new
// bits and frees the old, dispose leaves no claim; a bound bool's level hysteresis is .1 on a points source, 0 else.
// The stub catalog holds one generator, t/gate, with a bool input `on`.
import { expect, test, vi } from 'vitest'
import type { Binding } from '../bind'
import { FACE, HANDS, need, setPoints } from '../camera/users'
import type { SceneDoc } from '../doc'
import type { FrameInput } from '../frame'
import type { Target } from './engine'
import { beatClock, motion, Pattern } from '../scenes/liveMotion'
import { liveMasks, wall } from '../scenes/stageMask'
import { slitGazeMotion } from '../scenes/slitGazeMotion'
import { docs, live } from './live'
import { catalog } from '../fx/catalog'
import { slitVisionII } from '../scenes/slitVision'

/** A stub WebGL2 (an enum reads 0, a call does nothing); R.u: the uniforms of each twgl setUniforms since the last reset. */
const R = vi.hoisted(() => {
  const gl = new Proxy({}, { get: (_, k) => (typeof k !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(k) ? 0 : k === 'getExtension' ? () => null : () => {}) })
  vi.stubGlobal('document', { getElementById: () => ({ width: 0, height: 0, getContext: () => gl }) })
  vi.stubGlobal('location', { search: '' })
  vi.stubGlobal('WebGLTexture', class {})
  return { u: [] as Record<string, unknown>[] }
})
vi.mock('twgl.js', () => ({
  createBufferInfoFromArrays: () => ({}),
  createProgramInfo: () => ({ program: {} }),
  createFramebufferInfo: (_g: unknown, _a: unknown, width: number, height: number) => ({ framebuffer: {}, attachments: [{}], width, height }),
  resizeFramebufferInfo: (_g: unknown, fb: object, _a: unknown, width: number, height: number) => Object.assign(fb, { width, height }),
  createTexture: () => ({}),
  bindFramebufferInfo: () => {},
  setBuffersAndAttributes: () => {},
  setUniforms: (_i: unknown, u: Record<string, unknown>) => void R.u.push(u),
  drawBufferInfo: () => {},
}))
vi.mock('../audio/input', () => ({ ctx: { currentTime: 0 } }))
vi.mock('../camera/camera', () => ({ cam: { xf: [1, 0, 0, 1, 0, 0] } }))
vi.mock('../fx/catalog', () => ({
  catalog: new Map([['t/gate', { id: 't/gate', name: 'gate', kind: 'generator', credit: '', glsl: 300, vs: 'v', fs: 'uniform bool on;', passes: [{ persistent: false, float: false }], inputs: [{ name: 'on', type: 'bool', default: false }] }]]),
  transitions: [],
}))

const b = (source: string): Binding => ({ source, amount: 1, attack: 0, release: 0, min: 0, max: 1 })

test('P-CL1: an owner claims the OR of its bindings; a rebind claims the new bits and frees the old; dispose frees all (G7); a bound bool: h .1 on a points source, 0 else', () => {
  setPoints(true)
  const doc: SceneDoc = { v: 1, id: 'u:p-cl1', name: 'p-cl1', star: false, layers: [{ gen: { ref: 't/gate', bind: { on: b('bass') } }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1, bind: { opacity: b('handLX'), speed: b('mouthOpen') } }] }
  docs.set(doc.id, doc)
  const l = live(doc.id)
  expect(l.errors).toEqual([])
  expect(need()).toBe(HANDS | FACE) // the layer: two bindings, one claim of both families
  /** One frame with `on`'s source at y; the bool the draw got. */
  const on = (y: number) => {
    R.u.length = 0
    l.render({ time: 1, dt: 1 / 60, onsets: [] } as unknown as FrameInput, { bass: y, headX: y, handLX: 1 }, { attachments: [{}], width: 8, height: 8 } as unknown as Target)
    return R.u.find((u) => 'on' in u)?.on
  }
  expect([0.55, 0.45].map(on)).toEqual([true, false]) // an audio source: h 0, on and off at .5

  doc.layers[0].bind = { speed: b('mouthOpen') } // a rebind: the hands binding gone
  doc.layers[0].gen.bind = { on: b('headX') } // the bool on a face source, its state (off) kept
  l.rebind()
  expect(need()).toBe(FACE)
  expect([0.55, 0.61, 0.45, 0.39].map(on)).toEqual([false, true, true, false]) // h .1: on at .6, off below .4

  doc.layers[0].bind = { speed: b('pinchL') } // a rebind to the other family
  doc.layers[0].gen.bind = { on: b('bass') }
  l.rebind()
  expect(need()).toBe(HANDS)

  l.dispose()
  expect(need()).toBe(0)
  docs.delete(doc.id)
  setPoints(false)
})

test('LC-T1 a pin stops only geometry. A longer dwell keeps both glances and print on the authored clock', () => {
  const a = slitGazeMotion(), b = slitGazeMotion(), m = liveMasks()
  let different = 0
  const looks = new Set<number>()
  for (let i = 0; i < 320; i++) {
    const normal = a(.05, 120, 0), slow = b(.05, 120, 0, .05, 2)
    if (slow.mask !== normal.mask) different++
    expect([slow.look, slow.macro, slow.print]).toEqual([normal.look, normal.macro, normal.print])
    m.step(.05, i * .05, [], 'Scene', 0, false)
    m.begin('duo')
    const shutter = m.draw({ ...wall(1 - slow.open), kind: 'gaze', shape: slow.mask as 'bars' | 'fine' | 'chevron' })
    expect(m.end()).toBeUndefined()
    m.present('duo', null, 0)
    if (!i) m.toggle()
    expect(shutter).toEqual(m.hold)
    looks.add(slow.look)
  }
  expect(different).toBeGreaterThan(100)
  expect(looks.has(-1) && looks.has(1)).toBe(true)
})

test('LC-T2 FX rate integrates the next layer delta. Wall, grid and authored layer speed stay intact', () => {
  const doc: SceneDoc = { v: 1, id: 'u:motion', name: 'motion', star: false, layers: [{ gen: { ref: 't/gate' }, fx: [], blend: 'normal', opacity: 1, speed: 2, res: 1 }] }
  docs.set(doc.id, doc)
  const l = live(doc.id)
  const f = { time: 88, dt: 1 / 64, sync: { beat: 9 }, onsets: [] } as unknown as FrameInput
  try {
    let expected = 0
    for (const rate of [1, 2, .25, .5, 1]) {
      motion.rate = rate
      R.u.length = 0
      l.render(f, {}, { attachments: [{}], width: 8, height: 8 } as unknown as Target)
      expected += rate / 32
      expect(R.u.find(u => 'on' in u)).toMatchObject({ TIME: expected, TIMEDELTA: rate / 32 })
      expect(f).toEqual({ time: 88, dt: 1 / 64, sync: { beat: 9 }, onsets: [] })
      expect(doc.layers[0].speed).toBe(2)
    }
  } finally {
    motion.rate = 1
    l.dispose()
    docs.delete(doc.id)
  }
})

test('LC-T1/2 only a visible look offers a pattern. Tiles cannot take over. Exit forgets the pin', () => {
  const p = new Pattern('Фигура'), b = new Pattern('Решётка')
  const advance = beatClock()
  try {
    p.step(.05, 4, 1)
    b.step(0, 0, 1, true)
    expect(motion.drawing).toBe(p)
    motion.present(p, b, false)
    motion.toggle()
    expect(advance(4, 1)).toBe(4)
    for (let i = 1; i <= 16; i++) {
      p.step(.05, 4 + i / 4, 2)
      expect(advance(4 + i / 4, 2)).toBe(4 + i / 2)
      expect(p).toMatchObject({ time: .05, beat: 4 })
    }
    expect(advance(120, .25)).toBe(12)
    expect(advance(121, .25)).toBe(12.25)
    motion.toggle()
    p.step(.05, 8.25, 2)
    expect(p.beat).toBe(4.125)
    expect(p.time).toBeCloseTo(.075)
    motion.toggle()
    motion.present(p, b, true)
    expect(motion.active).toBe(b)
    expect(motion.pinned).toBe(p)
    motion.present(b, undefined, false)
    expect(motion.pinned).toBeUndefined()
  } finally {
    motion.present(undefined, undefined, false)
    motion.drawing = undefined
  }
})

test('LC-T12 only the incoming scene starts. Raw Phaser and its binding spend the same permit', () => {
  const image = globalThis.Image
  globalThis.Image = class { complete = true; naturalWidth = 1 } as unknown as typeof Image
  catalog.set(slitVisionII.id, slitVisionII)
  const ids = ['u:out', 'u:in', 'u:replacement', 'u:muted', 'u:ordinary']
  const scenes = ids.map(id => {
    const gen = { ref: slitVisionII.id, bind: { drop: b('drop') } }
    docs.set(id, { v: 1, id, name: id, star: false, layers: [{ gen, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }] })
    return live(id)
  })
  const draw = (index: number, time: number, drop: number, dropTarget?: string | null) => {
    R.u.length = 0
    const scene = scenes[index]
    const f = { time, dt: 1 / 60, onsets: [], sync: { bpm: 120, beat: time * 2 }, audioNow: time, dropTarget } as unknown as FrameInput
    scene.render(f, { drop }, { attachments: [{}], width: 8, height: 8 } as unknown as Target)
    const phase = R.u.find(u => 'uPhoto' in u)?.uPhase as number[]
    return [scene.read({ layer: 0, node: 'gen' }, 'drop'), phase[1]]
  }
  try {
    expect(draw(0, 1, .56, ids[1])).toEqual([0, 16])
    expect(draw(1, 1, .56, ids[1])).toEqual([.56, 0])
    expect(draw(1, 1.5, .4, null)).toEqual([.4, 1])
    expect(draw(2, 1.7, .28, null)).toEqual([0, 16])
    expect(draw(3, 1, 0, null)).toEqual([0, 16])
    expect(draw(3, 1.5, .4, null)).toEqual([0, 16]) // unmuted on the tail
    expect(draw(1, 8.7, .8, ids[1])[1]).toBeCloseTo(15.4) // busy
    expect(draw(1, 9, .6, null)[1]).toBe(16)
    expect(draw(1, 9.1, .55, null)[1]).toBe(16)
    expect(draw(4, 1.7, .28)).toEqual([.28, 0]) // ordinary remains level-driven
  } finally {
    for (const scene of scenes) scene.dispose()
    for (const id of ids) docs.delete(id)
    catalog.delete(slitVisionII.id)
    globalThis.Image = image
  }
})
