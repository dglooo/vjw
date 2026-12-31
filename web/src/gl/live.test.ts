// P-CL1 (tracking coverage G6 + G7): the caller side of the points claim, on a real live scene (create()'s bindInto,
// bindAll, dispose) over a stub WebGL2: the claim is the OR of an owner's bindings' families, a rebind claims the new
// bits and frees the old, dispose leaves no claim; a bound bool's level hysteresis is .1 on a points source, 0 else.
// The stub catalog holds one generator, t/gate, with a bool input `on`.
import { expect, test, vi } from 'vitest'
import { analysis, type Binding } from '../bind'
import { cam } from '../camera/camera'
import { sceneCamera } from '../camera/sceneTone'
import { FACE, HANDS, need, setPoints } from '../camera/users'
import type { SceneDoc } from '../doc'
import type { FrameInput } from '../frame'
import type { Target } from './engine'
import { beatClock, motion, Pattern } from '../scenes/liveMotion'
import { masks, stageMask } from '../scenes/stageMask'
import { slitGazeMotion } from '../scenes/slitGazeMotion'
import { frameMusic, musicTail } from '../scenes/musicTail'
import { alterTurn } from '../scenes/alterEgoMotion'
import { docs, flashOnsets, live, manualDrop, panel, tile } from './live'
import type { ProgramClip } from '../programFrame'
import type { NativeDef } from './scene'
import type { EffectDef, ShaderDef, Value } from '../fx/types'
import { catalog } from '../fx/catalog'
import { atletikaDj } from '../scenes/atletikaDj'
import { ridgeline } from '../scenes/ridgeline'
import { ridgeStorm } from '../scenes/ridgelineMotion'
import { BUILTIN } from '../scenes/builtin'
import { slitVisionII } from '../scenes/slitVision'
import { parseIsf } from '../fx/isf'
import { parseSyn } from '../fx/syn'
import laserGrid from '../fx/own/laser-grid.fs?raw'
import { lasers, type LaserState } from '../scenes/lasers'
import { isobars } from '../scenes/isobars'
import { camera, outline } from '../scenes/camera'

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
vi.mock('../camera/camera', () => ({ cam: { xf: [1, 0, 0, 1, 0, 0], live: false, video: true, w: 0, h: 0, tex: {}, mask: {}, ref: {} } }))
vi.mock('../fx/catalog', () => ({
  catalog: new Map([['t/gate', { id: 't/gate', name: 'gate', kind: 'generator', credit: '', glsl: 300, vs: 'v', fs: 'uniform bool on;', passes: [{ persistent: false, float: false }], inputs: [{ name: 'on', type: 'bool', default: false }] }]]),
  transitions: [],
}))

const b = (source: string): Binding => ({ source, amount: 1, attack: 0, release: 0, min: 0, max: 1 })

test('K2: only drawn stage RGB reads share the treatment, and raw video survives a failed draw', () => {
  const original = { ...cam }, raw = new WebGLTexture(), mask = new WebGLTexture(), ref = new WebGLTexture()
  Object.assign(cam, { live: true, video: true, w: 32, h: 24, tex: raw, mask, ref })
  let fail = false
  const def: NativeDef = { ...camera, create(gl, size) {
    const n = camera.create(gl, size)
    return { ...n, draw(f,v) {
      n.draw(f,v)
      if (fail) throw Error('camera draw')
    } }
  } }
  const id = 'u:camera-draw'
  const doc: SceneDoc = { v: 1, id, name: id, star: false, layers: [camera, outline, camera].map(({ id: ref }) =>
    ({ gen: { ref }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 })) }
  catalog.set(def.id, def)
  catalog.set(outline.id, outline)
  docs.set(id, doc)
  const stage = live(id), preview = tile(doc,8,8)
  const render = (scene = stage) => {
    R.u.length = 0
    scene.render({ time: 5, dt: 1/60, onsets: [] } as unknown as FrameInput, {}, { attachments: [{}], width: 8, height: 8 } as unknown as Target)
    return R.u.filter(u => 'uTone' in u)
  }
  const pictures = () => R.u.filter(u => 'uCut' in u).map(u => u.uCam)
  try {
    expect(sceneCamera.used(id)).toBe(false)
    expect(render()).toHaveLength(0)
    expect(pictures()).toEqual([raw,raw])
    expect(sceneCamera.used(id)).toBe(true)
    sceneCamera.set(id, 'mono')
    expect(render(preview)).toHaveLength(0)
    expect(pictures()).toEqual([])
    expect(preview.hidden()).toBe(true) // neither the picture nor its outline belongs in the tile cache
    expect(sceneCamera.used(id)).toBe(true)
    stage.mute(0,true)
    stage.mute(2,true)
    expect(render()).toHaveLength(0)
    expect(sceneCamera.used(id)).toBe(false) // outline only
    stage.mute(0,false)
    stage.mute(2,false)
    cam.video = false
    expect(render()).toHaveLength(0)
    expect(sceneCamera.used(id)).toBe(false)
    cam.video = true
    expect(render()).toMatchObject([{ uCam: raw, uMask: mask, uTone: [1,0] }])
    const [first,second] = pictures()
    expect(first).toBeDefined()
    expect(first).not.toBe(raw)
    expect(first).toBe(second)
    expect(cam.tex).toBe(raw)
    expect(cam.mask).toBe(mask)
    expect(cam.ref).toBe(ref)
    fail = true
    expect(render).toThrow('camera draw')
    expect(cam.tex).toBe(raw)
    fail = false
    sceneCamera.set(id, 'normal')
    expect(render()).toHaveLength(0)
    expect(pictures()[0]).toBe(raw)
  } finally {
    stage.dispose()
    preview.dispose()
    docs.delete(id)
    catalog.delete(def.id)
    catalog.delete(outline.id)
    Object.assign(cam, original)
    sceneCamera.clear()
  }
})

