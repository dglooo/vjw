// Camera/clip sources + the segmentation host (plan_camera S0.1–S0.4, S1.2b; the CP1 contract rev 2). Each open source, a
// device or a clip, plays in its own hidden <video> attached to the document; at most one is on air, where air() puts it
// (plan_multicam S3.1, S3.3).
// Each new frame of that one (requestVideoFrameCallback) uploads into
// cam.tex at once while no host is ready; with a ready host a clone goes to it when it is idle (the worker closes it),
// and host.ts shows() picks the frames that upload: with ALIGN (D2) the ones sent, so the image runs at most one mask
// ahead of its mask and never waits for it (the Osmo lag, 2026-12-13). tick(), once per rAF in app.ts before render(),
// owns the rest: the host's life (one while mask users > 0 && cam.live; RECYCLE's make-before-break; retire, K-6, K-11)
// and the GL: the mask, the EMA pass at the gate's k, the FGF, the cam.ref pass (K-5). The host is the dedicated
// segment.worker (the R0-Mac ruling). The upload rule is milkdrop/native.ts's copy(): texImage2D, then texSubImage2D
// while the size holds. A second lane (plan_camera_tracking S3.3) runs a points host (Hand + Face) on a clone of each
// shown frame while need() > 0 && cam.live; with the points switch off it is never wanted. tick() uploads the points
// into cam.hands / cam.face (S4.3).
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo } from 'twgl.js'
import { fullscreenProgram, gl, stage } from '../gl/engine'
import type { LightGate } from '../lightGate'
import { store, type UiSnapshot } from '../store'
import { geomOf, grabInit, type Crop } from './crop'
import { RECYCLE_MS, route } from './host'
import { accept, idle, life, type Host, type Lane } from './lane'
import { halfToU8 } from './metrics'
import * as P from './points'
import { AREA_MAX, FGF_EPS, FGF_R, gate } from './smooth'
import type { Gate, MaskStats } from './smooth'
import { count, FACE, HANDS, need, setPoints } from './users'
import { coverFit } from './xf'
import SegmentWorker from './segment.worker.ts?worker' // classic (G1): see vite.config's worker.format
import type { FromWorker, ModelId, PtsScript, ToWorker } from './segment.worker'

type MaskMsg = Extract<FromWorker, { type: 'mask' }>
// Vitest (node) imports this module (S1.2b item 5: gl/live.ts and scenes/camera.ts import cam): no page and no GL
// there, so nothing below touches either at import; the GL fields stay undefined and nothing draws with them.
const DOM = typeof document !== 'undefined'
const EMPTY: MaskStats = { area: 0, cx: 0, cy: 0, box: [0, 0, 0, 0] }
const REF_TAU = 1000 // ms: cam.ref's time constant (K-5, τ ≈ 1 s)

// The FGF's targets (glSide): a, b at mask res (half float, filterable for fgfOut's bilinear read) and q at the frame's res.
const FGF_AB = DOM ? [{ internalFormat: gl.RG16F, format: gl.RG, type: gl.HALF_FLOAT }] : []
const FGF_Q = DOM ? [{ internalFormat: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE }] : []
const LUM = 'float lum(vec2 uv) { return dot(texture(uCam, uv).rgb, vec3(0.2126, 0.7152, 0.0722)); }'
// The points' texel rows (tracking P7 rev 2, points.ts pack()): cam.hands 21 × 3, cam.face 1024 × 4, RGBA floats
const PH = new Float32Array(21 * 3 * 4), PF = new Float32Array(1024 * 4 * 4)

/** The GL side, built once at import: cam.tex, the raw mask, two ping-pongs in one format (D2's mask EMA at mask res;
 *  K-5's cam.ref 1×1: R the slow EMA of the frame's mean luma, G this frame's mean) and their passes; the points'
 *  textures at their full size (fx/lib/points.glsl reads them by texelFetch). */
function glSide() {
  const float = !!gl.getExtension('EXT_color_buffer_float') // the engine's HALF rule: RG16F, RGBA8 (k ≥ .25) otherwise (D2)
  const attach = [float ? { internalFormat: gl.RG16F, format: gl.RG, type: gl.HALF_FLOAT } : { format: gl.RGBA, type: gl.UNSIGNED_BYTE }]
  const tex = () => createTexture(gl, { minMag: gl.LINEAR, wrap: gl.CLAMP_TO_EDGE, auto: false })
  const pair = () => [createFramebufferInfo(gl, attach, 1, 1), createFramebufferInfo(gl, attach, 1, 1)] // zero-filled
  const f32 = (src: Float32Array, width: number, height: number) => createTexture(gl, { src, width, height, internalFormat: gl.RGBA32F, minMag: gl.NEAREST, wrap: gl.CLAMP_TO_EDGE, auto: false })
  return {
    float,
    attach,
    tex: tex(),
    raw: tex(),
    ema: pair(),
    ref: pair(),
    hands: f32(PH, 21, 3), // zero-filled (PH, PF are all 0 at import)
    face: f32(PF, 1024, 4),
    // `ema = mix(ema, tent(raw), k)`, one pass at mask res, only when a mask arrived (D2). The 3×3 tent (4 bilinear
    // taps on the texel corners) is for every mask reader: one tap of the near-binary mask, through the readers'
    // smoothstep, cuts a staircase of its texels (≈ 7 px at 1728 wide) and turns the model's unsure checker into blocks.
    // The Fast Guided Filter (He & Sun 2015, Alg. 2; the camera cutout bench, 2026-12-11): the EMA mask refined against
    // the camera frame, so every mask user gets the frame's edges. fgfAB: at mask res, the (2R+1)² box stats of the guide
    // I (the frame's luma averaged over each mask texel, 4 bilinear taps) and the mask p, then a, b in fp32 (no fp16
    // cancellation); fgfBox: their box means; fgfOut: q = ā·I + b̄ at the frame's res, the one full-res pass. Float only.
    fgf: float ? { ab: createFramebufferInfo(gl, FGF_AB, 1, 1), box: createFramebufferInfo(gl, FGF_AB, 1, 1), out: createFramebufferInfo(gl, FGF_Q, 1, 1) } : null,
    fgfAB: fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uCam;
uniform sampler2D uMask;
uniform vec2 uRes;
uniform float uEps;
out vec4 outColor;
${LUM}
void main() {
  vec2 t = 1.0 / uRes, q = 0.25 * t;
  float n = 0.0, mI = 0.0, mp = 0.0, mII = 0.0, mIp = 0.0;
  for (int y = -${FGF_R}; y <= ${FGF_R}; y++)
    for (int x = -${FGF_R}; x <= ${FGF_R}; x++) {
      vec2 uv = (gl_FragCoord.xy + vec2(x, y)) * t;
      if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) continue; // the box shrinks at the border
      float I = 0.25 * (lum(uv - q) + lum(uv + q) + lum(uv + vec2(q.x, -q.y)) + lum(uv - vec2(q.x, -q.y)));
      float p = texture(uMask, uv).r;
      n += 1.0;
      mI += I;
      mp += p;
      mII += I * I;
      mIp += I * p;
    }
  mI /= n; mp /= n; mII /= n; mIp /= n;
  float a = (mIp - mI * mp) / (mII - mI * mI + uEps);
  outColor = vec4(a, mp - a * mI, 0.0, 1.0);
}`),
    fgfBox: fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uAB;
uniform vec2 uRes;
out vec4 outColor;
void main() {
  vec2 t = 1.0 / uRes, s = vec2(0.0);
  float n = 0.0;
  for (int y = -${FGF_R}; y <= ${FGF_R}; y++)
    for (int x = -${FGF_R}; x <= ${FGF_R}; x++) {
      vec2 uv = (gl_FragCoord.xy + vec2(x, y)) * t;
      if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) continue;
      s += texture(uAB, uv).rg;
      n += 1.0;
    }
  outColor = vec4(s / n, 0.0, 1.0);
}`),
    fgfOut: fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uCam;
