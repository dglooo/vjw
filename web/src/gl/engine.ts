// WebGL2 engine on #stage (Variant A): the shot's scene(s) render into internal targets at base × scale, then one
// final pass upscales the composed picture to the stage. A live look can replace that copy, with the
// transition and camera composed in scratch first. Heat, flash and the final mask blend over it.
import {
  bindFramebufferInfo, createBufferInfoFromArrays, createFramebufferInfo, createProgramInfo, createProgramInfoFromProgram,
  createTexture, drawBufferInfo, resizeFramebufferInfo, setBuffersAndAttributes, setUniforms, type ProgramInfo,
} from 'twgl.js'
import { hear, vs3Live } from '../audio/vs3'
import { sourcesFor, type Sources } from '../bind'
import type { Shot } from '../director'
import type { ProgramClip } from '../programFrame'
import { defaults, type SceneId } from '../doc'
import type { FrameInput } from '../frame'
import type { EffectDef, ShaderDef } from '../fx/types'
import stageChevron from '../scenes/stageChevron.glsl?raw'
import { motion } from '../scenes/liveMotion'
import { masks, stageMask } from '../scenes/stageMask'
import type { Live } from './live'
import { programCache } from './programs'

export const stage = document.getElementById('stage') as HTMLCanvasElement
export const gl = stage.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false })! // a lost context: app.ts's handler
/** The editor screens (2b S1, the shader editor): the stage CSS-scaled into `cell`, letterboxed centre on centre, until
 *  the returned stop. A transform leaves clientWidth alone, so measure(), the governor and the ring sizes stay live,
 *  and nothing reallocates on the way in or out. The stage sits at 0,0 and scales about its own centre. */
export function fitStage(cell: HTMLElement, fitted?: () => void) {
  const fit = () => {
    const r = cell.getBoundingClientRect()
    const w = stage.clientWidth
    const h = stage.clientHeight
    const k = Math.min(r.width / w, r.height / h)
    stage.style.transform = `translate(${r.x + (r.width - w) / 2}px, ${r.y + (r.height - h) / 2}px) scale(${k})`
    fitted?.()
  }
  fit()
  const ro = new ResizeObserver(fit)
  ro.observe(cell)
  return () => {
    ro.disconnect()
    stage.style.transform = ''
  }
}

/** Filled by app.ts: live.ts and the catalog (through its natives) import this engine, so it can't import them (no
 *  import cycle). */
export const scenes: { live?: (id: SceneId) => Live; catalog?: ReadonlyMap<string, EffectDef> } = {}
const HALF = !!gl.getExtension('EXT_color_buffer_float') // half-float targets are renderable
// GPU timer queries (G3). The DOM typings don't name this extension: these are the two constants used.
const timer: { TIME_ELAPSED_EXT: GLenum; GPU_DISJOINT_EXT: GLenum } | null = gl.getExtension('EXT_disjoint_timer_query_webgl2')
const RING = 8 // per scene: timer queries in flight, and results in its median
// Knob ⚠️ (design E3): the dB window the FFT texture maps to bytes 0…255, an AnalyserNode's default (as Shadertoy's).
const FFT_MIN_DB = -100
const FFT_MAX_DB = -30
const BINS = 512 // audio texture width: the analyser's 512 bins, and as many waveform samples