test('Ridgeline ignores D and the analyser, admits by stage time and keeps tile onsets local', () => {
  const doc = BUILTIN.find(d => d.id === 'builtin:ridgeline')!
  const id = 'u:test-ridge'
  const seen: number[] = []
  const def: NativeDef = { ...ridgeline, create() {
    const storm = ridgeStorm(() => 0)
    return { draw(f,v) {
      expect(f.manualDrop).toBeUndefined()
      seen.push(storm(f.flashBudget,v,1).uReveal)
    } }
  } }
  expect(def.flash).toEqual(['lightning'])
  expect(Object.keys(doc.layers[0].gen.bind!).sort()).toEqual(['bass','hats','kick','sub'])
  const copy = { ...doc, id, layers: [{ ...doc.layers[0], speed: .3 }] }
  catalog.set(def.id,def)
  docs.set(id,copy)
  const stage = live(id), preview = tile(copy,8,8)
  const previous = flashOnsets.splice(0,flashOnsets.length,22,22.3,22.55)
  try {
    for (let t = 20; t <= 30; t += .25) {
      if (t === 21) manualDrop.press(id,t*1000)
      manualDrop.frame(id,t,{ mute: [], sens: {} },t*1000)
      const f = { time: t, dt: .25, onsets: [], audioNow: 11 - t } as unknown as FrameInput
      const out = { attachments: [{}], width: 8, height: 8 } as unknown as Target
      stage.render(f,{ kick: 1, bass: .94, sub: 1, hats: 1, drop: t === 22 ? 1 : 0 },out)
      preview.render(f,{},out)
      if (t <= 23.5) expect(seen.slice(-2)).toEqual([0,t >= 23 ? 1 : 0])
      if (t === 23) expect(flashOnsets).toEqual([22,22.3,22.55])
    }
    expect(seen.slice(-2)).toEqual([1,1])
    expect(flashOnsets).toEqual([30])
  } finally {
    manualDrop.cancel()
    flashOnsets.splice(0,flashOnsets.length,...previous)
    stage.dispose()
    preview.dispose()
    docs.delete(id)
    catalog.delete(def.id)
  }
})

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
  const a = slitGazeMotion(), b = slitGazeMotion()
  let different = 0
  const looks = new Set<number>()
  for (let i = 0; i < 320; i++) {
    const normal = a(.05, 120, 0), slow = b(.05, 120, 0, .05, 2)
    if (slow.mask !== normal.mask) different++
    expect([slow.look, slow.macro, slow.print]).toEqual([normal.look, normal.macro, normal.print])
    stageMask.step(.05, 120, 0, i * .05, [], { mask: i ? 'Off' : 'Grid' })
    if (!i) masks.toggle()
    expect(masks.frame).toMatchObject({ shape: 'grid', opacity: 1 })
    looks.add(slow.look)
  }
  masks.release()
  stageMask.step(0, 0, 0, 0, [])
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

test('SPLIT VOLTAGE holds an admitted bolt independently of its light, pin and Studio score', () => {
  const ref = 'own/split-voltage'
  const def = { ...catalog.get('t/gate')!, id: ref, flash: ['surge'],
    inputs: ['surge', 'pressure', 'phrase'].map(name => ({ name, type: 'float' as const, default: 0 })) }
  const gen = { ref, bind: { surge: b('drop') } }
  const doc: SceneDoc = { v: 1, id: 'u:voltage', name: 'test', star: false,
    layers: [{ gen, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }] }
  catalog.set(ref, def)
  docs.set(doc.id, doc)
  const scene = live(doc.id)
  const previous = flashOnsets.splice(0, flashOnsets.length, 0, .1, .2)
  const draw = (time: number, drop: number, clip?: ProgramClip) => {
    R.u.length = 0
    const level = { bass: .65, mid: .4, treb: .4 }
    const f = { time, dt: .05, sync: { bpm: 120, beat: time * 2 }, audioNow: time, onsets: [],
      energy: { level, att: level } } as unknown as FrameInput
    scene.render(f, { drop, bass: .65, energy: .6, kick: 1 }, { attachments: [{}], width: 8, height: 8 } as unknown as Target, clip)
    const u = R.u.find(u => 'vjShape' in u)!
    return [u.surge, u.vjHold]
  }
  try {
    expect(draw(.3, 1)).toEqual([0, 0]) // full flash budget
    draw(.35, 0)
    expect(draw(2, 1)).toEqual([1, 1])
    expect(draw(2.05, 0)).toEqual([0, 1])
    motion.present(motion.drawing, undefined, false)
    motion.toggle()
    for (let i = 1; i <= 60; i++) expect(draw(2.05 + i / 20, 0)).toEqual([0, 1])
    motion.toggle()
    expect(draw(5.1, 0)).toEqual([0, 0])
    const target = { path: { layer: 0, node: 'gen' as const }, ref, def, baseline: {}, clips: [{}] }
    expect(draw(5.15, 1, { ordinal: 0, local: 0, fragment: { bars: 1 },
      entry: { cue: { scene: doc.id, bars: 1 }, switches: 1, check: () => true, target } })).toEqual([1, 0])
  } finally {
    flashOnsets.splice(0, flashOnsets.length, ...previous)
    motion.present(undefined, undefined, false)
    motion.drawing = undefined
    scene.dispose()
    docs.delete(doc.id)
    catalog.delete(ref)
  }
})

