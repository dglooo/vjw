// plan_camera_overlay S1.1: the switch and its flash bound (I-OV1, _response_c §R1; §R2, _response_e) and the one mask
// handle on the real users.count(). Fake clock, 60 steps/s. Matrix T-OV1–T-OV5a, T-OV8; coverage edits E4–E6, M1, M2.
// S1.4: the plate's uniforms (T-OV6, plan-local P-UV1) and the slot's draw call (P-DRAW1).
// S1.5: the wiring on a fresh import (T-PER1, T-FAIL1, plan-local P-SLOT1; coverage M1's draw count).
// S1.6b: design rev 3 (_response2), k as one mix weight uK (T-OV9).
// S2.3: a KeyC pad train through the midi path (T-OV7b, D9).
import { afterEach, expect, test, vi } from 'vitest'
import { splitToy } from '../fx/toy'
import { admitOnset, held } from '../gl/post'
import { createMidi } from '../midi'
import { cam, paired } from './camera'
import { defaults, project, transform } from './frameSettings'
import { lightFrame } from '../lightGate'
import { drawPlate, hold, LOOKS, plateUniforms, stepSwitch, type Switch, type SwitchIn } from './overlay'
import * as users from './users'

const gl = vi.hoisted(() => ({
  deleteTexture: vi.fn(), isContextLost: vi.fn(() => false), getError: vi.fn(() => 0), NO_ERROR: 0,
  create: vi.fn(() => ({})),
}))
vi.mock('twgl.js', async original => ({ ...await original<typeof import('twgl.js')>(), createTexture: gl.create }))
const engine = vi.hoisted(() => ({ stage: { width: 1280, height: 720 }, frame: 0, copy: vi.fn(), draw: vi.fn(), setStageOverlay: vi.fn(), info: { program: 'plate' } as object | null, fs: '' }))
// the engine takes the page's canvas + WebGL at import; program() records the FS it gets (T-OV9)
vi.mock('../gl/engine', () => ({ gl, stage: engine.stage, VS: '', program: (_vs: string, fs: string) => ((engine.fs = fs), engine.info), draw: engine.draw, copy: engine.copy, setStageOverlay: engine.setStageOverlay, engineFrame: () => engine.frame }))

const ON: SwitchIn = { on: true, pick: 'window', editing: false, picture: true }
const clear = (shown = 'window'): Switch => ({ k: 0, shown, held: false, started: -Infinity, dir: 0 })
const full = (shown: string): Switch => ({ k: 1, shown, held: false, started: -Infinity, dir: 0 })

type Sample = { t: number; s: Switch; users: number }
/** The switch at 60 steps/s for t = 0 … end s from `s`, `at(t)` its inputs; every step also drives hold(). */
function run(at: (t: number) => SwitchIn, end: number, s: Switch): Sample[] {
  const out: Sample[] = []
  for (let n = 0; n <= end * 60; n++) {
    const t = n / 60
    s = stepSwitch(s, at(t), t)
    hold(s.held)
    out.push({ t, s, users: users.count() })
  }
  return out
}
const first = (out: Sample[], t: number) => out.find((o) => o.t >= t - 1e-9)!
const firstT = (out: Sample[], p: (o: Sample) => boolean) => out.find(p)?.t ?? Infinity

/** 16 presses at t = 0, 0.125, …, 1.875 s: true after an odd number of them. */
const pressed = (t: number) => (Math.min(16, Math.floor(t / 0.125) + 1) % 2) === 1

type Run = { t: number; from: number; to: number } // t: the last sample before k moves = the ramp's start
/** The runs of k (maximal monotonic stretches) in the samples. */
function runs(out: Sample[]): Run[] {
  const r: Run[] = []
  let dir = 0
  for (let i = 1; i < out.length; i++) {
    const d = Math.sign(out[i].s.k - out[i - 1].s.k)
    if (!d) continue
    if (d !== dir) r.push({ t: out[i - 1].t, from: out[i - 1].s.k, to: out[i].s.k })
    else r[r.length - 1].to = out[i].s.k
    dir = d
  }
  return r
}

/** _response_d's four T-OV1 assertions. */
function expectBound(out: Sample[], end: number) {
  const all = runs(out)
  expect(all.length).toBeGreaterThan(2) // the input does move the switch
  for (const w of out) {
    const inside = runs(out.filter((o) => o.t >= w.t && o.t <= w.t + 1 + 1e-9))
    expect(inside.filter((r) => Math.abs(r.to - r.from) >= 0.1).length).toBeLessThanOrEqual(3) // 1. per closed 1 s
  }
  for (let i = 1; i < all.length; i++) expect(all[i].t - all[i - 1].t).toBeGreaterThanOrEqual(0.5) // 2. E4: not GAP, so GAP .3 fails
  for (const r of all) expect([r.from, r.to]).toEqual(r.from === 1 ? [1, 0] : [0, 1]) // 3. whole ramps only
  expect(out.at(-1)!.s.k).toBe(end) // 4. k ends at the last press's value
}

afterEach(() => {
  hold(false)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('D4: the rows, DJ first (the fallback); only card and cutout need the mask', () => {
  expect(Object.keys(LOOKS)).toEqual(['DJ', 'corner', 'card', 'window', 'half', 'cutout'])
  expect(Object.keys(LOOKS).filter((n) => LOOKS[n].person === 'cut')).toEqual(['card', 'cutout'])
})

test('T-OV1: 16 presses 0.125 s apart: ≤ 3 runs per closed 1 s, starts ≥ 0.5 s apart, whole ramps, k ends at 0', () => {
  expectBound(run((t) => ({ ...ON, on: pressed(t) }), 3, clear()), 0)
})

test.each([
  ['editing', (p: boolean): SwitchIn => ({ ...ON, editing: p })],
  ['picture', (p: boolean): SwitchIn => ({ ...ON, picture: !p })],
  ['pick', (p: boolean): SwitchIn => ({ ...ON, pick: p ? 'card' : 'window' })],
])('T-OV2: %s flipped every 0.125 s keeps the T-OV1 bound', (_, input) => {
  expectBound(run((t) => input(pressed(t)), 3, full('window')), 1)
})

test('T-OV3: the picture gone at k = 1 ramps k to 0 (≤ 0.7 s) and keeps it; back, k returns to 1; a person-off look stays', () => {
  const out = run((t) => ({ ...ON, picture: t < 0.2 || t >= 2 }), 3, clear())
  expect(first(out, 0.2).s.k).toBe(1) // the picture goes at k = 1
  const zero = firstT(out, (o) => o.t >= 0.2 && o.s.k === 0)
  expect(zero).toBeLessThanOrEqual(0.2 + 0.7 + 1e-9)
  expect(out.filter((o) => o.t >= zero && o.t < 2).every((o) => o.s.k === 0)).toBe(true)
  expect(firstT(out, (o) => o.t >= 2 && o.s.k === 1)).toBeLessThanOrEqual(2 + 0.7 + 1e-9)

  LOOKS.bare = { ...LOOKS.corner, person: 'off' }
  try {
    expect(run(() => ({ ...ON, pick: 'bare', picture: false }), 2, full('bare')).every((o) => o.s.k === 1)).toBe(true)
  } finally {
    delete LOOKS.bare
  }
})

test('T-OV3b: hiding the picture moves k by ramp steps only (|Δk| ≤ 0.084 per 1/60 s), never one jump to 0', () => {
  const ks = [1, ...run(() => ({ ...ON, picture: false }), 1, full('window')).map((o) => o.s.k)]
  expect(ks.at(-1)).toBe(0)
  for (let i = 1; i < ks.length; i++) expect(Math.abs(ks[i] - ks[i - 1])).toBeLessThanOrEqual(0.084)
})

test('T-OV4: one mask handle on the real users.count(): card, corner, card, cutout, off, then card on an editor screen', () => {
  const pick = (t: number) => (t < 1 ? 'card' : t < 2 ? 'corner' : t < 3 ? 'card' : t < 5 ? 'cutout' : 'card')
  const out = run((t) => ({ ...ON, pick: pick(t), on: t < 4 || t >= 5, editing: t >= 5 }), 6, clear())
  for (const o of out) expect(o.users).toBe(o.s.held ? 1 : 0) // never 2, never a linger (D7)
  expect(first(out, 0).users).toBe(1) // on with card: taken at once, k still 0
  expect(first(out, 1.1)).toMatchObject({ users: 1, s: { shown: 'card' } }) // the card still ramps out
  expect(first(out, 1.98)).toMatchObject({ users: 0, s: { shown: 'corner' } }) // corner alone needs no mask
  expect(first(out, 2)).toMatchObject({ users: 1, s: { shown: 'corner' } }) // C4 (a): taken during the ramp down
  expect(out.filter((o) => o.t >= 3 && o.t < 4).every((o) => o.users === 1)).toBe(true) // C4 (b): card → cutout
  expect(first(out, 4.1).s.k).toBeGreaterThan(0)
  expect(first(out, 4.1).users).toBe(1) // off: kept until k = 0
  expect(first(out, 4.5)).toMatchObject({ users: 0, s: { k: 0 } })
  expect(out.filter((o) => o.t >= 5).every((o) => o.users === 0)).toBe(true) // an editor screen: none
})

test('T-OV4b: scene users taken and released while held (teardown, prepare()): own handle 1 at every sample, count ≥ 1', () => {
  let s = full('card')
  let scene: (() => void) | null = null
  for (let n = 0; n <= 180; n++) {
    const t = n / 60
    if (n % 30 === 10) {
      scene?.() // prepare(): disposes the last scene's instance …
      expect(users.count()).toBeGreaterThanOrEqual(1)
      scene = users.use(true) // … and builds the next one, a camera scene
    }
    if (n % 30 === 25) {
      scene?.() // a cut to a scene without the camera: its teardown (twice: idempotent)
      scene?.()
      scene = null
    }
    s = stepSwitch(s, { ...ON, pick: 'card' }, t)
    hold(s.held)
    expect(s.held).toBe(true)
    expect(users.count() - (scene ? 1 : 0)).toBe(1)
    expect(users.count()).toBeGreaterThanOrEqual(1)
  }
  scene?.()
})

test('T-OV5a: an editor screen ramps the overlay out (k = 0 ≤ 0.7 s), held false; leaving it brings k = 1 ≤ 1.2 s', () => {
  const out = run((t) => ({ ...ON, pick: 'card', editing: t >= 0.1 && t < 1.5 }), 3, clear())
  const zero = firstT(out, (o) => o.t >= 0.1 && o.s.k === 0)
  expect(zero).toBeLessThanOrEqual(0.1 + 0.7 + 1e-9)
  expect(out.filter((o) => o.t >= zero && o.t < 1.5).every((o) => o.s.k === 0 && !o.s.held && o.users === 0)).toBe(true)
  expect(firstT(out, (o) => o.t >= 1.5 && o.s.k === 1)).toBeLessThanOrEqual(1.5 + 1.2 + 1e-9)
})

test('T-OV8: a pick while k = 1 (card → corner) keeps card until k = 0, then ramps corner in', () => {
  const out = run(() => ({ ...ON, pick: 'corner' }), 1.5, full('card'))
  const changes = out.filter((o, i) => o.s.shown !== (i ? out[i - 1].s.shown : 'card'))
  expect(changes.map((o) => [o.s.shown, o.s.k])).toEqual([['corner', 0]]) // one look change, at k = 0
  expect(out.at(-1)!.s).toMatchObject({ k: 1, shown: 'corner' })
})

test('T-OV7b: a KeyC pad hit 8 times/s for 5 s through the midi path: every closed 1 s holds ≤ 2 ramp starts', () => {
  let on = false
  const midi = createMidi(
    { load: () => [{ ctl: { kind: 'note', ch: 1, num: 36 }, target: { kind: 'key', code: 'KeyC' } }], save: () => {} },
    { scene: () => 's', layers: () => [], param: () => {}, key: (code) => void (code === 'KeyC' && (on = !on)) }, // app.ts: C flips the switch
  )
  let hits = 0
  const out = run((t) => {
    for (; hits < 40 && hits / 8 <= t; hits++) midi.message([0x90, 36, 100]) // the hits due by this step, note-on
    return { ...ON, on }
  }, 5, clear())
  const starts = [...new Set(out.map((o) => o.s.started))].filter(Number.isFinite) // `started` moves at a ramp start only
  expect(starts.length).toBeGreaterThan(2) // the pad does move the switch
  for (const s of starts) expect(starts.filter((x) => x >= s && x <= s + 1 + 1e-9).length).toBeLessThanOrEqual(2)
})

const STAGE = { w: 1280, h: 720 }
const CAM = { w: 1280, h: 720, mirror: false }

test('T-OV6: every plate uniform is finite: each row × k 0, .5, 1 × camera on, mirrored, off; a zero-size frame and stage', () => {
  const nums = (u: Record<string, unknown>) => Object.values(u).flatMap((v) => (typeof v === 'number' ? [v] : Array.from(v as ArrayLike<number>)))
  const zero = { ...LOOKS.card, frame: { ...LOOKS.card.frame, size: 0 } }
  const bad: string[] = []
  for (const [name, look] of [...Object.entries(LOOKS), ['zero-size', zero] as const])
    for (const k of [0, 0.5, 1])
      for (const camera of [CAM, { ...CAM, mirror: true }, { w: 0, h: 0, mirror: false }])
        for (const stage of [STAGE, { w: 0, h: 0 }])
          if (!nums(plateUniforms(look, k, stage, camera)).every(Number.isFinite)) bad.push(`${name} k ${k} cam ${camera.w}${camera.mirror ? 'm' : ''} stage ${stage.w}`)
  expect(bad).toEqual([])
})

test('P-UV1: k 0 is uK 0 over the look at full strength (rev 3); the picture fits the box on the stage (cutout, half), mirrored by the flag; the scene placed by its row; the picture share 1 (N1: hiding goes through uK)', () => {
  const at = (xf: number[], x: number, y: number) => [x * xf[0] + xf[2], y * xf[1] + xf[3]]
  const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 3))
  expect(plateUniforms(LOOKS.window, 0, STAGE, CAM)).toMatchObject({ uK: 0, uBack: [0, 0, 0, 1], uColor: [1, 1, 1, 1], uPic: 1 }) // the FS shows T alone
  const cutout = plateUniforms(LOOKS.cutout, 1, STAGE, CAM).uXf // its frame is past the stage: the picture fits the stage
  close(at(cutout, 0, 720), [0, 0]) // the stage's top left = the picture's (xf.ts: y down)
  close(at(cutout, 1280, 0), [1, 1])
  close(at(plateUniforms(LOOKS.cutout, 1, STAGE, { ...CAM, mirror: true }).uXf, 0, 720), [1, 0])
  close(at(plateUniforms(LOOKS.half, 1, STAGE, CAM).uXf, 320, 360), [0.5, 0.5]) // the left half's centre = the picture's
  const crop = { ...LOOKS.cutout, cam: { x: 0.25, y: 0.75, zoom: 2 } } // the crop's centre: left and up, of the shown picture
  close(at(plateUniforms(crop, 1, STAGE, CAM).uXf, 640, 360), [0.25, 0.25])
  close(at(plateUniforms(crop, 1, STAGE, CAM).uXf, 0, 720), [0, 0]) // zoom 2: half the picture each way
  close(at(plateUniforms(crop, 1, STAGE, { ...CAM, mirror: true }).uXf, 640, 360), [0.75, 0.25]) // the shown left = the camera's right
  close(at(plateUniforms(LOOKS.window, 1, STAGE, CAM).uView, 0.62, 0.6), [0.5, 0.5]) // the scene's centre at the row's x, y
  expect(plateUniforms(LOOKS.card, 0.5, STAGE, CAM)).toMatchObject({ uK: 0.5, uPic: 1, uCut: 1, uBack: [0.1, 0.04, 0.22, 1] })
  expect(plateUniforms(LOOKS.cutout, 1, STAGE, CAM).uColor[3]).toBe(0) // width 0: no line, no glow
})

