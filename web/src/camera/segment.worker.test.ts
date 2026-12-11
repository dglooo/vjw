// Camera cutout (bench 2026-12-11): the app's model is multiclass on the GPU; a GPU init failure hands over to the selfie
// on the CPU inside the worker, a ready reply (no error, no user action). MediaPipe is mocked: dispatch() only.
// The lost-context path (glloss@N) needs a real WebGL context: the browser fault run covers it.
import { expect, it, vi } from 'vitest'

const mp = vi.hoisted(() => ({ gpuFails: false, made: [] as string[] }))
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: async () => ({}) },
  ImageSegmenter: {
    createFromOptions: async (_: unknown, o: { baseOptions: { modelAssetPath: string; delegate: string } }) => {
      mp.made.push(`${o.baseOptions.modelAssetPath} ${o.baseOptions.delegate}`)
      if (o.baseOptions.delegate === 'GPU' && mp.gpuFails) throw new Error('no WebGL2')
      return { close() {} }
    },
  },
}))
vi.stubGlobal('OffscreenCanvas', class {})
const { dispatch } = await import('./segment.worker')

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