test('LC-T12 only the incoming scene starts. Raw Phaser and its binding spend the same permit', () => {
  const image = globalThis.Image
  globalThis.Image = class { complete = true; naturalWidth = 1 } as unknown as typeof Image
  catalog.set(slitVisionII.id, slitVisionII)
  const ids = ['u:out', 'u:in', 'u:replacement', 'u:muted', 'u:ordinary', 'u:hand', 'u:slit-toggle']
  const scenes = ids.map(id => {
    const gen = { ref: slitVisionII.id, bind: { drop: b('drop') } }
    docs.set(id, { v: 1, id, name: id, star: false, layers: [{ gen, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }] })
    return live(id)
  })
  const preview = tile(scenes[5].doc, 8, 8)
  const draw = (index: number, time: number, drop: number, dropTarget?: string | null) => {
    R.u.length = 0
    const scene = index === -1 ? preview : scenes[index]
    const f = { time, dt: 1 / 60, onsets: [], sync: { bpm: 120, beat: time * 2 }, audioNow: time, dropTarget } as unknown as FrameInput
    scene.render(Object.freeze(f), Object.freeze({ drop }), { attachments: [{}], width: 8, height: 8 } as unknown as Target)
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

    // MD2: a gesture reaches the incoming raw Phaser and bound input together, even without a trial permit.
    const id = ids[5]
    manualDrop.press(id, 10000)
    manualDrop.frame(id, 10, { mute: [], sens: {} }, 10033)
    expect(draw(-1, 10, 0, null)).toEqual([0, 16])
    expect(draw(0, 10, 0, null)).toEqual([0, 16])
    expect(draw(5, 10, 0, null)).toEqual([1, 0])
    expect(draw(5, 10.5, 0, null)).toEqual([0, 1])
    expect(draw(5, 11, .8, id)).toEqual([0, 2])
    const clean = (time: number, drop = 0, hit = false) => {
      if (hit) manualDrop.press(id, time * 1000)
      manualDrop.frame(id, time, { mute: [], sens: {} }, time * 1000)
      return draw(5, time, drop)
    }
    for (let t = 11.5; t < 18; t += .5) clean(t)
    expect(clean(18, .8)[0]).toBe(0)
    clean(18.1)
    expect(clean(18.2, .8)[0]).toBe(0) // no replay after 16 beats
    expect(R.u.find(u => 'uPhoto' in u)?.uPhoto).toBe(0)
    clean(18.3, 0, true)
    clean(18.6)
    expect(R.u.find(u => 'uPhoto' in u)?.uPhoto).toBe(1)

    // Automatic Clean owns the binding and raw path through its final dissolve.
    expect(clean(19, .8)).toEqual([.8, 0])
    for (let i = 1; i < 80; i++) {
      const [bound, dart] = clean(19 + i / 10, 0, i === 1 || i === 30 || i === 79)
      expect(bound).toBe(0)
      expect(dart).toBeCloseTo(i / 5)
    }
    expect(clean(27)).toEqual([0, 16])
    expect(clean(27.1, 0, true)).toEqual([1, 0])

    // D5: release the raw Clean glance mid-fixation. The hidden bound score cannot own the next press.
    const press = (time: number) => {
      manualDrop.press(ids[6], time * 1000)
      manualDrop.frame(ids[6], time, { mute: [], sens: {} }, time * 1000)
      return draw(6, time, 0, null)
    }
    const portrait = () => R.u.find(u => 'uPhoto' in u)!
    expect(press(20)).toEqual([1, 0])
    draw(6, 20.4, 0, null)
    expect(portrait()).toMatchObject({ uPhoto: 0, uLook: -1 })
    press(20.42)
    draw(6, 20.5325, 0, null)
    expect(portrait().uPhoto).toBeCloseTo(.5) // halfway through Clean's .45-beat dissolve
    expect(portrait().uLook).toBeGreaterThan(-1)
    expect(portrait().uLook).toBeLessThan(0)
    draw(6, 20.85, 0, null)
    expect(portrait()).toMatchObject({ uPhoto: 1, uLook: 0 })
    expect(press(20.9)).toEqual([1, 0])
    draw(6, 21.3, 0, null)
    expect(portrait().uLook).toBe(.98)

    const node = { layer: 0, node: 'gen' as const }
    scenes[6].set(node, 'gazeMode', 1)
    draw(6, 21.4, 0, null)
    expect(press(21.7)[0]).toBe(1) // Gaze starts on its bound input, no inherited manual release
    for (let i = 1; i <= 200; i++) draw(6, 21.7 + i / 60, 0, null)
    expect(portrait()).toMatchObject({ uPhoto: -1, uMacro: 0, uPrint: 1 })
    scenes[6].set(node, 'gazeMode', 3)
    expect(draw(6, 25.1, 0, null)).toEqual([0, 16])
    expect(press(25.4)).toEqual([1, 0])
  } finally {
    manualDrop.cancel()
    preview.dispose()
    for (const scene of scenes) scene.dispose()
    for (const id of ids) docs.delete(id)
    catalog.delete(slitVisionII.id)
    globalThis.Image = image
  }
})