test('T-OV9 (rev 3): k reaches the plate as uK only, each row × k 0, .1 … 1, the rest at k = 1; the FS reads uK once, as the last mix weight', () => {
  for (const [name, look] of Object.entries(LOOKS)) {
    const { uK: one, ...full } = plateUniforms(look, 1, STAGE, CAM)
    expect(one).toBe(1)
    for (let i = 0; i <= 10; i++) {
      const { uK, ...u } = plateUniforms(look, i / 10, STAGE, CAM)
      expect(uK).toBe(i / 10)
      expect(u, `${name} at k ${i / 10}`).toEqual(full) // kills a · k in uBack, uPic = k, a slewed uView
    }
  }
  expect(engine.fs.match(/\buK\b/g)).toEqual(['uK', 'uK']) // the declaration and the weight: no layer reads k
  expect(engine.fs).toContain('uniform float uK;')
  expect(engine.fs.slice(engine.fs.lastIndexOf('outColor'))).toMatch(/^outColor = vec4\(mix\(.+, uK\), 1\.0\);/) // the last statement: T to L by k
})

test('P-DRAW1: the slot draws the plate program with the uniforms, cam.tex, cam.mask, cam.ref and the scene; the mirror is cam.xf[0] < 0', () => {
  Object.assign(cam, { tex: 'tex', mask: 'mask', ref: 'ref', w: 1280, h: 720 })
  Object.assign(paired, { tex: 'tex', w: 1280, h: 720 })
  cam.xf[0] = -1 // a mirrored webcam (camera.ts uploadTex)
  drawPlate(LOOKS.card, 1, [1280, 720], 'scene' as never)
  const u = plateUniforms(LOOKS.card, 1, STAGE, { ...CAM, mirror: true })
  expect(engine.draw).toHaveBeenCalledWith(engine.info, { ...u, uScene: 'scene', uStill: 'scene', uCam: 'tex', uMask: 'mask', uRef: 'ref' })
})

/** S1.5: the overlay module as after a page reload: imported again (with its store, camera and mask counter) on a
 *  localStorage stub over `kv`. `linked` false: program() answers null at import (C7). */
async function reload(kv: Map<string, string>, linked = true) {
  vi.resetModules()
  Object.assign(engine.stage, { width: 1280, height: 720 })
  engine.frame = 0
  vi.stubGlobal('localStorage', { getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => void kv.set(k, v) })
  engine.info = linked ? { program: 'plate' } : null
  engine.setStageOverlay.mockClear()
  const [overlay, { store }, { cam }, users] = await Promise.all([import('./overlay'), import('../store'), import('./camera'), import('./users')])
  Object.assign(cam, { live: true, video: true, w: 1280, h: 720 }) // the camera picture is there
  const camera = await import('./camera')
  const sample = { ...camera.clipStatus(), maskReady: true, subjectReady: true, videoReady: true }
  vi.spyOn(camera, 'clipStatus').mockImplementation(() => ({
    ...sample, videoReady: cam.video && sample.videoReady, maskReady: cam.video && sample.maskReady,
    subjectReady: cam.video && sample.maskReady && sample.subjectReady,
  }))
  return { ...overlay, store, cam, users, sample, paired: camera.paired }
}

test.each(['DJ', 'corner', 'card', 'window', 'half', 'cutout', 'custom'])('V1: %s cycles fitted corners, shape and centre without saving or enabling a camera', async look => {
  const saved = { ...defaults, width: .93, height: .79, feather: .12, panX: .4, panY: -.5, zoom: 2,
    background: 'color', swatch: '#CAFE00', edge: -.3, softness: .11 }
  const kv = new Map([['vjw.camLook', look], ['vjw.camFrame.v1', JSON.stringify(saved)]])
  const o = await reload(kv)
  const before = new Map(kv)
  const presets = structuredClone(o.LOOKS)
  o.cam.live = false
  const initial = o.frameStatus().effective
  const start = look === 'corner' || look === 'card' ? 3 : 0
  if (start) {
    Object.assign(engine.stage, { width: 720, height: 1280 })
    o.cycleCamShape()
    const f = o.frameStatus().effective
    const w = project(f, 720 / 1280, 1).width
    expect(f.x + w / 2).toBeLessThanOrEqual(.970001)
    expect(f.y - f.height / 2).toBeGreaterThanOrEqual(.029999)
    o.setCamLook(look)
  }
  const positions = [[0, 0], [-1, 1], [1, 1], [1, -1], [-1, -1]]
  for (let n = 1; n <= 5; n++) {
    o.cycleCamPosition()
    const [i, j] = positions[(start + n) % 5]
    for (let turn = 0; turn < 4; turn++) {
      const previous = o.frameStatus().effective.shape
      o.cycleCamShape()
      expect(o.frameStatus().effective.shape).toBe(({ rect: 'rounded', rounded: 'circle', circle: 'hex', hex: 'rect' })[previous])
      for (const [width, height] of [[1280, 720], [720, 1280]]) {
        Object.assign(engine.stage, { width, height })
        const f = o.frameStatus().effective
        const w = project(f, width / height, 1).width
        if (i) {
          expect(Math.max(f.height, w), f.shape).toBeLessThanOrEqual(.450001)
          expect((f.x - .5) * i + w / 2).toBeCloseTo(.47)
          expect((f.y - .5) * j + f.height / 2).toBeCloseTo(.47)
        } else {
          const y = look === 'DJ' || look === 'cutout' ? 1 / 3 : .5
          expect([f.x, f.y, f.height]).toEqual([.5, y, initial.height])
          if (look === 'custom') expect(f.width).toBe(saved.width)
        }
        if (look === 'custom') expect(f).toMatchObject({ panX: .4, panY: -.5, zoom: 2, background: 'color',
          edge: -.3, softness: .11, swatch: '#CAFE00', feather: .12 })
      }
    }
    expect(o.frameStatus().effective.shape).toBe(initial.shape)
  }
  o.cycleCamTreatment()
  o.cycleCamTreatment()
  o.camOverlayFrame(1)
  expect(o.frameStatus()).toMatchObject({ override: true, on: false, needsMask: true, treatment: 'solar', k: 0 })
  expect([o.users.count(), o.cam.live]).toEqual([0, false])
  o.setCamLook(look)
  expect(o.frameStatus()).toMatchObject({ override: false, requested: saved, treatment: 'normal' })
  expect(o.LOOKS).toEqual(presets)
  expect(kv).toEqual(before)
})

test('CC3: K2 cycles from a direct selection without touching the saved frame, placement, aperture, rim or interior', async () => {
  const kv = new Map([['vjw.camLook', 'card']])
  const o = await reload(kv)
  const before = new Map(kv)
  const order = ['normal', 'mono', 'solar', 'fire', 'chrome', 'thermal', 'negative', 'neon', 'halftone', 'duotone']
  expect(Object.keys(o.camTreatments)).toEqual(order)
  o.setStageFrame(9)
  o.setCamBackground(6)
  o.toggleStageRim()
  o.cycleCamPosition()
  o.setCamTreatment('duotone')
  const { effective, revision } = o.frameStatus()
  o.setCamTreatment('duotone')
  o.setCamTreatment('constructor' as never)
  expect(o.frameStatus()).toMatchObject({ treatment: 'duotone', revision })
  for (const treatment of order) {
    o.cycleCamTreatment()
    expect(o.frameStatus()).toMatchObject({ treatment, effective, stageFrame: 9, stageRim: false,
      camBackground: 6, needsMask: true, on: false })
  }
  o.setCamBackground(0)
  for (const treatment of order) {
    o.cycleCamTreatment()
    expect(o.frameStatus()).toMatchObject({ treatment, needsMask: treatment === 'solar' || treatment === 'fire' })
  }
  o.setCamLook('card')
  expect(o.frameStatus()).toMatchObject({ treatment: 'normal', override: false })
  expect(kv).toEqual(before)
})

test('V1: a live treatment changes on the first open frame at full opacity, paying once', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  const gate = { last: -Infinity }
  const onsets: number[] = []
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, () => admitOnset(onsets, t))
  tick(0)
  tick(.25)
  o.cycleCamTreatment()
  tick(.49)
  expect(o.frameStatus()).toMatchObject({ k: 1, appliedRevision: 0, treatment: 'mono', appliedTreatment: 'normal' })
  expect([gate.last, ...onsets]).toEqual([0])
  tick(.5)
  expect(o.frameStatus()).toMatchObject({ k: 1, appliedRevision: 1, appliedTreatment: 'mono' })
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw.mock.lastCall![1]).toMatchObject({ uK: 1, uTone: [1, 0], uCut: 0 })
  tick(1)
  expect([gate.last, ...onsets]).toEqual([.5, .5])
})

test('V2: a K2 sweep across body effects to chrome before the first picture check never blanks a settled full view', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  const gate = { last: -Infinity }
  const onsets: number[] = []
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, () => admitOnset(onsets, t))
  o.sample.maskReady = false
  tick(0)
  tick(.25)
  for (let i = 0; i < 4; i++) o.cycleCamTreatment()
  o.checkPicture(.3, gate) // camera tick runs before the overlay
  tick(.3)
  expect(o.frameStatus()).toMatchObject({ k: 1, treatment: 'chrome', appliedTreatment: 'normal', appliedRevision: 0 })
  expect([gate.last, o.users.count(), ...onsets]).toEqual([0, 0])
  tick(.5)
  expect(o.frameStatus()).toMatchObject({ k: 1, appliedTreatment: 'chrome', appliedRevision: 4 })
  expect([gate.last, o.users.count(), ...onsets]).toEqual([.5, 0, .5])
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw.mock.lastCall![1]).toMatchObject({ uK: 1, uTone: [4, 0], uCut: 0 })
})

test.each(['cut', 'mixed', 'K4', 'direct', 'generation', 'scene', 'rising'])('V2: K2 cannot cancel a privacy veto for %s', async reason => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  const gate = { last: -Infinity }
  o.camOverlayFrame(0, gate)
  o.camOverlayFrame(reason === 'rising' ? .1 : .25, gate)
  for (let i = 0; i < 3; i++) o.cycleCamTreatment()
  if (reason === 'direct') o.setCamTreatment('chrome')
  else if (reason !== 'cut') o.cycleCamTreatment()
  if (reason === 'mixed') o.cycleStageFrame()
  if (reason === 'K4') o.cycleCamBackground()
  if (reason === 'generation') took(o)
  if (reason === 'scene') o.users.stageLayer({ nodes: [portrait] })
  o.checkPicture(.3, gate)
  expect(o.camOverlayDrawn()).toBe(false)
  expect(o.camOverlaySwitch()).toMatchObject({ k: 0, dir: 0 })
})

test('V2: a reserved take slot keeps the old cutout lit, then the latest live controls commit together', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'cutout']]))
  Object.assign(o.paired, { tex: 'matched', w: 640, h: 360 })
  const gate = { last: -Infinity }
  const onsets = [0]
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, () => admitOnset(onsets, t))
  tick(0)
  tick(.25)
  o.cycleStageFrame()
  held.n = 2
  try {
    tick(.5)
    o.cycleCamTreatment()
    o.cycleCamBackground()
    o.cycleCamPosition()
    tick(.75)
    expect(o.frameStatus()).toMatchObject({ k: 1, revision: 4, appliedRevision: 0, appliedTreatment: 'normal' })
    expect([gate.last, ...onsets]).toEqual([0, 0])
  } finally {
    held.n = 0
  }
  tick(.8)
  expect(o.frameStatus()).toMatchObject({ k: 1, appliedRevision: 4, appliedTreatment: 'mono' })
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw.mock.lastCall![1]).toMatchObject({ uCam: 'matched', uWindow: [1, 4, 1], uK: 1, uCut: 1 })
  expect([gate.last, ...onsets]).toEqual([.8, 0, .8])
})

test('V5: switching to a cutout vetoes raw immediately and never spends an onset on a missing pair', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, admit)
  o.setStageFrame(4)
  tick(0)
  tick(.25)
  o.sample.maskReady = false
  o.cycleCamBackground()
  tick(.5)
  expect([o.camOverlayDrawn(), gate.last, o.users.count()]).toEqual([true, 0, 1])
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  const u = engine.draw.mock.lastCall![1]
  expect(u).toMatchObject({ uK: 1, uWindow: [4, 0, 1], uPic: 0, uCam: 'scene', uMask: 'scene', uRef: 'scene' })
  expect(u.uXf.every(Number.isFinite)).toBe(true)
  o.cycleStageFrame()
  o.cycleCamTreatment()
  o.setCamBackground(5)
  tick(1)
  expect(o.camOverlaySwitch()).toMatchObject({ k: 1, dir: 0 })
  expect(admit).not.toHaveBeenCalled()
  o.sample.maskReady = true
  tick(1.1)
  expect(o.frameStatus()).toMatchObject({ k: 1, needsMask: true, appliedRevision: 5 })
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw.mock.lastCall![1]).toMatchObject({ uK: 1, uWindow: [5, 5, 1], uPic: 1, uCut: 1, uTone: [1, 0] })
  expect(admit).toHaveBeenCalledOnce()
})

test.each(['generation', 'visibility', 'epoch'] as const)('V2: a pending live revision cannot outlive the cutout’s %s', async key => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'cutout']]))
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  o.camOverlayFrame(0, gate)
  o.camOverlayFrame(.25, gate)
  o.cycleStageFrame()
  o.sample[key]++
  o.camOverlayFrame(.5, gate, false, admit)
  expect([o.camOverlayDrawn(), gate.last]).toEqual([false, .5])
  expect(admit).not.toHaveBeenCalled()
})

test('V2: a cutout holds only while safe when the requested whole picture is stale', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, admit)
  o.setCamTreatment('fire')
  tick(0)
  tick(.25)
  o.sample.videoReady = false
  o.cycleCamTreatment()
  tick(.5)
  tick(.75)
  expect(o.frameStatus()).toMatchObject({ k: 1, appliedTreatment: 'fire', treatment: 'chrome' })
  expect([gate.last, o.users.count()]).toEqual([0, 1])
  expect(admit).not.toHaveBeenCalled()
  o.sample.videoReady = true
  tick(1)
  expect(o.frameStatus()).toMatchObject({ k: 1, appliedTreatment: 'chrome' })
  expect([gate.last, o.users.count()]).toEqual([1, 0])
  o.cycleCamTreatment()
  o.cam.video = false
  tick(1.5)
  expect([o.camOverlayDrawn(), gate.last]).toEqual([false, 1.5])
  expect(admit).toHaveBeenCalledOnce()
})

