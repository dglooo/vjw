// The segmentation side (plan_camera S0.2 + S0.4, design Variant B): the only place a model lives. A
// model is one function, no classes. The module runs in the dedicated worker only (classic, G1; the R0-Mac
// ruling: worker host). Models (S1.2a prune, design § Ruling §5): `synthetic` (the deterministic
// ellipse — the plumbing check), `multiclass` (the app's since the camera cutout bench 2026-12-11: selfie multiclass
// 256×256 on the GPU delegate, person = smooth.ts person(); it holds raised arms, IoU .85 vs .72; any GPU failure — init,
// a lost context, a throw — hands over to `selfie` on the CPU in place, see fallback()), `selfie` (landscape, input
// 144×256) and `pose-lite`
// (PoseLandmarker lite, the K6 runner-up: `outputSegmentationMasks`, the FULL frame — no pose in the frame
// yields a 1×1 empty mask, so a person-free clip measures degenerate, not broken). The `delegate: 'GPU'`
// init field stays (the PC fallback). VIDEO mode with a monotonic stamp; the result is area-downsampled to
// ≤320×180 and quantized before posting.
// The module closes every frame it is sent (design risk 2: an unclosed VideoFrame starves the buffer pool).
// `points` (plan_camera_tracking S3.1, a second worker instance): Hand + Face landmarkers on the CPU, or a scripted
// synthetic arm; the reply is a PointsMsg (points.ts).
import type { FaceLandmarker, HandLandmarker, ImageSegmenter, MPMask, PoseLandmarker } from '@mediapipe/tasks-vision'
import type { PointsMsg } from './points'
import { downsample, person, quantize, stats } from './smooth'
import type { MaskStats } from './smooth'
import { FACE, HANDS } from './users'

export type ModelId = 'synthetic' | 'multiclass' | 'selfie' | 'pose-lite' | 'points'
/** The points arm's synthetic script: per slot [seenMs, lostMs, phaseMs], on the frame's timestamp. */
export type PtsScript = Partial<Record<'handL' | 'handR' | 'face', [seenMs: number, lostMs: number, phaseMs?: number]>>
// fault: probe-only (S1.2b); fam (HANDS | FACE, users.ts), script and run: points only
export type ToWorker = { type: 'init'; model: ModelId; delegate: 'CPU' | 'GPU'; base: string; fault?: string; fam?: number; script?: PtsScript }
  | { type: 'frame'; id: number; frame: VideoFrame; run?: number }
  | { type: 'close' }
export type FromWorker = { type: 'ready'; info: string; edges?: { hand: Uint16Array; face: Uint16Array } } | { type: 'error'; msg: string }
  // data is a fresh buffer (quantize/downsample) — transferable, and a TexImageSource on the other side
  | { type: 'mask'; id: number; w: number; h: number; data: Uint8Array<ArrayBuffer>; ms: number; stats: MaskStats }
  | PointsMsg
type Post = (f: FromWorker, t?: Transferable[]) => void
type Model = (frame: VideoFrame) => Promise<{ data: Uint8Array | Float32Array; w: number; h: number }>

const MAXW = 320, MAXH = 180 // the ≤64 KB mask (G4, G5)

let model: Model | null = null
let seg: ImageSegmenter | null = null
let pose: PoseLandmarker | null = null
let stamp = 0 // the monotonic VIDEO-mode clock (a looping clip's media time jumps back)
let n = 0 // the synthetic's frame counter
let fault = '' // probe-only (S1.2b, ?camprobe&fault=): the init message's, see faulty()
let seen = 0 // frames since init: the fault's N
let canvas: OffscreenCanvas | undefined // the GPU delegate's: MediaPipe's own context (glloss@N, lost())
let base = '' // the init's: the fallback's model path
let gpuDefault = false // multiclass on the GPU serves: a lost context or a throw hands over to fallback()
// The points arm (S3.1): `fam` = its loaded families (HANDS | FACE), 0 in a mask worker. Each task has its own canvas
// (gpuCanvas's rule; the library makes its context there at the task's first run, on the CPU too); `ran` = the tasks
// that ran since init, so only their contexts are polled. `script`: the synthetic arm's (no model, no fetch).
type Fam = keyof typeof PT_FILE
let fam = 0
let hand: HandLandmarker | null = null
let face: FaceLandmarker | null = null
const ptCanvas: Partial<Record<Fam, OffscreenCanvas>> = {}
const ran = new Set<Fam>()
let script: PtsScript | null = null