test.each(['dj-tesla', 'plasma-tesla', 'mantle-tesla', 'mantle-three'].flatMap(slug => [2, 3].map(n => [slug, n] as const)))(
  'Tesla %s prioritises D over a simultaneous snare with %i flash slots spent', (slug, spent) => {
    const doc = BUILTIN.find(scene => scene.id === `builtin:atletika-${slug}`)!
    const id = `${doc.id}-test-${spent}`
    const seen: number[][] = []
    const def: NativeDef = { ...atletikaDj, create: () => ({ draw(_f, v) { seen.push([+v.drop, +v.snare]) } }) }
    const original = catalog.get(def.id)
    catalog.set(def.id, def)
    docs.set(id, { ...doc, id })
    const scene = live(id)
    const previous = flashOnsets.splice(0, flashOnsets.length, ...[.1, .2, .3].slice(0, spent))
    const draw = (time: number) => {
      manualDrop.frame(id, time, { mute: [], sens: {} }, time * 1000)
      const f = { time, audioNow: time, dt: 1 / 30, onsets: [] } as unknown as FrameInput
      scene.render(f, { drop: 0, snare: 1 }, { attachments: [{}], width: 8, height: 8 } as unknown as Target)
    }
    try {
      manualDrop.press(id, 990)
      draw(1)
      expect(seen).toEqual([[spent === 2 ? 1 : 0, 0]])
      expect(flashOnsets).toHaveLength(3)
      if (spent === 3) {
        draw(2.1)
        expect(seen[1]).toEqual([0, 0])
      }
    } finally {
      manualDrop.cancel()
      flashOnsets.splice(0, flashOnsets.length, ...previous)
      scene.dispose()
      docs.delete(id)
      if (original) catalog.set(def.id, original)
      else catalog.delete(def.id)
    }
  },
)

test('MD2–3: one direct drop, shared budget, no retry on veto or release, Off leaves other controls idle', () => {
  const ref = 't/manual', id = 'u:manual'
  const def = { ...catalog.get('t/gate')!, id: ref, flash: ['surge'],
    inputs: ['surge', 'body'].map(name => ({ name, type: 'float' as const, default: 0 })) }
  const gen = { ref, bind: { surge: { ...b('drop'), release: .1 }, body: b('bass') } }
  const doc: SceneDoc = { v: 1, id, name: id, star: false,
    layers: [{ gen, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }] }
  catalog.set(ref, def)
  docs.set(id, doc)
  const scene = live(id)
  const previous = flashOnsets.splice(0)
  const controls = { mute: [] as string[], sens: { drop: .8 } }
  const draw = (time: number, drop = 0, dropTarget?: string | null) => {
    manualDrop.frame(id, time, controls, time * 1000)
    const f = { time, dt: 1 / 30, onsets: [], dropTarget } as unknown as FrameInput
    scene.render(f, Object.freeze({ drop, bass: .7 }), { attachments: [{}], width: 8, height: 8 } as unknown as Target)
    return ['surge', 'body'].map(name => scene.read({ layer: 0, node: 'gen' }, name))
  }
  try {
    manualDrop.press('u:previous', 0)
    expect(draw(.01)).toEqual([0, .7])
    manualDrop.press(id, 100)
    expect(draw(.351)[0]).toBe(0) // stale
    manualDrop.press(id, 400)
    manualDrop.cancel()
    expect(draw(.41)[0]).toBe(0)
    expect(draw(.9, .3, id)[0]).toBe(0) // a trial permit below the flash threshold
    manualDrop.press(id, 975)
    manualDrop.press(id, 980)
    expect(draw(1, .25, null)[0]).toBe(.8)
    expect(draw(1.04)[0]).toBeCloseTo(.8 * Math.exp(-1 / 3))
    for (let i = 1; i < 20; i++) {
      manualDrop.press(id, 990 + 100 * i)
      expect(draw(1 + i / 10, i >= 10 ? .8 : 0)[0]).toBeLessThan(.5)
    }
    expect(flashOnsets).toEqual([1])
    manualDrop.press(id, 2999)
    expect(draw(3, .8, id)[0]).toBe(.8) // coincident auto and manual
    expect(flashOnsets).toEqual([3])
    analysis.off = true
    expect(draw(4)).toEqual([0, 0])
    controls.mute = ['drop']
    manualDrop.press(id, 5000)
    expect(draw(5)).toEqual([0, 0])
    controls.mute = []
    expect(draw(5.1)).toEqual([0, 0])
    controls.sens.drop = 0
    manualDrop.press(id, 5200)
    expect(draw(5.2)).toEqual([0, 0])
    controls.sens.drop = 1
    flashOnsets.splice(0, 1, 5.1, 5.2, 5.3)
    manualDrop.press(id, 5400)
    expect(draw(5.4)).toEqual([0, 0])
    expect(flashOnsets).toEqual([5.1, 5.2, 5.3])
    expect(draw(7)).toEqual([0, 0])
    manualDrop.press(id, 8000)
    expect(draw(8)).toEqual([1, 0])
    expect(flashOnsets).toEqual([8])
    expect(draw(8.1)).toEqual([0, 0])
    manualDrop.press(id, 10000)
    expect(draw(10)).toEqual([1, 0])
    analysis.off = false
    expect(draw(10.03)).toEqual([0, .7])
    expect(flashOnsets).toEqual([10])
  } finally {
    analysis.off = false
    flashOnsets.splice(0, flashOnsets.length, ...previous)
    scene.dispose()
    docs.delete(id)
    catalog.delete(ref)
  }
})