test.each(['edit', 'recall', 'hide'])('V2: a cycle mixed with %s only ramps out for an actual hide', async action => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'corner']]))
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  o.camOverlayFrame(0, gate)
  o.camOverlayFrame(.25, gate)
  o.cycleStageFrame()
  if (action === 'edit') o.setCamLook('corner') // reset overrides without changing the saved look or frame
  if (action === 'recall') {
    o.saveLook(lookFx)
    o.recallLook()
  }
  o.cycleCamTreatment()
  o.camOverlayFrame(.5, gate, action === 'hide', admit)
  const hide = action === 'hide'
  expect(o.camOverlaySwitch()).toMatchObject({ k: 1, dir: hide ? -1 : 0 })
  expect(o.frameStatus().appliedTreatment).toBe(hide ? 'normal' : 'mono')
  expect(admit).toHaveBeenCalledTimes(hide ? 0 : 1)
})

test('V5: all ready controls, including direct edits and a recall, replace only the admitted frame at k=1', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'card']]))
  Object.assign(o.paired, { tex: 'paired', w: 640, h: 360 })
  const gate = { last: -Infinity }, onsets: number[] = []
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, () => admitOnset(onsets, t))
  tick(0)
  tick(.25)
  o.saveLook(lookFx)
  let t = 0
  for (const edit of [
    () => o.setCamLook('custom'), () => o.setFrame({ x: .3, zoom: 2, background: 'color' }),
    o.cycleCamShape, o.cycleCamPosition, () => o.setStageFrame(8), o.toggleStageRim,
    () => o.setCamBackground(7), () => o.setCamTreatment('fire'), o.cycleStageFrame,
    o.cycleCamTreatment, o.cycleCamBackground, o.toggleStageFrame, o.recallLook,
    o.toggleCamCutout, o.toggleCamCutout,
  ]) {
    const before = o.frameStatus().appliedRevision
    edit()
    tick(t + .49)
    expect(o.frameStatus()).toMatchObject({ appliedRevision: before, k: 1 })
    tick(t += .5)
    expect(o.camOverlaySwitch()).toMatchObject({ k: 1, dir: 0, started: t })
    expect(o.frameStatus()).toMatchObject({ appliedRevision: before + 1, shown: o.frameStatus().look })
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    expect(engine.draw.mock.lastCall![1]).toMatchObject({ uK: 1, uPic: 1, uCut: Number(o.frameStatus().needsMask) })
    expect([gate.last, onsets.at(-1)]).toEqual([t, t])
  }
  expect(engine.setStageOverlay).toHaveBeenCalledOnce()
})

test('V5: K1/K2/K4 turns through uncommitted cutouts keep a safe full picture during an inspector edit', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, admit)
  Object.assign(o.cam, { tex: 'room' })
  o.sample.maskReady = false
  tick(0)
  tick(.25)
  o.setCamLook('window')
  o.cycleStageFrame()
  for (let i = 0; i < 4; i++) o.cycleCamTreatment()
  for (let i = 0; i < 6; i++) o.cycleCamBackground()
  for (const t of [.3, .48, .5]) {
    o.checkPicture(t, gate)
    tick(t)
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    expect(engine.draw.mock.lastCall![1]).toMatchObject({ uCam: 'room', uK: 1, uPic: 1, uTone: [t < .5 ? 0 : 4, 0] })
  }
  expect(o.frameStatus()).toMatchObject({ shown: 'window', appliedRevision: o.frameStatus().revision })
  expect(admit).toHaveBeenCalledOnce()
})

test.each(['native', 'off', 'lost', 'visibility', 'cold', 'epoch', 'editor', 'hide', 'stalled'])(
  'V5: a waiting aperture immediately yields to %s, even at draw time', async reason => {
    const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'card']]))
    const gate = { last: -Infinity }
    const admit = vi.fn(() => true)
    const tick = (t: number, hide = false) => o.camOverlayFrame(t, gate, hide, admit)
    tick(0)
    tick(.25)
    took(o)
    tick(.5)
    expect(o.camOverlayDrawn()).toBe(true)
    const pass = engine.setStageOverlay.mock.lastCall![0]
    if (reason === 'native') o.users.stageLayer({ nodes: [portrait] })
    if (reason === 'off') o.cam.video = false
    if (reason === 'lost') o.cam.live = false
    if (reason === 'visibility') o.sample.visibility++
    if (reason === 'cold') o.sample.generation++
    if (reason === 'epoch') o.sample.epoch++
    if (reason === 'editor') o.store.patch({ editor: true })
    if (reason === 'hide') tick(.6, true)
    if (reason === 'stalled') o.sample.videoReady = false
    engine.draw.mockClear()
    pass([1280, 720], 'scene')
    expect(engine.draw).not.toHaveBeenCalled()
    expect(o.camOverlayDrawn()).toBe(false)
    expect(admit).not.toHaveBeenCalled()
  })

test.each(['camera', 'color'] as const)('V5: a bare Custom rectangle over %s keeps its crop through frame 1 and back', async background => {
  const o = await reload(new Map([['vjw.camLook', 'custom'], ['vjw.camOverlay', '1']]))
  Object.assign(o.paired, { tex: 'pair', w: 640, h: 360 })
  o.setFrame({ background, swatch: '#ACADAC', zoom: 2, panX: .3, panY: -.4 })
  const draw = livePlate(o)
  const { uFrame, uXf } = draw(.25)
  o.toggleStageFrame()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 1, stageRim: true, needsMask: background !== 'camera' })
  expect(draw(.5)).toMatchObject({ uFrame, uXf })
  o.toggleStageFrame()
  expect(draw(1)).toMatchObject({ uFrame, uXf })
})

test('CC3: fire never shows raw on mask loss and changes through dark without a flash gate', async () => {
  const o = await reload(new Map([['vjw.camLook', 'window'], ['vjw.camOverlay', '1']]))
  Object.assign(o.cam, { tex: 'raw', video: false })
  Object.assign(o.paired, { tex: 'matched', w: 640, h: 360 })
  const gate = { last: -Infinity }
  const tick = (t: number) => o.camOverlayFrame(t, gate)
  const pass = () => {
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    return engine.draw.mock.lastCall![1]
  }
  o.setStageFrame(0)
  o.setCamTreatment('fire')
  tick(0)
  expect([o.camOverlayDrawn(), o.users.count()]).toEqual([false, 0])
  o.cam.video = true
  tick(.1)
  tick(.4)
  expect(pass()).toMatchObject({ uCam: 'matched', uTone: [3, .4], uCut: 1 })
  o.sample.maskReady = false
  tick(.5)
  tick(1)
  expect(o.camOverlayStatus(false)).toMatchObject({ visible: false, ready: false })
  o.sample.maskReady = true
  tick(1.1)
  tick(1.4)
  expect(pass().uCam).toBe('matched')
  o.cycleCamTreatment()
  tick(1.5)
  expect(pass()).toMatchObject({ uCam: 'matched', uTone: [3, 1.5] })
  tick(1.6)
  tick(1.9)
  expect([o.camOverlayDrawn(), o.users.count()]).toEqual([false, 0])
  tick(2.2)
  tick(2.5)
  expect(pass()).toMatchObject({ uCam: 'raw', uTone: [4, 0], uCut: 0 })
})

test.each(['window', 'custom'])('V2: %s holds the last lit treatment, vetoes raw, drops and recovers with a matched pair only', async look => {
  const o = await reload(new Map([['vjw.camLook', look], ['vjw.camOverlay', '1']]))
  o.setFrame({ background: 'camera' })
  Object.assign(o.cam, { tex: 'raw' })
  Object.assign(o.paired, { tex: 'matched', w: 640, h: 480 })
  const gate = { last: -Infinity }
  const tick = (t: number) => o.camOverlayFrame(t, gate)
  const pass = () => {
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    return engine.draw.mock.lastCall![1]
  }
  tick(0)
  tick(.25)
  o.cycleCamTreatment()
  tick(.49)
  expect(pass()).toMatchObject({ uCam: 'raw', uTone: [0, 0], uCut: 0 })
  tick(.5)
  tick(.75)
  tick(1)
  tick(1.25)
  expect(pass()).toMatchObject({ uCam: 'raw', uTone: [1, 0] })
  o.sample.maskReady = false
  o.cycleCamTreatment()
  o.setCamTreatment('normal') // veto stays latched even when the operator immediately requests raw again
  o.cycleCamPosition()
  o.cycleCamShape()
  o.checkPicture(1.3, gate)
  expect([o.camOverlayDrawn(), gate.last]).toEqual([false, 1.3])
  o.cycleCamTreatment()
  o.cycleCamTreatment()
  tick(2)
  expect(o.camOverlayStatus(false)).toMatchObject({ visible: false, ready: false })
  expect(o.users.count()).toBe(1)
  o.sample.maskReady = true
  tick(2.25)
  tick(2.5)
  expect(pass()).toMatchObject({ uCam: 'matched', uTone: [2, 2.5], uCut: 1, uK: 1 })
  expect(pass().uBack[3]).toBe(0)
  took(o)
  o.checkPicture(2.6, gate)
  expect([o.camOverlayDrawn(), gate.last]).toEqual([false, 2.6])
  tick(3.2)
  expect(o.camOverlayDrawn()).toBe(false)
  o.sample.maskReady = true
  tick(3.3)
  tick(3.6)
  expect(pass().uCam).toBe('matched')
  engine.frame++
  o.users.stageLayer({ nodes: [portrait] })
  expect(o.camOverlayStatus(false)).toMatchObject({ visible: false, suppressed: true })
  expect(o.users.count()).toBe(0)
  o.setCamOverlay(false)
  engine.frame++
  tick(5)
  expect([o.users.count(), o.camOverlayDrawn()]).toEqual([0, false])
  o.setFrame({ panX: .6 })
  expect(o.frameStatus()).toMatchObject({ override: false, treatment: 'normal', requested: { panX: .6, width: 1 } })
})

const native = (id: string, u: Record<string, unknown> = {}) => ({ def: { id: 'native/' + id }, u })
const ordinary = native('canopy'), portrait = native('canopy-cam')
const toy = (channel: string) => ({
  def: { id: 'toy/saved' }, u: {}, toy: splitToy(`// @channel0 ${channel}\nvoid mainImage() {}`, new Map()).passes,
})

test('X1: camera art follows the rendered nodes and modes, including copies, layer masks and Toy FX', async () => {
  const o = await reload(new Map()) // even with C off
  const owns = (nodes: ReturnType<typeof native>[], mask?: 'person' | 'background') => {
    engine.frame++
    o.users.stageLayer({ nodes, mask })
    return o.camOverlayStatus(false).suppressed
  }
  for (const id of ['camera', 'outline', 'face-cuts', 'echo-skin', 'portal', 'echo', 'iris-core', 'atletika-dj', 'ridgeline',
    'canopy-cam', 'escape-cam', 'black-box', 'black-box-tesseract', 'black-box-live', 'black-box-red-shift-three']) {
    expect(owns([native(id)]), id).toBe(true)
  }
  for (const id of ['canopy', 'escape', 'video', 'slit-vision-ii', 'alter-ego', 'the-choir', 'wall-of-eyes', 'membrane']) {
    expect(owns([native(id)]), id).toBe(false)
  }
  for (const [id, key, on, off] of [
    ['negative-type', 'style', 0, 1], ['slit-vision', 'gaze', false, true], ['dead-signal', 'reflection', .1, 0],
    ['facets', 'camera', 1, 0], ['shadow', 'camera', true, false], ['short-circuit', 'camera', true, false],
    ...['black-gravity', 'stereo-lenses', 'split-flap', 'unzip'].map(id => [id, 'camera', .1, 0] as const),
  ] as const) {
    const node = native(id, { [key]: on })
    expect(owns([node]), id).toBe(true)
    node.u[key] = off
    expect(owns([node]), id).toBe(false)
  }
  expect(owns([ordinary], 'person')).toBe(true)
  expect(owns([ordinary], 'background')).toBe(true)
  expect(owns([toy('camera')])).toBe(true)
  expect(owns([ordinary, toy('mask')])).toBe(true)
  expect(owns([toy('hands'), toy('face')])).toBe(false)
})

test.each([['corner', .25, true], ['cutout', .125, false], ['custom', .25, false]] as const)(
  'X2: %s yields to a camera on either branch before the stage pass, even mid-rise', async (look, t, incoming) => {
    const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', look]]))
    o.setFrame({ background: 'scene' })
    const gate = { last: -Infinity }
    const release = o.users.use(true) // the scene's own lease, including prepare()
    o.camOverlayFrame(0, gate)
    engine.frame++
    o.users.stageLayer({ nodes: [ordinary] })
    o.camOverlayFrame(t, gate)
    expect(o.camOverlayDrawn()).toBe(true)
    expect(o.users.count()).toBe(look === 'corner' ? 1 : 2)
    engine.frame++
    for (const node of incoming ? [ordinary, portrait] : [portrait, ordinary]) o.users.stageLayer({ nodes: [node] })
    expect(o.camOverlayStatus(false)).toMatchObject({ suppressed: true, visible: false, opacity: 0, manual: true })
    expect(engine.setStageOverlay.mock.lastCall).toEqual([null])
    expect(o.users.count()).toBe(1)
    expect(gate.last).toBe(t)
    o.camOverlayFrame(t + .01, gate)
    engine.frame++ // first clear frame
    expect(o.camOverlayStatus(false).suppressed).toBe(false)
    o.camOverlayFrame(t + .499, gate)
    expect(o.camOverlaySwitch().dir).toBe(0)
    o.camOverlayFrame(t + .5, gate)
    expect(o.camOverlaySwitch().dir).toBe(1)
    release()
  })

test('X3: sustained ownership never reacquires or recharges, then respects manual off, fragment hide and mask readiness', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'cutout']]))
  const gate = { last: -Infinity }
  Object.assign(o.paired, { tex: 'matched', w: 640, h: 480 })
  o.camOverlayFrame(0, gate)
  for (let n = 0; n <= 120; n++) {
    if (n === 30 || n === 110) o.setCamOverlay(false)
    if (n === 40) o.setCamLook('card')
    if (n === 50) o.setCamOverlay(true)
    o.camOverlayFrame(.25 + n / 60, gate)
    if (n) expect(o.users.count()).toBe(0)
    engine.frame++
    o.users.stageLayer({ nodes: [portrait] })
    expect(o.camOverlayStatus(false)).toMatchObject({ suppressed: true, visible: false, opacity: 0 })
    expect(gate.last).toBe(.25)
  }
  engine.frame++
  o.camOverlayFrame(3, gate)
  expect(o.camOverlayStatus(false)).toMatchObject({ suppressed: false, manual: false, visible: false })
  o.setCamOverlay(true)
  o.camOverlayFrame(4, gate, true)
  expect(o.camOverlayStatus(true).suppressed).toBe(true)
  o.sample.maskReady = false
  o.camOverlayFrame(5, gate)
  expect([o.users.count(), o.camOverlayDrawn(), gate.last]).toEqual([1, false, .25])
  o.sample.maskReady = true
  o.camOverlayFrame(6, gate)
  o.camOverlayFrame(6.25, gate)
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw.mock.lastCall![1]).toMatchObject({ uCam: 'matched', uK: 1 })
})