/** The stand-in (plan CP0 TL;DR): an ellipse, area ≈ .12, whose centre drifts on a sine; every 90th frame
 *  is flooded and every 91st empty — the S1.1 gate must hold those (S0.2 shows them as flashes). */
const synthetic: Model = async () => {
  const w = 240, h = 135 // 16:9, already ≤320×180
  const i = ++n
  const data = new Float32Array(w * h)
  if (i % 90 === 0) data.fill(1)
  else if (i % 91 === 0) return { data, w, h }
  else {
    const cx = 0.5 + 0.28 * Math.sin((2 * Math.PI * i) / 180)
    const cy = 0.5 + 0.22 * Math.sin((2 * Math.PI * i) / 120 + 1.3)
    // π·(a/W)·(b/H) = .12 → a = .22·W, b = .12/(π·.22)·H
    const ax = 0.22 * w, ay = (0.12 / (Math.PI * 0.22)) * h
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - cx * w) / ax
        const dy = (y + 0.5 - cy * h) / ay
        const d2 = dx * dx + dy * dy
        data[y * w + x] = d2 < 1 ? 1 - 0.25 * d2 : 0 // soft edge; the mean stays ≈ .12
      }
  }
  return { data, w, h }
}

// ImageSegmenter (S0.2): the model file + the input size the docs' table lists (the mask comes back
// pixel-aligned to that input). Person = confidence mask 0.
const SELFIE = { file: 'selfie_segmenter_landscape.tflite', iw: 256, ih: 144 }
// multiclass: a 456×256 resize keeps the model's 256 rows on a 16:9 frame (the bench's input); the mask comes back
// 456×256, downsampled to ≤320×180 below
const MULTI = { file: 'selfie_multiclass_256x256.tflite', iw: 456, ih: 256 }
const POSE_FILE = 'pose_landmarker_lite.task'
const PT_FILE = { hands: 'hand_landmarker.task', face: 'face_landmarker.task' }
const FILE: Record<Exclude<ModelId, 'synthetic'>, string[]> = { multiclass: [MULTI.file], selfie: [SELFIE.file], 'pose-lite': [POSE_FILE], points: Object.values(PT_FILE) }

const stampNow = () => (stamp = Math.max(performance.now(), stamp + 1))

/** An ImageSegmenter model on the frame resized to iw×ih; `pick` maps its confidence masks to the person (a copy). */
const segModel =
  (iw: number, ih: number, pick: (masks: MPMask[]) => Float32Array): Model =>
  async (frame) => {
    const bmp = await createImageBitmap(frame, { resizeWidth: iw, resizeHeight: ih })
    const res = seg!.segmentForVideo(bmp, stampNow())
    bmp.close()
    // S0.2 leak, fixed in S0.4: every unclosed MPMask pins a GL texture in the wasm context (close() is
    // the deleteTexture) — MediaPipe's leak detector logged it since S0.2. The data is a copy (readPixels),
    // so closing right after is safe. (The soak's 3.5 s stalls persist with this fix — a different cause.)
    try {
      const m = res.confidenceMasks
      if (!m?.[0]) throw new Error('segmenter: no confidence mask in the result')
      return { data: pick(m), w: m[0].width, h: m[0].height }
    } finally {
      res.close()
    }
  }
