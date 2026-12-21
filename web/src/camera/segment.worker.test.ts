// Camera cutout (bench 2026-12-11): the app's model is multiclass on the GPU; a GPU init failure hands over to the selfie
// on the CPU inside the worker, a ready reply (no error, no user action). MediaPipe is mocked: dispatch() only.
// The lost-context path (glloss@N) needs a real WebGL context: the browser fault run covers it.
import { expect, it, vi } from 'vitest'
import type { Mock } from 'vitest'
import { FACE, HANDS } from './users'

// missing: a .task file whose landmarker fails to load; canvases: the landmarkers' `canvas` options
const mp = vi.hoisted(() => ({ gpuFails: false, made: [] as string[], missing: '', canvases: [] as { getContext: Mock }[] }))
vi.mock('@mediapipe/tasks-vision', () => {
  type Opt = { baseOptions: { modelAssetPath: string; delegate: string }; canvas?: { getContext: Mock } }
  const pt = { x: 0.5, y: 0.5, z: 0 }
  const task = (result: object) => ({
    createFromOptions: async (_: unknown, o: Opt) => {
      if (mp.missing && o.baseOptions.modelAssetPath.endsWith(mp.missing)) throw new Error('fetch failed')
      mp.made.push(`${o.baseOptions.modelAssetPath} ${o.baseOptions.delegate}${o.canvas ? ' canvas' : ''}`)
      if (o.canvas) mp.canvases.push(o.canvas)
      return { close() {}, detectForVideo: () => result }
    },
  })
  return {
    FilesetResolver: { forVisionTasks: async () => ({}) },
    ImageSegmenter: {
      createFromOptions: async (_: unknown, o: Opt) => {
        mp.made.push(`${o.baseOptions.modelAssetPath} ${o.baseOptions.delegate}`)
        if (o.baseOptions.delegate === 'GPU' && mp.gpuFails) throw new Error('no WebGL2')
        return { close() {} }
      },
    },
    // one run: one right hand (score .9), one face whose jawOpen is not the first blendshape
    HandLandmarker: {
      HAND_CONNECTIONS: [{ start: 0, end: 1 }],
      ...task({ landmarks: [Array(21).fill(pt)], worldLandmarks: [Array(21).fill(pt)], handedness: [[{ categoryName: 'Right', score: 0.9 }]] }),
    },
    FaceLandmarker: {
      FACE_LANDMARKS_TESSELATION: [{ start: 1, end: 2 }],
      ...task({ faceLandmarks: [Array(478).fill(pt)], faceBlendshapes: [{ categories: [
        { categoryName: 'browDownLeft', score: 0.1 }, { categoryName: 'jawOpen', score: 0.7 },
        { categoryName: 'mouthSmileRight', score: 0.5 }, { categoryName: 'mouthSmileLeft', score: 0.75 },
        { categoryName: 'mouthFrownLeft', score: 0.25 }, { categoryName: 'mouthPucker', score: 0.6 },
      ] }] }),
    },
  }
})
// a context that WEBGL_lose_context loses (the glloss@N probe), as the poll reads it
vi.stubGlobal(
  'OffscreenCanvas',
  class {
    lost = false
    getContext = vi.fn(() => ({ isContextLost: () => this.lost, getExtension: () => ({ loseContext: () => (this.lost = true) }) }))
  },
)
const { dispatch } = await import('./segment.worker')
type ToWorker = Parameters<typeof dispatch>[0]

async function init() {
  mp.made.length = 0
  const post = vi.fn()
  await dispatch({ type: 'init', model: 'multiclass', delegate: 'GPU', base: '/' }, post)
  return post.mock.calls.map(([m]) => m)
}

it('serves multiclass on the GPU when its init succeeds', async () => {
  mp.gpuFails = false
  expect(await init()).toEqual([{ type: 'ready', info: 'multiclass GPU' }])
  expect(mp.made).toEqual(['/models/selfie_multiclass_256x256.tflite GPU'])
})

it('falls back to the selfie on the CPU when the GPU init fails: ready, not an error', async () => {
  mp.gpuFails = true
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const [reply] = await init()
  expect(reply).toEqual({ type: 'ready', info: expect.stringMatching(/^selfie CPU \(fallback: GPU init: Error: no WebGL2\)$/) })
  expect(mp.made).toEqual(['/models/selfie_multiclass_256x256.tflite GPU', '/models/selfie_segmenter_landscape.tflite CPU'])
  warn.mockRestore()
})