test.each([
  ['unset', {}, false, 'DJ'], // off by default, the first row
  ['vjw.camOverlay 1', { 'vjw.camOverlay': '1' }, true, 'DJ'], // on after a reload
  ['vjw.camLook nope', { 'vjw.camLook': 'nope' }, false, 'DJ'], // a renamed row: the first
  ['vjw.camLook corner', { 'vjw.camLook': 'corner' }, false, 'corner'],
  ['vjw.camLook card', { 'vjw.camLook': 'card' }, false, 'card'], // kept
])('T-PER1: %s at import: camOverlay %s, camLook %s', async (_, kv, camOverlay, camLook) => {
  const { store } = await reload(new Map(Object.entries(kv)))
  expect(store.getSnapshot()).toMatchObject({ camOverlay, camLook })
})

test('T-PER1: the setters keep the switch and the look over a reload; an unknown name (toString too) is the first row', async () => {
  const kv = new Map<string, string>()
  let o = await reload(kv)
  o.setCamOverlay(true)
  o.setCamLook('cutout')
  o = await reload(kv)
  expect(o.store.getSnapshot()).toMatchObject({ camOverlay: true, camLook: 'cutout' })
  o.setCamOverlay(false)
  o.setCamLook('toString') // Object.prototype's, no row
  expect(o.store.getSnapshot()).toMatchObject({ camOverlay: false, camLook: 'DJ' })
  expect(Object.fromEntries(kv)).toEqual({ 'vjw.camOverlay': '0', 'vjw.camLook': 'DJ' })
})

test('T-FAIL1: a failed link (program null at import): no slot set through a whole on ramp, never drawn, mask count 0', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'card']]), false)
  for (let n = 0; n <= 60; n++) {
    o.camOverlayFrame(n / 60)
    expect([o.camOverlayDrawn(), o.users.count()]).toEqual([false, 0])
  }
  expect(engine.setStageOverlay).not.toHaveBeenCalled()
})

test('P-SLOT1: the slot is set as k leaves 0, cleared at k = 0, once each (C, a look pick, G, the picture hidden: no draw (M1), back, C); it draws the shown look at k', async () => {
  const o = await reload(new Map([['vjw.camLook', 'card']]))
  const pass = () => {
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    return engine.draw.mock.lastCall![1]
  }
  const after: Record<number, () => void> = { // each runs after its frame, as a key between two frames
    0: () => o.setCamOverlay(true), // key C; the ramp starts at frame 1
    7: () => {
      expect(pass().uK).toBeCloseTo(0.5, 6) // half in: the pass reads k
      expect([pass().uCut, o.users.count()]).toEqual([1, 1]) // card, with its mask handle
    },
    30: () => o.setCamLook('corner'),
    37: () => expect(pass().uCut).toBe(1), // card ramps out first: the shown look, not the pick (I-OV1)
    90: () => expect(pass().uCut).toBe(0), // then corner ramps in
    120: () => o.store.patch({ shader: true }), // G
    180: () => (o.store.patch({ shader: false }), (o.cam.video = false)), // back on the stage; the picture hidden (C3)
    240: () => (o.cam.video = true),
    300: () => o.setCamOverlay(false), // key C
  }
  const drawn: boolean[] = []
  for (let n = 0; n <= 360; n++) {
    o.camOverlayFrame(n / 60)
    drawn.push(o.camOverlayDrawn())
    after[n]?.()
  }
  expect(engine.setStageOverlay.mock.calls.map(([p]) => p !== null)).toEqual([true, false, true, false, true, false])
  expect([drawn[100], drawn[170], drawn[235], drawn[290], drawn[360]]).toEqual([true, false, false, true, false])
})

test.each([.10, .49])('T10: a raw → cut → raw request at %s vetoes once before points and keys', async t => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'corner']]))
  const gate = { last: -Infinity }
  o.camOverlayFrame(0, gate)
  o.camOverlayFrame(.05, gate)
  expect(o.camOverlayDrawn()).toBe(true)
  o.setCamLook('cutout')
  o.setCamLook('corner')
  const starts: number[] = []
  const compete = (now: number) => {
    if (now - gate.last >= .5) starts.push(gate.last = now)
  }
  const step = (now: number) => lightFrame(gate, now, 0, 0, .2, () => {
    o.checkPicture(now, gate)
    compete(now)
  }, [compete, o.camOverlayFrame])
  step(t)
  expect(o.camOverlaySwitch()).toMatchObject({ k: 0, started: t, dir: 0 })
  step(t + .499)
  expect([gate.last, ...starts]).toEqual([t])
  o.camOverlayFrame(t + .5, gate)
  expect(o.camOverlaySwitch()).toMatchObject({ dir: 1, started: t + .5 })
})

test('T12: one lease while waiting and fading, no raw fallback, expiry checked at the actual draw', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'cutout']]))
  const gate = { last: -Infinity }
  const release = o.users.use(true)
  o.sample.maskReady = false
  o.camOverlayFrame(0, gate)
  expect([o.users.count(), o.camOverlayDrawn(), gate.last]).toEqual([2, false, -Infinity])
  o.sample.maskReady = true
  o.camOverlayFrame(.1, gate)
  o.camOverlayFrame(.3, gate)
  o.setCamOverlay(false)
  o.camOverlayFrame(.7, gate)
  expect(o.users.count()).toBe(2)
  o.sample.maskReady = false
  engine.draw.mockClear()
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw).not.toHaveBeenCalled()
  expect(engine.copy).toHaveBeenCalledWith({ uSrc: 'scene', uRes: [1280, 720] })
  expect([gate.last, o.camOverlayDrawn()]).toEqual([.7, false])
  o.camOverlayFrame(.8, gate)
  expect(o.users.count()).toBe(1)
  release()
})

test.each(['visibility', 'generation', 'epoch'] as const)('T12: even an already recovered %s change cancels an in-progress cutout', async key => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'card']]))
  const gate = { last: -Infinity }
  o.camOverlayFrame(0, gate)
  o.camOverlayFrame(.05, gate)
  o.sample[key]++
  o.checkPicture(.1, gate)
  expect(o.camOverlaySwitch()).toMatchObject({ k: 0, dir: 0, started: .1 })
  o.camOverlayFrame(.59, gate)
  expect([gate.last, o.camOverlayDrawn()]).toEqual([.1, false])
  o.camOverlayFrame(.6, gate)
  expect(o.camOverlaySwitch().dir).toBe(1)
})

// plan_multicam_cp2 S2.6 (design MC3.7). The source changes at 1 s among the frame's key steps (`late`: after the overlay's
// own step, so the draw sees it first) and charges the gate itself. A new mask is in 0.1 s later. One row per frame, after
// its draw: k, the picture drawn (`raw`: cam.tex, the whole room) and the gate's record.
type Rig = Awaited<ReturnType<typeof reload>>
const TAKE = 1
const took = ({ sample: s }: Rig) => { // a warm take: a generation that `take` names, its picture checked, the mask reset
  s.take = ++s.generation
  s.epoch++
  s.maskReady = false
}
const bare = ({ sample: s }: Rig) => { // the least that a take can show: the mask still reads ready, the generation alone tells
  s.take = ++s.generation
}

test('V5: a late warm A → B take keeps the lit aperture and bevel until the matching B pair is admitted', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  o.setStageFrame(3)
  o.setCamBackground(6)
  Object.assign(o.cam, { tex: 'room-A', mask: 'mask-A', ref: 'ref-A' })
  Object.assign(o.paired, { tex: 'pair-A', w: 640, h: 360 })
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, admit)
  tick(0)
  tick(.25)
  const draw = () => {
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    return engine.draw.mock.lastCall![1]
  }
  const a = draw()
  expect(a).toMatchObject({ uCam: 'pair-A', uMask: 'mask-A', uWindow: [3, 6, 1], uK: 1 })
  tick(1)
  took(o) // takeStep runs between camOverlayFrame and the stage pass
  gate.last = 1
  Object.assign(o.cam, { tex: 'room-B', w: 480, h: 640 })
  const safe = { uK: 1, uFrame: a.uFrame, uXf: a.uXf, uWindow: a.uWindow, uPic: 0, uCam: 'scene', uMask: 'scene', uRef: 'scene' }
  expect(draw()).toMatchObject(safe)
  expect(o.camOverlaySwitch()).toMatchObject({ k: 1, dir: 0 })
  const { parseAngles } = await import('./angles')
  o.store.patch({ camAir: 0, angles: [{ ...parseAngles(null, 'B').angles[0], state: 'warm', fail: null }] })
  for (const t of [1.1, 1.4, 1.5, 1.8]) {
    // ALIGN drops uploads while the host is busy even as B keeps delivering fresh frames.
    if (t === 1.4) {
      Object.assign(o.sample, { videoReady: false, rawAgeMs: 400, rawId: 20 })
      o.toggleCamCutout()
    }
    if (t === 1.5) o.toggleCamCutout()
    tick(t)
    expect(draw()).toMatchObject(safe)
    expect([gate.last, o.users.count()]).toEqual([1, 1])
  }
  expect(admit).not.toHaveBeenCalled()
  Object.assign(o.sample, { videoReady: true, maskReady: true, rawAgeMs: 20, rawId: 21 })
  Object.assign(o.paired, { tex: 'pair-B', w: 480, h: 640 })
  Object.assign(o.cam, { mask: 'mask-B', ref: 'ref-B' })
  admit.mockReturnValueOnce(false)
  tick(1.85)
  expect(draw()).toMatchObject(safe)
  tick(1.9)
  const b = draw()
  expect(b).toMatchObject({ uK: 1, uPic: 1, uCam: 'pair-B', uMask: 'mask-B', uRef: 'ref-B', uWindow: a.uWindow })
  expectDJ(b, 480 / 640)
  tick(2.5)
  expect(admit).toHaveBeenCalledTimes(2)
  expect([gate.last, o.users.count()]).toEqual([1.9, 1])
  expect(engine.setStageOverlay).toHaveBeenCalledOnce()
})

test('V9: a warm take waits through empty and held pairs, lets pad 6 bypass the fill, then admits one subject', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  o.setStageFrame(3)
  o.setCamBackground(6)
  Object.assign(o.paired, { tex: 'pair', w: 640, h: 360 })
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  const tick = (t: number) => {
    o.camOverlayFrame(t, gate, false, admit)
    engine.setStageOverlay.mock.lastCall?.[0]?.([1280, 720], 'scene')
    return engine.draw.mock.lastCall?.[1]
  }
  tick(0)
  tick(.25)
  took(o)
  gate.last = 1
  const safe = { uK: 1, uPic: 0, uCam: 'scene', uMask: 'scene', uRef: 'scene' }
  expect(tick(1)).toMatchObject(safe)
  Object.assign(o.sample, { maskReady: true, subjectReady: false })
  for (const t of [1.5, 2, 5]) expect(tick(t)).toMatchObject({ ...safe, uWindow: [3, 6, 1] })
  expect([gate.last, admit.mock.calls.length]).toEqual([1, 0])
  o.toggleStageFrame()
  expect(tick(5.1)).toMatchObject({ ...safe, uWindow: [0, 1, 0] })
  expect(tick(6)).toMatchObject(safe)
  o.toggleStageFrame()
  expect(tick(6.1)).toMatchObject({ ...safe, uWindow: [3, 6, 1] })
  o.sample.subjectReady = true
  expect(tick(6.5)).toMatchObject(safe) // GAP after the visible frame edit
  admit.mockReturnValueOnce(false)
  expect(tick(6.7)).toMatchObject(safe)
  o.sample.subjectReady = false // the admitted candidate disappeared
  expect(tick(7)).toMatchObject(safe)
  o.sample.subjectReady = true
  expect(tick(7.1)).toMatchObject({ uK: 1, uPic: 1, uCam: 'pair', uWindow: [3, 6, 1] })
  expect(tick(8)).toMatchObject({ uK: 1, uPic: 1 })
  expect([gate.last, admit.mock.calls.length]).toEqual([7.1, 4])
})

test('V9: in an empty room K1 and K4 visibly change the aperture, hidden treatments spend nothing', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  o.setStageFrame(1)
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  const tick = (t: number) => {
    o.camOverlayFrame(t, gate, false, admit)
    engine.setStageOverlay.mock.lastCall?.[0]?.([1280, 720], 'scene')
    return engine.draw.mock.lastCall?.[1]
  }
  tick(0)
  tick(.25)
  o.sample.subjectReady = false
  o.toggleCamCutout()
  const safe = { uK: 1, uPic: 0, uCam: 'scene', uMask: 'scene', uRef: 'scene' }
  expect(tick(.5)).toMatchObject(safe)
  o.setCamTreatment('mono')
  expect(tick(1)).toMatchObject(safe)
  expect(admit).not.toHaveBeenCalled()
  o.setStageFrame(4)
  expect(tick(1.1)).toMatchObject({ ...safe, uWindow: [4, 1, 1] })
  o.setCamBackground(5)
  expect(tick(1.4)).toMatchObject({ ...safe, uWindow: [4, 1, 1] })
  expect(tick(1.7)).toMatchObject({ ...safe, uWindow: [4, 5, 1] })
  o.setCamTreatment('chrome')
  expect(tick(5)).toMatchObject(safe)
  expect([gate.last, admit.mock.calls.length]).toEqual([1.7, 2])
  o.sample.subjectReady = true
  expect(tick(5.1)).toMatchObject({ uK: 1, uPic: 1, uTone: [4, 0], uWindow: [4, 5, 1] })
  expect([gate.last, admit.mock.calls.length]).toEqual([5.1, 3])
})

test.each(['off', 'hide', 'lost', 'scene'])('V9: the wait for a subject yields to %s', async reason => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  const tick = (t: number, hide = false) => o.camOverlayFrame(t, gate, hide, admit)
  tick(0)
  tick(.25)
  o.sample.subjectReady = false
  o.toggleCamCutout()
  tick(1)
  expect(o.camOverlayDrawn()).toBe(true)
  if (reason === 'off') o.setCamOverlay(false)
  if (reason === 'lost') o.cam.live = false
  if (reason === 'scene') o.users.stageLayer({ nodes: [portrait] })
  tick(1.1, reason === 'hide')
  expect([o.camOverlayDrawn(), o.users.count(), admit.mock.calls.length]).toEqual([false, 0, 0])
})

test('V9: pad 5 cuts the room immediately and can restore it even if every fresh pair is empty', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  Object.assign(o.cam, { tex: 'room' })
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, admit)
  tick(0)
  tick(.25)
  o.sample.subjectReady = false
  o.toggleCamCutout()
  for (const t of [.3, .5, 1, 4]) {
    tick(t)
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    expect(engine.draw.mock.lastCall![1]).toMatchObject({ uPic: 0, uCam: 'scene', uMask: 'scene', uK: 1 })
  }
  expect(admit).not.toHaveBeenCalled()
  o.toggleCamCutout()
  tick(4.1)
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw.mock.lastCall![1]).toMatchObject({ uPic: 1, uCam: 'room', uK: 1 })
  expect([gate.last, o.users.count(), admit.mock.calls.length]).toEqual([4.1, 0, 1])
})