export const VS = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`
const triangle = createBufferInfoFromArrays(gl, { position: { numComponents: 2, data: [-1, -1, 3, -1, -1, 3] } })

// Knob (GPU engine 9.2, design R11): the toy programs kept; past it, the least recently used one no live node draws goes.
const TOY_PROGRAMS = 64
const make = (vs: string, fs: string) => createProgramInfo(gl, [vs, fs])
// TWGL's detached completion callback reads null shader lists after context loss.
// Own the wait so an interrupted link rejects the cache's promise before any more GL work.
async function makeAsync(vs: string, fs: string) {
  if (gl.isContextLost()) throw new DOMException('GPU context lost', 'AbortError')
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  const p = gl.createProgram()
  if (!p) throw Error('Cannot allocate WebGL program')
  try {
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw Error('Cannot allocate WebGL shader')
      gl.shaderSource(shader, src.replace(/^[ \t]*\n/, '')) // TWGL strips a leading blank line before #version.
      gl.compileShader(shader)
      gl.attachShader(p, shader)
    }
    gl.linkProgram(p)
    let delay = 0
    do {
      await new Promise(resolve => setTimeout(resolve, delay))
      if (gl.isContextLost()) throw new DOMException('GPU context lost', 'AbortError')
      delay = 1000 / 60
    } while (parallel && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const errors = ['Error in program linking: ' + gl.getProgramInfoLog(p)]
      for (const shader of gl.getAttachedShaders(p) ?? []) {
        if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) continue
        const stage = gl.getShaderParameter(shader, gl.SHADER_TYPE) === gl.VERTEX_SHADER ? 'VERTEX_SHADER' : 'FRAGMENT_SHADER'
        const source = gl.getShaderSource(shader)?.split('\n').map((line, i) => (i + 1) + ': ' + line).join('\n')
        errors.push(source + '\nError compiling ' + stage + ': ' + gl.getShaderInfoLog(shader))
      }
      const log = errors.join('\n')
      console.error(log)
      throw Error(log)
    }
    return createProgramInfoFromProgram(gl, p)
  } catch (error) {
    if (!gl.isContextLost()) freeProgram({ program: p })
    throw error
  }
}
/** A program and its shaders (twgl leaves them attached to a linked one). */
function freeProgram({ program: p }: Pick<ProgramInfo, 'program'>) {
  for (const s of gl.getAttachedShaders(p) ?? []) gl.deleteShader(s)
  gl.deleteProgram(p)
}
const programs = programCache(Infinity, make, makeAsync, freeProgram)
const toys = programCache(TOY_PROGRAMS, make, makeAsync, freeProgram)
/** Compiled once per source pair. twgl returns null (and logs the log) when it fails to compile or link; that pair then
 *  answers null without compiling again. `toy`: a Shadertoy code's (gl/programs.ts, bounded): its node holds it
 *  (holdToy) while it lives. */
export const program = (vs: string, fs: string, toy = false) => (toy ? toys : programs).get(vs, fs) as ProgramInfo
/** program() off the main thread (KHR_parallel_shader_compile) into the same cache: the warm-up's path, the tiles' and
 *  the shader editor's (live.ts setToy). Rejects when it fails to compile or link (logs why), caching nothing. A
 *  second call while one compiles waits for that one (GPU engine 9.1: an edit typed on, Cmd+Enter twice). */
export const programAsync = (vs: string, fs: string, toy = false) => (toy ? toys : programs).getAsync(vs, fs)
/** A toy node's program, `d` 1 as the node is built with it, −1 as it is freed: never evicted while held. */
export const holdToy = toys.hold

/** The shared fullscreen triangle with this program and uniforms, into the bound framebuffer. */
export function draw(info: ProgramInfo, uniforms: Record<string, unknown>) {
  gl.useProgram(info.program)
  setBuffersAndAttributes(gl, info, triangle)
  setUniforms(info, uniforms)
  drawBufferInfo(gl, triangle)
}

/** One fullscreen-triangle pass with the given fragment shader; returns its draw call. */
export function fullscreenProgram(fs: string) {
  const info = program(VS, fs)
  return (uniforms: Record<string, unknown>) => draw(info, uniforms)
}

/** A texture over the bound target at any size, linear: the stage pass without a fade, the persistent resample and the
 *  history ring's push (scenes/history.ts). */
export const copy = fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
out vec4 outColor;
void main() {
  outColor = texture(uSrc, gl_FragCoord.xy / uRes);
}`)