const selfieModel = segModel(SELFIE.iw, SELFIE.ih, (m) => m[0].getAsFloat32Array()) // a copy (readPixels), not a view
const multiModel = segModel(MULTI.iw, MULTI.ih, (m) => person(m[0].getAsFloat32Array()))

// PoseLandmarker (S0.4): the FULL frame is the input (no crop/resize — the whole-body model); the
// segmentation mask comes off the first (only) pose.
const poseModel: Model = async (frame) => {
  const res = pose!.detectForVideo(frame, stampNow())
  const m = res.segmentationMasks?.[0]
  const out = m
    ? { data: m.getAsFloat32Array(), w: m.width, h: m.height } // a copy (readPixels), not a view
    : { data: new Float32Array(1), w: 1, h: 1 } // no pose in frame: an empty mask
  res.close() // as in selfieModel: the unclosed result pins its masks' GL textures in the wasm context
  return out
}

// the GPU delegate gets a private OffscreenCanvas context in the worker (W-*-gpu). It is the task's top-level `canvas`
// option, so MediaPipe's context IS this one (inside baseOptions it was ignored: glloss@N hit an unused canvas).
const gpuCanvas = (delegate: 'CPU' | 'GPU') => (canvas = delegate === 'GPU' ? new OffscreenCanvas(1, 1) : undefined)
const lost = () => !!canvas?.getContext('webgl2')?.isContextLost()

/** The CPU fallback (camera cutout): multiclass on the GPU failed — its init, a lost context, a throw — so the selfie
 *  landscape serves on the CPU, in place, no user action. Returns the new ready info. */
async function fallback(why: string) {
  seg?.close()
  seg = null
  gpuDefault = false
  seg = await makeSeg(base, 'CPU', SELFIE.file)
  model = selfieModel
  console.warn(`segment.worker: ${why}, the selfie on the CPU takes over`)
  return `selfie CPU (fallback: ${why})`
}

/** Probe-only faults (S1.2b; K-1 T1a–T1c, matrix B1–B5, B20): `throw@N` frame N throws once, `hang@N` no answer from
 *  frame N on, `dead` every frame throws, `crash@N` an uncaught throw (the page's onerror), `close@N` self.close() (no
 *  event), `glloss@N` the GPU delegate's context (a points worker: the hand task's) is lost at frame N. Returns true
 *  when the frame is swallowed. */
function faulty(frame: VideoFrame): boolean {
  const [kind, at] = fault.split('@')
  const i = ++seen
  const hit = kind === 'dead' || i === +at
  if (kind === 'glloss') {
    if (hit) (fam ? ptCanvas.hands : canvas)?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
    return false
  }
  if (!hit && !(kind === 'hang' && i > +at)) return false
  frame.close()
  if (kind === 'throw' || kind === 'dead') throw new Error(`fault ${kind} at frame ${i}`) // → an error reply
  if (kind === 'crash')
    setTimeout(() => {
      throw new Error(`fault crash at frame ${i}`)
    })
  if (kind === 'close') self.close()
  return true
}

async function makeSeg(base: string, delegate: 'CPU' | 'GPU', file: string) {
  const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision')
  const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe`) // the postinstall copy (D7: localhost only)
  return ImageSegmenter.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: `${base}models/${file}`, delegate },
    canvas: gpuCanvas(delegate),
    runningMode: 'VIDEO',
  })
}

async function makePose(base: string, delegate: 'CPU' | 'GPU', file: string) {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe`)
  return PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: `${base}models/${file}`, delegate },
    canvas: gpuCanvas(delegate),
    runningMode: 'VIDEO',
    numPoses: 1,
    outputSegmentationMasks: true,
  })
}

// --- The points arm (S3.1; design _f, rev 2 §R1; ported from spike D2 18d7e99 makePoints / ptCanvas / ptLost).
type Run = Omit<PointsMsg, 'type' | 'id' | 'ms'>