test('V5: a pending cut → full → cut keeps the only pair lease through every turn', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  const gate = { last: -Infinity }
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, () => true)
  o.setStageFrame(6)
  tick(0)
  tick(.25)
  o.sample.maskReady = false
  for (const t of [.3, .35, .4]) {
    o.toggleCamCutout()
    tick(t)
    expect([o.users.count(), o.frameStatus().k]).toEqual([1, 1])
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    expect(engine.draw.mock.lastCall![1]).toMatchObject({ uPic: 0, uCam: 'scene', uWindow: [6, 0, 1] })
  }
  o.sample.maskReady = true
  tick(.5)
  expect(o.frameStatus()).toMatchObject({ k: 1, appliedRevision: 4, needsMask: true })
  o.toggleCamCutout()
  tick(1)
  expect([o.users.count(), o.frameStatus().k]).toEqual([0, 1])
})
async function through(look: string, background: 'scene' | 'camera', land: (o: Rig) => void, late: boolean) {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', look]]))
  o.setFrame({ background })
  Object.assign(o.cam, { tex: 'raw' })
  Object.assign(o.paired, { tex: 'matched', w: 1280, h: 720 })
  const gate = { last: -Infinity }
  return Array.from({ length: 151 }, (_, n) => {
    const t = n / 60
    if (n === 66) o.sample.maskReady = true
    o.checkPicture(t, gate) // the camera's tick
    if (late) o.camOverlayFrame(t, gate)
    if (t === TAKE) {
      land(o)
      gate.last = t
    }
    if (!late) o.camOverlayFrame(t, gate)
    engine.draw.mockClear()
    engine.setStageOverlay.mock.lastCall?.[0]?.([1280, 720], 'scene')
    return { t, k: o.camOverlaySwitch().k, pic: engine.draw.mock.lastCall?.[1].uCam as string | undefined, last: gate.last }
  })
}

test.each([['corner', 'scene'], ['custom', 'camera']] as const)('T29: a take keeps a whole picture (%s, background %s) at k 1 and is one charge', async (look, background) => {
  for (const late of [false, true]) {
    const out = await through(look, background, took, late), after = out.filter((f) => f.t >= TAKE)
    expect(Math.min(...after.map((f) => f.k))).toBeGreaterThanOrEqual(.999)
    expect(new Set(after.map((f) => f.pic))).toEqual(new Set(['raw'])) // drawn on every frame, the take's own too
    expect([...new Set(out.map((f) => f.last))]).toEqual([0, TAKE]) // the rise at 0 s, the take
  }
})

test.each(['card', 'cutout', 'custom'])('T29: a take drops a cutout (%s) in its own frame, a mask that reads ready or not; full again ≥ 0.7 s later, never the room', async look => {
  for (const land of [took, bare])
    for (const late of [false, true]) {
      const out = await through(look, 'scene', land, late)
      const fell = out.find((f) => f.t >= TAKE && f.k === 0)!.t, back = out.find((f) => f.t > fell && f.k === 1)!.t
      expect(fell - TAKE).toBe(0) // at once (G11: ≤ .7 s)
      expect(back - TAKE).toBeGreaterThanOrEqual(.7 - 1e-9) // G11: the gate's .5 s, then the whole ramp
      expect(out.filter((f) => f.t >= TAKE && f.t < TAKE + .5).every((f) => f.k === 0 && !f.pic)).toBe(true)
      expect(new Set(out.map((f) => f.pic))).toEqual(new Set([undefined, 'matched']))
      expect([...new Set(out.map((f) => f.last))]).toEqual([0, TAKE, TAKE + .5]) // one charge at the take, then the rise
    }
})

test.each<[string, (o: Rig) => void, string?]>([
  ['a cold change', (o) => { expect(o.sample.take).toBe(-1); o.sample.generation++ }, 'raw'], // −1: the real clipStatus()'s
  ['a cold change after a take', (o) => { took(o); o.sample.generation++ }, 'raw'],
  ['a take without its picture', (o) => { took(o); o.sample.videoReady = false }],
  ['a take beside a picture hidden and shown', (o) => { took(o); o.sample.visibility++ }, 'raw'],
  ['a take beside a request for a cutout', (o) => { took(o); o.setCamLook('cutout') }, 'matched'],
])('T29: %s still drops a whole picture in its own frame, for one charge', async (_, land, then) => {
  for (const late of [false, true]) {
    const after = (await through('corner', 'scene', land, late)).filter((f) => f.t >= TAKE)
    expect(after[0]).toEqual({ t: TAKE, k: 0, pic: undefined, last: TAKE })
    expect(new Set(after.map((f) => f.pic))).toEqual(new Set([undefined, then])) // what comes back later, if anything
  }
})

test('T5: a person-off plate survives missing input and source changes for overlay-rec', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'card']]))
  o.LOOKS.card.person = 'off'
  o.cam.live = o.cam.video = false
  o.camOverlayFrame(0)
  o.sample.generation++
  o.sample.visibility++
  o.camOverlayFrame(.25)
  expect(o.camOverlaySwitch()).toMatchObject({ k: 1, shown: 'card', held: false })
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw.mock.lastCall![1].uPic).toBe(0)
})

test('T2/T5: presets leave Custom intact, reload, center, crop and reset while hidden', async () => {
  const kv = new Map<string, string>()
  let o = await reload(kv)
  const saved = { ...defaults, x: .1, y: .9, width: .4, height: .65, zoom: 2, panX: .3, panY: 1 }
  o.setCamLook('custom')
  o.setFrame(saved)
  const before = structuredClone(o.LOOKS)
  for (const name of Object.keys(o.LOOKS)) o.setCamLook(name)
  o.setCamLook('custom')
  expect(o.LOOKS).toEqual(before)
  o = await reload(kv)
  expect(o.frameStatus()).toMatchObject({ requested: saved, look: 'custom', on: false })
  o.cam.video = false
  o.setFrame({ x: .5, y: .5 })
  expect(o.frameStatus().requested).toEqual({ ...saved, x: .5, y: .5 })
  o.setFrame({ zoom: 1, panX: 0, panY: 0 })
  expect(o.frameStatus().requested).toEqual({ ...defaults, width: .4, height: .65 })
  o.setFrame(defaults)
  expect([o.cam.video, o.frameStatus().on, o.frameStatus().requested]).toEqual([false, false, defaults])
  kv.set('vjw.camFrame.v1', '{"background":"camera"}')
  o = await reload(kv)
  expect(o.frameStatus()).toMatchObject({ requested: defaults, look: 'custom', needsMask: true })
})

test('T5: denied storage reads and writes keep the editor usable in memory', async () => {
  const kv = new Map<string, string>()
  const deny = () => { throw new Error('denied') }
  vi.spyOn(kv, 'get').mockImplementation(deny)
  vi.spyOn(kv, 'set').mockImplementation(deny)
  const o = await reload(kv)
  expect(o.frameStatus().on).toBe(false)
  o.setCamLook('custom')
  o.setCamOverlay(true)
  o.setFrame({ panX: .8 })
  expect(o.frameStatus()).toMatchObject({ on: true, look: 'custom', requested: { panX: .8 } })
})

const snapshotKey = 'vjw.camSnapshot.v1'
const lookFx = { glitch: true, invert: false }

test('L1: save requested values, recall the editable crop and live overrides in one revision after resizing', async () => {
  const kv = new Map<string, string>()
  const o = await reload(kv)
  const { masks, stageMask } = await import('../scenes/stageMask')
  const frame = { ...defaults, width: .6, height: .81, panX: -.35, panY: .21, zoom: 2.5, edge: .13 }
  o.setCamOverlay(true)
  o.setCamLook('custom')
  o.setFrame(frame)
  o.cycleCamPosition()
  o.cycleCamShape()
  o.setCamTreatment('thermal')
  masks.select('fineChevron')
  masks.toggleVisibility()
  masks.duration = 2
  masks.seconds = .6
  const before = o.frameStatus()
  const fx = { ...lookFx }
  expect(o.saveLook(fx)).toMatch(/сохранён$/)
  expect(o.frameStatus()).toEqual(before)
  Object.assign(engine.stage, { width: 720, height: 1280 })
  const portrait = o.frameStatus().effective
  fx.glitch = false
  o.setFrame(defaults)
  o.setCamLook('corner')
  o.setCamOverlay(false)
  masks.seconds = 0
  masks.duration = 1
  masks.select('grid')
  stageMask.step(.05, 120, 0, 0, [])
  const revision = o.frameStatus().revision
  expect(o.recallLook()).toMatchObject({ fx: lookFx, seconds: .6 })
  expect(o.frameStatus()).toMatchObject({ revision: revision + 1, look: 'custom', on: true,
    requested: frame, treatment: 'thermal', effective: portrait, stageFrame: null })
  Object.assign(engine.stage, { width: 1280, height: 720 })
  expect(o.frameStatus().effective).toEqual(before.effective)
  expect(JSON.parse(kv.get('vjw.camFrame.v1')!)).toEqual(frame)
  expect(masks).toMatchObject({ duration: 2, seconds: .6 })
  expect(stageMask.status).toMatchObject({ requested: 'Off', admitted: 'Grid', saved: 'Fine chevrons' })
  stageMask.step(.3, 120, 0, 1, [])
  expect(stageMask.black).toBe(.5)
  stageMask.step(.3, 120, 0, 2, [])
  stageMask.step(.6, 120, 0, 3, [])
  expect(stageMask.mode).toBe('Off')
  masks.toggleVisibility()
  expect(stageMask.requested).toBe('Fine chevrons')
  o.setFrame({ panY: -.3 })
  expect(o.frameStatus()).toMatchObject({ requested: { ...frame, panY: -.3 }, override: false })
})

test('L1: replacement keeps aperture zero distinct from the saved view, including its background and rim', async () => {
  const kv = new Map<string, string>()
  const o = await reload(kv)
  o.saveLook(lookFx)
  o.setStageFrame(9)
  o.toggleStageRim()
  o.setCamBackground(6)
  o.setStageFrame(0)
  o.setCamTreatment('mono')
  const fx = { glitch: false, invert: true }
  o.saveLook(fx)
  expect([...kv.keys()]).toEqual([snapshotKey])
  o.setCamLook('corner')
  expect(o.frameStatus().stageFrame).toBeNull()
  expect(o.recallLook().fx).toEqual(fx)
  expect(o.frameStatus()).toMatchObject({ stageFrame: 0, camBackground: 6, treatment: 'mono', on: false })
  o.setStageFrame(9)
  expect(o.frameStatus().stageRim).toBe(false)
})

test('L1: Scene follows the current cue, a pin recalls only its visible fixed pattern or Off', async () => {
  const o = await reload(new Map())
  const { masks, stageMask } = await import('../scenes/stageMask')
  stageMask.step(.05, 120, 0, 0, [], { mask: 'Vertical' })
  o.saveLook(lookFx)
  masks.select('grid')
  stageMask.step(.05, 120, 0, 1, [], { mask: 'Fine slits' })
  o.recallLook()
  expect(stageMask.manual).toBe('Scene')
  expect(stageMask.requested).toBe('Fine slits')
  masks.toggle()
  o.saveLook(lookFx)
  masks.release()
  stageMask.step(.05, 120, 0, 2, [])
  o.recallLook()
  expect(stageMask.status).toMatchObject({ requested: 'Grid', pinned: false })
  masks.toggle()
  o.saveLook(lookFx)
  masks.select('bars')
  o.recallLook()
  expect(stageMask.status).toMatchObject({ requested: 'Off', saved: 'Grid', pinned: false })
})

test('L1: a local still follows the current image or falls back to paired cutout on explicit recall only', async () => {
  const kv = new Map<string, string>()
  let o = await reload(kv)
  vi.stubGlobal('createImageBitmap', async () => bitmap())
  o.setCamOverlay(true)
  o.setStageFrame(7)
  await o.loadCamImage(png())
  o.saveLook(lookFx)
  const raw = kv.get(snapshotKey)!
  expect(raw).not.toContain('image.png')
  expect(JSON.parse(raw).window).toEqual({ frame: 7, background: 'image', rim: true })
  o.setCamBackground(0)
  o.recallLook()
  expect(o.frameStatus()).toMatchObject({ camBackground: 10, camImage: true })
  o.setCamOverlay(false)
  o = await reload(kv)
  expect(o.frameStatus()).toMatchObject({ on: false, stageFrame: null, camImage: false })
  o.setCamOverlay(true)
  o.camOverlayFrame(0)
  o.camOverlayFrame(.25)
  expect(o.camOverlayDrawn()).toBe(true)
  o.sample.maskReady = false
  expect(o.recallLook().status).toMatch(/фон — сцена/)
  expect(o.frameStatus()).toMatchObject({ stageFrame: 7, camBackground: 1, needsMask: true })
  o.camOverlayFrame(.3)
  expect(o.camOverlayDrawn()).toBe(false)
  o.camOverlayFrame(1)
  expect(o.camOverlayStatus(false)).toMatchObject({ visible: false, ready: false })
  expect(kv.get(snapshotKey)).toBe(raw)
})

test('L1: empty, corrupt, incomplete or denied slots change neither camera nor mask, failed writes are reported', async () => {
  const kv = new Map<string, string>()
  const o = await reload(kv)
  const { masks } = await import('../scenes/stageMask')
  expect(o.recallLook().fx).toBeUndefined()
  o.setStageFrame(4)
  masks.select('bars')
  o.saveLook(lookFx)
  const good = JSON.parse(kv.get(snapshotKey)!)
  o.setCamLook('card')
  masks.select('grid')
  const before = o.frameStatus(), mask = masks.snapshot()
  const invalid = [
    { camLook: 'toString' }, { camLook: ['card'] }, { camOverlay: 1 }, { glitch: 1 }, { invert: null },
    { frame: { ...defaults, panX: -1.01 } }, { frame: { ...defaults, x: undefined } }, { shape: 'triangle' },
    { position: 5 }, { position: .1 }, { treatment: 'unknown' }, { window: null, source: 'device' },
    { window: { ...good.window, frame: 11 } }, { window: { ...good.window, background: 10 } },
    { window: { ...good.window, rim: 1 } }, { mask: null }, { mask: { ...good.mask, mode: 'unknown' } },
    { mask: { ...good.mask, saved: 'Off' } }, { mask: { ...good.mask, seconds: -1 } },
    { mask: { ...good.mask, duration: 0 } },
  ]
  for (const raw of ['', '{', 'null', '[]', ...invalid.map(patch => JSON.stringify({ ...good, ...patch }))]) {
    kv.set(snapshotKey, raw)
    expect(o.recallLook().fx, raw).toBeUndefined()
    expect(o.frameStatus()).toEqual(before)
    expect(masks.snapshot()).toEqual(mask)
  }
  kv.set(snapshotKey, JSON.stringify(good))
  const deny = () => { throw new Error('denied') }
  vi.spyOn(kv, 'set').mockImplementation(deny)
  expect(o.saveLook(lookFx)).toMatch(/не сохранён/)
  vi.spyOn(kv, 'get').mockImplementation(deny)
  expect(o.recallLook().fx).toBeUndefined()
  expect(o.frameStatus()).toEqual(before)
  expect(masks.snapshot()).toEqual(mask)
})