/** A color-only target, linear filtering, clamped (`tex`: twgl's min/minMag/wrap otherwise, kept across fit()): RGBA8, or
 *  half-float with `hdr` where the GPU renders to it, or with `'f32'` RGBA32F, nearest (a toy's `f32` state buffer, GPU
 *  engine 3.3: drawn without blending; the caller checks caps.f32 first). A
 *  `persistent` one keeps its content when fit() resizes it, resampled into the new size (design E2: trails survive a
 *  governor step). Every target starts cleared: WebGL zero-fills new textures. fit() may leave the target bound. */
export function renderTarget(hdr: boolean | 'f32' = false, persistent = false, tex: { min?: number; minMag?: number; wrap?: number } = {}) {
  const fmt = hdr === 'f32' ? { internalFormat: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, minMag: gl.NEAREST } : hdr && HALF ? { internalFormat: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT } : { format: gl.RGBA, type: gl.UNSIGNED_BYTE }
  const attach = [{ ...fmt, ...tex }]
  const fb = createFramebufferInfo(gl, attach, 1, 1)
  return Object.assign(fb, {
    fit(w: number, h: number) {
      if (fb.width === w && fb.height === h) return
      if (!persistent) return resizeFramebufferInfo(gl, fb, attach, w, h)
      const { framebuffer, attachments: [old] } = fb
      bindFramebufferInfo(gl, Object.assign(fb, createFramebufferInfo(gl, attach, w, h)))
      copy({ uSrc: old, uRes: [w, h] })
      gl.deleteFramebuffer(framebuffer)
      gl.deleteTexture(old)
    },
  })
}

export type Target = ReturnType<typeof renderTarget>
const shots = [renderTarget(), renderTarget()] // A: shot.from, B: shot.to
/** The shots' size, px: the stage's draw size (vs3/host.ts sizes a layer's chain by it at create: C12). */
export const shotSize = () => [shots[0].width, shots[0].height] as const
/** Ping-pong scratch for effect chains, at the shots' size. */
export const temps = [renderTarget(), renderTarget()]

const audioBytes = new Uint8ClampedArray(2 * BINS) // row 0 FFT, row 1 waveform: the toy texture; fft/wave are its rows
const waveLrBytes = new Uint8ClampedArray(2 * BINS) // row 0 L, row 1 R: the waveLR texture (S0.2)
const r8 = (rows: number) => createTexture(gl, { width: BINS, height: rows, internalFormat: gl.R8, minMag: gl.LINEAR, wrap: gl.CLAMP_TO_EDGE, auto: false })
/** Audio as R8 textures (design E3): `fft` and `wave` 512×1 for ISF audioFFT/audio, `toy` 512×2 (rows FFT, waveform)
 *  for Shadertoy's iChannel0 ⚠️ G5, `waveLR` 512×2 (row 0 L, row 1 R) for the CP2 scope (S0.2). `donor` 512×1 RGBA8:
 *  the donor core's Spectrum (audio/donor.ts, setDonorSpectrum), a ShaderDef's 'spectrum' texture. */
export const audioTex = {
  fft: r8(1), wave: r8(1), toy: r8(2), waveLR: r8(2),
  donor: createTexture(gl, { width: BINS, height: 1, internalFormat: gl.RGBA8, minMag: gl.LINEAR, wrap: gl.CLAMP_TO_EDGE, auto: false }),
}
function upload(tex: WebGLTexture, rows: number, offset: number, bytes: Uint8ClampedArray = audioBytes) {
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, rows, gl.RED, gl.UNSIGNED_BYTE, bytes, offset)
}
/** Every frame: 512 bins in dB, 512 mid waveform samples and the L/R pair (−1…1) into the audio textures. */
export function setAudio(magDb: Float32Array, wave: Float32Array, waveL: Float32Array, waveR: Float32Array) {
  for (let i = 0; i < BINS; i++) {
    audioBytes[i] = ((magDb[i] - FFT_MIN_DB) / (FFT_MAX_DB - FFT_MIN_DB)) * 255 // clamped: −∞ dB (silence) → 0
    audioBytes[BINS + i] = (0.5 + 0.5 * wave[i]) * 255
    waveLrBytes[i] = (0.5 + 0.5 * waveL[i]) * 255
    waveLrBytes[BINS + i] = (0.5 + 0.5 * waveR[i]) * 255
  }
  upload(audioTex.fft, 1, 0)
  upload(audioTex.wave, 1, BINS)
  upload(audioTex.toy, 2, 0)
  upload(audioTex.waveLR, 2, 0, waveLrBytes)
}
/** The donor core's `spectrum` (512 texels × r g b a, audio/donor.ts) into audioTex.donor: one upload. */
export function setDonorSpectrum(bytes: Uint8Array) {
  gl.bindTexture(gl.TEXTURE_2D, audioTex.donor)
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
}