/** `init`: the tasks of `fam` (default HANDS | FACE) on the CPU, each with its own canvas as the top-level option; with
 *  a script, no model and no fetch. `ready` carries the package's edge lists as flat index pairs (PP6). */
async function initPoints(m: Extract<ToWorker, { type: 'init' }>): Promise<FromWorker> {
  const mp = await import('@mediapipe/tasks-vision')
  const bits = m.fam ?? (HANDS | FACE)
  if (m.script) script = m.script
  else {
    const fileset = await mp.FilesetResolver.forVisionTasks(`${m.base}mediapipe`)
    const opt = (k: Fam) => ({
      baseOptions: { modelAssetPath: `${m.base}models/${PT_FILE[k]}`, delegate: 'CPU' as const },
      canvas: (ptCanvas[k] = new OffscreenCanvas(1, 1)),
      runningMode: 'VIDEO' as const,
    })
    if (bits & HANDS) hand = await mp.HandLandmarker.createFromOptions(fileset, { ...opt('hands'), numHands: 2 })
    if (bits & FACE) face = await mp.FaceLandmarker.createFromOptions(fileset, { ...opt('face'), numFaces: 1, outputFaceBlendshapes: true })
  }
  fam = bits
  const pairs = (c: { start: number; end: number }[]) => Uint16Array.from(c.flatMap((e) => [e.start, e.end]))
  const edges = { hand: pairs(mp.HandLandmarker.HAND_CONNECTIONS), face: pairs(mp.FaceLandmarker.FACE_LANDMARKS_TESSELATION) }
  return { type: 'ready', info: `points ${m.script ? 'synthetic' : 'CPU'}`, edges }
}

function closePoints() {
  hand?.close()
  face?.close()
  hand = face = null
  fam = 0
  ran.clear()
  script = null
}

/** One points run on the full frame: the families of `run`, one after the other. A family that did not run has no
 *  field; length 0 = it ran and found nothing. Fresh buffers, transferred. Before it, the poll: a lost context of a task
 *  that ran answers `error` (no rebuild in place; the page's lane fails the host). */
function runPoints(f: VideoFrame, id: number, run: number, post: Post) {
  const lostK = [...ran].find((k) => ptCanvas[k]!.getContext('webgl2')?.isContextLost())
  if (lostK) return post({ type: 'error', msg: `points context lost: ${lostK}` })
  const t0 = performance.now()
  const r = script ? scripted(script, f.timestamp / 1000, run) : detect(f, run)
  const bufs = [r.hands, r.handed, r.score, r.world, r.face].flatMap((a) => (a ? [a.buffer as ArrayBuffer] : [])) // fresh, never shared
  post({ type: 'points', id, ms: performance.now() - t0, ...r }, bufs)
}

const xyz = (pts: { x: number; y: number; z: number }[][]) => Float32Array.from(pts.flat().flatMap((p) => [p.x, p.y, p.z]))

function detect(f: VideoFrame, run: number): Run {
  const r: Run = {}
  if (run & HANDS && hand) {
    const res = hand.detectForVideo(f, stampNow())
    ran.add('hands')
    r.hands = xyz(res.landmarks)
    r.world = xyz(res.worldLandmarks)
    r.handed = Uint8Array.from(res.handedness, (c) => (c[0]?.categoryName === 'Right' ? 1 : 0))
    r.score = Float32Array.from(res.handedness, (c) => c[0]?.score ?? 0)
  }
  if (run & FACE && face) {
    const res = face.detectForVideo(f, stampNow())
    ran.add('face')
    r.face = xyz(res.faceLandmarks)
    const shapes = res.faceBlendshapes[0]?.categories
    if (shapes) {
      const score = (name: string) => shapes.find(c => c.categoryName === name)?.score ?? 0
      const both = (name: string) => (score(name + 'Left') + score(name + 'Right')) / 2
      r.mouth = score('jawOpen')
      r.smile = both('mouthSmile')
      r.frown = both('mouthFrown')
      r.browDown = both('browDown')
      r.pucker = score('mouthPucker')
    }
  }
  return r
}