uniform sampler2D uAB;
uniform vec2 uRes;
out vec4 outColor;
${LUM}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, ab = texture(uAB, uv).rg; // ā, b̄ up-sampled bilinearly
  outColor = vec4(clamp(ab.x * lum(uv) + ab.y, 0.0, 1.0), 0.0, 0.0, 1.0);
}`),
    emaPass: fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uRaw;
uniform sampler2D uEma;
uniform float uK;
uniform vec2 uRes;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, t = 0.5 / uRes;
  float raw = 0.25 * (texture(uRaw, uv - t).r + texture(uRaw, uv + t).r + texture(uRaw, uv + vec2(t.x, -t.y)).r + texture(uRaw, uv - vec2(t.x, -t.y)).r);
  float v = mix(texture(uEma, uv).r, raw, uK);
  outColor = vec4(v, 0.0, 0.0, 1.0);
}`),
    // one fragment: the mean Rec. 709 luma of a 16×9 grid of cam.tex taps, and its slow EMA (no CPU readback, K-5)
    refPass: fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uCam;
uniform sampler2D uRef;
uniform float uK;
out vec4 outColor;
void main() {
  float s = 0.0;
  for (int y = 0; y < 9; y++)
    for (int x = 0; x < 16; x++) s += dot(texture(uCam, (vec2(x, y) + 0.5) / vec2(16.0, 9.0)).rgb, vec3(0.2126, 0.7152, 0.0722));
  float l = s / 144.0;
  outColor = vec4(mix(texelFetch(uRef, ivec2(0), 0).r, l, uK), l, 0.0, 1.0);
}`),
  }
}
const G = DOM ? glSide() : (null as unknown as ReturnType<typeof glSide>)
let ei = 0 // the mask EMA's current target
let ri = 0 // cam.ref's current target

/** The CP1 contract (rev 2), + w/h: cam.tex's size (0 = no image). */
export const cam = {
  tex: G?.tex,
  mask: G?.ema[0].attachments[0] as WebGLTexture, // every user's mask: the FGF's output (float GPUs) or the EMA's current target; never null, all-zero until a mask (N-2)
  xf: new Float32Array(4),
  ref: G?.ref[0].attachments[0] as WebGLTexture, // 1×1: R the slow EMA (τ ≈ 1 s) of the mean luma, G this frame's mean
  hands: G?.hands, // the points (tracking S4.3): the toy channels `hands` and `face`, pack()'s rows, `a` = the slot's `on`
  face: G?.face,
  stats: EMPTY, // the last good mask's
  bits: null as { w: number; h: number; data: Uint8Array } | null, // that mask itself, here on the CPU: a scene finds an outline in it and never waits for the GPU
  live: false, // a source plays: a host may run (K-11)
  video: true, // the main-UI switch (Decision 1, S1.4): it hides the picture, the masks keep working
  error: null as string | null, // the last host failure, null after the next good mask (K-1)
  w: 0,
  h: 0,
}
export const CAM_KEY = 'vjw.camera' // the saved camera id, as audio/input.ts's 'vjw.device' (decision 7)

/** The overlay's camera line (S1.4): cam.live, cam.video and cam.error into the UI store, + p. store.patch skips a
 *  no-change, so onMask may call it per mask. */
function publish(p: Partial<UiSnapshot> = {}) {
  store.patch({ camLive: cam.live, camVideo: cam.video, camError: cam.error, ...p })
}

/** The main UI's "Video" switch (Decision 1): off hides the picture, the masks keep working. Session-only. */
export function setVideo(on: boolean) {
  if (!on && cam.video) {
    visibility++
    demandPair(false)
  }
  cam.video = on
  publish()
}

// Restricted profiles can deny even the localStorage getter at module load.
export function readCameraSetting(key: string) {
  try {
    return globalThis.localStorage?.getItem(key)
  } catch {
    return null
  }
}

export function saveCameraSetting(key: string, value: string | null) {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key)
    else globalThis.localStorage?.setItem(key, value)
  } catch {
    // The in-memory setting remains in force.
  }
}

const PTS_KEY = 'vjw.camPoints'
/** The points switch (tracking rev 2 §R5, D11; the Camera menu row, no key, no pad): the store, vjw.camPoints ('1', or
 *  no key) and users.ts setPoints, which nothing else calls. Off → need() 0 → the lane retires → stop(pts); the 13
 *  values beside `hands` and `face` read idle at once (L12: reset; onPoints steps no reply while need() is 0). */
export function setCamPoints(on: boolean) {
  store.patch({ camPoints: on })
  saveCameraSetting(PTS_KEY, on ? '1' : null)
  setPoints(on)
  if (!on) P.reset(pts)
}
if (readCameraSetting(PTS_KEY) === '1') setCamPoints(true) // at import; a missing key = off, the default
/** Upload path A/B (D1): &upload=frame|video, per-frame ms of the last ~10 s, cam.tex upload times (the probe's
 *  "the image holds"), rVFC captureTime presence (env). */
export const camStat = { path: 'video', ms: [] as number[], at: [] as number[], captureTime: false }
/** The active source, for the probe's env (camSettings/camCaps) and the overlay's status line. */
export const camSource = { kind: 'off' as 'off' | 'camera' | 'clip', settings: null as MediaTrackSettings | null, caps: null as MediaTrackCapabilities | null }
camStat.path = DOM && new URLSearchParams(location.search).get('upload') === 'frame' ? 'frame' : 'video'

/** The host side for the probe: the serving host's model (null = none) and ready info, the mask size, the per-mask
 *  clocks. recycleCount (the soak's `recycle`) is S0.4. */
export const camMask = {
  model: null as ModelId | null,
  ready: null as string | null,
  readyAt: null as number | null, // performance.now() of the serving host's ready (the probe's initMs/firstMaskMs)
  w: 0,
  h: 0,
  floatEma: G?.float,
  workerMs: [] as number[], // the model's ms (worker clock)
  mainMs: [] as number[], // per camera frame: the rVFC callback + onMask + tick's camera part (K-9, main clock)
  ts: [] as number[], // mask-arrival times (main clock) — the probe's maskFps
  recycleCount: 0, // the make-before-break swaps performed (the soak JSON's `recycle`)
  hosts: 0, // SegmentWorker constructions (__cam.hosts())
  frames: 0, // frames posted to a host (__cam.frames())
}
/** The host's model, read at each spawn: the app's is multiclass on the GPU (the camera cutout bench, 2026-12-11; the
 *  worker falls back to the selfie on the CPU by itself); the probe sets it per arm, and its &fault= (S1.2b) goes to the
 *  next spawn only (`dead` to every spawn). */
export const camHost = { model: 'multiclass' as ModelId, delegate: 'GPU' as 'CPU' | 'GPU', base: import.meta.env.BASE_URL, recycleMs: RECYCLE_MS, fault: '', ptsScript: undefined as PtsScript | undefined, ptsFault: '' }
/** The points lane for the probe (CP3): hosts spawned, frames posted, reply times (main clock), the model's ms (worker
 *  clock), its last failure until the next good reply, as the store's ptsError (cam.error stays the mask's). */
export const camPts = { hosts: 0, frames: 0, ts: [] as number[], ms: [] as number[], error: null as string | null }
/** The points' slots (points.ts): onPoints steps them, tick() moves their `on`. */
export const pts = P.create()
let ptsK = 0 // the points lane's frame count: runBits' k
// ?bench or ?camtimer (K-9): one GL timer query around tick's camera GL → camGpuMs (ms, one per frame with camera GL;
// the D6 budget is scene + this), one around the overlay's plate pass → camPlateMs (overlay S3.2, C2). ?camtimer: the
// ?bench page drives the scenes itself, so the overlay runner times the app under ?debug&camtimer. Without either flag
// no query is made. ponytail: no GPU_DISJOINT_EXT check (reading it clears it for the engine's poll); a power-state
// change can leave one bad sample.
const timer = DOM && /bench|camtimer/.test(location.search) ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null
const flight: { q: WebGLQuery; into: number[] }[] = []
export const camGpuMs: number[] = []
export const camPlateMs: number[] = []
/** ALIGN (design D2, host.ts shows()): on = a frame shows as it goes to the host, the mask trails the image by one mask
 *  period at most; off = every frame uploads at once, the mask trails by up to two. The probe flips it per arm (S0.3). */
export const camAlign = { on: true }
export const camGate: Gate = { area: 0, held: 0 } // S1.1: the gate's state — the EMA's k (D2); presence reads its area (D3)

// An rVFC stamp identifies a decoded image across looping clips, worker retries and source changes.
type Stamp = { id: number; gen: number; epoch: number; at: number; mediaTime: number }
type Request = { host: Host; request: number; stamp: Stamp; rgb?: VideoFrame }
let sent: Request | null = null
let fresh: (Request & { mask: MaskMsg }) | null = null
let raw: Stamp | null = null, pair: Stamp | null = null
let frameId = 0, epoch = 0, visibility = 0, refinedId = 0
let pairing = false, rawChecked = false
let revealing = false, tracked = false
let heldAt: number | null = null // holdAir(): when the clock of the picture on air stopped
const airNow = () => heldAt ?? performance.now()
/** The picture on air stays as valid as it is now, with its mask, while a take away from a lost source waits (response M3).
 *  More calls change nothing; the next upload, no source on air, or `false`, when no take waits any more, starts its clock
 *  again. */
export function holdAir(on = true) {
  heldAt = on ? airNow() : null
}
const expires = (s: Stamp) => airNow() - s.at >= 250
const current = (r: Request) => r.host === mask.slot && r.stamp.gen === rvcGen && r.stamp.epoch === epoch &&
  r.stamp.id > refinedId && !expires(r.stamp)

// A completed pair pins the texture until the next publication. The next raw upload uses the spare.
export const paired = { tex: cam.tex, w: 0, h: 0 }
let spare: typeof paired | null = null
function otherTexture() {
  spare ??= { tex: createTexture(gl, { minMag: gl.LINEAR, wrap: gl.CLAMP_TO_EDGE, auto: false }), w: 0, h: 0 }
  return spare
}

export function clipStatus() {
  const now = airNow()
  const rawAgeMs = raw ? now - raw.at : Infinity
  const ageMs = pair ? now - pair.at : Infinity
  const shown = cam.live && cam.video
  const maskReady = shown && pair?.gen === rvcGen && pair.epoch === epoch && pair.id === refinedId && ageMs < 250
  return {
    videoReady: shown && rawChecked && raw?.gen === rvcGen && rawAgeMs < 250,
    maskReady,
    subjectReady: maskReady && !camGate.held && cam.stats.area <= AREA_MAX && cam.stats.box[2] > 0,
    rawId: raw?.id ?? 0, rgbId: pair?.id ?? 0, pairId: pair ? refinedId : 0,
    rawAgeMs, ageMs, rawMediaTime: raw?.mediaTime ?? -1, mediaTime: pair?.mediaTime ?? -1, generation: rvcGen, epoch, visibility,
    take, // the generation that the last warm take made (air()); -1 after a cold change, which no generation equals
  }
}

function closeCompanion(r: Request | null) {
  r?.rgb?.close()
  if (r) r.rgb = undefined
}

export function demandPair(on: boolean, reveal = false) {
  revealing = on && reveal
  if (on === pairing) return
  pairing = on
  if (on) return
  closeCompanion(sent)
  closeCompanion(fresh)
  pair = null
  if (spare) {
    gl.deleteTexture(spare.tex)
    spare = null
  }
}
let imageFresh = false // cam.tex changed since the last tick: the ref pass runs
let ptsFresh = false // a points reply stepped since the last tick: the points' textures upload
let refAt = 0
let nextId = 0
let acc = 0 // main-thread ms of the camera frame in progress: the rVFC callback + onMask + tick (K-9's mainMs)
let camFbo: WebGLFramebuffer | null = null // readCam's attachment of cam.tex

/** A SegmentWorker for lane `l`, `init` posted. Its replies and its crash go through accept(); `onReady` sees each
 *  ready after it. */
function host(l: Lane, now: number, init: ToWorker, onReady: (h: Host, m: Extract<FromWorker, { type: 'ready' }>) => void): Host {
  const w = new SegmentWorker()
  const h: Host = { w, ready: false, masked: false, born: now, sentAt: null, inFlight: 0 }
  w.onmessage = (e: MessageEvent<FromWorker>) => {
    const m = e.data
    accept(l, h, m, performance.now())
    if (m.type === 'ready') onReady(h, m)
  }
  w.onerror = (e) => {
    e.preventDefault() // fail() logs it once; uncancelled, it would also surface as the page's uncaught error
    // through accept, not fail(): a retired host's crash only terminates it, a stopped host's is dropped (K-6)
    accept(l, h, { type: 'error', msg: `crashed: ${e.message || 'worker error'}` }, performance.now())
  }
  w.postMessage(init)
  return h
}

function spawn(now: number, incoming: boolean): Host {
  const h = host(mask, now, { type: 'init', model: camHost.model, delegate: camHost.delegate, base: camHost.base, fault: camHost.fault }, (h, m) => {
    if (h !== mask.slot) return
    camMask.ready = m.info
    camMask.readyAt = performance.now()
  })
  if (camHost.fault !== 'dead') camHost.fault = '' // a probe fault hits one host; `dead` hits every host (B3)
  camMask.hosts++
  if (incoming) console.info(`cam: recycle started — a new ${camHost.model} ${camHost.delegate} worker initialises beside the old`)
  else camMask.model = camHost.model
  return h
}

/** The mask lane: lane.ts runs its host's life (K-1, K-3, K-6, K-11), one host while mask users > 0 && cam.live.
 *  camMask's model is set at the slot's spawn, ready/readyAt at its ready; all three null when it fails or the lane
 *  stops. */
const mask: Lane = {
  slot: null,
  next: null,
  leaving: new Set(),
  failAt: null,
  nextSpawnAt: -Infinity,
  lastRetryAt: null,
  wanted: () => count() > 0 && cam.live,
  recycleMs: () => camHost.recycleMs,
  spawn,
  onSwap: (now) => {
    dropRequests()
    camMask.recycleCount++
    console.info(`cam: recycle ${camMask.recycleCount} — ${camHost.model} ${camHost.delegate} is live after ${Math.round(now - mask.slot!.born)} ms, the old host retired`)
  },
  onData: onMask,
  onStop: () => {
    // the lane stopped: no slot. K-1 rule 4's stop keeps a respawned slot's (with no slot they are null already)
    if (!mask.slot) camMask.model = camMask.ready = camMask.readyAt = null
    resetMask()
  },
  onFail: (why) => {
    resetMask()
    cam.error = why
    publish()
    camMask.model = camMask.ready = camMask.readyAt = null
  },
}

/** The points host (S3.3): Hand + Face on the CPU, or camHost.ptsScript's synthetic arm (no model fetch). Its ready
 *  carries the package's edge lists (PP6). ptsFault hits one host, `dead` every host, as camHost.fault. */
function spawnPts(now: number): Host {
  const init: ToWorker = { type: 'init', model: 'points', delegate: 'CPU', base: camHost.base, fam: HANDS | FACE, script: camHost.ptsScript, fault: camHost.ptsFault }
  const h = host(ptsLane, now, init, (_, m) => {
    if (m.edges) P.setEdges(pts, m.edges.hand, m.edges.face)
  })
  if (camHost.ptsFault !== 'dead') camHost.ptsFault = ''
  camPts.hosts++
  return h
}

/** The points lane (design _f): one host while need() > 0 && cam.live, fed by route(). Its failure is camPts.error. */
const ptsLane: Lane = {
  slot: null,
  next: null,
  leaving: new Set(),
  failAt: null,
  nextSpawnAt: -Infinity,
  lastRetryAt: null,
  wanted: () => need() > 0 && cam.live,
  recycleMs: () => camHost.recycleMs,
  spawn: spawnPts,
  onSwap: () => console.info('cam: points recycle — the new host is live, the old retired'),
  onData: onPoints,
  onStop: () => P.stop(pts),
  onFail: (why) => {
    camPts.error = why
    store.patch({ ptsError: why }) // the Camera menu's line under the points switch
  },
}

/** __cam.idle(): the mask lane, the points lane hold no worker. */
export const lanesIdle = (): [boolean, boolean] => [idle(mask), idle(ptsLane)]

function dropRequests() {
  closeCompanion(sent)
  closeCompanion(fresh)
  sent = fresh = null
}

/** K-4 + N-2: no mask. The gate's area and held 0 (presence 0), empty stats, and BOTH EMA targets cleared: cam.mask
 *  stays a valid all-zero texture (a kept target would show the old silhouette for HOLD masks on re-entry). */
function resetMask() {
  epoch++
  pair = null
  dropRequests()
  camGate.area = camGate.held = 0
  tracked = false
  cam.stats = EMPTY
  cam.bits = null
  for (const fb of G.fgf ? [...G.ema, G.fgf.out] : G.ema) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.framebuffer)
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]) // leaves the engine's clearColor alone
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
}

function onMask(h: Host, m: MaskMsg) {
  const t0 = performance.now()
  if (m.id !== h.inFlight) return
  h.inFlight = 0
  h.sentAt = null
  h.masked = true
  if (h !== mask.slot) return // RECYCLE's incoming: tick swaps it in; this first mask is dropped
  const r = sent
  if (!r || r.request !== m.id || r.host !== h) return
  sent = null
  if (!current(r) || (fresh && fresh.stamp.id >= r.stamp.id)) return closeCompanion(r)
  closeCompanion(fresh)
  fresh = { ...r, mask: m }
  cam.error = null // a good mask (K-1)
  publish()
  mask.failAt = null
  camMask.workerMs.push(m.ms)
  camMask.ts.push(t0)
  // both keep the whole probe window (60 s × 60 fps + a 3 min soak): 20 000 — the 600 cap of S0.3 truncated the
  // soak's per-minute inferP95 after ~20 s (index-based polling + shift = empty slices)
  if (camMask.workerMs.length > 20000) camMask.workerMs.shift()
  if (camMask.ts.length > 20000) camMask.ts.shift()
  acc += performance.now() - t0
}

/** A points reply, stepped at its frame's send time (_response_h §R4). A family out of need() runs no more (runBits),
 *  so its slots read lost on each reply (rule 1) and fall after GRACE: none stays lit while the lane serves the other
 *  family (the S2.2 open item). On Light the face skips frames but stays in need(), so this never touches it. */
function onPoints(h: Host, m: P.PointsMsg) {
  if (m.id !== h.inFlight) return
  const t = h.sentAt! / 1000 // read before it is cleared
  h.inFlight = 0
  h.sentAt = null
  h.masked = true
  // RECYCLE's incoming: tick swaps it in, this first reply is dropped. No image (K-4, a reply after the stream stopped):
  // no frame size, so no step (a 0 size makes NaN points). need() 0 (the switch off, or no claim): the lane retires at
  // the next tick, and a reply before it would undo L12's reset. Sent before the air changed: another source's points
  if (h !== ptsLane.slot || !cam.w || !need() || m.id <= staleId) return
  ptsLane.failAt = null // a good reply (K-1)
  camPts.error = null
  store.patch({ ptsError: null }) // a no-change patch is skipped
  P.step(pts, m, t, cam.w, cam.h)
  const gone = ~need()
  if (gone & HANDS) for (const o of [pts.handL, pts.handR]) P.ran(o, false, t)
  if (gone & FACE) P.ran(pts.face, false, t)
  ptsFresh = true
  if (camPts.ts.push(performance.now()) > 20000) camPts.ts.shift()
  if (camPts.ms.push(m.ms) > 20000) camPts.ms.shift()
}

/** Frame `f` to host h, which closes it; `run` = the families of a points host (none: a mask host). */
function send(h: Host, f: VideoFrame, run?: number) {
  h.inFlight = ++nextId
  h.sentAt = performance.now()
  ;(run === undefined ? camMask : camPts).frames++
  try {
    h.w.postMessage({ type: 'frame', id: h.inFlight, frame: f, run } satisfies ToWorker, [f])
  } catch (e) {
    f.close() // transfer failed, so the worker cannot release this clone
    h.inFlight = 0
    h.sentAt = null
    throw e
  }
}

function uploadMask(w: number, h: number, data: Uint8Array<ArrayBuffer>) {
  gl.bindTexture(gl.TEXTURE_2D, G.raw)
  if (camMask.w === w && camMask.h === h) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, data) // the pixels overload (width/height, not TexImageSource)
  else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data)
    camMask.w = w
    camMask.h = h
    // Fresh targets are zero-filled. The texture objects stay (cam.mask).
    if (G.ema[0].width !== w || G.ema[0].height !== h) for (const fb of G.ema) resizeFramebufferInfo(gl, fb, G.attach, w, h)
  }
}

function emaPass({ area, box }: MaskStats, matched: boolean) {
  let gk = gate(camGate, area)
  if (!tracked && gk > 0 && box[2] > 0) {
    tracked = true
    // A lit cutout has no old subject to blend with. Seed both histories only after the gate accepts it.
    if (revealing && matched) {
      gk = 1
      camGate.area = area
      camGate.held = 0
    }
  }
  const k = gk === 0 ? 0 : G.float ? gk : Math.max(gk, 0.25) // an 8-bit EMA stalls below .25 (D2); k 0 (a freeze) is exact even in 8-bit
  const src = G.ema[ei]
  ei ^= 1
  bindFramebufferInfo(gl, G.ema[ei])
  G.emaPass({ uRaw: G.raw, uEma: src.attachments[0], uK: k, uRes: [camMask.w, camMask.h] })
  cam.mask = G.ema[ei].attachments[0] as WebGLTexture
}

/** The FGF (glSide): cam.mask becomes the EMA mask refined against cam.tex, at cam.tex's size. */
function fgfPass(guide: typeof paired) {
  const f = G.fgf
  if (!f || !guide.w) return
  const res = [camMask.w, camMask.h]
  if (f.ab.width !== camMask.w || f.ab.height !== camMask.h) for (const fb of [f.ab, f.box]) resizeFramebufferInfo(gl, fb, FGF_AB, camMask.w, camMask.h)
  if (f.out.width !== guide.w || f.out.height !== guide.h) resizeFramebufferInfo(gl, f.out, FGF_Q, guide.w, guide.h)
  bindFramebufferInfo(gl, f.ab)
  G.fgfAB({ uCam: guide.tex, uMask: G.ema[ei].attachments[0], uRes: res, uEps: FGF_EPS })
  bindFramebufferInfo(gl, f.box)
  G.fgfBox({ uAB: f.ab.attachments[0], uRes: res })
  bindFramebufferInfo(gl, f.out)
  G.fgfOut({ uCam: guide.tex, uAB: f.box.attachments[0], uRes: [guide.w, guide.h] })
  cam.mask = f.out.attachments[0] as WebGLTexture
}

function refPass(now: number) {
  const k0 = 1 - Math.exp(-(now - refAt) / REF_TAU) // the first frame (refAt 0): k ≈ 1, the ref starts at its mean
  refAt = now
  const src = G.ref[ri]
  ri ^= 1
  bindFramebufferInfo(gl, G.ref[ri])
  G.refPass({ uCam: cam.tex, uRef: src.attachments[0], uK: G.float ? k0 : Math.max(k0, 0.25) }) // 8-bit: the D2 floor
  cam.ref = G.ref[ri].attachments[0] as WebGLTexture
}

/** P7 rev 2 (S4.3): pack() into cam.hands and cam.face, whole. */
function uploadPts() {
  ptsFresh = false
  P.pack(pts, PH, PF)
  gl.bindTexture(gl.TEXTURE_2D, cam.hands)
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 21, 3, gl.RGBA, gl.FLOAT, PH)
  gl.bindTexture(gl.TEXTURE_2D, cam.face)
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 4, gl.RGBA, gl.FLOAT, PF)
}

let tickAt = 0 // ms: the last tick
/** The sources' clocks, then publish before checking the picture, so GL failure takes priority over points and key starts. */
export function tick(now: number, gate?: { last: number }, beforePoints?: (t: number, gate?: { last: number }) => void) {
  const dt = Math.min((now - tickAt) / 1000, 0.05) // a blocked page is one frame late, not a dead source
  tickAt = now
  for (const src of sources.values()) src.starve += dt
  publishCamera(now)
  beforePoints?.(now / 1000, gate)
  if (P.tick(pts, now / 1000, gate) || ptsFresh) uploadPts()
}

function publishCamera(now: number) {
  if (sent && expires(sent.stamp)) closeCompanion(sent)
  if (!cam.live && idle(mask) && idle(ptsLane) && !fresh && !imageFresh) return // no camera: one test per frame
  const t0 = performance.now()
  const gpu = fresh !== null || imageFresh
  try {
    life(mask, now)
    life(ptsLane, now)
    if (gpu) timed(camGpuMs, () => camGl(now))
  } catch (e) {
    invalidateUpload()
    console.error('cam: tick threw, the loop goes on (D7):', e)
  }
  acc += performance.now() - t0
  if (gpu) {
    if (camMask.mainMs.push(acc) > 20000) camMask.mainMs.shift() // one camera frame done
    acc = 0
  }
}

function invalidateUpload() {
  imageFresh = false
  raw = null
  cam.w = cam.h = camMask.w = camMask.h = 0 // force reallocation after a failed resize
  demandPair(false)
  resetMask()
}

/** One GL error check covers both uploads and refinement. With a cutout we can wait for its reply. */
function camGl(now: number) {
  const r = fresh
  fresh = null
  try {
    let guide: typeof paired = cam
    const valid = r && current(r)
    if (valid) {
      const m = r.mask
      if (r.rgb && raw?.id !== r.stamp.id) {
        guide = otherTexture()
        copyFrame(guide.tex, r.rgb, r.rgb.displayWidth, r.rgb.displayHeight, guide)
      }
      pair = null // this pass replaces the shared mask
      uploadMask(m.w, m.h, m.data)
      emaPass(m.stats, !!r.rgb && pairing)
      fgfPass(guide)
    }
    if (imageFresh) {
      imageFresh = false
      refPass(now)
    }
    if (valid || !pairing) {
      const error = gl.getError()
      if (error !== gl.NO_ERROR || gl.isContextLost()) throw new Error('Camera GL failure ' + error)
      rawChecked = true
    }
    if (valid && current(r)) {
      refinedId = r.stamp.id
      cam.stats = r.mask.stats
      cam.bits = r.mask
      if (r.rgb && pairing) {
        paired.tex = guide.tex
        paired.w = guide.w
        paired.h = guide.h
        pair = r.stamp
      }
    }
  } finally {
    closeCompanion(r)
  }
}

/** fn inside a timer query under the flag, its ms into `into` (one TIME_ELAPSED query at a time: tick runs before the
 *  engine's, the plate pass after its scenes). */
export function timed(into: number[], fn: () => void) {
  while (flight.length && gl.getQueryParameter(flight[0].q, gl.QUERY_RESULT_AVAILABLE)) {
    const { q, into: ms } = flight.shift()!
    if (ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6) > 20000) ms.shift()
    gl.deleteQuery(q)
  }
  if (!timer || flight.length >= 16) return fn() // results come frames late; 16 in flight at most: the engine's RING per array
  const q = gl.createQuery()
  gl.beginQuery(timer.TIME_ELAPSED_EXT, q)
  try {
    fn()
  } finally {
    gl.endQuery(timer.TIME_ELAPSED_EXT)
    flight.push({ q, into })
  }
}

/** A muted inline <video> in the document, hidden but still decoding: the camera's, and each native/video clip's. */
export function hiddenVideo() {
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none' // hidden, still decoding
  return document.body.appendChild(v)
}
export let video: HTMLVideoElement = DOM ? hiddenVideo() : (null as unknown as HTMLVideoElement) // the source on air's (the last one's while none is)
let spareVideo: HTMLVideoElement | null = video // a closed source's, for the next open: one camera always plays in the same one

export type SourceRef = { kind: 'device'; id: string; label: string } | { kind: 'file'; name: string }
/** An open source. `gen` moves on when it closes: its chain, a late `ended` or `error` and an open still in flight see that
 *  they are stale (K-7). `opening`: that open; then `live` = it plays. Neither: its device is gone, or its clip broke.
 *  `starve`: the render seconds since its last frame (tick), Infinity before the first. */
type Src = { video: HTMLVideoElement; stream: MediaStream | null; url: string | null; gen: number; live: boolean; starve: number; opening: Promise<string | null> | null }
const sources = new Map<string, Src>() // by key: the device id, or 'file' for the one local clip
const fails = new Map<string, string>() // key → why its last open failed, until it opens again or closes
let on: Src | null = null // the source on air: cam.*, the masks and the points are its picture's
let mirror = false // the view on air's. selectCamera(): a webcam preview is mirrored (like a mirror), a clip is not
let crop: Crop = { zoom: 1, panX: 0, panY: 0 } // the view on air's too

/** The copy rule, for every <video> frame upload (cam.tex, native/video): sub-image while the size `at` holds, else a
 *  reallocation, which records the new size in `at`. */
export function copyFrame(tex: WebGLTexture, src: TexImageSource, w: number, h: number, at: { w: number; h: number }) {
  gl.bindTexture(gl.TEXTURE_2D, tex)
  if (w === at.w && h === at.h) return gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
  at.w = w
  at.h = h
}

/** Where the next picture goes by the copy rule: cam's texture, or the spare while the mask's pair pins cam's. */
const target = () => (pair && paired.tex === cam.tex ? otherTexture() : cam)

/** The picture just copied into `at` (target()'s) is cam's from now on; then the xf's refresh. */
function show(at: typeof paired, stamp: Stamp) {
  if (at !== cam) {
    spare = { tex: cam.tex, w: cam.w, h: cam.h }
    Object.assign(cam, at)
  }
  cam.xf.set(coverFit(stage.clientWidth, stage.clientHeight, cam.w, cam.h, mirror))
  rawChecked = false
  raw = stamp
  heldAt = null
  imageFresh = true
  if (camStat.at.push(performance.now()) > 20000) camStat.at.shift()
}

function uploadTex(src: TexImageSource, w: number, h: number, stamp: Stamp) {
  const at = target()
  copyFrame(at.tex, src, w, h, at)
  show(at, stamp)
}

/** The <video>'s current frame, or the crop's part of it, shown at the size of its pixels (crop.ts grabInit). The caller
 *  closes it. */
function grab(v: HTMLVideoElement, c: Crop): VideoFrame {
  const base = new VideoFrame(v)
  try {
    const init = grabInit(geomOf(base), c)
    if (!init) return base
    const frame = new VideoFrame(base, init)
    base.close()
    return frame
  } catch (e) {
    base.close() // an unclosed frame starves the camera
    throw e
  }
}

/** The frame's clones to the hosts that take it: `r` = route()'s answer. */
function feed(vf: VideoFrame, stamp: Stamp, r: ReturnType<typeof route>) {
  if (r.mask && mask.slot) {
    send(mask.slot, vf.clone())
    sent = { host: mask.slot, request: mask.slot.inFlight, stamp, rgb: pairing ? vf.clone() : undefined }
  }
  const run = r.points && P.runBits(need(), store.getSnapshot().profile, ptsK++) // only a shown frame (route)
  if (run) send(ptsLane.slot!, vf.clone(), run)
  // RECYCLE's incoming builds its first reply at video rate, beside its lane's ready slot
  for (const l of [mask, ptsLane]) if (l.slot?.ready && l.next?.ready && !l.next.inFlight) send(l.next, vf.clone(), l === ptsLane ? need() : undefined)
}

/** The rVFC callback: the raw upload, or the frame's clones to the idle hosts and into cam.tex by route(). */
function upload(stamp: Stamp) {
  const t0 = performance.now()
  const r = route(mask.slot, ptsLane.slot, camAlign.on)
  if (!mask.slot?.ready && !ptsLane.slot?.ready) {
    // no host ready (none wanted, or still initialising): the image runs at video rate, no mask
    if (camStat.path === 'frame' || crop.zoom !== 1) { // an upload of the element cannot crop
      const vf = grab(video, crop) // the A arm: a copy out of the element, then the upload
      try {
        uploadTex(vf, vf.displayWidth, vf.displayHeight, stamp)
      } finally {
        vf.close()
      }
    } else uploadTex(video, video.videoWidth, video.videoHeight, stamp)
  } else {
    // With a host the frame is a VideoFrame, so the &upload= A/B applies only to the base arms (S0.3).
    const vf = grab(video, crop)
    try {
      feed(vf, stamp, r)
      if (r.show) uploadTex(vf, vf.displayWidth, vf.displayHeight, stamp)
    } finally {
      vf.close()
    }
  }
  const ms = performance.now() - t0
  acc += ms
  if (camStat.ms.push(ms) > 600) camStat.ms.shift()
}

/** K-4: no source on air. resetMask() + cam.live false (the host retires at the next tick) + no image (cam.w 0).
 *  Callers: selectCamera (its start, a failed pick), closeSource (the source on air: closed, unplugged) and angles.ts (the
 *  angle on air gets another source, and a second angle keeps the old one open). */
export function resetStream() {
  on = null
  ++rvcGen
  take = -1
  staleId = nextId
  imageFresh = false
  raw = null
  heldAt = null
  demandPair(false)
  resetMask()
  cam.live = false
  cam.w = cam.h = 0 // nothing camera-shaped is drawn (the probe's base-0); the next frame reallocates
  publish()
}

// requestVideoFrameCallback has no cancel API, so a stale chain cannot be un-armed — only made inert.
// Closing a source bumps its generation; a stale chain's next callback sees the mismatch, does not
// upload, and does not re-arm, so it dies there. Without this, re-selecting the clip (the probe's
// base-0 → base-cam) revives the boot chain: two upload chains, and on the main host two sends per
// frame (mask rate up to 2× video rate). One chain per open source; only the one on air uploads.
let rvcGen = 0 // the air's generation: every change of the source on air (the frames' stamps, clipStatus)
let take = -1 // clipStatus()'s
let staleId = 0 // the last frame that a host got before this generation: a reply up to it is another source's
function arm(src: Src) {
  const { video, gen } = src
  const cb = (_t: number, meta: VideoFrameCallbackMetadata) => {
    if (gen !== src.gen) return
    src.starve = 0
    camStat.captureTime ||= typeof meta.captureTime === 'number'
    try {
      // `live`: Chrome (159) presents one more frame, black, when a camera's track ends. The last real one stays on air (holdAir)
      if (src === on && src.live) upload({ id: ++frameId, gen: rvcGen, epoch, at: performance.now(), mediaTime: meta.mediaTime })
    } catch (e) {
      invalidateUpload()
      // one bad frame (a VideoFrame op threw) must not kill the feed: log, drop the frame, keep the chain
      console.error('cam: upload threw — frame dropped, chain alive:', e)
    }
    video.requestVideoFrameCallback(cb)
  }
  video.requestVideoFrameCallback(cb)
}

/** Labeled video inputs only: labels stay empty until the user grants permission (MDN enumerateDevices), as
 *  in audio/input.ts's listDevices. */
export async function listCameras() {
  const all = await navigator.mediaDevices.enumerateDevices()
  const list = all.filter((d) => d.kind === 'videoinput' && d.label)
  store.patch({ cameras: list.map((d) => ({ id: d.deviceId, label: d.label })) }) // the picker's options (S1.4)
  return list
}

/** Permission prompt only; the picker then shows labeled devices. A refusal reads on the camera line (D7). */
export async function allowCameras() {
  try {
    const ms = await navigator.mediaDevices.getUserMedia({ video: true })
    ms.getTracks().forEach((t) => t.stop())
  } catch (e) {
    publish({ camFail: failName(e) })
    return
  }
  await listCameras()
}

/** D7: a failed pick or allow is logged and named on the camera line, never thrown. */
function failName(e: unknown) {
  console.warn('cam: camera unavailable:', e)
  return (e as Error)?.name || 'Error'
}

/** Start (decision 7): the saved camera reopens, unless a source was picked before Start. A camera that is gone
 *  reads OverconstrainedError on the camera line. */
export async function startCamera() {
  const id = localStorage.getItem(CAM_KEY)
  if (id && !store.getSnapshot().camera) await selectCamera(id)
}

const OSMO_ACTION_6 = /\bosmo\s*action\s*6(?!\d)/i

export function cameraConstraints(id: string, label = ''): MediaTrackConstraints {
  const fullHD = OSMO_ACTION_6.test(label)
  return {
    deviceId: { exact: id },
    width: { ideal: fullHD ? 1920 : 1280 },
    height: { ideal: fullHD ? 1080 : 720 },
    frameRate: { ideal: 30 },
  }
}

/** Opens a source beside the others and never puts it on air: its key, or null (sourceStatus().fail says why). A device
 *  that is open or opening is shared, so two angles of it cost one getUserMedia; a clip replaces the clip before it. Only
 *  this and allowCameras() ask for a device. */
export async function openSource(ref: SourceRef, file?: File): Promise<string | null> {
  const key = ref.kind === 'device' ? ref.id : 'file'
  const was = sources.get(key)
  if (ref.kind === 'device' && (was?.opening || was?.live)) return was.opening ?? key
  closeSource(key)
  const src: Src = { video: spareVideo ?? hiddenVideo(), stream: null, url: null, gen: 0, live: false, starve: Infinity, opening: null }
  spareVideo = null
  sources.set(key, src)
  return (src.opening = acquire(key, src, ref, file))
}

/** A source that plays no more: its device ended, or its clip raised an error. Only these two come here (N1): after a mute
 *  or a stall the source stays open and its next frame shows. The only open source closes, as an unplugged camera always
 *  did; beside another it is only marked, and the take step decides (P10). */
function lost(key: string, src: Src) {
  src.live = false
  if (![...sources.values()].some((s) => s.live)) closeSource(key)
}

/** openSource()'s work. After each await a superseded open (K-7) stops its own tracks and resolves null, its errors (the
 *  AbortError of an interrupted play()) dropped. A failure never throws (D7): its name goes to `fails`. */
async function acquire(key: string, src: Src, ref: SourceRef, file?: File): Promise<string | null> {
  const { video, gen } = src
  try {
    if (ref.kind === 'file') {
      src.url = URL.createObjectURL(file!)
      video.loop = true
      video.onerror = () => {
        if (gen === src.gen && src.live) lost(key, src) // while it opens, play() rejects and names the reason
      }
      video.src = src.url
    } else {
      const media = navigator.mediaDevices
      let label = ref.label || store.getSnapshot().cameras.find((d) => d.id === key)?.label
      if (!label) {
        const devices = await media.enumerateDevices().catch(() => [])
        if (gen !== src.gen) return null
        label = devices.find((d) => d.kind === 'videoinput' && d.deviceId === key)?.label
      }
      const ms = await media.getUserMedia({ video: cameraConstraints(key, label) })
      if (gen !== src.gen) {
        ms.getTracks().forEach((t) => t.stop()) // superseded: its own tracks stop
        return null
      }
      src.stream = ms
      const t = ms.getVideoTracks()[0]
      t.onended = () => {
        if (gen !== src.gen) return // a closed source's late event
        if (src.opening) video.srcObject = null // unplugged before it played: play() rejects, so the open fails
        else lost(key, src)
      }
      const settings = t.getSettings()
      console.info('camera', settings) // as selectDevice logs its track's settings
      video.srcObject = ms
      // Permission can hide the saved camera's label until its track opens. Keep playback independent of the upgrade.
      if (!label && OSMO_ACTION_6.test(t.label) && (settings.width !== 1920 || settings.height !== 1080)) {
        void t.applyConstraints(cameraConstraints(key, t.label)).then(() => {
          if (src === on) camSource.settings = t.getSettings()
        }).catch(() => undefined)
      }
    }
    await video.play()
  } catch (e) {
    if (gen !== src.gen) return null
    closeSource(key) // a play() failure after getUserMedia would leave its tracks live
    fails.set(key, failName(e))
    return null
  }
  if (gen !== src.gen) return null
  src.live = true
  src.opening = null
  arm(src)
  if (src.stream) void listCameras() // the labels appear once a camera is granted (as selectDevice's listDevices)
  return key
}

/** The source lets go of its device or clip: every track stops, so the camera's light goes off. On air it leaves no
 *  camera: the layer goes empty, presence 0. */
export function closeSource(key: string): void {
  fails.delete(key)
  const src = sources.get(key)
  if (!src) return
  sources.delete(key)
  src.gen++
  src.stream?.getTracks().forEach((t) => t.stop())
  src.video.srcObject = null
  src.video.pause()
  if (src.url) {
    URL.revokeObjectURL(src.url)
    src.video.removeAttribute('src')
    src.video.load() // drop the element's reference to the just-revoked blob (a pending load of it logs ERR_FILE_NOT_FOUND)
  }
  if (spareVideo) src.video.remove()
  else spareVideo = src.video
  if (src !== on) return
  resetStream()
  publish({ camera: null })
}

/** null: never opened, or closed. `warm`: it has a picture to show. `stalled`: it plays, but its device is muted, or no
 *  frame came for 0.25 s, or none yet. `starve` counts while it plays. `muted`: the track's own flag, read here because a
 *  track that starts muted fires no event. */
export function sourceStatus(key: string): { state: 'opening' | 'warm' | 'stalled' | 'ended'; fail: string | null; starve: number; muted: boolean } | null {
  const src = sources.get(key), fail = fails.get(key) ?? null
  if (!src && !fail) return null
  const starve = src?.live ? src.starve : 0, muted = !!src?.stream?.getVideoTracks()[0].muted
  const state = src?.live ? (muted || starve >= 0.25 ? 'stalled' : 'warm') : src?.opening ? 'opening' : 'ended'
  return { state, fail, starve, muted }
}

export function sourceVideo(key: string): HTMLVideoElement | undefined {
  return sources.get(key)?.video
}

export type View = { crop: Crop; mirror: boolean }
let refused = '' // the source of the last refused take: a failover tries it on and on, the log tells it once

function putOnAir(src: Src, view: View) {
  const t = src.stream?.getVideoTracks()[0]
  refused = ''
  on = src
  video = src.video
  mirror = view.mirror
  crop = view.crop
  camSource.kind = t ? 'camera' : 'clip'
  camSource.settings = t?.getSettings() ?? null
  camSource.caps = t?.getCapabilities() ?? null
  cam.live = true
  publish()
}

/** Puts an open source on air; it never opens one. False: nothing changed.
 *  Without `light` a cold change, as a pick makes: the air is empty until the source's next picture. No grab, which throws
 *  before the first one (N4).
 *  With `light` a warm take (plan_multicam M4): the new picture is on stage in this frame, with no mask and no points yet.
 *  Phase 1 is all that can fail, and nothing shows it: a failed upload leaves its texture as it was. Phase 2 is the take:
 *  an error there takes the picture away, as any other does (D7). */
export function air(key: string, view: View, light?: { t: number; gate: LightGate }): boolean {
  const src = sources.get(key)
  if (!src?.live || (light && sourceStatus(key)!.state !== 'warm')) return false
  if (!light) {
    if (on) resetStream()
    putOnAir(src, view)
    return true
  }
  const at = target(), { w, h } = at
  let frame: VideoFrame | undefined
  try {
    while (gl.getError() !== gl.NO_ERROR); // the older errors are not this picture's (N7)
    frame = grab(src.video, view.crop)
    at.w = 0 // a new allocation: the record is the size that the old source showed, its pixels may differ (crop.ts grabInit)
    copyFrame(at.tex, frame, frame.displayWidth, frame.displayHeight, at)
    const error = gl.getError()
    if (error !== gl.NO_ERROR || gl.isContextLost()) throw new Error('Camera GL failure ' + error)
  } catch (e) {
    at.w = w
    at.h = h
    frame?.close()
    if (refused !== key) console.warn('cam: no take, the picture on air stays:', e)
    refused = key
    return false
  }
  take = ++rvcGen
  staleId = nextId
  try {
    putOnAir(src, view)
    resetMask()
    const stamp = { id: ++frameId, gen: rvcGen, epoch, at: performance.now(), mediaTime: frame.timestamp / 1e6 }
    show(at, stamp) // the next tick checks the GL below, as after any new picture
    if (spare) spare.w = 0 // the old source's too, as `at` was
    rawChecked = true
    P.cut(pts)
    uploadPts()
    refAt = 0
    refPass(light.t * 1000)
    feed(frame, stamp, route(mask.slot, ptsLane.slot, false)) // this frame shows, whatever the hosts do
  } catch (e) {
    invalidateUpload()
    console.error('cam: a take threw after its cut (D7):', e)
  } finally {
    frame.close()
  }
  light.gate.last = light.t
  return true
}

let selGen = 0 // K-7: selectCamera's generation
/** One camera: every source closes, `sel` opens and goes on air cold. K-7: the last call wins, a superseded one resolves
 *  without a trace. A failure reads on the camera line (D7). A device pick is saved (reopened at Start, decision 7); Off
 *  forgets it. */
export async function selectCamera(sel: string | 'off' | File) {
  const gen = ++selGen
  on = null // resetStream() below empties the air once; the tracks stop first
  for (const key of [...sources.keys(), ...fails.keys()]) closeSource(key)
  resetStream()
  camSource.kind = 'off'
  camSource.settings = null
  camSource.caps = null
  publish({ camera: sel === 'off' ? null : sel instanceof File ? { kind: 'file', name: sel.name } : { kind: 'device', id: sel }, camFail: null })
  if (sel === 'off') return localStorage.removeItem(CAM_KEY)
  const key = sel instanceof File ? 'file' : sel
  await (sel instanceof File ? openSource({ kind: 'file', name: sel.name }, sel) : openSource({ kind: 'device', id: sel, label: '' }))
  if (gen !== selGen) return
  const clip = sel instanceof File
  if (!air(key, { crop: { zoom: 1, panX: 0, panY: 0 }, mirror: !clip })) {
    resetStream()
    publish({ camera: null, camFail: fails.get(key) ?? null })
    return
  }
  if (!clip) localStorage.setItem(CAM_KEY, key)
}

if (DOM) {
  window.addEventListener('pagehide', () => demandPair(false))
  navigator.mediaDevices.addEventListener('devicechange', listCameras) // the picker follows plugs (S1.4)
  void listCameras()
}

/** S0.3 probe readbacks (sheet + latency clock): top-first RGBA8 of the uploaded camera image,
 *  or null when there is none. Called between tasks (never inside the app's rAF), so the FBO dance
 *  cannot race the engine. */
export function readCam(): { data: Uint8Array; w: number; h: number } | null {
  if (!cam.w || !cam.h) return null
  camFbo ??= gl.createFramebuffer()
  const { w, h } = cam
  const data = new Uint8Array(w * h * 4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, camFbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cam.tex, 0)
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return { data, w, h }
}

/** The EMA mask (after D2 smoothing, before the FGF), top-first u8, all-zero before any mask (N-2). */
export function readMask(): { data: Uint8Array; w: number; h: number } {
  const fb = G.ema[ei]
  const { width: w, height: h } = fb
  // RG16F must be read back as (RG, HALF_FLOAT) — (RGBA, HALF_FLOAT) on an RG texture is
  // INVALID_OPERATION and readPixels silently returns nothing (the sheet's invisible-mask bug)
  const raw = G.float ? new Uint16Array(w * h * 2) : new Uint8Array(w * h * 4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb.framebuffer)
  gl.readPixels(0, 0, w, h, G.float ? gl.RG : gl.RGBA, G.float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, raw)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  const data = new Uint8Array(w * h)
  for (let i = 0; i < data.length; i++) data[i] = G.float ? halfToU8(raw[i * 2]) : raw[i * 4] // half bits, not unorm16
  return { data, w, h }
}