test('T8: blocked color then crop edits freeze the lit plate and swap together at zero', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'card']]))
  Object.assign(o.paired, { tex: 'matched', w: 640, h: 480 })
  Object.assign(o.cam, { tex: 'raw', mask: 'mask' })
  o.cam.xf[0] = -1
  const pass = () => {
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    return engine.draw.mock.lastCall![1]
  }
  const gate = { last: -Infinity }
  const tick = (t: number) => o.camOverlayFrame(t, gate)
  tick(0)
  tick(.25)
  o.setCamLook('custom')
  tick(.5)
  tick(.6)
  expect(pass().uCustom[0]).toBe(0)
  tick(.75)
  tick(1)
  tick(1.125)
  const initial = o.frameStatus().applied
  expect(Object.isFrozen(initial)).toBe(true)
  expect(pass()).toMatchObject({ uCam: 'matched', uMask: 'mask', uCut: 1, uCustom: [1, .5, .15, 0] })
  o.setFrame({ background: 'color', swatch: '#FF0000', edge: -.09, softness: .01 })
  tick(1.25)
  expect(o.frameStatus().k).toBe(1)
  o.setFrame({ zoom: 2, panX: .7, feather: .1 })
  o.setFrame({ zoom: 2 })
  o.setCamLook('custom')
  gate.last = 1.5 // another switch won the opening
  tick(1.75)
  expect(o.frameStatus()).toMatchObject({ revision: 3, appliedRevision: 1, k: 1 })
  tick(2)
  tick(2.125)
  expect(o.frameStatus().applied).toBe(initial)
  expect(pass().uBack[3]).toBe(0)
  expect(pass().uXf).toEqual(transform(defaults, 1280, 720, 4 / 3, true))
  tick(2.25)
  const latest = o.frameStatus().requested
  expect(o.frameStatus()).toMatchObject({ k: 0, applied: latest, appliedRevision: 3 })
  tick(2.5)
  tick(2.75)
  expect(pass()).toMatchObject({
    uCam: 'matched', uCut: 1, uBack: [1, 0, 0, 1], uK: 1, uGlow: 0, uPop: 0,
    uCustom: [1, .5 + .2 * .09, .01, 72], uXf: transform(latest, 1280, 720, 4 / 3, true),
  })
  o.setCamLook('corner')
  tick(3)
  tick(3.125)
  expect([o.users.count(), pass().uCam]).toEqual([1, 'matched'])
  tick(3.25)
  expect([o.users.count(), o.frameStatus().shown]).toEqual([0, 'corner'])
})

test('T10: raw Custom to masked vetoes once, waits for a pair and retries after the shared gap', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'custom']]))
  Object.assign(o.cam, { tex: 'raw' })
  Object.assign(o.paired, { tex: 'matched', w: 1280, h: 720 })
  Object.assign(o.sample, { maskReady: false, rawMediaTime: 8, mediaTime: 7 })
  o.setFrame({ background: 'camera' })
  const gate = { last: -Infinity }
  const tick = (t: number) => o.camOverlayFrame(t, gate)
  const pass = () => {
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    return engine.draw.mock.lastCall![1]
  }
  tick(0)
  tick(.25)
  expect([pass().uCam, o.frameStatus().mediaTime, o.users.count()]).toEqual(['raw', 8, 0])
  o.setFrame({ background: 'scene' })
  o.setFrame({ background: 'camera' })
  o.checkPicture(.49, gate)
  expect([o.camOverlayDrawn(), gate.last]).toEqual([false, .49])
  o.setFrame({ background: 'color' })
  tick(.5)
  tick(.98)
  expect([o.users.count(), o.camOverlayDrawn(), gate.last]).toEqual([1, false, .49])
  tick(1)
  expect(gate.last).toBe(.49)
  o.sample.maskReady = true
  tick(1.01)
  tick(1.25)
  expect([pass().uCam, o.frameStatus().mediaTime, gate.last]).toEqual(['matched', 7, 1.01])
  o.sample.maskReady = false
  engine.draw.mockClear()
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw).not.toHaveBeenCalled()
  expect([o.camOverlayDrawn(), gate.last]).toEqual([false, 1.25])
})

test('SB-T5/11 hide never requests a lease while dark. Exit honors the current manual switch and picture loss', async () => {
  const kv = new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'card']])
  const o = await reload(kv)
  const gate = { last: -Infinity }
  let time = 0
  const step = (hide: boolean) => {
    for (let i = 0; i < 70; i++) o.camOverlayFrame(time += 1 / 60, gate, hide)
    return o.camOverlayStatus(hide)
  }
  expect(step(true)).toMatchObject({ manual: true, visible: false, suppressed: true, ready: true })
  expect(o.users.count()).toBe(0)
  expect(step(false)).toMatchObject({ visible: true, opacity: 1 })
  expect(o.users.count()).toBe(1)
  expect(step(true).opacity).toBe(0)
  expect(o.users.count()).toBe(0)
  expect(Object.fromEntries(kv)).toEqual({ 'vjw.camOverlay': '1', 'vjw.camLook': 'card' })
  o.setCamOverlay(false)
  expect(step(false)).toMatchObject({ manual: false, visible: false })
  o.setCamOverlay(true)
  expect(step(false).visible).toBe(true)
  o.cam.video = false
  expect(step(false)).toMatchObject({ ready: false, visible: false, manual: true })
  expect(o.users.count()).toBe(0)
})

test('Stage cuts keep the DJ alignment, fit each corner and restore without writing the inspector', async () => {
  const saved = { ...defaults, width: .27, height: .39, x: .8, y: .21, shape: 'circle', panX: 1, zoom: 3 }
  const kv = new Map([['vjw.camLook', 'custom'], ['vjw.camFrame.v1', JSON.stringify(saved)]])
  const o = await reload(kv)
  const before = new Map(kv)
  expect(o.frameStatus()).toMatchObject({ stageFrame: null, camBackground: null, override: false })
  expect(new Set(o.stageFrames).size).toBe(11)
  o.setStageFrame(11)
  o.setCamBackground(.1)
  expect(o.frameStatus().revision).toBe(0)
  for (const [width, height] of [[1280, 720], [3440, 1440], [3840, 1080]]) {
    Object.assign(engine.stage, { width, height })
    for (let n = 1; n <= 11; n++) {
      o.cycleStageFrame()
      const id = n % 11
      const { effective: f } = o.frameStatus()
      expect(o.frameStatus()).toMatchObject({ stageFrame: id, camBackground: 1, stageRim: !!id, needsMask: true, on: false })
      expect(f).toMatchObject({ zoom: 1, panX: 0, panY: 0, x: .5, y: 1 / 3, height: 2 / 3 })
      expect(f.width * width).toBeCloseTo(height * 2 / 3 * 16 / 9)
      const [dx, dy, tx, ty] = transform(f, width, height, 16 / 9)
      expect(dx * 1280).toBeCloseTo(-dy * 720)
      expect(dx * width * f.x + tx).toBeCloseTo(.5)
      expect(-dy * height * f.height).toBeCloseTo(1)
      expect(dy * height * (f.y + f.height / 2) + ty).toBeCloseTo(0)
      for (const [i, j] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
        o.cycleCamPosition()
        const p = o.frameStatus().effective
        expect(Math.max(p.width, p.height)).toBeLessThanOrEqual(.450001)
        expect((p.x - .5) * i + p.width / 2).toBeCloseTo(.47)
        expect((p.y - .5) * j + p.height / 2).toBeCloseTo(.47)
        expect(p.width / p.height).toBeCloseTo(f.width / f.height)
      }
      o.cycleCamPosition()
      expect(o.frameStatus().effective).toEqual(f)
    }
  }
  o.camOverlayFrame(1)
  expect(o.users.count()).toBe(0)
  o.setCamLook('custom')
  expect(o.frameStatus()).toMatchObject({ requested: saved, effective: saved, stageFrame: null, override: false })
  expect(kv).toEqual(before)
})

test.each(['cutout', 'card', 'custom'])('CC3: first K1 from %s keeps the room hidden through K2 changes and matte loss', async look => {
  const saved = JSON.stringify({ ...defaults, background: 'color' })
  const o = await reload(new Map([['vjw.camLook', look], ['vjw.camOverlay', '1'], ['vjw.camFrame.v1', saved]]))
  Object.assign(o.cam, { tex: 'raw' })
  Object.assign(o.paired, { tex: 'matched', w: 640, h: 360 })
  if (look === 'card') o.setStageFrame(0)
  else o.cycleStageFrame()
  o.setCamTreatment('negative')
  expect(o.frameStatus()).toMatchObject({ camBackground: 1, needsMask: true })
  o.camOverlayFrame(0)
  o.camOverlayFrame(.25)
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw.mock.lastCall![1]).toMatchObject({ uCam: 'matched', uCut: 1, uTone: [6, 0] })
  o.sample.maskReady = false
  o.setStageFrame(0)
  o.setCamTreatment('normal')
  o.camOverlayFrame(.3)
  o.camOverlayFrame(1)
  expect(o.camOverlayStatus(false)).toMatchObject({ visible: false, ready: false })
  o.setCamBackground(0)
  o.cycleStageFrame()
  expect(o.frameStatus()).toMatchObject({ camBackground: 0, needsMask: false })
})

test('K1/K2/K4 wrap in both directions from the latest request before admission', async () => {
  const o = await reload(new Map([['vjw.camLook', 'window'], ['vjw.camOverlay', '1']]))
  o.clearStageFrame()
  const turn = (direction: 1 | -1) => {
    o.cycleStageFrame(direction)
    o.cycleCamTreatment(direction)
    o.cycleCamBackground(direction)
  }
  turn(-1)
  expect(o.frameStatus()).toMatchObject({ stageFrame: 10, treatment: 'duotone', camBackground: 9 })
  turn(-1)
  expect(o.frameStatus()).toMatchObject({ stageFrame: 9, treatment: 'halftone', camBackground: 8, appliedRevision: 0 })
  turn(1)
  turn(1)
  expect(o.frameStatus()).toMatchObject({ stageFrame: 10, treatment: 'normal', camBackground: 0, appliedRevision: 0 })
})

test.each([[1, 0, 4], [2, 0, 4], [3, 0, 4], [6, 5, 7]])(
  'K4 leaves a recalled hidden background %i in either direction without renumbering it', async (id, prev, next) => {
    const o = await reload(new Map())
    o.setCamBackground(id)
    o.saveLook(lookFx)
    o.clearStageFrame()
    o.recallLook()
    expect(o.frameStatus()).toMatchObject({ camBackground: id, needsMask: true })
    o.cycleCamBackground(-1)
    expect(o.frameStatus().camBackground).toBe(prev)
    o.recallLook()
    o.cycleCamBackground()
    expect(o.frameStatus().camBackground).toBe(next)
  },
)

test('Stage background, treatment and rim are independent. Clear resets to full video without replacing the saved look', async () => {
  const o = await reload(new Map([['vjw.camLook', 'card']]))
  o.cycleCamBackground()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 1, camBackground: 4, needsMask: true })
  o.toggleStageRim()
  o.cycleCamTreatment()
  o.setStageFrame(7)
  o.cycleCamPosition()
  const { x, y, width, height } = o.frameStatus().effective
  expect(new Set(o.camBackgrounds).size).toBe(10)
  for (const camBackground of [5, 7, 8, 9, 0]) {
    o.cycleCamBackground()
    expect(o.frameStatus()).toMatchObject({ stageFrame: 7, camBackground, stageRim: false,
      needsMask: camBackground !== 0, treatment: 'mono', effective: { x, y, width, height } })
  }
  for (const id of [9, 8, 7, 5, 4, 0]) {
    o.cycleCamBackground(-1)
    expect(o.frameStatus().camBackground).toBe(id)
  }
  o.cycleCamTreatment()
  expect(o.frameStatus().needsMask).toBe(true)
  o.setCamBackground(8)
  o.setStageFrame(0)
  expect(o.frameStatus()).toMatchObject({ stageFrame: 0, camBackground: 8, treatment: 'solar', needsMask: true })
  o.clearStageFrame()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 0, camBackground: 0, stageRim: false, needsMask: false, treatment: 'normal',
    effective: { x: .5, y: 1 / 3, width: 2 / 3, height: 2 / 3, background: 'camera' } })
  o.setFrame({})
  expect(o.frameStatus()).toMatchObject({ look: 'card', stageFrame: null, override: false, needsMask: true })
})

test('Stage interiors veto raw immediately and use only the paired picture through loss, recovery and scene takeover', async () => {
  const o = await reload(new Map([['vjw.camLook', 'window'], ['vjw.camOverlay', '1']]))
  Object.assign(o.cam, { tex: 'raw', mask: 'mask' })
  Object.assign(o.paired, { tex: 'matched', w: 640, h: 360 })
  const gate = { last: -Infinity }
  const tick = (t: number) => o.camOverlayFrame(t, gate)
  const pass = () => {
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    return engine.draw.mock.lastCall![1]
  }
  o.cycleStageFrame()
  tick(0)
  tick(.25)
  expect(pass()).toMatchObject({ uCam: 'raw', uCut: 0, uWindow: [1, 0, 1], uView: [1, 1, 0, 0] })
  o.sample.maskReady = false
  o.setCamBackground(2)
  tick(.3)
  expect([o.camOverlayDrawn(), gate.last, o.users.count()]).toEqual([false, .3, 1])
  tick(1)
  expect(o.camOverlayStatus(false)).toMatchObject({ visible: false, ready: false })
  o.toggleStageRim()
  o.sample.maskReady = true
  tick(1.1)
  tick(1.4)
  expect(pass()).toMatchObject({ uCam: 'matched', uMask: 'mask', uCut: 1, uWindow: [1, 2, 0], uK: 1 })
  o.setStageFrame(5)
  tick(1.6)
  tick(1.7)
  expect(pass()).toMatchObject({ uWindow: [1, 2, 0], uCam: 'matched' })
  tick(1.9)
  tick(2.2)
  tick(2.5)
  expect(pass()).toMatchObject({ uWindow: [5, 2, 0], uCam: 'matched' })
  o.sample.maskReady = false
  o.checkPicture(2.6, gate)
  expect([o.camOverlayDrawn(), gate.last]).toEqual([false, 2.6])
  o.sample.maskReady = true
  tick(3.2)
  tick(3.5)
  expect(pass().uCam).toBe('matched')
  engine.frame++
  o.users.stageLayer({ nodes: [portrait] })
  expect(o.camOverlayStatus(false)).toMatchObject({ visible: false, suppressed: true })
  expect(o.users.count()).toBe(0)
})

function png(width = 720, height = 480) {
  const b = new DataView(new ArrayBuffer(45))
  ;[0x89504e47, 0xd0a1a0a, 13, 0x49484452, width, height].forEach((v, i) => b.setUint32(i * 4, v))
  b.setUint32(37, 0x49444154)
  return new File([b], 'image.png', { type: 'image/png' })
}
const bitmap = () => ({ width: 720, height: 480, close: vi.fn() })