test('D1–3 the incoming tails toggle together, retrigger only on a fresh admitted edge and leave one-shots alone', () => {
  const id = 'u:toggle', ref = 'native/test-tail'
  const seen: unknown[] = []
  const def: NativeDef = {
    ...slitVisionII, id: ref, flash: ['drop'], inputs: [{ name: 'drop', type: 'float', default: 0 }],
    create() {
      const tail = musicTail()
      return { draw(f, v, _src, s) {
        const on = tail({ ...frameMusic(f, s), bpm: 120, drop: +v.drop, hold: 1 })
        seen.push([v.drop, on, f.manualDrop?.action, s?.drop])
      } }
    },
  }
  const gen = { ref, bind: { drop: { ...b('drop'), release: .8 } } }
  const layer = { gen, fx: [], blend: 'normal' as const, opacity: 1, speed: 1, res: 1 }
  const once = { ref: 't/gate', bind: { on: b('drop') } }
  const doc: SceneDoc = { v: 1, id, name: id, star: false, layers: [layer, layer, { ...layer, gen: once }] }
  catalog.set(ref, def)
  docs.set(id, doc)
  docs.set('u:away', { ...doc, id: 'u:away' })
  const scene = live(id), outgoing = live('u:away'), preview = tile(doc, 8, 8)
  const previous = flashOnsets.splice(0)
  const controls = { mute: [] as string[], sens: {} }
  const draw = (time: number, press = false, drop = 0, target = scene) => {
    if (press) manualDrop.press(id, time * 1000)
    manualDrop.frame(id, time, controls, time * 1000)
    const level = { bass: .6, mid: .3, treb: .2 }
    const f = { time, audioNow: time, dt: 1 / 30, onsets: [], energy: { level, att: level } } as unknown as FrameInput
    seen.length = 0
    target.render(Object.freeze(f), Object.freeze({ drop, bass: .6, energy: .5 }),
      { attachments: [{}], width: 8, height: 8 } as unknown as Target)
    return [...seen]
  }
  try {
    const idle = [0, false, undefined, 0], start = [1, true, 'start', 1]
    expect(draw(.8, true, 0, preview)).toEqual([idle, idle])
    expect(draw(.9, true, 0, outgoing)).toEqual([idle, idle])
    expect(draw(1, true)).toEqual([start, start])
    const release = [0, false, 'release', 0]
    expect(draw(1.03, true, 1)).toEqual([release, release])
    expect(draw(1.06, true)[0]).toEqual(start)
    expect(scene.read({ layer: 2, node: 'gen' }, 'on')).toBe(0)
    expect(flashOnsets).toEqual([1, 1, 1.06])
    expect(draw(1.09, true)[0]).toEqual(release)
    expect(draw(1.12, true)[0]).toEqual([0, false, 'start', 1])
    draw(1.5)
    draw(1.9)
    expect(draw(2.07)[0]).toEqual(idle)
    analysis.off = true
    controls.mute = ['drop']
    expect(draw(2.1, true)[0]).toEqual(idle)
    controls.mute = []
    expect(draw(2.13, true)).toEqual([start, start])
    expect(draw(2.16, true)).toEqual([release, release])
    analysis.off = false
    for (let i = 0; i < 75; i++) draw(2.2 + i / 30, false, 1)
    expect(draw(4.7)[0]).toEqual(idle)
    expect(draw(4.74)[0]).toEqual(idle) // no rise from the spent automatic input's smoothing residue
  } finally {
    analysis.off = false
    manualDrop.cancel()
    flashOnsets.splice(0, flashOnsets.length, ...previous)
    for (const l of [scene, outgoing, preview]) l.dispose()
    docs.delete(id)
    docs.delete('u:away')
    catalog.delete(ref)
  }
})

interface TurnSample { pose: number; raw: number; mapped: number; secondary: number; action?: string; active: boolean }

// Real shared turn, a second direct binding, and a separate one-shot.
function withTurn(rawOnly: boolean, run: (step: (i: number, press?: boolean, drop?: number, now?: number) => TurnSample & { once?: number }) => void) {
  const id = 'u:turn', ref = rawOnly ? 'native/fluid' : 'native/test-turn'
  let state!: TurnSample
  const def: NativeDef = {
    ...slitVisionII, id: ref, flash: ['drop'],
    inputs: ['drop', 'surge'].map(name => ({ name, type: 'float' as const, default: 0 })),
    create() {
      const turn = alterTurn()
      return { draw(f, v, _src, s) {
        const raw = s?.drop ?? 0
        const pose = turn(f.time, 120, rawOnly ? raw : +v.drop, 1, 1, 0, frameMusic(f, s))
        state = { pose, raw, mapped: +v.drop, secondary: +v.surge, action: f.manualDrop?.action, active: !!f.manualDrop?.active }
      } }
    },
  }
  const bind = rawOnly ? undefined : { drop: b('drop'), surge: b('drop') }
  const layer = { gen: { ref, bind }, fx: [], blend: 'normal' as const, opacity: 1, speed: 1, res: 1 }
  catalog.set(ref, def)
  docs.set(id, { v: 1, id, name: id, star: false, layers: [layer,
    { ...layer, gen: { ref: 't/gate', bind: { on: b('drop') } } }] })
  const scene = live(id), previous = flashOnsets.splice(0)
  try {
    run((i, press = false, drop = 0, now = i / 10) => {
      if (press) manualDrop.press(id, i * 100)
      manualDrop.frame(id, i / 10, { mute: [], sens: { drop: .7 } }, i * 100)
      const level = { bass: i < 30 ? .7 : 0, mid: 0, treb: 0 }
      const f = { time: i / 10, audioNow: now, dt: .1, onsets: [], energy: { level, att: level } } as unknown as FrameInput
      scene.render(f, Object.freeze({ drop, bass: i < 30 ? .6 + (i % 2) * .1 : 0, energy: level.bass }),
        { attachments: [{}], width: 8, height: 8 } as unknown as Target)
      return { ...state, once: scene.read({ layer: 1, node: 'gen' }, 'on') }
    })
  } finally {
    manualDrop.cancel()
    flashOnsets.splice(0, flashOnsets.length, ...previous)
    panel.forget(id)
    docs.delete(id)
    catalog.delete(ref)
  }
}