let fade!: { info: ProgramInfo; u: Record<string, unknown> } // app.ts sets the first one at boot
/** The fades' transition pass (design E7): a `gl/<Name>` or `own/crossfade` def, its params at their defaults. One that
 *  fails to compile (twgl logged why) leaves the current one. */
export function setTransition(id: string) {
  const def = scenes.catalog!.get(id) as ShaderDef
  const info = program(def.vs, def.fs)
  if (info) fade = { info, u: defaults(def) }
}

/** Output = the stage's pixel size; scenes render at output × scale and the final pass upscales. */
export function setOutput(width: number, height: number, scale: number) {
  stage.width = width
  stage.height = height
  for (const t of [...shots, ...temps]) t.fit(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)))
}

const FLASH = location.search.includes('flash') // ?flash: a white frame per onset, for the lag video (spec §7.2)

/** Each scene's median GPU ms over its last RING timer results; empty without EXT_disjoint_timer_query_webgl2. */
export const gpuMs = new Map<SceneId, number>()
/** Per scene: its timer queries in flight (oldest first) and its last RING results in ms. */
const timings = new Map<SceneId, { flight: WebGLQuery[]; ms: number[] }>()
const spare: WebGLQuery[] = [] // queries done with, for reuse

/** Reads the finished timer queries into `gpuMs`. A disjoint GPU (a power-state change, say) voids all in flight. */
function poll() {
  if (!timer) return
  const disjoint = gl.getParameter(timer.GPU_DISJOINT_EXT) // reading it clears it: once per frame, for every scene
  for (const [id, t] of timings) {
    let read = false
    while (t.flight.length && (disjoint || gl.getQueryParameter(t.flight[0], gl.QUERY_RESULT_AVAILABLE))) {
      const q = t.flight.shift()!
      spare.push(q) // beginning it again drops a result still pending
      if (disjoint) continue
      if (t.ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6) > RING) t.ms.shift()
      read = true
    }
    if (read) gpuMs.set(id, [...t.ms].sort((a, b) => a - b)[t.ms.length >> 1])
  }
}

const heard: Sources = {} // hear()'s copy, refilled per vs3 scene (scenes draw one after the other)
const VS3 = /^native\/vs3-/
/** One live scene into its target, inside a timer query unless RING of the scene's are still in flight (results come
 *  frames late). Sequential: only one TIME_ELAPSED query may be active at a time. Analyser 'vs3': a scene with a vs3
 *  native hears the vs3 core's kick and onMid (audio/vs3.ts hear()). */
function drawScene(id: SceneId, f: FrameInput, src: Sources, styled: Sources | null, into: Target, clip?: ProgramClip) {
  const scene = scenes.live!(id) // outside the query: an unknown id throws here, not with a query left active
  let s = sourcesFor(id, src, styled)
  if (vs3Live.s && scene.doc.layers.some((l) => VS3.test(l.gen.ref) || l.fx.some((x) => VS3.test(x.ref)))) s = hear(s, vs3Live.s, heard)
  let t = timings.get(id)
  if (!t) timings.set(id, (t = { flight: [], ms: [] }))
  if (!timer || t.flight.length === RING) return scene.render(f, s, into, clip)
  const q = spare.pop() ?? gl.createQuery()
  gl.beginQuery(timer.TIME_ELAPSED_EXT, q)
  try {
    scene.render(f, s, into, clip)
  } finally {
    gl.endQuery(timer.TIME_ELAPSED_EXT)
    t.flight.push(q)
  }
}