/** The synthetic arm at frame time `t` ms: a scripted slot is seen for seenMs, then lost for lostMs, periodic from
 *  phaseMs; each period starts with a return and moves the slot's place. An unscripted slot is never seen. */
function scripted(s: PtsScript, t: number, run: number): Run {
  const at = (['handL', 'handR', 'face'] as const).map((k, i) => {
    const [on, off, phase = 0] = s[k] ?? [0, 1]
    const p = Math.floor((t - phase) / (on + off)) // the period
    return t - phase - p * (on + off) < on ? [0.1 + 0.3 * i + 0.1 * (p & 1), 0.3 + 0.2 * (p & 1)] : null
  })
  const r: Run = {}
  if (run & HANDS) {
    const seen = [0, 1].filter((i) => at[i]) // handed 0 = handL
    r.hands = Float32Array.from(seen.flatMap((i) => grid(21, at[i]!)))
    r.world = Float32Array.from(seen.flatMap(() => grid(21, [0, 0])))
    r.handed = Uint8Array.from(seen)
    r.score = Float32Array.from(seen, () => 1)
  }
  if (run & FACE) {
    r.face = Float32Array.from(at[2] ? grid(478, at[2]) : [])
    if (at[2]) r.mouth = 0.5
  }
  return r
}

/** n synthetic points: a square grid .15 wide from (x, y), z 0. */
function grid(n: number, [x, y]: number[]) {
  const w = Math.ceil(Math.sqrt(n))
  return Array.from({ length: n }, (_, i) => [x + (0.15 * (i % w)) / w, y + (0.15 * Math.floor(i / w)) / w, 0]).flat()
}

// Only the worker realm wires itself up below: the page imports types only (setting window.onmessage would clobber
// its own handler) and vitest (node) imports dispatch() for its tests.
const WORKER = 'importScripts' in globalThis

// The tsconfig's lib has no WebWorker types (it types `self` as Window); this is the worker's own surface:
// postMessage takes (message, Transferable[]).
const ctx = globalThis as unknown as {
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null
  postMessage(message: FromWorker, transfer?: Transferable[]): void
  import?: (url: string) => Promise<unknown>
}

// D7 (localhost only): tasks-vision 1.2.2 carries a usage logger that POSTs to
// https://odml.pa.googleapis.com/v1/log once a minute (vision_bundle's logger class; S0.3 took it for
// Chrome's own telemetry, the S1.2a B17 run caught it). The worker refuses every foreign fetch: the logger
// catches the rejection, stops its timer and prints nothing; the wasm and the models stay same-origin.
if (WORKER) {
  const fetch0 = self.fetch.bind(self)
  self.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), self.location.href)
    return url.origin === self.location.origin ? fetch0(input, init) : Promise.reject(new Error(`segment.worker: foreign fetch refused (D7): ${url.origin}`))
  }
}

// MediaPipe's loader loads the self-hosted wasm glue: on the main thread a classic <script> tag (Vite
// serves /public untransformed — verified in vision_bundle's Ph), in a worker importScripts (which throws
// in a module worker, G1) → the `self.import` fallback, which Vite dev poisons for /public files. The shim
// honours the loader's self.import check first: fetch the glue and run it in global scope, where its UMD
// top-level `var ModuleFactory` lands on self (the code is same-origin, self-hosted by postinstall — D7).
if (WORKER && !ctx.import)
  ctx.import = async (url) => {
    if (/vision_wasm_internal\.js(\?.*)?$/.test(url)) {
      ;(0, eval)(await (await fetch(url)).text())
      return {}
    }
    return import(/* @vite-ignore */ url)
  }