test.each([false, true])('O1 automatic entrance, groove and visible return ignore D, raw-only %s', rawOnly => {
  const playback = (press: boolean) => {
    const frames: unknown[] = []
    withTurn(rawOnly, step => {
      for (let i = 0; i <= 48; i++) {
        const s = step(i, press && [3, 27, 40, 46].includes(i), i === 2 ? 1 : 0)
        if (i === 40) expect(s.pose).toBeGreaterThan(0)
        if (i === 48) expect(s.pose).toBe(0)
        frames.push([s, ...flashOnsets])
      }
      expect(step(49, true)).toMatchObject({ action: 'start', raw: .7, active: true, once: .7 })
    })
    return frames
  }
  expect(playback(true)).toEqual(playback(false))
})

test('O1 manual gain wins, quiets fresh and held edges through return and rearms at low', () => {
  withTurn(false, step => {
    step(0)
    expect(step(1, true, 1)).toMatchObject({ mapped: .7, secondary: .7, raw: .7, active: true })
    for (let i = 2; i < 50; i++) {
      const pose = step(i, false, i === 25 || i === 47 ? 1 : 0, Math.min(i / 10, 3.5))
      expect(pose).toMatchObject({ active: true, mapped: 0, secondary: 0, raw: 0, once: 0 })
    }
    expect(step(50, true, 1, 3.5)).toMatchObject({ action: 'release', active: false, pose: 1, raw: 0 })
    for (let i = 51; i < 72; i++) {
      expect(step(i, false, i >= 55 ? 1 : 0, 3.5)).toMatchObject({ raw: 0, mapped: 0, once: 0 })
    }
    expect(flashOnsets).toEqual([.1])
    expect(step(72, false, 0, 3.6).pose).toBe(0)
    expect(step(73, false, 1, 3.7)).toMatchObject({ mapped: 1, active: false })
  })
})

test('O1 true cancellation and scene changes clear held poses, the next press after a seek starts fresh', () => {
  withTurn(false, step => {
    step(0, true)
    expect(step(1).active).toBe(true)
    manualDrop.cancel()
    expect(step(2)).toMatchObject({ pose: 0, active: false })
    expect(step(3, true).active).toBe(true)
    manualDrop.frame('u:other', .35, { mute: [], sens: {} }, 350)
    expect(step(4)).toMatchObject({ pose: 0, active: false })
    expect(step(5, true).active).toBe(true)
    expect(step(6, false, 0, 0)).toMatchObject({ pose: 0, active: false })
    expect(step(17, true, 0, .1)).toMatchObject({ action: 'start', active: true })
  })
})

test('SB-T11 a thrown program draw restores vector identity, rests and reused frame. Glide continues under a partial look', () => {
  let uniforms!: Readonly<Record<string, Value>>, frame!: FrameInput
  const seen: unknown[] = []
  let fail = false
  const def: NativeDef = {
    ...slitVisionII,
    create: () => ({
      draw(f, v) {
        uniforms = v
        frame = f
        seen.push([f.portrait, f.portraitBars, v.zoom, v.gazeMode, v.ink])
        if (fail) throw Error('draw')
      },
    }),
  }
  catalog.set(def.id, def)
  const baseline = { zoom: 1, gazeMode: 3, ink: [.2, .4, .6, 1] }
  const gen = { ref: def.id, values: baseline, bind: { 'ink.0': b('bass') } }
  const doc: SceneDoc = { id: 'builtin:slit-vision-ii', v: 1, name: 'test', star: false,
    layers: [{ gen, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }] }
  docs.set(doc.id, doc)
  const scene = live(doc.id), preview = tile(doc, 8, 8)
  const path = { layer: 0, node: 'gen' } as const
  const clips = [{ ...baseline, gazeMode: 2, ink: [.7, .4, .6, 1] }, baseline]
  const clip: ProgramClip = {
    entry: { cue: { scene: doc.id, bars: 2 }, switches: 1, check: () => true, target: { path, ref: def.id, def, baseline, clips } },
    ordinal: 0, local: .25, fragment: { portrait: 'phrase', bars: 1 },
  }
  const out = { attachments: [{}], width: 8, height: 8 } as unknown as Target
  const f = { time: 1, dt: .02, onsets: [] } as unknown as FrameInput
  try {
    analysis.off = true
    scene.render(f, {}, out)
    const original = uniforms.ink
    scene.glide(path, { zoom: 1.6 })
    fail = true
    expect(() => scene.render(f, {}, out, clip)).toThrow('draw')
    expect(seen.at(-1)).toEqual(['phrase', .25, 1, 2, clips[0].ink])
    expect(uniforms.ink).toBe(original)
    expect(uniforms.gazeMode).toBe(3)
    expect([frame.portrait, frame.portraitBars]).toEqual([undefined, undefined])
    fail = false
    f.time = 2
    scene.render(f, {}, out, { ...clip, ordinal: 1, fragment: { bars: 1 } })
    expect(seen.at(-1)).toEqual([undefined, undefined, 1, 3, baseline.ink])
    analysis.off = false
    scene.render(f, { bass: .8 }, out, clip)
    expect(seen.at(-1)).toEqual(['phrase', .25, 1, 2, [.8, .4, .6, 1]])
    expect(clips[0].ink[0]).toBe(.7)
    analysis.off = true
    f.time = 3
    scene.render(f, {}, out)
    expect(seen.at(-1)).toEqual([undefined, undefined, 1.6, 3, baseline.ink])
    preview.render(f, {}, out, clip)
    expect(seen.at(-1)).toEqual([undefined, undefined, 1, 3, baseline.ink])
    expect(gen.values.zoom).toBe(1)
  } finally {
    analysis.off = false
    preview.dispose()
    scene.dispose()
    docs.delete(doc.id)
    catalog.delete(def.id)
  }
})

