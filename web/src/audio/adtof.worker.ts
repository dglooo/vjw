import * as ort from 'onnxruntime-web/wasm'
import wasmPath from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { adtofWindow, pickEvents, retainCore, SAMPLES_PER_FRAME } from './adtofEvents'
import type { AdtofReply, AdtofRequest } from './adtofEvents'

const base = new URL(import.meta.env.BASE_URL, location.origin)
const model = new URL('models/adtof/adtof_frame_rnn.onnx', base)
const wasm = new URL(wasmPath, base)
ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = { wasm: wasm.href }

// One worker per file. The caller terminates it on cancellation, error or final reply.
let session: ort.InferenceSession | undefined
let joined: Float32Array
let activeJob: number | undefined
let nextFrame = 0

async function run({ job, startFrame, totalFrames, pcm, final }: AdtofRequest): Promise<AdtofReply> {
  const { left, end, right } = adtofWindow(startFrame, totalFrames)
  const expected = (right - left) * SAMPLES_PER_FRAME
  if (!Number.isInteger(totalFrames) || totalFrames <= 0 || totalFrames > 60000
    || startFrame < 0 || startFrame !== nextFrame || startFrame >= totalFrames || final !== (end === totalFrames)
    || (joined && (activeJob !== job || joined.length !== totalFrames * 3))
    || !(pcm instanceof Float32Array) || pcm.length > expected
    || pcm.length <= expected - SAMPLES_PER_FRAME || (right < totalFrames && pcm.length !== expected)) {
    throw new Error('Invalid ADTOF window')
  }
  nextFrame = -1 // no second window until this one has completed
  if (!session) {
    if (model.origin !== location.origin || wasm.origin !== location.origin) throw new Error('ADTOF requires local assets')
    activeJob = job
    joined = new Float32Array(totalFrames * 3)
    session = await ort.InferenceSession.create(model.href, { executionProviders: ['wasm'] })
  }

  const waveform = new ort.Tensor('float32', pcm, [1, pcm.length])
  try {
    const outputs = await session.run({ waveform })
    try {
      const { activations } = outputs
      retainCore(joined, startFrame, activations.dims, activations.data)
    } finally {
      for (const output of Object.values(outputs)) output.dispose()
    }
  } finally {
    waveform.dispose()
  }
  if (final) return { job, events: pickEvents(joined) }
  nextFrame = end
  return { job, nextFrame }
}

self.onmessage = async ({ data }: MessageEvent<AdtofRequest>) => {
  try {
    self.postMessage(await run(data))
  } catch (error) {
    self.postMessage({ job: data.job, error: String(error) } satisfies AdtofReply)
  }
}