/** One ToWorker message; `post` carries the FromWorker reply (the mask buffer transferred). */
export async function dispatch(m: ToWorker, post: Post): Promise<void> {
  try {
    if (m.type === 'init') {
      n = 0
      stamp = 0
      fault = m.fault ?? ''
      seen = 0
      seg?.close()
      seg = null
      pose?.close()
      pose = null
      closePoints()
      base = m.base
      gpuDefault = false
      const v = m.model
      let info = `${v} ${m.delegate}`
      if (v === 'synthetic') model = synthetic
      else if (v === 'multiclass') {
        try {
          seg = await makeSeg(m.base, m.delegate, MULTI.file)
          model = multiModel
          gpuDefault = m.delegate === 'GPU'
        } catch (err) {
          if (m.delegate !== 'GPU') throw err
          info = await fallback(`GPU init: ${String(err).split('\n')[0]}`)
        }
      } else if (v === 'selfie') {
        seg = await makeSeg(m.base, m.delegate, SELFIE.file)
        model = selfieModel
      } else if (v === 'pose-lite') {
        pose = await makePose(m.base, m.delegate, POSE_FILE)
        model = poseModel
      } else if (v === 'points') return post(await initPoints(m))
      else throw new Error(`${v} is not a model`)
      post({ type: 'ready', info })
    } else if (m.type === 'frame') {
      if (!model && !fam) {
        m.frame.close()
        post({ type: 'error', msg: 'frame before init' })
        return
      }
      if (fault && faulty(m.frame)) return
      if (fam) {
        try {
          runPoints(m.frame, m.id, (m.run ?? fam) & fam, post)
        } finally {
          m.frame.close()
        }
        return
      }
      if (gpuDefault && lost()) post({ type: 'ready', info: await fallback('GPU context lost') })
      const t0 = performance.now()
      let r: Awaited<ReturnType<Model>>
      try {
        r = await model!(m.frame)
      } catch (err) {
        if (!gpuDefault) throw err
        post({ type: 'ready', info: await fallback(`GPU: ${String(err).split('\n')[0]}`) })
        r = await model!(m.frame) // this frame again, on the CPU
      } finally {
        m.frame.close()
      }
      let data: Uint8Array<ArrayBuffer> = r.data instanceof Float32Array ? quantize(r.data) : (r.data as Uint8Array<ArrayBuffer>)
      const scale = Math.min(MAXW / r.w, MAXH / r.h, 1)
      let w = r.w, h = r.h
      if (scale < 1) {
        w = Math.round(r.w * scale)
        h = Math.round(r.h * scale)
        data = downsample(data, r.w, r.h, w, h)
      }
      post({ type: 'mask', id: m.id, w, h, data, ms: performance.now() - t0, stats: stats(data, w, h) }, [data.buffer])
    } else if (m.type === 'close') {
      seg?.close()
      seg = null
      pose?.close()
      pose = null
      model = null
      closePoints()
    }
  } catch (err) {
    let msg = String(err instanceof Error ? err.stack ?? err.message : err)
    if (m.type === 'init' && m.model !== 'synthetic' && !m.script) {
      // K-1 rule 5 (K-12): a missing model is never silent; nor is the postinstall fileset (S1.4, B18): the same remedy
      const files = [...FILE[m.model].map((f) => `${m.base}models/${f}`), `${m.base}mediapipe/vision_wasm_internal.js`]
      if (!(await Promise.all(files.map(served))).every(Boolean)) msg = 'Model missing: run `node scripts/models.mjs`'
    }
    post({ type: 'error', msg })
  }
}

/** A same-origin file is there: Vite (dev and preview) answers a missing one with its index.html, 200 text/html. */
async function served(url: string) {
  try {
    const r = await fetch(url, { method: 'HEAD' })
    return r.ok && !r.headers.get('content-type')?.includes('text/html')
  } catch {
    return false
  }
}

if (WORKER)
  ctx.onmessage = (e: MessageEvent<ToWorker>) => {
    void dispatch(e.data, (f, t) => ctx.postMessage(f, t))
  }