// S3.1 (plan_camera_tracking _i): the points arm. P-WK1 runs the synthetic arm: its clock is the frame's timestamp (µs).
async function send(m: ToWorker) {
  const post = vi.fn()
  await dispatch(m, post)
  return post.mock.calls.map(([r]) => r)
}
const EDGES = { hand: Uint16Array.of(0, 1), face: Uint16Array.of(1, 2) }
/** One frame at `ms`; its one reply. The frame is closed whatever the reply. */
async function run(ms: number, bits?: number, timestamp: () => number = () => ms * 1000) {
  const f = { get timestamp() { return timestamp() }, close: vi.fn() }
  const replies = await send({ type: 'frame', id: 1, frame: f as unknown as VideoFrame, run: bits })
  expect(f.close).toHaveBeenCalledOnce()
  expect(replies).toHaveLength(1)
  return replies[0]
}

it('P-WK1: a slot inside its lostMs gives a length-0 field; each return moves its place', async () => {
  // handR unscripted: never seen
  expect(await send({ type: 'init', model: 'points', delegate: 'CPU', base: '/', script: { handL: [100, 200], face: [100, 200, 150] } }))
    .toEqual([{ type: 'ready', info: 'points synthetic', edges: EDGES }])
  const a = await run(50) // handL seen (0–100 of 300), the face lost (seen 150–250)
  expect(a).toMatchObject({ type: 'points', id: 1, handed: Uint8Array.of(0), score: Float32Array.of(1) })
  expect([a.hands.length, a.world.length, a.face.length, a.mouth]).toEqual([63, 63, 0, undefined])
  const b = await run(200) // handL lost, the face seen
  expect([b.hands.length, b.handed.length, b.world.length, b.face.length, b.mouth]).toEqual([0, 0, 0, 478 * 3, 0.5])
  const c = await run(350) // handL's next period
  expect(c.hands.length).toBe(63)
  expect(c.hands[0]).not.toBeCloseTo(a.hands[0])
})

it('P-WK1: a family outside `run` has no field; a run of both has world and mouth', async () => {
  await send({ type: 'init', model: 'points', delegate: 'CPU', base: '/', script: { handL: [1, 0], handR: [1, 0], face: [1, 0] } })
  const keys = async (bits?: number) => Object.keys(await run(10, bits)).sort()
  expect(await keys(HANDS)).toEqual(['handed', 'hands', 'id', 'ms', 'score', 'type', 'world'])
  expect(await keys(FACE)).toEqual(['face', 'id', 'mouth', 'ms', 'type'])
  const both = await run(10) // no run bits: every loaded family
  expect([both.hands.length, both.world.length, both.handed, both.face.length, both.mouth]).toEqual([126, 126, Uint8Array.of(0, 1), 478 * 3, 0.5])
  await send({ type: 'init', model: 'points', delegate: 'CPU', base: '/', fam: HANDS, script: { face: [1, 0] } })
  expect(await keys()).toEqual(['handed', 'hands', 'id', 'ms', 'score', 'type', 'world']) // the face is not loaded
  expect(await keys(FACE)).toEqual(['id', 'ms', 'type'])
})

it('P-WK1: a throw in the points arm closes the frame and answers an error', async () => {
  await send({ type: 'init', model: 'points', delegate: 'CPU', base: '/', script: {} })
  const reply = await run(0, undefined, () => {
    throw new Error('torn frame')
  })
  expect(reply).toEqual({ type: 'error', msg: expect.stringContaining('torn frame') })
})

it('the points arm: Hand + Face on the CPU, a canvas each; one run mapped; glloss@2 → the poll answers an error', async () => {
  mp.made.length = mp.canvases.length = 0
  expect(await send({ type: 'init', model: 'points', delegate: 'GPU', base: '/', fault: 'glloss@2' })).toEqual([{ type: 'ready', info: 'points CPU', edges: EDGES }])
  expect(mp.made).toEqual(['/models/hand_landmarker.task CPU canvas', '/models/face_landmarker.task CPU canvas'])
  const [hc, fc] = mp.canvases
  expect(hc).not.toBe(fc)
  const r = await run(0)
  expect(hc.getContext).not.toHaveBeenCalled() // no poll before the task's first run (it would make the context)
  expect(r).toMatchObject({ type: 'points', handed: Uint8Array.of(1), score: Float32Array.of(0.9), mouth: 0.7 })
  expect(r).toMatchObject({ smile: .625, frown: .125, browDown: .05, pucker: .6 })
  expect([r.hands.length, r.world.length, r.face.length]).toEqual([63, 63, 478 * 3])
  expect(await run(33)).toEqual({ type: 'error', msg: 'points context lost: hands' })
})

it.each(['hand_landmarker.task', 'face_landmarker.task'])('the file check names a missing %s: "Model missing"', async (file) => {
  mp.missing = file
  const head = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => new Response(null, { status: String(url).endsWith(file) ? 404 : 200 }))
  expect(await send({ type: 'init', model: 'points', delegate: 'CPU', base: '/' })).toEqual([{ type: 'error', msg: 'Model missing: run `node scripts/models.mjs`' }])
  head.mockRestore()
  mp.missing = ''
})