let levelScene = 0
function withLevels(def: EffectDef, check: (draw: (i: number, press?: boolean, drop?: number, donorMix?: number) => Record<string, unknown>, scene: ReturnType<typeof live>) => void, fx?: EffectDef) {
  const id = 'u:stock-' + ++levelScene
  const gen = { ref: def.id, bind: def.bind }
  const doc: SceneDoc = { v: 1, id, name: id, star: false,
    layers: [{ gen, fx: fx ? [{ ref: fx.id, bind: fx.bind }] : [], blend: 'normal', opacity: 1, speed: 1, res: 1 }] }
  if (fx) catalog.set(fx.id, fx)
  catalog.set(def.id, def)
  docs.set(id, doc)
  const scene = live(id), previous = flashOnsets.splice(0)
  try {
    check((i, press = false, drop = 0, donorMix = 0) => {
      if (press) manualDrop.press(id, i * 100)
      manualDrop.frame(id, i / 10, { mute: [], sens: { drop: .8 } }, i * 100)
      const f = { time: i / 10, dt: .1, audioNow: 0, onsets: [], sync: { beat: i / 5, bar: i / 20, bpm: 120, confidence: 1 } } as unknown as FrameInput
      R.u.length = 0
      scene.render(f, Object.freeze({ drop, donorMix, syn_Intensity: .2, energy: .3 }),
        { attachments: [{}], width: 8, height: 8 } as unknown as Target)
      return R.u[0]
    }, scene)
  } finally {
    manualDrop.cancel()
    analysis.off = false
    flashOnsets.splice(0, flashOnsets.length, ...previous)
    scene.dispose()
    docs.delete(id)
    catalog.delete(def.id)
    if (fx) catalog.delete(fx.id)
  }
}

const bloomLevel: ShaderDef = {
  ...catalog.get('t/gate')! as ShaderDef, id: 'own/bloom', flash: ['level'],
  inputs: [{ name: 'level', type: 'float', default: 0 }],
  bind: { level: { ...b('drop'), release: 1.5 } },
}

test('O6 one admitted Bloom level survives silence and Off, decays on release and reverses', () => {
  withLevels(bloomLevel, draw => {
    expect(draw(0, true, 1).level).toBe(.8)
    for (let i = 1; i <= 40; i++) {
      analysis.off = i > 25 && i < 35
      expect(draw(i, false, i > 37 ? 1 : 0).level).toBe(.8)
    }
    expect(draw(41, true, 1).level).toBeCloseTo(.8 * Math.exp(-.1 / 1.5))
    expect(draw(42, true, 1).level).toBe(.8)
    expect(flashOnsets).toEqual([4.2])
    manualDrop.cancel()
    expect(draw(43).level).toBe(0)
  })
})

test('O6 automatic decay ignores D until visibly back at rest, without shifting onsets', () => {
  withLevels(bloomLevel, draw => {
    expect(draw(0, false, 1).level).toBe(1)
    for (let i = 1; i < 130; i++) {
      expect(draw(i, i === 1 || i === 30).level).toBeCloseTo(Math.exp(-i / 15), 6)
    }
    expect(flashOnsets).toEqual([0])
    expect(draw(130, true).level).toBe(.8)
  })
})

test('O6 denied level does not leak or consume a second press to release', () => {
  withLevels(bloomLevel, draw => {
    flashOnsets.push(0, .3, .6)
    expect(draw(7, true).level).toBe(0)
    expect(draw(40).level).toBe(0)
    expect(draw(41, true).level).toBe(.8)
    expect(draw(42).level).toBe(.8)
    expect(flashOnsets).toEqual([4.1])
  })
})