test('CC2: local still is optional, transient and cut only. A stale decode, failure and clear cannot restore it or expose the room', async () => {
  const kv = new Map<string, string>()
  const o = await reload(kv)
  const bmp = bitmap()
  const decode = vi.fn(async () => bmp)
  vi.stubGlobal('createImageBitmap', decode)
  o.setCamBackground(10)
  expect(o.frameStatus()).toMatchObject({ camBackground: 0, stageFrame: 10, override: false, revision: 0 })
  expect(await o.loadCamImage(png())).toBe('')
  expect(bmp.close).toHaveBeenCalledOnce()
  expect(o.frameStatus()).toMatchObject({ on: false, camImage: true, camBackground: 10, needsMask: true })
  const rev = o.frameStatus().revision
  expect(await o.loadCamImage(new File(['oops'], 'bad.jpg', { type: 'image/jpeg' }))).toBeTruthy()
  expect(await o.loadCamImage(png(8000, 8000))).toBeTruthy()
  expect(o.frameStatus().revision).toBe(rev)
  expect(decode).toHaveBeenCalledOnce()
  o.cycleCamBackground()
  expect(o.frameStatus().camBackground).toBe(0)
  o.cycleCamBackground(-1)
  expect(o.frameStatus().camBackground).toBe(10)
  o.cycleCamBackground(-1)
  expect(o.frameStatus().camBackground).toBe(9)
  o.cycleCamBackground()
  expect(o.frameStatus().camBackground).toBe(10)
  let resolve!: (value: typeof bmp) => void
  decode.mockImplementationOnce(() => new Promise(r => { resolve = r }))
  const pending = o.loadCamImage(png())
  await vi.waitFor(() => expect(decode).toHaveBeenCalledTimes(2))
  o.clearCamImage()
  resolve(bmp)
  await pending
  expect(bmp.close).toHaveBeenCalledTimes(2)
  expect(o.frameStatus()).toMatchObject({ camImage: false, camBackground: 1, needsMask: true })
  o.cycleCamBackground()
  expect(o.frameStatus().camBackground).toBe(4)
  o.setCamBackground(9)
  o.cycleCamBackground()
  expect(o.frameStatus().camBackground).toBe(0)
  expect(kv.size).toBe(0)
})

test('CC2: a replacement swaps textures only in the dark and loses the plate immediately on matte loss', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  Object.assign(o.cam, { tex: 'raw' })
  Object.assign(o.paired, { tex: 'matched', w: 640, h: 360 })
  vi.stubGlobal('createImageBitmap', async () => bitmap())
  gl.deleteTexture.mockClear()
  const first = { id: 1 }, second = { id: 2 }
  gl.create.mockReturnValueOnce(first).mockReturnValueOnce(second)
  const draw = () => {
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    return engine.draw.mock.lastCall![1]
  }
  o.setStageFrame(8)
  o.camOverlayFrame(0)
  o.camOverlayFrame(.25)
  expect(draw().uCam).toBe('raw')
  await o.loadCamImage(png())
  o.camOverlayFrame(.3)
  expect(o.camOverlayDrawn()).toBe(false)
  o.camOverlayFrame(.9)
  o.camOverlayFrame(1.2)
  expect(draw()).toMatchObject({ uCam: 'matched', uCut: 1, uWindow: [8, 10, 1], uStill: first })
  await o.loadCamImage(png())
  o.camOverlayFrame(1.5)
  expect(draw().uStill).toBe(first)
  expect(gl.deleteTexture).not.toHaveBeenCalled()
  o.camOverlayFrame(1.8)
  expect(gl.deleteTexture).toHaveBeenCalledWith(first)
  o.camOverlayFrame(2.1)
  o.camOverlayFrame(2.4)
  expect(draw().uStill).toBe(second)
  o.sample.maskReady = false
  o.camOverlayFrame(2.5)
  expect(o.camOverlayDrawn()).toBe(false)
  o.clearCamImage()
  o.camOverlayFrame(2.6)
  expect(gl.deleteTexture).toHaveBeenCalledWith(second)
  expect(o.frameStatus()).toMatchObject({ stageFrame: 8, camBackground: 1, needsMask: true })
})

test('V3: pads 5 and 6 leave the other live controls and the hidden camera alone', async () => {
  const kv = new Map<string, string>()
  const o = await reload(kv)
  o.cam.live = false
  o.setStageFrame(7)
  o.toggleStageRim()
  o.cycleCamPosition()
  o.setCamTreatment('fire')
  o.setCamBackground(8)
  const { effective } = o.frameStatus()
  o.toggleStageFrame()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 0, stageRim: false, camBackground: 8, treatment: 'fire' })
  o.toggleCamCutout()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 10, camBackground: 0, treatment: 'normal', needsMask: false })
  o.toggleStageFrame()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 0, needsMask: true, effective: { ...effective, background: 'scene' } })
  o.toggleStageFrame()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 10, stageRim: false, effective: { ...effective, background: 'camera' } })
  o.toggleCamCutout()
  expect(o.frameStatus()).toMatchObject({ effective, camBackground: 8, treatment: 'fire', needsMask: true })
  o.toggleCamCutout()
  o.cycleCamTreatment()
  o.toggleCamCutout()
  expect(o.frameStatus()).toMatchObject({ effective, treatment: 'mono', needsMask: true })
  o.toggleStageFrame()
  o.cycleStageFrame()
  o.cycleCamBackground()
  o.toggleStageFrame()
  o.toggleCamCutout()
  o.toggleCamCutout()
  o.toggleStageFrame()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 0, needsMask: true })
  o.toggleStageFrame()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 10, stageRim: false, camBackground: 9, treatment: 'mono' })
  o.camOverlayFrame(1)
  expect([o.camOverlayDrawn(), o.cam.live, o.users.count(), kv.size]).toEqual([false, false, 0, 0])
  o.clearStageFrame()
  o.toggleStageFrame()
  o.toggleCamCutout()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 10, stageRim: true, camBackground: 0, treatment: 'normal' })
  o.toggleCamCutout()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 10, stageRim: true, camBackground: 1, treatment: 'normal' })
})

test.each(['corner', 'card', 'window', 'half', 'custom'])('V4: %s retains its geometry, crop and color through both toggles', async look => {
  const saved = { ...defaults, x: .62, width: .5, height: .72, shape: 'rounded', zoom: 2, panY: .35,
    background: 'color', swatch: '#37CAF0' }
  const kv = new Map([['vjw.camLook', look], ['vjw.camFrame.v1', JSON.stringify(saved)]])
  const o = await reload(kv)
  const before = new Map(kv)
  const { effective, needsMask } = o.frameStatus()
  o.toggleCamCutout()
  expect(o.frameStatus()).toMatchObject({ needsMask: !needsMask,
    effective: { ...effective, background: needsMask ? 'camera' : 'scene' } })
  o.toggleStageFrame()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 0, stageRim: false, needsMask: !needsMask })
  o.toggleCamCutout()
  o.toggleStageFrame()
  expect(o.frameStatus()).toMatchObject({ look, effective, needsMask, stageFrame: null, override: false })
  expect(kv).toEqual(before)
})

test('V4: restoring a cut background respects the current image, snapshot and reset', async () => {
  const kv = new Map([['vjw.camLook', 'cutout']])
  const o = await reload(kv)
  vi.stubGlobal('createImageBitmap', async () => bitmap())
  o.toggleStageFrame()
  expect(o.frameStatus()).toMatchObject({ stageFrame: 1, needsMask: true })
  await o.loadCamImage(png())
  o.toggleCamCutout()
  o.toggleStageFrame()
  o.toggleCamCutout()
  const still = o.camBackgrounds.length
  expect(o.frameStatus()).toMatchObject({ camBackground: 0, stageFrame: 10, needsMask: false })
  o.toggleCamCutout()
  expect(o.frameStatus()).toMatchObject({ camBackground: still, stageFrame: 10, needsMask: true })
  o.setStageFrame(0) // Explicit aperture 0 can show a still, unlike pad 6 bypass.
  expect(o.saveLook(lookFx)).toMatch(/сохранён$/)
  const slot = JSON.parse(kv.get(snapshotKey)!)
  expect(Object.keys(slot)).toHaveLength(10)
  expect(slot.window).toEqual({ frame: 0, background: 'image', rim: true })
  o.setStageFrame(7)
  o.setCamBackground(3)
  o.recallLook()
  expect(o.frameStatus()).toMatchObject({ camBackground: still, stageFrame: 0 })
  o.toggleCamCutout()
  o.clearCamImage()
  o.toggleCamCutout()
  expect(o.frameStatus()).toMatchObject({ camBackground: 1, needsMask: true })
  o.toggleStageFrame()
  expect(o.frameStatus().stageFrame).toBe(0)
  o.toggleStageFrame()
  expect(o.frameStatus().stageFrame).toBe(10)
})

test('V4: K1, K2 and K4 wrap twice without a pause, including the local still, while a safe picture stays lit', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  vi.stubGlobal('createImageBitmap', async () => bitmap())
  await o.loadCamImage(png())
  o.setStageFrame(0)
  o.setCamBackground(5) // Both K1 wraps now land while cut. Full-room wraps skip 0.
  const gate = { last: -Infinity }
  const onsets: number[] = []
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, () => admitOnset(onsets, t))
  tick(0)
  tick(.25)
  const tones = Object.keys(o.camTreatments)
  const ids = [0, 4, 5, 7, 8, 9, 10]
  const count = o.stageFrames.length
  for (let turn = 1; turn <= 2 * count; turn++) {
    o.cycleStageFrame()
    o.cycleCamTreatment()
    o.cycleCamBackground()
    expect(o.frameStatus()).toMatchObject({ stageFrame: turn % o.stageFrames.length,
      treatment: tones[turn % tones.length], camBackground: ids[(turn + 2) % ids.length] })
    tick(.25 + turn / 1000)
    expect(o.frameStatus().k).toBe(1)
  }
  tick(.5)
  const { revision } = o.frameStatus()
  expect(o.frameStatus()).toMatchObject({ k: 1, appliedRevision: revision, appliedTreatment: tones[2 * count % tones.length] })
  expect(onsets).toEqual([.5])
})

test('V4: pad 5 vetoes raw immediately, then pads 5/6 use the live gate and lose stale or missing pictures', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  Object.assign(o.cam, { tex: 'raw' })
  Object.assign(o.paired, { tex: 'paired', w: 1280, h: 720 })
  const gate = { last: -Infinity }
  const admit = vi.fn(() => true)
  const tick = (t: number) => o.camOverlayFrame(t, gate, false, admit)
  const draw = () => {
    engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
    return engine.draw.mock.lastCall![1]
  }
  tick(0)
  tick(.25)
  const raw = draw()
  expect(raw).toMatchObject({ uCam: 'raw', uCut: 0 })
  o.sample.maskReady = false
  o.toggleCamCutout()
  o.checkPicture(.3, gate)
  expect(o.camOverlayDrawn()).toBe(true)
  expect(draw()).toMatchObject({ uK: 1, uPic: 0, uCam: 'scene', uMask: 'scene', uRef: 'scene',
    uBack: [0, 0, 0, 0], uFrame: raw.uFrame, uColor: raw.uColor })
  tick(.9)
  expect([o.camOverlayDrawn(), o.users.count()]).toEqual([true, 1])
  o.sample.maskReady = true
  tick(1)
  tick(1.25)
  expect(draw()).toMatchObject({ uCam: 'paired', uCut: 1, uXf: raw.uXf, uFrame: raw.uFrame, uBack: [0, 0, 0, 0] })
  o.toggleStageFrame()
  tick(1.49)
  expect(draw().uK).toBe(1)
  tick(1.5)
  expect(draw()).toMatchObject({ uCam: 'paired', uCut: 1, uK: 1 })
  expect(admit).toHaveBeenCalledTimes(2)
  o.sample.epoch++
  tick(1.6)
  expect(o.camOverlayDrawn()).toBe(false)
  tick(2.2)
  tick(2.5)
  o.toggleCamCutout()
  tick(2.7)
  expect(draw()).toMatchObject({ uCam: 'raw', uCut: 0, uK: 1 })
  expect(admit).toHaveBeenCalledTimes(3)
  o.cam.video = false
  tick(2.8)
  expect(o.camOverlayDrawn()).toBe(false)
})

test('V4: a snapshot of a pad-selected cut never recalls the original room, even on another session', async () => {
  const kv = new Map<string, string>()
  const o = await reload(kv)
  o.toggleCamCutout()
  const { effective } = o.frameStatus()
  expect(o.saveLook(lookFx)).toMatch(/сохранён$/)
  const next = await reload(kv)
  next.recallLook()
  expect(next.frameStatus()).toMatchObject({ effective, needsMask: true })
  next.setStageFrame(7)
  next.setCamBackground(8)
  next.toggleStageRim()
  next.saveLook(lookFx)
  next.clearStageFrame()
  next.recallLook()
  expect(next.frameStatus()).toMatchObject({ stageFrame: 7, stageRim: false, camBackground: 8, needsMask: true })
  next.toggleStageFrame()
  next.toggleCamCutout()
  next.toggleStageFrame()
  expect(next.frameStatus()).toMatchObject({ stageFrame: 0, needsMask: true })
  next.toggleCamCutout()
  expect(next.frameStatus()).toMatchObject({ stageFrame: 10, stageRim: false, camBackground: 0, needsMask: false })
  next.toggleCamCutout()
  expect(next.frameStatus()).toMatchObject({ stageFrame: 10, stageRim: false, camBackground: 8, needsMask: true })
})

function expectDJ({ uXf, uFrame, uRes: [w, h] }: ReturnType<typeof plateUniforms>, aspect = 16 / 9, mirror = false) {
  const [dx, dy, tx, ty] = uXf
  const [x, y, , , hw, hh] = uFrame
  const height = h * 2 / 3, width = height * aspect
  // Project two interior landmarks and the camera centre back into stage pixels (GL y up).
  for (const [u, v] of [[.43, .4], [.5, .5], [.57, .6]]) {
    expect((u - tx) / dx).toBeCloseTo(w / 2 + (u - .5) * width * (mirror ? -1 : 1))
    expect((v - ty) / dy).toBeCloseTo((1 - v) * height)
  }
  expect(x * w).toBeCloseTo(w / 2)
  expect((y - hh) * h).toBeCloseTo(0)
  expect((y + hh) * h).toBeCloseTo(height)
  expect(2 * hw * h).toBeCloseTo(Math.min(w, width))
}

test('DJ anchor: fresh pad 4 shows the full room centred in the lower two thirds', async () => {
  const o = await reload(new Map())
  Object.assign(o.cam, { w: 0, h: 0 })
  expect(o.frameStatus().effective.width).toBeCloseTo(2 / 3)
  Object.assign(o.cam, { w: 1280, h: 720 })
  o.setCamOverlay(true)
  const draw = livePlate(o)
  const first = draw(.25)
  expect(first).toMatchObject({ uCut: 0, uPic: 1, uWindow: [10, 0, 1] })
  expect(o.frameStatus()).toMatchObject({ stageFrame: 10, camBackground: 0, stageRim: true, override: false })
  expect(o.users.count()).toBe(0)
  expectDJ(first)
  expectDJ(draw(.3, 960, 720)) // The pre-FX pass may differ from the stage.
  o.cycleStageFrame()
  expect(draw(.5)).toMatchObject({ uWindow: [1, 0, 1], uFrame: first.uFrame, uXf: first.uXf })
  o.cycleStageFrame(-1)
  expect(draw(1)).toMatchObject({ uWindow: [10, 0, 1], uCut: 0 })
  o.cycleStageFrame(-1)
  expect(draw(1.5)).toMatchObject({ uWindow: [9, 0, 1], uCut: 0 })
  o.setCamLook('DJ')
  expect(draw(2)).toMatchObject({ uWindow: [10, 0, 1], uCut: 0 })
  expect(o.frameStatus().override).toBe(false)
})