/** Optional liveFx.frame() mixes apply to the composed picture before heat, flash and the final black mask. */
export interface Post { gain: number; flash: number; fx?: { glitch: number; invert: number; mode?: number } }
// Only the sampled image moves. All four looks share the final negative.
const liveLook = fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uTime;
uniform float uGlitch;
uniform float uInvert;
uniform int uMode;
out vec4 outColor;
float slice(float row, float phase) {
  row = mod(row, 211.); // keep the seed's fractional bits through long sets
  float seed = fract((row + 43.23) * (row + 7.91) * .1431);
  float x = sin(phase * (1. + .46 * seed) + 6.283185 * seed);
  float x2 = x * x;
  return x * x2 * x2 * x2;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c;
  if (uGlitch > 0. && uMode == 0) {
    float wide = slice(floor(uv.y * 18. + .7 * uTime), 3.6 * uTime);
    float fine = slice(floor(uv.y * 139. - 5. * uTime), 8.4 * uTime);
    uv.x += uGlitch * (.068 * wide + .023 * fine);
    float split = uGlitch * .0035 * (abs(wide) + .5 * abs(fine));
    c.r = texture(uSrc, vec2(fract(uv.x + split), uv.y)).r;
    c.g = texture(uSrc, vec2(fract(uv.x), uv.y)).g;
    c.b = texture(uSrc, vec2(fract(uv.x - split), uv.y)).b;
  } else if (uGlitch > 0.) {
    vec3 base = texture(uSrc, uv).rgb;
    if (uMode == 1) {
      vec2 spread = (uv - .5) * (.11 + .04 * sin(2.1 * uTime));
      c = vec3(texture(uSrc, uv + spread).r, base.g, texture(uSrc, uv - spread).b);
    } else if (uMode == 2) {
      vec2 drift = .09 * vec2(sin(.85 * uTime), cos(.67 * uTime));
      c = texture(uSrc, abs(2. * fract(uv + drift) - 1.)).rgb;
    } else {
      vec2 grid = vec2(max(1., round(36. * uRes.x / uRes.y)), 36.);
      vec2 block = floor(uv * grid) + .5;
      block.x += 3. * sin(2.2 * uTime + 2.4 * block.y);
      c = texture(uSrc, fract(block / grid)).rgb;
    }
    c = mix(base, c, uGlitch);
  } else c = texture(uSrc, uv).rgb;
  outColor = vec4(mix(c, 1. - c, uInvert), 1.);
}`)
/** The post pass: one colour over the stage, through fixed-function blending (also the swarm's trail fade). */
export const tint = fullscreenProgram(`#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() { outColor = uColor; }`)

// Black over the final picture, including camera, transitions and heat. No extra target.
const mask = fullscreenProgram(`#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uOpacity;
uniform vec2 uPattern;
uniform bool uGrid;
uniform vec2 uStageFx;
uniform float uBlack;
out vec4 outColor;
${stageChevron}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float d = uPattern.x > 0. ? stageVertical(uv, uRes, uPattern.x, uPattern.y)
                            : stageChevron(vec2(uv.x, 1. - uv.y), uRes, uPattern.y > 0.);
  // Both distances are in pixels. The horizontal pass uses height for both axes.
  if (uGrid) d = min(d, stageVertical(uv.yy, uRes.yy, uPattern.x, uPattern.y));
  float m = uOpacity * (1. - smoothstep(-.8, .8, d));
  float scan = mod(floor(gl_FragCoord.y), 4.) < 2. ? .42 : 0.;
  float edge = .60 * smoothstep(.45, 1.20, length(2. * uv - 1.));
  float s = dot(uStageFx, vec2(scan, edge));
  outColor = vec4(0., 0., 0., mix(m + (1. - m) * s, 1., uBlack));
}`)