test('O6 a separate feedback reset fires once and leaves Bloom free to reverse', () => {
  const reset: ShaderDef = { ...bloomLevel, id: 'own/td-feedback', flash: [],
    inputs: [{ name: 'reset', type: 'bool', default: false }],
    bind: { reset: { ...b('drop'), release: 1.5 } } }
  withLevels(reset, draw => {
    expect(draw(0, true).reset).toBe(true)
    expect(draw(1, true).reset).toBe(false)
    expect(draw(2, true).reset).toBe(false)
    expect(flashOnsets).toEqual([0, .2])
    expect(R.u.at(-1)?.level).toBe(.8)
  }, bloomLevel)
})

test('O6 a hidden manual grid clears its open pattern and cannot spend a second onset', () => {
  withLevels(parseIsf(laserGrid, 'own/laser-grid'), (draw, scene) => {
    expect(draw(0, true).vjOpen).toBe(.8)
    scene.mute(0, true)
    draw(1, true)
    scene.mute(0, false)
    expect(draw(2).vjOpen).toBe(0)
    expect(flashOnsets).toEqual([0])
  })
})

test('O6 stepped controls and inverse ranges hold and return toward mapped zero, reset fires once', () => {
  const shader: ShaderDef = { ...bloomLevel, id: 'own/td-feedback', flash: [],
    inputs: [
      { name: 'map', type: 'long', default: 0 }, { name: 'inverse', type: 'bool', default: false },
      { name: 'pulse_pillars', type: 'float', default: 1 }, { name: 'reset', type: 'bool', default: false },
    ],
    bind: { map: { ...b('drop'), max: 2 }, inverse: b('drop'),
      pulse_pillars: { ...b('drop'), min: 1, max: 0, attack: .04, release: .5 },
      reset: { ...b('drop'), release: 1.5 } } }
  withLevels(shader, draw => {
    expect(draw(0)).toMatchObject({ map: 0, inverse: false, pulse_pillars: 1, reset: false })
    expect(draw(1, true)).toMatchObject({ map: 2, inverse: true, reset: true })
    expect(draw(2)).toMatchObject({ map: 2, inverse: true, reset: false })
    const steady = draw(40, false, 1)
    expect(steady.pulse_pillars).toBeLessThan(.3)
    const held = Number(steady.pulse_pillars)
    const released = draw(41, true, 1)
    expect(released).toMatchObject({ map: 0, inverse: false, reset: false })
    expect(released.pulse_pillars).toBeCloseTo(1 - (1 - held) * Math.exp(-.2))
    for (let i = 42; i < 100; i++) draw(i, false, 1)
    expect(draw(100).pulse_pillars).toBeCloseTo(1)
  })
})

test('O6 raw SYN intensity toggles only the drop contribution, respecting donor mix', () => {
  const shader = parseSyn('/*{"TITLE":"Test","CREDIT":"test"}*/\nvec4 renderMain(){ return vec4(syn_Intensity); }', 'syn/quicksand')
  withLevels(shader, draw => {
    expect(draw(0).syn_Intensity).toBe(.3)
    expect(draw(1, false, 1).syn_Intensity).toBe(1)
    expect(draw(2, true).syn_Intensity).toBe(.3)
    expect(draw(3, true, 1, .5).syn_Intensity).toBeCloseTo(.5)
    expect(draw(40, false, 1, .5).syn_Intensity).toBeCloseTo(.5)
    expect(draw(41, true, 1, .5).syn_Intensity).toBeCloseTo(.25)
  })
})

test('O6 manual grid and isobars keep the geometry open, never the hot burst', () => {
  withLevels(parseIsf(laserGrid, 'own/laser-grid'), draw => {
    expect(draw(0, true).burst).toBe(.8)
    for (let i = 1; i <= 30; i++) draw(i)
    expect(draw(31).burst).toBeLessThan(.001)
    expect(draw(32).vjOpen).toBe(.8)
    expect(flashOnsets).toEqual([0])
  })
  withLevels(isobars, draw => {
    expect(draw(0, true).uK).toBe(6)
    for (let i = 1; i <= 30; i++) draw(i)
    expect(draw(31).uK).toBe(6)
    expect(draw(32).uBurst).toBeLessThan(.001)
    expect(flashOnsets).toEqual([0])
  })
})

test('O6 disposing a preview preserves pending D, replacing the active instance drops it', () => {
  withLevels(bloomLevel, (draw, scene) => {
    draw(0)
    manualDrop.press(scene.doc.id, 10)
    tile(scene.doc, 8, 8).dispose()
    expect(manualDrop.pending).toBe(true)
    scene.dispose()
    expect(manualDrop.pending).toBe(false)
  })
})

test('O6 lasers ignore D through both automatic bars and hold only the manual climax', () => {
  let state!: () => LaserState
  const def: NativeDef = { ...lasers, create(...args) {
    const native = lasers.create(...args)
    state = (native as unknown as { laserState(): LaserState }).laserState
    return native
  } }
  withLevels(def, (draw, scene) => {
    draw(0, false, 1)
    for (let i = 1; i <= 40; i++) draw(i, i === 25)
    expect(state()).toMatchObject({ mode: 'loud', onsets: 1 })
    draw(41, true)
    for (let i = 42; i <= 90; i++) draw(i)
    expect(state()).toMatchObject({ mode: 'drop', onsets: 2 })
    expect(scene.read({ layer: 0, node: 'gen' }, 'burst')).toBeLessThan(.001)
    expect(flashOnsets).toEqual([4.1])
    draw(91, true)
    for (let i = 92; i <= 125; i++) draw(i)
    expect(state().mode).not.toBe('drop')
  })
})