test('DJ: 4 → 5 → 6 → 6 → 5 → 6 → 6 keeps the room in the equalizer and the person fixed', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  Object.assign(o.cam, { tex: 'room' })
  Object.assign(o.paired, { tex: 'person', w: 1280, h: 720 })
  const draw = livePlate(o)
  const { uFrame, uXf } = draw(.25)
  const room = { uFrame, uXf, uCam: 'room', uCut: 0, uWindow: [10, 0, 1] }
  const cut = { uFrame, uXf, uCam: 'person', uCut: 1, uWindow: [10, 1, 1] }
  const bare = { ...cut, uWindow: [0, 1, 0] }
  let t = 0
  for (const [press, plate] of [[5, cut], [6, bare], [6, cut], [5, room], [6, bare], [6, room]] as const) {
    if (press === 5) o.toggleCamCutout()
    else o.toggleStageFrame()
    expect(draw(t += .5)).toMatchObject(plate)
    expect(o.users.count()).toBe(plate.uCut)
  }
})

test('DJ: pad 6 between update and plate vetoes the room until a matched person and a deliberate return', async () => {
  const kv = new Map([['vjw.camOverlay', '1']])
  const o = await reload(kv)
  Object.assign(o.cam, { tex: 'room' })
  Object.assign(o.paired, { tex: 'person', w: 1280, h: 720 })
  o.setStageFrame(7)
  o.toggleStageRim()
  const draw = livePlate(o)
  const first = draw(.25)
  o.sample.maskReady = false
  o.toggleStageFrame()
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  const safe = { uK: 1, uPic: 0, uCam: 'scene', uMask: 'scene', uRef: 'scene' }
  expect(engine.draw.mock.lastCall![1]).toMatchObject(safe)
  expect(o.frameStatus()).toMatchObject({ needsMask: true, stageFrame: 0, effective: { background: 'scene' } })
  expect(o.camOverlayStatus(false).ready).toBe(false)
  expect(draw(.3)).toMatchObject(safe)
  o.toggleStageFrame()
  expect(draw(.35)).toMatchObject(safe)
  o.toggleStageFrame()
  expect(draw(.4)).toMatchObject(safe)
  expect(o.users.count()).toBe(1)
  o.saveLook(lookFx)
  expect(JSON.parse(kv.get(snapshotKey)!).window).toEqual({ frame: 0, background: 1, rim: false })
  o.sample.maskReady = true
  expect(draw(.5)).toMatchObject({ uPic: 1, uCam: 'person', uCut: 1, uWindow: [0, 1, 0], uXf: first.uXf })
  o.toggleStageFrame()
  expect(draw(.9)).toMatchObject({ uCam: 'person', uCut: 1 })
  expect(draw(1)).toMatchObject({ uCam: 'room', uCut: 0, uWindow: [7, 0, 0], uXf: first.uXf })
  o.recallLook()
  expect(draw(1.5)).toMatchObject({ uCam: 'person', uCut: 1, uWindow: [0, 1, 0] })
  o.toggleStageFrame()
  expect(draw(2)).toMatchObject({ uCam: 'person', uCut: 1, uWindow: [1, 1, 0] })
  o.sample.generation++
  engine.draw.mockClear()
  engine.setStageOverlay.mock.lastCall![0]([1280, 720], 'scene')
  expect(engine.draw).not.toHaveBeenCalled()
  expect(o.camOverlayDrawn()).toBe(false)
})

test('DJ: an old default snapshot uses the equalizer, an explicit unframed snapshot stays manual', async () => {
  const kv = new Map([['vjw.camOverlay', '1']])
  const o = await reload(kv)
  Object.assign(o.cam, { tex: 'room' })
  Object.assign(o.paired, { tex: 'person', w: 1280, h: 720 })
  o.saveLook(lookFx)
  const saved = JSON.parse(kv.get(snapshotKey)!)
  expect(saved.window).toEqual({ frame: 10, background: 0, rim: true })
  kv.set(snapshotKey, JSON.stringify({ ...saved, window: null }))
  o.toggleStageFrame()
  o.recallLook()
  const draw = livePlate(o)
  const room = { uCam: 'room', uCut: 0, uWindow: [10, 0, 1] }
  expect(draw(.25)).toMatchObject(room)
  o.clearStageFrame()
  o.saveLook(lookFx)
  o.setCamLook('DJ')
  o.recallLook()
  expect(draw(.5)).toMatchObject({ uCam: 'room', uCut: 0, uWindow: [0, 0, 0] })
  o.toggleStageFrame()
  expect(draw(1)).toMatchObject({ uCam: 'person', uCut: 1, uWindow: [0, 1, 0] })
  o.toggleStageFrame()
  expect(draw(1.5)).toMatchObject(room)
})

test('DJ: Cutout, K1 and K4 can reach zero on a cut, never on a live request for room', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'cutout']]))
  Object.assign(o.cam, { tex: 'room' })
  Object.assign(o.paired, { tex: 'person', w: 1280, h: 720 })
  const draw = livePlate(o)
  const { uFrame, uXf } = draw(.25)
  const room = { uFrame, uXf, uCam: 'room', uCut: 0, uWindow: [10, 0, 1] }
  o.toggleCamCutout()
  expect(draw(.5)).toMatchObject(room)
  o.toggleCamCutout()
  o.cycleStageFrame()
  expect(draw(1)).toMatchObject({ uCam: 'person', uCut: 1, uWindow: [0, 1, 0] })
  o.cycleCamBackground(-1)
  expect(draw(1.5)).toMatchObject(room)
  o.setStageFrame(4)
  o.setCamBackground(9)
  o.toggleStageFrame()
  o.cycleCamBackground()
  expect(draw(2)).toMatchObject(room)
  o.toggleStageFrame()
  o.setCamBackground(3)
  o.toggleStageFrame()
  expect(draw(2.5)).toMatchObject({ uCam: 'person', uCut: 1, uWindow: [10, 3, 1] })
})

test.each(['K1', 'pad 6', 'parked room'])('DJ: leaving a body effect after %s never reveals an unframed room', async action => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  Object.assign(o.cam, { tex: 'room' })
  Object.assign(o.paired, { tex: 'person', w: 1280, h: 720 })
  const draw = livePlate(o)
  const { uFrame, uXf } = draw(.25)
  if (action === 'parked room') o.toggleStageFrame()
  o.setCamTreatment('solar')
  if (action === 'K1') o.cycleStageFrame()
  if (action === 'pad 6') o.toggleStageFrame()
  const bare = { uFrame, uXf, uCam: 'person', uCut: 1, uWindow: [0, 1, 0] }
  expect(draw(.5)).toMatchObject(bare)
  o.cycleCamTreatment(-1)
  expect(draw(1)).toMatchObject({ ...bare, uTone: [1, 0] })
  o.toggleStageFrame()
  expect(draw(1.5)).toMatchObject({ uCam: 'person', uCut: 1, uWindow: [10, 1, 1] })
  expect(o.users.count()).toBe(1)
})

test.each([-1, 1] as const)('DJ: K4 %i starts at the scene behind a bare Cutout', async direction => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'cutout']]))
  Object.assign(o.cam, { tex: 'room' })
  Object.assign(o.paired, { tex: 'person', w: 1280, h: 720 })
  const draw = livePlate(o)
  draw(.25)
  o.cycleCamBackground(direction)
  expect(draw(.5)).toMatchObject(direction < 0
    ? { uCam: 'room', uCut: 0, uWindow: [10, 0, 1] }
    : { uCam: 'person', uCut: 1, uWindow: [1, 4, 1] })
})

test('DJ anchor: cutout visor → pad 6 → pad 6 never moves or zooms the picture', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1'], ['vjw.camLook', 'cutout']]))
  Object.assign(o.paired, { tex: 'paired', w: 1280, h: 720 })
  o.toggleStageFrame()
  const draw = livePlate(o)
  const visor = draw(.25)
  o.toggleStageFrame()
  const off = draw(.5)
  o.toggleStageFrame()
  const back = draw(1)
  expect([visor, off, back].map(u => u.uWindow[0])).toEqual([1, 0, 1])
  for (const u of [off, back]) {
    expect(u).toMatchObject({ uCam: 'paired', uCut: 1, uXf: visor.uXf, uFrame: visor.uFrame })
  }
  expectDJ(visor)
})

test.each([[1280, 720], [640, 480]])('DJ anchor: %i×%i across all K1 apertures, K2, K4, mirror and resize', async (w, h) => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  Object.assign(o.cam, { tex: 'raw', w, h })
  Object.assign(o.paired, { tex: 'paired', w: w / 2, h: h / 2 })
  const draw = livePlate(o)
  expectDJ(draw(.25), w / h)
  let t = 0
  for (const mirror of [false, true]) {
    o.cam.xf[0] = mirror ? -1 : 1
    for (const [width, height] of [[1280, 720], [720, 1280], [3840, 1080]]) {
      Object.assign(engine.stage, { width, height })
      for (let id = 0; id <= 10; id++) {
        o.setStageFrame(id)
        o.setCamTreatment(id % 2 ? 'mono' : 'normal')
        o.setCamBackground(id % 3)
        const u = draw(t += .5)
        expect(u).toMatchObject({ uCam: id % 3 ? 'paired' : 'raw', uWindow: [id, id % 3, Number(id > 0)] })
        expectDJ(u, w / h, mirror)
        const f = o.frameStatus().effective
        expect(f.width * width).toBeCloseTo(2 * u.uFrame[4] * height)
      }
    }
  }
})

test.each([['DJ', 'cutout'], ['cutout', 'DJ']])('DJ anchor: pad 5 from %s recalls adaptive %s after a resize', async (from, to) => {
  const frame = { ...defaults, width: .8, x: .33, zoom: 2 }
  const kv = new Map([['vjw.camOverlay', '1'], ['vjw.camLook', from], ['vjw.camFrame.v1', JSON.stringify(frame)]])
  const o = await reload(kv)
  o.toggleCamCutout()
  expect(o.saveLook(lookFx)).toMatch(/сохранён$/)
  const next = await reload(kv)
  Object.assign(next.paired, { tex: 'paired', w: 1280, h: 720 })
  Object.assign(engine.stage, { width: 3440, height: 1440 })
  next.recallLook()
  expect(next.frameStatus()).toMatchObject({ look: to, requested: frame, needsMask: to === 'cutout' })
  const draw = livePlate(next)
  const first = draw(.25)
  expect(first.uCut).toBe(Number(to === 'cutout'))
  expectDJ(first)
  next.toggleStageFrame()
  expect(draw(.5)).toMatchObject({ uFrame: first.uFrame, uXf: first.uXf })
})

function livePlate(o: Rig) {
  const gate = { last: -Infinity }
  o.camOverlayFrame(0, gate)
  return (t: number, w = engine.stage.width, h = engine.stage.height) => {
    o.camOverlayFrame(t, gate, false, () => true)
    engine.setStageOverlay.mock.lastCall![0]([w, h], 'scene')
    const u = engine.draw.mock.lastCall![1]
    expect(u.uK).toBe(1)
    return u
  }
}

test('V7: pads 5, 6, 5, 5, 6 keep the cutout independent from the frame and its fill', async () => {
  const o = await reload(new Map([['vjw.camOverlay', '1']]))
  Object.assign(o.cam, { tex: 'room' })
  Object.assign(o.paired, { tex: 'paired', w: 1280, h: 720 })
  o.setStageFrame(7)
  o.setCamBackground(8)
  o.toggleCamCutout()
  const draw = livePlate(o)
  expect(draw(.25)).toMatchObject({ uWindow: [7, 0, 1], uCam: 'room' })
  o.toggleCamCutout()
  expect(draw(.5)).toMatchObject({ uWindow: [7, 8, 1], uCam: 'paired', uCut: 1 })
  o.toggleStageFrame()
  const cut = { uWindow: [0, 1, 0], uCam: 'paired', uCut: 1 }
  expect(draw(1)).toMatchObject(cut)
  expect(o.frameStatus().effective.background).toBe('scene')
  o.toggleCamCutout()
  expect(draw(1.5)).toMatchObject({ uWindow: [10, 0, 1], uCam: 'room', uCut: 0 })
  o.toggleCamCutout()
  expect(draw(2)).toMatchObject({ uWindow: [10, 8, 1], uCam: 'paired', uCut: 1 })
  o.toggleStageFrame()
  expect(draw(2.5)).toMatchObject(cut)
  o.cycleCamTreatment()
  o.cycleCamBackground()
  expect(draw(3)).toMatchObject({ ...cut, uTone: [1, 0] })
  for (let i = 0; i < 8; i++) {
    o.toggleStageFrame()
    expect(draw(3.01 + i / 100)).toMatchObject(cut)
  }
  o.cycleStageFrame()
  expect(draw(3.5)).toMatchObject({ uWindow: [1, 9, 1], uTone: [1, 0], uCam: 'paired' })
  o.setStageFrame(0)
  expect(draw(4).uWindow).toEqual([0, 9, 0])
})

test.each(['card', 'custom'])('V7: bypass and save %s without its color or outline, restore both on the next tap', async look => {
  const saved = { ...defaults, shape: 'rounded', width: .8, height: .9, background: 'color' }
  const kv = new Map([['vjw.camOverlay', '1'], ['vjw.camLook', look], ['vjw.camFrame.v1', JSON.stringify(saved)]])
  const o = await reload(kv)
  Object.assign(o.paired, { tex: 'paired', w: 640, h: 360 })
  const draw = livePlate(o)
  const framed = draw(.25)
  expect(framed.uBack[3]).toBe(1)
  o.toggleStageFrame()
  const off = draw(.5)
  expect(off).toMatchObject({ uK: 1, uCut: 1, uCam: 'paired', uGlow: 0 })
  expect([off.uBack[3], off.uColor[3]]).toEqual([0, 0])
  o.saveLook(lookFx)
  expect(JSON.parse(kv.get(snapshotKey)!).frame).toMatchObject({ shape: 'rect', background: 'scene' })
  o.toggleStageFrame()
  expect(draw(1)).toMatchObject({ uBack: framed.uBack, uFrame: framed.uFrame, uColor: framed.uColor, uGlow: framed.uGlow })
  expect(o.frameStatus().requested).toEqual(saved)
})

test('V8: bypass keeps a local still for restore, but saves only the visible cutout', async () => {
  const kv = new Map([['vjw.camOverlay', '1']])
  const o = await reload(kv)
  vi.stubGlobal('createImageBitmap', async () => bitmap())
  gl.deleteTexture.mockClear()
  const image = { id: 1 }
  gl.create.mockReturnValueOnce(image)
  o.setStageFrame(4)
  await o.loadCamImage(png())
  const draw = livePlate(o)
  const framed = { uWindow: [4, 10, 1], uStill: image, uCut: 1 }
  expect(draw(.25)).toMatchObject(framed)
  o.toggleStageFrame()
  const off = { uWindow: [0, 1, 0], uStill: 'scene', uCut: 1 }
  expect(draw(.5)).toMatchObject(off)
  o.saveLook(lookFx)
  expect(JSON.parse(kv.get(snapshotKey)!).window).toMatchObject({ frame: 0, background: 1 })
  o.toggleStageFrame()
  expect(draw(1)).toMatchObject(framed)
  expect(gl.deleteTexture).not.toHaveBeenCalled()
  o.recallLook()
  expect(draw(1.5)).toMatchObject(off)
  o.clearCamImage()
  expect(gl.deleteTexture).toHaveBeenCalledExactlyOnceWith(image)
})