let frames = 0
/** render()'s calls so far: a native not drawn on the previous one is back on stage (vs3/chain.ts clock(), N2). */
export const engineFrame = () => frames

let overlay: ((uRes: number[], scene: WebGLTexture) => void) | null = null // the camera overlay's stage pass
/** Set: the overlay writes the stage from `scene` (shot a, or the transition result). null: today's stage pass. */
export function setStageOverlay(pass: typeof overlay) {
  overlay = pass
}

/** The fade's transition from shot a to shot b into the bound target, `uRes` px. */
function transition(progress: number, uRes: number[]) {
  const [a, b] = shots
  draw(fade.info, Object.assign(fade.u, { from: a.attachments[0], to: b.attachments[0], progress, ratio: uRes[0] / uRes[1], uRes }))
}

/** `styled` (Auto-style's overlay, design C5) is what built-ins read; null = every scene reads `src`. `post` then
 *  multiplies the stage by `gain` and mixes it toward white by `flash`; at rest it draws nothing. */
export function render(shot: Shot, f: FrameInput, src: Sources, styled: Sources | null, post: Post, active?: ProgramClip, previous?: ProgramClip) {
  frames++
  poll()
  if (FLASH && f.onsets.length) {
    bindFramebufferInfo(gl, null)
    gl.clearColor(1, 1, 1, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    return
  }
  const [a, b] = shots
  f.width = a.width // scenes draw at the internal size
  f.height = a.height
  function branch(id: string, target: Target, clip?: ProgramClip) {
    motion.drawing = undefined
    drawScene(id, f, src, styled, target, clip)
  }
  branch(shot.from, a, shot.to ? previous : active)
  const outgoing = motion.drawing
  if (shot.to) branch(shot.to, b, active)
  motion.present(outgoing, shot.to ? motion.drawing : undefined, !!shot.to && shot.mix >= .5)
  const fx = post.fx?.glitch || post.fx?.invert ? post.fx : null
  const [t, plate] = temps // free once the scenes are drawn
  let source = a
  if ((overlay || fx) && shot.to) {
    bindFramebufferInfo(gl, t) // the overlay reads the fade at shot size (design _f "Where it draws", _response_b G4)
    transition(shot.mix, [t.width, t.height])
    source = t
  }
  if (fx && overlay) {
    bindFramebufferInfo(gl, plate) // the camera may still be sampling the fade in t
    overlay([plate.width, plate.height], source.attachments[0])
    source = plate
  }
  bindFramebufferInfo(gl, null)
  const uRes = [stage.width, stage.height]
  if (fx) liveLook({ uSrc: source.attachments[0], uRes, uTime: f.time, uGlitch: fx.glitch, uInvert: fx.invert, uMode: fx.mode ?? 0 })
  else if (overlay) overlay(uRes, source.attachments[0])
  else if (!shot.to) copy({ uSrc: a.attachments[0], uRes })
  else transition(shot.mix, uRes)
  const g = post.gain - 1 // ≤ 1: a colour
  const maskActive = stageMask.black || stageMask.opacity || stageMask.weights[0] || stageMask.weights[1]
  if (!g && !post.flash && !maskActive) return // at rest: the frame bit for bit
  gl.enable(gl.BLEND)
  if (g) {
    gl.blendFunc(gl.DST_COLOR, gl.ONE) // dst·g + dst = dst·gain
    tint({ uColor: [g, g, g, 0] })
  }
  if (post.flash) {
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) // white·flash + dst·(1 − flash)
    tint({ uColor: [post.flash, post.flash, post.flash, post.flash] })
  }
  if (maskActive) {
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    mask({ uRes, uOpacity: stageMask.opacity, uPattern: stageMask.pattern, uGrid: masks.frame.shape === 'grid', uStageFx: stageMask.weights, uBlack: stageMask.black })
  }
  gl.disable(gl.BLEND)
}
